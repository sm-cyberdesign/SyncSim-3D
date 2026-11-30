/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type TeamId = 'tech' | 'security';

export interface HumanRoleDefinition {
  id: string;
  teamId: TeamId;
  title: string;
  callsign: string;
  seniority: 'Executive' | 'Lead' | 'Analyst' | 'Operations';
  decisionAuthority: 'Primary Decision Maker' | 'Cross-Team Approver' | 'Advisory & Proposer' | 'Scribe & Observer';
  authorityScope: string;
  responsibilities: string[];
  keyActions: string[];
  requiredForSession: boolean;
}

export interface TeamDefinition {
  id: TeamId;
  name: string;
  subtitle: string;
  color: string; // hex
  tailwindColor: string;
  iconName: 'Crown' | 'Shield' | 'Users';
  focus: string;
  tierId: number;
  roles: HumanRoleDefinition[];
}

export interface ParticipantSession {
  token: string;
  displayName: string;
  roleId: string;
  teamId: TeamId;
  joinedAt: number;
  lastPing: number;
  isOnline: boolean;
}

export interface ActionProposal {
  id: string;
  partId: string;
  participantToken: string;
  participantName: string;
  roleId: string;
  teamId: TeamId;
  optionId?: string;
  customActionText: string;
  rationale: string;
  citedEvidenceIds: string[];
  proposedAt: number;
  upvotes: string[]; // tokens of participants who upvoted
}

export interface CrossTeamApproval {
  requiredRoleId: string;
  requiredRoleName: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedByToken?: string;
  comments?: string;
  timestamp?: number;
}

export interface SubmittedTeamDecision {
  partId: string;
  optionId: string;
  actionSummary: string;
  rationale: string;
  submittedByToken: string;
  submittedByRole: string;
  submittedByName: string;
  submittedAt: number;
  tierImpactNotes: string;
  crossTeamApprovals: CrossTeamApproval[];
  isLocked: boolean;
}

export interface EvaluatorScore {
  operationalContinuity: number; // 0 - 25
  regulatoryCompliance: number; // 0 - 25
  customerTrust: number; // 0 - 25
  financialPrudence: number; // 0 - 25
  evaluatorNotes: string;
  awardedBadges: string[];
}

export interface TabletopSessionState {
  code: string; // e.g. "SL-4089"
  createdAt: number;
  hostToken: string;
  status: 'lobby' | 'briefing' | 'active' | 'paused' | 'emergency_halt' | 'completed';
  haltReason?: string;
  
  // Exercise Progress
  currentPartIndex: number; // 0 to SCENARIO_INJECT_PARTS.length - 1
  roundDurationSeconds: number; // default 600 (10 min)
  roundElapsedSeconds: number;
  totalElapsedSeconds: number;
  isClockRunning: boolean;
  roundDeadlineTimestamp: number | null; // server timestamp for sync
  
  // Participants & Roles
  participants: Record<string, ParticipantSession>; // keyed by token
  claimedRoleTokens: Record<string, string>; // roleId -> participantToken

  // Range Master seat setup (optional so older sessions still load)
  botRoleIds?: string[]; // seats played by an AI bot instead of a person
  extraRoles?: HumanRoleDefinition[]; // seats the Range Master added
  removedRoleIds?: string[]; // built-in seats the Range Master removed
  
  // Evidence & Releases
  releasedEvidenceIds: string[];
  
  // Proposals & Decisions
  proposals: ActionProposal[];
  decisions: Record<string, SubmittedTeamDecision>; // keyed by partId
  
  // Chat / Discussion Log
  discussionLog: {
    id: string;
    timestamp: number;
    participantName: string;
    roleTitle: string;
    teamId: TeamId;
    message: string;
    isSystemNotice?: boolean;
  }[];
  
  // Evaluator Scores
  evaluation?: EvaluatorScore;

  // Automatic inject flow (optional so older sessions still load)
  secondsPerScenarioHour?: number; // speed dial: real seconds per scenario hour
  scenarioMinutes?: number; // story time since Monday 06:00, at the last server tick
  scenarioAnchorMs?: number | null; // server time of that tick while the clock runs (for smooth client display)
  injectStatus?: Record<string, InjectRuntimeState>; // keyed by MSEL entry id
}

export interface InjectResponse {
  teamId: TeamId;
  participantName: string;
  roleTitle: string;
  text: string;
  atScenarioMinute: number;
  at: number;
}

