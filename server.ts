/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import crypto from 'crypto';
import {
  TabletopSessionState,
  ParticipantSession,
  ActionProposal,
  SubmittedTeamDecision,
  CrossTeamApproval,
  EvaluatorScore,
  EXERCISE_TEAMS,
  TeamId,
  HumanRoleDefinition,
  getSessionRoles,
  findSessionRole,
  isBotRole,
  MAX_SEATS_PER_TEAM,
  MIN_SEATS_PER_TEAM,
} from './src/types/multiplayer';
import { APP_VERSION } from './src/version';
import { evidenceTargets } from './src/data/evidenceTargets';
import {
  MSEL,
  MselEntry,
  findMselEntry,
  partIndexForInject,
  SPEED_OPTIONS,
  DEFAULT_SECONDS_PER_HOUR,
  formatScenarioTime,
} from './src/data/msel';
import { EVIDENCE_TARGET_LABELS } from './src/types/exercise';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// In-memory sessions store
const sessions: Record<string, TabletopSessionState> = {};
// Active SSE client connections keyed by session code
const sseClients: Record<string, Response[]> = {};

// Helper: Broadcast state update to all connected clients for a session
/** Session state as players and the shared screen may see it: never includes the facilitator's host token. */
function publicSession(session: TabletopSessionState): TabletopSessionState {
  return { ...session, hostToken: '' };
}

/** Facilitator passcode. Set FACILITATOR_PASSCODE in the environment for any real session. */
const FACILITATOR_PASSCODE = process.env.FACILITATOR_PASSCODE || 'savio-control';

/** True when the request carries this session's host token (sent by the facilitator console). */
function isHost(req: Request, session: TabletopSessionState): boolean {
  const supplied = req.get('x-host-token') || '';
  return supplied.length > 0 && supplied === session.hostToken;
}

/** Frees a seat: the person in it goes back to the role picker on their phone. */
function releaseSeat(session: TabletopSessionState, roleId: string, reason: string) {
  const token = session.claimedRoleTokens[roleId];
  delete session.claimedRoleTokens[roleId];
  if (token && session.participants[token]) {
    const person = session.participants[token];
    delete session.participants[token];
    session.discussionLog.push({
      id: 'log-seat-' + Date.now() + '-' + roleId,
      timestamp: Date.now(),
      participantName: 'Range Master',
      roleTitle: 'Range Master',
      teamId: person.teamId,
      message: `${person.displayName} was moved out of their seat (${reason}) and can pick another role.`,
      isSystemNotice: true,
    });
  }
}

function broadcastSessionState(sessionCode: string) {
  const code = sessionCode.toUpperCase();
  const session = sessions[code];
  if (!session) return;

  const clients = sseClients[code] || [];
  const payload = JSON.stringify({
    type: 'SESSION_UPDATE',
    session: publicSession(session),
    serverTime: Date.now(),
  });

  clients.forEach((client) => {
    try {
      client.write(`data: ${payload}\n\n`);
    } catch {
      // client dropped
    }
  });
}

// Background tick for active session timers (server-authoritative clock)
setInterval(() => {
  const now = Date.now();
  Object.values(sessions).forEach((session) => {
    if (session.status === 'active' && session.isClockRunning) {
      session.totalElapsedSeconds += 1;
      session.roundElapsedSeconds += 1;

      // Story time keeps moving at the Range Master's speed; injects fire on their own.
      ensureInjects(session);
      session.scenarioMinutes = (session.scenarioMinutes || 0) + 60 / (session.secondsPerScenarioHour || DEFAULT_SECONDS_PER_HOUR);
      session.scenarioAnchorMs = now;
      const sentSomething = runInjectFlow(session);

      // Round timer is a discussion guide only; it no longer stops the exercise clock.
      if (session.roundDurationSeconds > 0 && session.roundElapsedSeconds === session.roundDurationSeconds) {
        session.discussionLog.push({
          id: 'round-up-' + now,
          timestamp: now,
          participantName: 'Range Master',
          roleTitle: 'Range Master',
          teamId: 'tech',
          message: 'Round discussion time is up. Injects keep flowing.',
          isSystemNotice: true,
        });
        broadcastSessionState(session.code);
      } else if (sentSomething) {
        broadcastSessionState(session.code);
      }
    }

    // Ping check: mark participants offline if no ping in 45s
    Object.values(session.participants).forEach((p) => {
      if (p.isOnline && now - p.lastPing > 45000) {
        p.isOnline = false;
      }
    });
  });
}, 1000);


// ======================== AUTOMATIC INJECT FLOW ========================

function ensureInjects(session: TabletopSessionState) {
  if (!session.injectStatus) session.injectStatus = {};
  for (const m of MSEL) {
    if (!session.injectStatus[m.id]) session.injectStatus[m.id] = { state: 'waiting', responses: [] };
  }
  if (typeof session.scenarioMinutes !== 'number') session.scenarioMinutes = 0;
  if (!session.secondsPerScenarioHour) session.secondsPerScenarioHour = DEFAULT_SECONDS_PER_HOUR;
}

const teamLabel = (t: string) => (t === 'tech' ? 'Technical CC' : 'Security CC');

function sendInject(session: TabletopSessionState, entry: MselEntry, by: 'auto' | 'range_master') {
  ensureInjects(session);
  const st = session.injectStatus![entry.id];
  if (st.state !== 'waiting') return;
  if (entry.jumpToScenarioMinute && entry.jumpToScenarioMinute > (session.scenarioMinutes || 0)) {
    session.scenarioMinutes = entry.jumpToScenarioMinute;
  }
  const now = session.scenarioMinutes || 0;
  st.state = entry.waitsForResponse ? 'sent' : 'done';
  st.sentAtScenarioMinute = now;
  st.sentBy = by;
  if (!entry.waitsForResponse) st.doneAtScenarioMinute = now;
  if (!session.releasedEvidenceIds.includes(entry.id)) session.releasedEvidenceIds.push(entry.id);

  const partIdx = partIndexForInject(entry.id);
  if (partIdx > session.currentPartIndex) {
    session.currentPartIndex = partIdx;
    session.roundElapsedSeconds = 0;
  }
  const targets = entry.targetTeams.map(teamLabel).join(' + ');
  session.discussionLog.push({
    id: 'inj-' + entry.id + '-' + Date.now(),
    timestamp: Date.now(),
    participantName: 'Range Master',
    roleTitle: 'Inject',
    teamId: entry.targetTeams[0],
    message: `INJECT ${entry.code} at ${formatScenarioTime(now)}: "${entry.title}" for ${targets}.${entry.waitsForResponse ? ' Waiting for a response.' : ''}`,
    isSystemNotice: true,
  });
}

/** Sends every inject whose trigger is met. Returns true if anything was sent. */
function runInjectFlow(session: TabletopSessionState): boolean {
  ensureInjects(session);
  const status = session.injectStatus!;
  const now = session.scenarioMinutes || 0;
  let changed = false;
  let progress = true;
  while (progress) {
    progress = false;
    for (let i = 0; i < MSEL.length; i++) {
      const entry = MSEL[i];
      if (status[entry.id].state !== 'waiting') continue;
      const prev = i > 0 ? status[MSEL[i - 1].id] : null;
      const t = entry.trigger;
      const ready =
        t.type === 'start' ? now >= t.afterMinutes :
        t.type === 'chain' ? !prev || prev.state !== 'waiting' :
        t.type === 'time' ? !!prev && typeof prev.sentAtScenarioMinute === 'number' && now >= prev.sentAtScenarioMinute + t.afterMinutes :
        !prev || prev.state === 'done';
      if (ready) {
        sendInject(session, entry, 'auto');
        changed = true;
        progress = true;
      }
    }
  }
  return changed;
}

function markInjectDone(session: TabletopSessionState, id: string) {
  ensureInjects(session);
  const st = session.injectStatus![id];
  if (st && st.state === 'sent') {
    st.state = 'done';
    st.doneAtScenarioMinute = session.scenarioMinutes || 0;
  }
}