export interface InjectRuntimeState {
  state: 'waiting' | 'sent' | 'done';
  sentAtScenarioMinute?: number;
  doneAtScenarioMinute?: number;
  sentBy?: 'auto' | 'range_master';
  responses: InjectResponse[];
}

export const EXERCISE_TEAMS: Record<TeamId, TeamDefinition> = {
  tech: {
    id: 'tech',
    name: 'Technical (IT/OT) Command Center',
    subtitle: 'Enterprise IT, identity, IT/OT boundary and restore',
    color: '#2563EB',
    tailwindColor: 'blue',
    iconName: 'Crown',
    focus: 'Containment of enterprise IT, IT/OT separation, out-of-band communications, clean restore.',
    tierId: 2,
    roles: [
      {
        id: 'role_itot_lead', teamId: 'tech', title: 'IT/OT Lead', callsign: 'TECH-1', seniority: 'Lead', decisionAuthority: 'Primary Decision Maker',
        authorityScope: 'Owns technical recommendations to the Crisis CC: IT/OT separation, communications fallback and restore plans.',
        responsibilities: ['Run the Technical command center and its decision log.', 'Give the Crisis CC clear recommendations with confidence levels.', 'Approve isolation, separation and restore steps.'],
        keyActions: ['Recommend IT/OT separation', 'Announce PACE channel switch', 'Approve clean-room restore'],
        requiredForSession: true,
      },
      {
        id: 'role_infra_identity', teamId: 'tech', title: 'Infrastructure & Identity Engineer', callsign: 'TECH-2', seniority: 'Analyst', decisionAuthority: 'Advisory & Proposer',
        authorityScope: 'Domain controllers, email, SSO and servers.',
        responsibilities: ['Isolate infected servers without wiping evidence.', 'Plan a clean identity rebuild.'],
        keyActions: ['Isolate servers', 'Rebuild identity'],
        requiredForSession: true,
      },
      {
        id: 'role_ot_network', teamId: 'tech', title: 'OT Network Engineer', callsign: 'TECH-3', seniority: 'Analyst', decisionAuthority: 'Advisory & Proposer',
        authorityScope: 'IT/OT DMZ, historian and links to field sites.',
        responsibilities: ['Execute the IT/OT separation.', 'Explain to Operations what visibility is lost.'],
        keyActions: ['Sever DMZ paths', 'Brief Operations'],
        requiredForSession: false,
      },
      {
        id: 'role_backup_recovery', teamId: 'tech', title: 'Backup & Recovery Lead', callsign: 'TECH-4', seniority: 'Operations', decisionAuthority: 'Scribe & Observer',
        authorityScope: 'Immutable backups, restore estimates and the TECH decision log.',
        responsibilities: ['Protect remaining backups.', 'Give restore time ranges.', 'Keep the decision log.'],
        keyActions: ['Take backups offline', 'Estimate restore time'],
        requiredForSession: false,
      },
    ],
  },
  security: {
    id: 'security',
    name: 'Security Command Center',
    subtitle: 'Detection, scope, forensics and OT integrity',
    color: '#06B6D4',
    tailwindColor: 'cyan',
    iconName: 'Shield',
    focus: 'Detect and scope the intrusion, preserve evidence, judge OT integrity, brief the Crisis CC.',
    tierId: 3,
    roles: [
      {
        id: 'role_soc_lead', teamId: 'security', title: 'SOC Lead', callsign: 'SEC-1', seniority: 'Lead', decisionAuthority: 'Primary Decision Maker',
        authorityScope: 'Owns detection, scope and confidence statements to the Crisis CC.',
        responsibilities: ['Run the Security command center and its decision log.', 'Brief the Crisis CC with confidence levels.', 'Decide on account disabling and evidence handling.'],
        keyActions: ['Disable compromised accounts', 'Brief Crisis CC', 'Approve restart security sign-off'],
        requiredForSession: true,
      },
      {
        id: 'role_soc_analyst', teamId: 'security', title: 'SOC Analyst', callsign: 'SEC-2', seniority: 'Analyst', decisionAuthority: 'Advisory & Proposer',
        authorityScope: 'Alerts, EDR and identity signals.',
        responsibilities: ['Triage alerts and scope affected hosts.', 'Hand off findings to TECH.'],
        keyActions: ['Scope hosts', 'Hand off to TECH'],
        requiredForSession: true,
      },
      {
        id: 'role_forensics_intel', teamId: 'security', title: 'Forensics & Threat Intel Analyst', callsign: 'SEC-3', seniority: 'Analyst', decisionAuthority: 'Advisory & Proposer',
        authorityScope: 'Evidence, data theft analysis and threat actor tracking.',
        responsibilities: ['Preserve evidence for law enforcement.', 'Assess what data was stolen.'],
        keyActions: ['Preserve evidence', 'Assess exfiltration'],
        requiredForSession: false,
      },
      {
        id: 'role_sec_scribe', teamId: 'security', title: 'Security Scribe', callsign: 'SEC-4', seniority: 'Operations', decisionAuthority: 'Scribe & Observer',
        authorityScope: 'Keeps the SEC decision log and hand-off times.',
        responsibilities: ['Record decisions, owners and revisit conditions.'],
        keyActions: ['Log decisions'],
        requiredForSession: false,
      },
    ],
  },
};