// Helper to generate a friendly session code
function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = 'SL-';
  for (let i = 0; i < 4; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Helper to generate random tokens
function generateToken(): string {
  return crypto.randomBytes(18).toString('base64url');
}

// Initialize a default starter session for instant multiplayer demonstration
const DEFAULT_CODE = 'LP-2026';
sessions[DEFAULT_CODE] = {
  code: DEFAULT_CODE,
  createdAt: Date.now(),
  hostToken: 'host_' + generateToken(),
  status: 'lobby',
  currentPartIndex: 0,
  roundDurationSeconds: 600, // 10 minutes per inject
  roundElapsedSeconds: 0,
  totalElapsedSeconds: 0,
  isClockRunning: false,
  roundDeadlineTimestamp: null,
  participants: {},
  claimedRoleTokens: {},
  releasedEvidenceIds: [],
  proposals: [],
  decisions: {},
  discussionLog: [
    {
      id: 'msg-init',
      timestamp: Date.now(),
      participantName: 'Range Master',
      roleTitle: 'Range Master',
      teamId: 'tech',
      message: 'Welcome to Line Pressure. Join the Technical or Security command center; the other rooms are played by AI bots.',
      isSystemNotice: true,
    },
  ],
  evaluation: {
    operationalContinuity: 20,
    regulatoryCompliance: 22,
    customerTrust: 19,
    financialPrudence: 21,
    evaluatorNotes: 'Exercise initialized. Baseline posture normal.',
    awardedBadges: [],
  },
};

// ======================== API ROUTES ========================

// Which build is live? Open /api/version on the published link after publishing.
const SERVER_STARTED_AT = new Date().toISOString();
app.get('/api/version', (_req: Request, res: Response) => {
  res.json({ version: APP_VERSION, serverStartedAt: SERVER_STARTED_AT });
});

// 1. Create a new exercise session
app.post('/api/sessions', (req: Request, res: Response) => {
  const { customCode, roundDurationMinutes = 10 } = req.body;
  let code = (customCode ? customCode.trim().toUpperCase() : generateCode()).replace(/[^A-Z0-9-]/g, '');
  if (!code || sessions[code]) {
    code = generateCode();
  }

  const hostToken = 'host_' + generateToken();
  const roundSeconds = Math.max(60, (roundDurationMinutes || 10) * 60);

  const newSession: TabletopSessionState = {
    code,
    createdAt: Date.now(),
    hostToken,
    status: 'lobby',
    currentPartIndex: 0,
    roundDurationSeconds: roundSeconds,
    roundElapsedSeconds: 0,
    totalElapsedSeconds: 0,
    isClockRunning: false,
    roundDeadlineTimestamp: null,
    participants: {},
    claimedRoleTokens: {},
    releasedEvidenceIds: [],
    proposals: [],
    decisions: {},
    discussionLog: [
      {
        id: 'msg-start-' + Date.now(),
        timestamp: Date.now(),
        participantName: 'Exercise Control',
        roleTitle: 'Range Master System',
        teamId: 'tech',
        message: `Session ${code} initialized. Round duration set to ${Math.round(roundSeconds / 60)} minutes.`,
        isSystemNotice: true,
      },
    ],
    evaluation: {
      operationalContinuity: 20,
      regulatoryCompliance: 20,
      customerTrust: 20,
      financialPrudence: 20,
      evaluatorNotes: 'New tabletop session created.',
      awardedBadges: [],
    },
  };

  sessions[code] = newSession;
  res.status(201).json({ code, hostToken, session: publicSession(newSession) });
});

// Range Master sign-in: exchanges the passcode for this session's host token.
app.post('/api/sessions/:code/host-auth', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) return res.status(404).json({ error: `Session ${code} not found. Check the session code (default LP-2026).` });
  // Case-insensitive so phone keyboards that capitalize the first letter still work.
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim().toLowerCase() : '';
  if (!passcode || passcode !== FACILITATOR_PASSCODE.trim().toLowerCase()) {
    return res.status(401).json({ error: 'Invalid Range Master passcode.' });
  }
  res.json({ hostToken: session.hostToken });
});

// 2. Get current session state
app.get('/api/sessions/:code', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) {
    return res.status(404).json({ error: `Session ${code} not found.` });
  }
  res.json({ session: publicSession(session), serverTime: Date.now() });
});

// 3. Atomic role reservation & join
app.post('/api/sessions/:code/join', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) {
    return res.status(404).json({ error: `Session ${code} not found.` });
  }

  const { displayName, roleId, existingToken } = req.body;
  const name = (displayName || 'Analyst').trim().substring(0, 32);

  // If reconnecting with existing valid token:
  if (existingToken && session.participants[existingToken]) {
    const existing = session.participants[existingToken];
    existing.isOnline = true;
    existing.lastPing = Date.now();
    broadcastSessionState(code);
    return res.json({
      success: true,
      token: existingToken,
      participant: existing,
      session: publicSession(session),
    });
  }

  if (!roleId) {
    return res.status(400).json({ error: 'roleId is required.' });
  }

  // Find this seat (built-in or added by the Range Master)
  const seat = findSessionRole(session, roleId);
  if (!seat) {
    return res.status(400).json({ error: 'That seat is no longer available. Please pick another role.' });
  }
  if (isBotRole(session, roleId)) {
    return res.status(409).json({ error: `"${seat.title}" is played by an AI bot in this session. Please pick another role.` });
  }
  const targetTeam: TeamId = seat.teamId;
  const roleTitle = seat.title;

  // Atomic check: Is role already claimed by another active participant?
  const existingClaimantToken = session.claimedRoleTokens[roleId];
  if (existingClaimantToken && session.participants[existingClaimantToken]?.isOnline) {
    return res.status(409).json({
      error: `Role "${roleTitle}" is already claimed by ${session.participants[existingClaimantToken].displayName}. Please select another role.`,
      claimedRoles: Object.keys(session.claimedRoleTokens),
    });
  }

  // Issue new participant token
  const token = 'usr_' + generateToken();
  const participant: ParticipantSession = {
    token,
    displayName: name,
    roleId,
    teamId: targetTeam,
    joinedAt: Date.now(),
    lastPing: Date.now(),
    isOnline: true,
  };

  session.participants[token] = participant;
  session.claimedRoleTokens[roleId] = token;

  // Log join event
  session.discussionLog.push({
    id: 'log-join-' + Date.now(),
    timestamp: Date.now(),
    participantName: name,
    roleTitle,
    teamId: targetTeam,
    message: `Joined ${EXERCISE_TEAMS[targetTeam].name} as ${roleTitle}.`,
    isSystemNotice: true,
  });

  broadcastSessionState(code);
  res.status(200).json({
    success: true,
    token,
    participant,
    session: publicSession(session),
  });
});

// 4. Leave / Release role
app.post('/api/sessions/:code/leave', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  const { token } = req.body;
  const participant = session.participants[token];
  if (participant) {
    delete session.claimedRoleTokens[participant.roleId];
    delete session.participants[token];
    broadcastSessionState(code);
  }
  res.json({ success: true });
});

// 5. Ping / Keepalive
app.post('/api/sessions/:code/ping', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  const { token } = req.body;
  if (token && session.participants[token]) {
    session.participants[token].lastPing = Date.now();
    session.participants[token].isOnline = true;
  }
  res.json({ success: true, serverTime: Date.now() });
});

// 6. Propose an Action
app.post('/api/sessions/:code/propose', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  const { token, partId, optionId, customActionText, rationale, citedEvidenceIds } = req.body;
  const participant = session.participants[token];
  if (!participant) {
    return res.status(401).json({ error: 'Unauthorized participant token.' });
  }

  const proposal: ActionProposal = {
    id: 'prop-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
    partId,
    participantToken: token,
    participantName: participant.displayName,
    roleId: participant.roleId,
    teamId: participant.teamId,
    optionId,
    customActionText: (customActionText || '').trim(),
    rationale: (rationale || '').trim(),
    citedEvidenceIds: citedEvidenceIds || [],
    proposedAt: Date.now(),
    upvotes: [token],
  };

  session.proposals.unshift(proposal);

  // Add notification to discussion log
  session.discussionLog.push({
    id: 'prop-msg-' + Date.now(),
    timestamp: Date.now(),
    participantName: participant.displayName,
    roleTitle: participant.roleId,
    teamId: participant.teamId,
    message: `Proposed action for Inject ${partId}: "${proposal.customActionText || 'Selected option ' + optionId}". Rationale: ${proposal.rationale || 'None provided'}`,
    isSystemNotice: false,
  });

  broadcastSessionState(code);
  res.status(201).json({ success: true, proposal, session: publicSession(session) });
});

// 7. Upvote a proposal
app.post('/api/sessions/:code/upvote', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  const { token, proposalId } = req.body;
  const proposal = session.proposals.find((p) => p.id === proposalId);
  if (!proposal) return res.status(404).json({ error: 'Proposal not found.' });

  if (!proposal.upvotes.includes(token)) {
    proposal.upvotes.push(token);
    broadcastSessionState(code);
  }
  res.json({ success: true, upvotes: proposal.upvotes.length });
});