/** Command centers played by AI bots in the MVP (Crisis, Operations, Finance & Legal, Commercial & Comms, Government & Regulatory). */
export const AI_BOT_COMMAND_CENTERS = [
  { id: 'CRISIS', name: 'Crisis CC', focus: 'Executive decisions: operate, reduce or shut in; ransom stance' },
  { id: 'OPS', name: 'Pipeline Operations', focus: 'Control room, SCADA, pump stations' },
  { id: 'FIN', name: 'Finance & Legal', focus: 'Insurer, FBI coordination, sanctions, lenders' },
  { id: 'MKT', name: 'Commercial & Comms', focus: 'Shippers, media, public statements' },
  { id: 'BUS', name: 'Government & Regulatory', focus: 'TSA, CISA, DOE, states' },
];

export const ACHIEVEMENTS = [
  {
    id: 'ach_evidence_first',
    title: 'Chain of Custody Preserved',
    category: 'Forensic Excellence',
    description: 'Prioritized live memory capture and forensic disk duplication before severing critical nodes.',
    icon: 'FileCheck',
  },
  {
    id: 'ach_containment_speed',
    title: 'Decisive Containment',
    category: 'Incident Response',
    description: 'Isolated the FinCorp API gateway and revoked compromised tokens before ransomware lateral spread.',
    icon: 'ShieldCheck',
  },
  {
    id: 'ach_regulatory_punctuality',
    title: '72-Hour Compliance',
    category: 'Governance & Legal',
    description: 'Submitted preliminary NYDFS 500 notification within statutory deadlines with privileged counsel review.',
    icon: 'Scale',
  },
  {
    id: 'ach_truth_in_crisis',
    title: 'Radical Transparency',
    category: 'Public Trust',
    description: 'Refused vague reassurance scripts; issued clear, actionable customer guidance with branch contingency caps.',
    icon: 'Megaphone',
  },
  {
    id: 'ach_clean_restore',
    title: 'Immutable Resurrection',
    category: 'Business Continuity',
    description: 'Validated air-gapped snapshots in an isolated cleanroom, avoiding catastrophic reinfection.',
    icon: 'DatabaseZap',
  },
];

/** Most seats a command center can have, and the fewest it can be cut to. */
export const MAX_SEATS_PER_TEAM = 8;
export const MIN_SEATS_PER_TEAM = 1;

type SeatSetup = Pick<TabletopSessionState, 'botRoleIds' | 'extraRoles' | 'removedRoleIds'>;

/** The seats a command center has in this session: built-in seats not removed, plus seats the Range Master added. */
export function getSessionRoles(session: SeatSetup | null | undefined, teamId: TeamId): HumanRoleDefinition[] {
  const removed = new Set(session?.removedRoleIds || []);
  const base = EXERCISE_TEAMS[teamId].roles.filter((r) => !removed.has(r.id));
  const extra = (session?.extraRoles || []).filter((r) => r.teamId === teamId);
  return [...base, ...extra];
}

/** Finds a seat by id across both command centers, including added seats. */
export function findSessionRole(session: SeatSetup | null | undefined, roleId: string): HumanRoleDefinition | null {
  for (const teamId of Object.keys(EXERCISE_TEAMS) as TeamId[]) {
    const found = getSessionRoles(session, teamId).find((r) => r.id === roleId);
    if (found) return found;
  }
  return null;
}

export function isBotRole(session: SeatSetup | null | undefined, roleId: string): boolean {
  return (session?.botRoleIds || []).includes(roleId);
}