// 8. Submit official decision (Authorized human roles only!)
app.post('/api/sessions/:code/submit', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  const { token, partId, optionId, actionSummary, rationale, tierImpactNotes } = req.body;
  const participant = session.participants[token];
  if (!participant) {
    return res.status(401).json({ error: 'Unauthorized participant.' });
  }

  // Determine required cross-team approvals depending on the part
  const crossTeamApprovals: CrossTeamApproval[] = [];
  if (partId.startsWith('1.3') || partId.startsWith('2.3')) {
    // Requires Legal Counsel sign-off for statutory notice
    crossTeamApprovals.push({
      requiredRoleId: 'role_general_counsel',
      requiredRoleName: 'General Counsel / Legal',
      status: 'pending',
    });
  }
  if (partId.startsWith('3.1') || partId.startsWith('3.2')) {
    // Requires CFO sign-off for liquidity & wire halts
    crossTeamApprovals.push({
      requiredRoleId: 'role_cfo',
      requiredRoleName: 'Chief Financial Officer',
      status: 'pending',
    });
  }
  if (partId.startsWith('2.4') || partId.startsWith('4.1')) {
    // Requires CEO sign-off for extortion & board disclosure
    crossTeamApprovals.push({
      requiredRoleId: 'role_ceo',
      requiredRoleName: 'Chief Executive Officer',
      status: 'pending',
    });
  }

  const decision: SubmittedTeamDecision = {
    partId,
    optionId,
    actionSummary: actionSummary || 'Official Action Committed',
    rationale: rationale || 'Team consensus reached under CISO governance.',
    submittedByToken: token,
    submittedByRole: participant.roleId,
    submittedByName: participant.displayName,
    submittedAt: Date.now(),
    tierImpactNotes: tierImpactNotes || '',
    crossTeamApprovals,
    isLocked: true,
  };

  session.decisions[partId] = decision;

  // Log system notice
  session.discussionLog.push({
    id: 'dec-msg-' + Date.now(),
    timestamp: Date.now(),
    participantName: participant.displayName,
    roleTitle: participant.roleId,
    teamId: participant.teamId,
    message: `OFFICIAL DECISION SUBMITTED for Inject ${partId} by ${participant.displayName}: "${decision.actionSummary}". Pending approvals: ${crossTeamApprovals.length}`,
    isSystemNotice: true,
  });

  broadcastSessionState(code);
  res.json({ success: true, decision, session: publicSession(session) });
});

// 9. Cross-Team Approval
app.post('/api/sessions/:code/approve', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  const { token, partId, roleId, status, comments } = req.body;
  const participant = session.participants[token];
  if (!participant) return res.status(401).json({ error: 'Unauthorized.' });

  const decision = session.decisions[partId];
  if (!decision) return res.status(404).json({ error: 'Decision not found.' });

  const approval = decision.crossTeamApprovals.find((a) => a.requiredRoleId === roleId);
  if (!approval) return res.status(400).json({ error: 'Approval requirement not found.' });

  approval.status = status;
  approval.approvedByToken = token;
  approval.comments = comments || '';
  approval.timestamp = Date.now();

  session.discussionLog.push({
    id: 'appr-msg-' + Date.now(),
    timestamp: Date.now(),
    participantName: participant.displayName,
    roleTitle: participant.roleId,
    teamId: participant.teamId,
    message: `${status.toUpperCase()}: ${participant.displayName} (${approval.requiredRoleName}) ${status === 'approved' ? 'authorized' : 'rejected'} decision for Inject ${partId}. ${comments ? 'Comments: ' + comments : ''}`,
    isSystemNotice: true,
  });

  broadcastSessionState(code);
  res.json({ success: true, decision, session: publicSession(session) });
});

// 10. Post a message to discussion log
app.post('/api/sessions/:code/chat', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  const { token, message } = req.body;
  const participant = session.participants[token];
  if (!participant) return res.status(401).json({ error: 'Unauthorized.' });

  const trimmed = (message || '').trim().substring(0, 500);
  if (!trimmed) return res.status(400).json({ error: 'Message cannot be empty.' });

  session.discussionLog.push({
    id: 'chat-' + Date.now(),
    timestamp: Date.now(),
    participantName: participant.displayName,
    roleTitle: participant.roleId,
    teamId: participant.teamId,
    message: trimmed,
    isSystemNotice: false,
  });

  broadcastSessionState(code);
  res.json({ success: true });
});

// 11. Facilitator Controls
// Players acknowledge and respond to an inject sent to their command center.
app.post('/api/sessions/:code/inject-response', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) return res.status(404).json({ error: 'Session not found.' });
  const { participantToken, injectId, text } = req.body || {};
  const person = typeof participantToken === 'string' ? session.participants[participantToken] : undefined;
  if (!person) return res.status(403).json({ error: 'Join a command center first.' });
  const entry = typeof injectId === 'string' ? findMselEntry(injectId) : undefined;
  if (!entry) return res.status(400).json({ error: 'Unknown inject.' });
  if (!entry.targetTeams.includes(person.teamId)) {
    return res.status(403).json({ error: 'This inject is for another command center.' });
  }
  ensureInjects(session);
  const st = session.injectStatus![entry.id];
  if (st.state === 'waiting') return res.status(409).json({ error: 'This inject has not been sent yet.' });
  const answer = typeof text === 'string' ? text.trim().slice(0, 600) : '';
  if (!answer) return res.status(400).json({ error: 'Type your team\'s response first.' });
  if (st.responses.some((r) => r.teamId === person.teamId)) {
    return res.status(409).json({ error: 'Your command center has already responded to this inject.' });
  }
  const role = findSessionRole(session, person.roleId);
  st.responses.push({
    teamId: person.teamId,
    participantName: person.displayName,
    roleTitle: role?.title || '',
    text: answer,
    atScenarioMinute: session.scenarioMinutes || 0,
    at: Date.now(),
  });
  session.discussionLog.push({
    id: 'resp-' + Date.now(),
    timestamp: Date.now(),
    participantName: person.displayName,
    roleTitle: role?.title || '',
    teamId: person.teamId,
    message: `Responded to inject ${entry.code} for ${teamLabel(person.teamId)}: ${answer}`,
  });
  const everyTeamAnswered = entry.targetTeams.every((t) => st.responses.some((r) => r.teamId === t));
  if (st.state === 'sent' && everyTeamAnswered) markInjectDone(session, entry.id);
  runInjectFlow(session);
  broadcastSessionState(code);
  res.json({ success: true, session: publicSession(session) });
});

app.post('/api/sessions/:code/control', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  if (!isHost(req, session)) return res.status(403).json({ error: 'Range Master sign-in required.' });

  const { action, currentPartIndex, roundDurationMinutes, releaseEvidenceId, haltReason, extendSeconds } = req.body;

  switch (action) {
    case 'start_exercise':
      ensureInjects(session);
      session.status = 'active';
      session.isClockRunning = true;
      session.roundElapsedSeconds = 0;
      session.roundDeadlineTimestamp = Date.now() + session.roundDurationSeconds * 1000;
      session.scenarioAnchorMs = Date.now();
      runInjectFlow(session);
      break;

    case 'pause':
      session.isClockRunning = false;
      session.roundDeadlineTimestamp = null;
      session.scenarioAnchorMs = null;
      break;

    case 'set_speed': {
      const secondsPerHour = Number(req.body.secondsPerHour);
      if (!SPEED_OPTIONS.some((o) => o.secondsPerHour === secondsPerHour)) {
        return res.status(400).json({ error: 'Unknown speed setting.' });
      }
      session.secondsPerScenarioHour = secondsPerHour;
      const label = SPEED_OPTIONS.find((o) => o.secondsPerHour === secondsPerHour)!.label;
      session.discussionLog.push({
        id: 'speed-' + Date.now(), timestamp: Date.now(), participantName: 'Range Master', roleTitle: 'Range Master',
        teamId: 'tech', message: `Exercise speed set to ${label}.`, isSystemNotice: true,
      });
      break;
    }

    case 'send_inject': {
      const entry = typeof req.body.injectId === 'string' ? findMselEntry(req.body.injectId) : undefined;
      if (!entry) return res.status(400).json({ error: 'Unknown inject.' });
      sendInject(session, entry, 'range_master');
      runInjectFlow(session); // anything chained right after it follows
      break;
    }

    case 'mark_inject_done': {
      const entry = typeof req.body.injectId === 'string' ? findMselEntry(req.body.injectId) : undefined;
      if (!entry) return res.status(400).json({ error: 'Unknown inject.' });
      markInjectDone(session, entry.id);
      session.discussionLog.push({
        id: 'done-' + Date.now(), timestamp: Date.now(), participantName: 'Range Master', roleTitle: 'Range Master',
        teamId: entry.targetTeams[0], message: `Inject ${entry.code} marked answered by the Range Master.`, isSystemNotice: true,
      });
      runInjectFlow(session);
      break;
    }

    case 'resume':
      if (session.status !== 'emergency_halt') {
        session.status = 'active';
        session.isClockRunning = true;
        session.scenarioAnchorMs = Date.now();
        const remaining = Math.max(0, session.roundDurationSeconds - session.roundElapsedSeconds);
        session.roundDeadlineTimestamp = Date.now() + remaining * 1000;
      }
      break;

    case 'extend_round':
      const addSec = extendSeconds || 120; // default 2 minutes
      session.roundDurationSeconds += addSec;
      if (session.roundDeadlineTimestamp) {
        session.roundDeadlineTimestamp += addSec * 1000;
      }
      break;

    case 'set_part':
      if (typeof currentPartIndex === 'number' && currentPartIndex >= 0 && currentPartIndex <= 8) {
        session.currentPartIndex = currentPartIndex;
        if (session.status === 'lobby') session.status = 'active';
        session.roundElapsedSeconds = 0;
        session.isClockRunning = true;
        session.roundDeadlineTimestamp = Date.now() + session.roundDurationSeconds * 1000;
      }
      break;

    case 'release_evidence':
      if (releaseEvidenceId && findMselEntry(releaseEvidenceId)) {
        sendInject(session, findMselEntry(releaseEvidenceId)!, 'range_master');
        runInjectFlow(session);
      } else if (releaseEvidenceId && !session.releasedEvidenceIds.includes(releaseEvidenceId)) {
        session.releasedEvidenceIds.push(releaseEvidenceId);
        session.discussionLog.push({
          id: 'ev-msg-' + Date.now(),
          timestamp: Date.now(),
          participantName: 'Range Master',
          roleTitle: 'Exercise Control',
          teamId: 'tech',
          message: (() => {
            const title = typeof req.body.releaseEvidenceTitle === 'string' ? req.body.releaseEvidenceTitle.trim().slice(0, 120) : '';
            const targets = evidenceTargets(releaseEvidenceId).map((t) => EVIDENCE_TARGET_LABELS[t]).join(' + ');
            return `NEW EVIDENCE RELEASED: "${title || releaseEvidenceId}" for ${targets}.`;
          })(),
          isSystemNotice: true,
        });
      }
      break;

    case 'emergency_halt':
      session.status = 'emergency_halt';
      session.isClockRunning = false;
      session.haltReason = haltReason || 'RANGE MASTER INITIATED REAL-WORLD INCIDENT STOP. THIS IS AN EXERCISE STOP.';
      session.discussionLog.push({
        id: 'halt-msg-' + Date.now(),
        timestamp: Date.now(),
        participantName: 'EMERGENCY EXERCISE CONTROLLER',
        roleTitle: 'Host Console',
        teamId: 'tech',
        message: `EMERGENCY EXERCISE HALT: ${session.haltReason}`,
        isSystemNotice: true,
      });
      break;

    case 'set_seat_mode': {
      // Switch a seat between a human player and an AI bot.
      const { roleId: seatId, mode } = req.body;
      const seat = typeof seatId === 'string' ? findSessionRole(session, seatId) : null;
      if (!seat || (mode !== 'bot' && mode !== 'human')) {
        return res.status(400).json({ error: 'Unknown seat or mode.' });
      }
      const bots = new Set(session.botRoleIds || []);
      if (mode === 'bot') {
        releaseSeat(session, seat.id, 'seat switched to an AI bot');
        bots.add(seat.id);
      } else {
        bots.delete(seat.id);
      }
      session.botRoleIds = Array.from(bots);
      session.discussionLog.push({
        id: 'log-mode-' + Date.now(),
        timestamp: Date.now(),
        participantName: 'Range Master',
        roleTitle: 'Range Master',
        teamId: seat.teamId,
        message: `${seat.title} is now ${mode === 'bot' ? 'played by an AI bot' : 'open for a human player'}.`,
        isSystemNotice: true,
      });
      break;
    }

    case 'add_seat': {
      const seatTeam = req.body.teamId as TeamId;
      if (seatTeam !== 'tech' && seatTeam !== 'security') {
        return res.status(400).json({ error: 'Unknown command center.' });
      }
      const current = getSessionRoles(session, seatTeam);
      if (current.length >= MAX_SEATS_PER_TEAM) {
        return res.status(400).json({ error: `A command center can have at most ${MAX_SEATS_PER_TEAM} seats.` });
      }
      const extras = session.extraRoles || [];
      let n = 1;
      while (current.some((r) => r.title === `Additional Analyst ${n}`)) n++;
      const prefix = seatTeam === 'tech' ? 'TECH' : 'SEC';
      const newSeat: HumanRoleDefinition = {
        id: `role_extra_${seatTeam}_${generateToken().slice(0, 8)}`,
        teamId: seatTeam,
        title: `Additional Analyst ${n}`,
        callsign: `${prefix}-ADD-${n}`,
        seniority: 'Analyst',
        decisionAuthority: 'Advisory & Proposer',
        authorityScope: `Supports the ${EXERCISE_TEAMS[seatTeam].name}: reads evidence, proposes actions and backs the lead's decision.`,
        responsibilities: ['Review released evidence', 'Propose actions with a rationale', 'Support the team lead'],
        keyActions: ['Propose actions', 'Upvote proposals'],
        requiredForSession: false,
      };
      session.extraRoles = [...extras, newSeat];
      session.discussionLog.push({
        id: 'log-add-' + Date.now(),
        timestamp: Date.now(),
        participantName: 'Range Master',
        roleTitle: 'Range Master',
        teamId: seatTeam,
        message: `Added a seat to ${EXERCISE_TEAMS[seatTeam].name}: ${newSeat.title}.`,
        isSystemNotice: true,
      });
      break;
    }

    case 'remove_seat': {
      const { roleId: seatId } = req.body;
      const seat = typeof seatId === 'string' ? findSessionRole(session, seatId) : null;
      if (!seat) return res.status(400).json({ error: 'Unknown seat.' });
      if (seat.decisionAuthority === 'Primary Decision Maker') {
        return res.status(400).json({ error: 'The team lead seat cannot be removed. Switch it to an AI bot instead.' });
      }
      if (getSessionRoles(session, seat.teamId).length <= MIN_SEATS_PER_TEAM) {
        return res.status(400).json({ error: 'A command center needs at least one seat.' });
      }
      releaseSeat(session, seat.id, 'seat removed');
      session.botRoleIds = (session.botRoleIds || []).filter((id) => id !== seat.id);
      if ((session.extraRoles || []).some((r) => r.id === seat.id)) {
        session.extraRoles = (session.extraRoles || []).filter((r) => r.id !== seat.id);
      } else {
        session.removedRoleIds = [...(session.removedRoleIds || []), seat.id];
      }
      session.discussionLog.push({
        id: 'log-remove-' + Date.now(),
        timestamp: Date.now(),
        participantName: 'Range Master',
        roleTitle: 'Range Master',
        teamId: seat.teamId,
        message: `Removed the ${seat.title} seat from ${EXERCISE_TEAMS[seat.teamId].name}.`,
        isSystemNotice: true,
      });
      break;
    }

    case 'reassign_role':
      const { targetRoleId, newParticipantToken } = req.body;
      if (targetRoleId && newParticipantToken) {
        session.claimedRoleTokens[targetRoleId] = newParticipantToken;
        if (session.participants[newParticipantToken]) {
          session.participants[newParticipantToken].roleId = targetRoleId;
        }
      }
      break;

    default:
      break;
  }

  broadcastSessionState(code);
  res.json({ success: true, session: publicSession(session) });
});

// 12. Evaluator Score Update
app.post('/api/sessions/:code/evaluate', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) return res.status(404).json({ error: 'Session not found.' });
  if (!isHost(req, session)) return res.status(403).json({ error: 'Range Master sign-in required.' });

  const { evaluation } = req.body;
  if (evaluation) {
    session.evaluation = evaluation;
    broadcastSessionState(code);
  }
  res.json({ success: true, evaluation: session.evaluation });
});

// 13. Server-Sent Events (SSE) Stream
app.get('/api/sessions/:code/stream', (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();
  const session = sessions[code];
  if (!session) {
    return res.status(404).send('Session not found.');
  }

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  if (!sseClients[code]) {
    sseClients[code] = [];
  }
  sseClients[code].push(res);

  // Send initial snapshot
  const initialPayload = JSON.stringify({
    type: 'SESSION_INIT',
    session: publicSession(session),
    serverTime: Date.now(),
  });
  res.write(`data: ${initialPayload}\n\n`);

  // Keep-alive heartbeat every 15 seconds
  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(heartbeat);
    if (sseClients[code]) {
      sseClients[code] = sseClients[code].filter((c) => c !== res);
    }
  });
});

// ======================== STATIC & DEV MIDDLEWARE ========================

async function startServer() {
  if (process.env.NODE_ENV === 'production' || fs.existsSync(path.resolve(__dirname, 'dist'))) {
    // In production, serve built dist files
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    // In dev, load Vite middleware
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`[SyncSim 3D Server] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
