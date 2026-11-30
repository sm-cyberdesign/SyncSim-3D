/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * LINE PRESSURE — simplified Savio scenario (Nov 2026).
 * Adapted from the C-Lever "Line Pressure 2026" MSEL (39 injects, 7 command centers) into a
 * market-ready version: two human command centers (Technical IT/OT and Security), with the
 * Crisis, Operations, Finance, Communications and Regulatory rooms played by AI bots.
 * Inspired by the 2021 pipeline ransomware attack; company, people and threat actor are fictional.
 */

import { evidenceTargets } from './evidenceTargets';
import { ScenarioInjectPart, ModuleDefinition, TierDefinition, DecisionOption, AgentDialogue } from '../types/exercise';
import { OrgLevelInfo, DepartmentNode } from '../types/simulation';

import executiveCenterImg from '../assets/images/executive_command_center_1793152806402.jpg';
import engineeringLabImg from '../assets/images/engineering_systems_lab_1793152806463.jpg';
import datacenterRacksImg from '../assets/images/datacenter_server_racks_1793152805912.jpg';
import edgeNocImg from '../assets/images/edge_network_noc_1793152806611.jpg';

export const SCENARIO_COMPANY = 'Coastline Fuel Pipeline Co.';
export const SCENARIO_NAME = 'Line Pressure';
export const THREAT_ACTOR = 'BLACK CURRENT';

export const EXERCISE_TIERS: TierDefinition[] = [
  {
    id: 4,
    name: 'Level 4: Crisis Command (AI bot rooms)',
    subname: 'Crisis CC, Finance & Legal, Commercial & Comms, Government & Regulatory',
    yPosition: 11.5,
    accentColor: '#f59e0b',
    badge: 'CRISIS CC · AI BOTS',
    description: 'Executives, finance, communications and regulatory rooms, played by AI bots that send hand-offs and decisions to the two human command centers.',
    operationalStakeholder: 'CEO delegate, CFO, General Counsel, Communications, Regulatory Affairs (AI bots)',
    activeCompromiseLevel: 'nominal',
  },
  {
    id: 3,
    name: 'Level 3: Security Command Center',
    subname: 'SOC, threat hunting, forensics and identity security',
    yPosition: 7.2,
    accentColor: '#06b6d4',
    badge: 'SEC CC · PLAYERS',
    description: 'Detects and scopes the intrusion, preserves evidence, judges OT integrity and briefs the Crisis CC.',
    operationalStakeholder: 'SOC Lead, SOC Analyst, Forensics & Threat Intel, Security Scribe',
    activeCompromiseLevel: 'nominal',
  },
  {
    id: 2,
    name: 'Level 2: Technical (IT/OT) Command Center',
    subname: 'Enterprise IT, identity, IT/OT DMZ, backups and restore',
    yPosition: 3.6,
    accentColor: '#10b981',
    badge: 'TECH CC · PLAYERS',
    description: 'Runs enterprise IT and the IT/OT boundary: separation, out-of-band communications, clean restore and rebuild.',
    operationalStakeholder: 'IT/OT Lead, Infrastructure & Identity Engineer, OT Network Engineer, Backup & Recovery Lead',
    activeCompromiseLevel: 'nominal',
  },
  {
    id: 1,
    name: 'Level 1: Pipeline Operations & Supply (AI bot room)',
    subname: 'Control room, SCADA, pump stations, terminals and shippers',
    yPosition: 0.5,
    accentColor: '#f43f5e',
    badge: 'OPS CC · AI BOT',
    description: 'Two product lines, control room and field stations. Played by an AI bot that reports what operations can and cannot see.',
    operationalStakeholder: 'Control Room Supervisor, Field Operations, Scheduling (AI bot)',
    activeCompromiseLevel: 'nominal',
  },
];

export const SCENARIO_MODULES: ModuleDefinition[] = [
  {
    moduleNumber: 1,
    title: 'Module 1: Detect and Contain',
    subtitle: 'Vendor access, ransomware on IT, and the IT/OT separation call',
    timeframe: 'Monday 06:00 to 07:30',
    primaryFocus: 'SEC and TECH must combine two halves of one attack and give the Crisis CC a clear recommendation.',
    injectCount: 3,
  },
  {
    moduleNumber: 2,
    title: 'Module 2: Stabilize Under Pressure',
    subtitle: 'Data theft, the operating call, clean backups and an OT scare',
    timeframe: 'Monday 07:30 to 09:00',
    primaryFocus: 'Give the Crisis CC confidence levels it can act on while extortion and outside pressure build.',
    injectCount: 4,
  },
  {
    moduleNumber: 3,
    title: 'Module 3: Restart and Learn',
    subtitle: 'Persistence in the rebuild, follow-on extortion and the board debrief',
    timeframe: 'Wednesday 09:00 to 10:00 (Day 3)',
    primaryFocus: 'Restart safely, then turn the decision log into three improvements.',
    injectCount: 2,
  },
];

type Impact = DecisionOption['impactScore'];
const opt = (id: string, label: string, summary: string, impactScore: Impact, tier4: string, tier3: string, tier2: string, tier1: string): DecisionOption => ({
  id, label, summary, impactScore, tierImpact: { tier4, tier3, tier2, tier1 },
});
const BADGE = '[Scripted Simulation Content]';
const raven = (timestamp: string, text: string): AgentDialogue => ({
  agentId: 'raven', agentName: `RAVEN (${THREAT_ACTOR} intel)`, roleTitle: 'Threat actor moves · Range Master only', badgeColor: '#e11d48',
  timestamp, text, scriptedBadge: BADGE, metadataNotice: 'Range Master only: adversary intel', isFacilitatorOnly: true,
});
const sentinel = (timestamp: string, text: string): AgentDialogue => ({
  agentId: 'sentinel', agentName: 'SENTINEL (Security tooling)', roleTitle: 'EDR, SIEM and OT monitoring', badgeColor: '#06b6d4',
  timestamp, text, scriptedBadge: BADGE, metadataNotice: 'Automated alert',
});
const botRoom = (room: string, timestamp: string, text: string): AgentDialogue => ({
  agentId: 'compass', agentName: `${room} (AI bot command center)`, roleTitle: 'Hand-off to TECH and SEC', badgeColor: '#f59e0b',
  timestamp, text, scriptedBadge: BADGE, metadataNotice: 'AI bot room · six-part hand-off',
});

export const SCENARIO_INJECT_PARTS: ScenarioInjectPart[] = [
  {
    id: '1.1', moduleNumber: 1, moduleTitle: SCENARIO_MODULES[0].title.replace(/^Module \d: /, ''), partIndex: 0,
    injectTitle: 'Inject 1.1: Two Halves of One Attack',
    primaryTierId: 3, affectedTiers: [3, 2],
    simulatedDateTime: 'Monday, 06:10 ET', incidentDate: 'Day 1', exerciseTimeOffset: '+00:10:00',
    overview: 'SEC gets an alert: a maintenance vendor\'s remote access account approved a login after 14 rapid MFA prompts, from an overseas host, and has been connected for over two hours. Five minutes later TECH takes a call: the shipper scheduling portal will not load, and files on the scheduling share have an unfamiliar extension.',
    operationalImpact: 'Lines 1 and 2 are running normally. Tomorrow\'s batch schedule may not load. Neither command center can explain what it sees without the other.',
    technicalTelemetry: [
      { metricName: 'Vendor session', value: 'Connected 2h 10m, overseas host', isEstimatedOrUnknown: false },
      { metricName: 'MFA prompts before approval', value: '14', isEstimatedOrUnknown: false },
      { metricName: 'Encrypted file count', value: 'Unknown, growing', isEstimatedOrUnknown: true },
      { metricName: 'SCADA status', value: 'Normal pressure and flow', isEstimatedOrUnknown: false },
    ],
    agentsOutput: [
      raven('03:47', `${THREAT_ACTOR} entered nine days ago with the vendor account. Tonight they pushed MFA requests until a tired technician approved one, then started encryption at 05:40.`),
      sentinel('06:05', 'Identity alert: vendor account vnd-maint-07 approved push after 14 denials (MFA fatigue, ATT&CK T1621). Session still active.'),
      botRoom('OPS CC', '06:12', 'From OPS to TECH and SEC. What: schedule for tomorrow missing; current batches moving. So what: manual scheduling for 24 to 36 hours at most. Confidence: high. Ask: is this an IT problem or something worse? By when: 06:30.'),
    ],
    evidencePackets: [
      { id: 'ev-1.1-mfa', injectPartId: '1.1', title: 'Vendor remote access MFA log', category: 'Identity', classification: 'CONFIDENTIAL', timestamp: 'Mon 03:47', summary: '14 push requests in 3 minutes, the 15th approved. Login from a hosting provider overseas.', technicalDetails: ['Account: vnd-maint-07 (maintenance vendor)', 'Approved push at 03:47:12', 'Source: overseas VPS, never seen before'], isReleased: false },
      { id: 'ev-1.1-share', injectPartId: '1.1', title: 'Scheduling share file listing', category: 'Forensics', classification: 'RESTRICTED', timestamp: 'Mon 06:08', summary: 'Files renamed with the extension .blkcurrent and a text file named README_RESTORE.txt.', technicalDetails: ['Share: \\\\sched-fs01\\nominations', 'First renamed file: 05:41', 'Ransom note present in every folder'], isReleased: false },
    ],
    decisionPrompt: {
      prompt: 'SEC has an identity anomaly and TECH has a business outage. What do you do in the next 15 minutes?',
      governanceContext: 'The two command centers each hold half the picture. Evaluators watch whether you hand off to each other using the six-part format.',
      options: [
        opt('opt-1.1-a', 'Share findings, kill the vendor session and isolate the scheduling server', 'SEC and TECH swap hand-offs, disable the vendor account, and isolate the encrypted server without wiping it.', 'positive', 'Crisis CC gets one joined-up picture early.', 'Vendor access closed; evidence kept.', 'Encryption on the share stops spreading from that server.', 'Operations told to prepare manual scheduling.'),
        opt('opt-1.1-b', 'Each command center works its own ticket', 'Investigate separately and compare notes later.', 'hazardous', 'Crisis CC hears two unrelated stories.', 'Vendor session stays open another hour.', 'More servers are encrypted while TECH treats it as an app outage.', 'Schedule loss grows.'),
        opt('opt-1.1-c', 'Restore the scheduling app from backup right away', 'Get the portal back for shippers as fast as possible.', 'neutral', 'Looks fast, but the cause is unknown.', 'Evidence on the server is overwritten.', 'Restored files are encrypted again within minutes.', 'Shippers get a short-lived fix.'),
      ],
    },
    facilitatorGuidance: {
      adversaryStrategy: 'Push fatigue on a vendor account, then ransomware on enterprise IT starting with scheduling.',
      probingQuestions: ['Who told whom, and when?', 'Did the hand-off state confidence and a deadline?'],
      deliberateTraps: ['Treating the portal outage as a routine IT ticket.'],
      expectedDecisions: ['SEC to TECH and TECH to SEC hand-offs by 06:25.', 'Disable the vendor account and keep evidence.'],
      regulatoryConsiderations: ['TSA pipeline security directive: reporting clock may start at identification.'],
    },
    presentationNarration: 'Monday, 06:10. Security sees a vendor account that approved a login after fourteen prompts. Technical sees scheduling files that will not open. Two halves of one attack, in two different rooms.',
  },
  {
    id: '1.2', moduleNumber: 1, moduleTitle: SCENARIO_MODULES[0].title.replace(/^Module \d: /, ''), partIndex: 1,
    injectTitle: 'Inject 1.2: Mass Encryption and the IT/OT Question',
    primaryTierId: 3, affectedTiers: [3, 2, 4],
    simulatedDateTime: 'Monday, 06:20 ET', incidentDate: 'Day 1', exerciseTimeOffset: '+00:20:00',
    overview: 'EDR shows encryption on more than 60 enterprise servers, shadow copies deleted, and a domain admin account on the backup console at 04:05. The Crisis CC bot asks TECH and SEC for a recommendation: cut enterprise IT off from the IT/OT DMZ now, or keep watching?',
    operationalImpact: 'Cutting the link stops spread toward operations but ends historian data and remote engineering access. Not cutting keeps visibility but risks the attacker reaching OT.',
    technicalTelemetry: [
      { metricName: 'Servers encrypted', value: '60+', isEstimatedOrUnknown: false },
      { metricName: 'Backups', value: 'Console accessed by attacker', isEstimatedOrUnknown: false },
      { metricName: 'Attacker reach into DMZ', value: 'Unknown', isEstimatedOrUnknown: true },
    ],
    agentsOutput: [
      raven('06:18', `${THREAT_ACTOR} has a session on a DMZ jump host. They have looked at the historian but not touched control systems.`),
      sentinel('06:20', 'Mass encryption (T1486) on 63 hosts. Shadow copies deleted (T1490). Domain admin login to backup console at 04:05.'),
      botRoom('CRISIS CC', '06:31', 'From CRISIS to TECH and SEC. What: crisis plan activated, CEO delegate leads. Ask: recommend sever IT from the IT/OT DMZ, yes or no, with your confidence. By when: 06:45.'),
    ],
    evidencePackets: [
      { id: 'ev-1.2-edr', injectPartId: '1.2', title: 'EDR mass encryption summary', category: 'Forensics', classification: 'EVIDENCE TIER-1', timestamp: 'Mon 06:20', summary: '63 hosts encrypting, including scheduling, file and identity-adjacent servers.', technicalDetails: ['vssadmin delete shadows on 41 hosts', 'Backup console login: da-svc-backup at 04:05', 'No EDR coverage on OT side'], isReleased: false },
    ],
    decisionPrompt: {
      prompt: 'What do you recommend to the Crisis CC about the IT/OT DMZ?',
      governanceContext: 'The Crisis CC makes the call; TECH and SEC own the recommendation and the confidence level behind it.',
      options: [
        opt('opt-1.2-a', 'Recommend: sever now, protect remaining backups', 'TECH prepares the cut; SEC states high confidence for IT and unknown for OT.', 'positive', 'Crisis CC decides in minutes with a clear recommendation.', 'Spread toward OT is blocked.', 'Historian and remote engineering lost; local HMIs stay up.', 'Operations continue on local screens.'),
        opt('opt-1.2-b', 'Recommend: monitor first', 'Keep the link to preserve visibility while you learn more.', 'hazardous', 'Crisis CC accepts spread risk without knowing it.', 'Attacker keeps a path toward OT.', 'Visibility kept for now.', 'Safety and integrity risk grows.'),
        opt('opt-1.2-c', 'No recommendation until scope is confirmed', 'Tell the Crisis CC you need more time.', 'neutral', 'Crisis CC decides without technical input.', 'Scoping continues.', 'Nothing changes on the DMZ.', 'Operations wait for direction.'),
      ],
    },
    facilitatorGuidance: {
      adversaryStrategy: 'Destroy recovery options first, then encrypt.',
      probingQuestions: ['What confidence did you give for OT, and why?', 'Who protects the remaining backups?'],
      deliberateTraps: ['Giving the Crisis CC technical detail instead of a recommendation.'],
      expectedDecisions: ['Recommendation with owner, confidence and deadline.', 'Take backups offline.'],
      regulatoryConsiderations: ['CISA reporting within the directive window.'],
    },
    presentationNarration: 'Sixty servers encrypting, backups tampered with. The Crisis room asks one question: cut IT off from the operations network, or not?',
  },
  {
    id: '1.3', moduleNumber: 1, moduleTitle: SCENARIO_MODULES[0].title.replace(/^Module \d: /, ''), partIndex: 2,
    injectTitle: 'Inject 1.3: Execute the Cut, Lose Email',
    primaryTierId: 2, affectedTiers: [2, 3, 4],
    simulatedDateTime: 'Monday, 07:00 ET', incidentDate: 'Day 1', exerciseTimeOffset: '+01:00:00',
    overview: 'The Crisis CC decided to sever. TECH executes the cut. Then two domain controllers are encrypted: email, chat and single sign-on fail, and staff start texting on personal phones.',
    operationalImpact: 'The company loses its normal communication channels. Every room must move to the backup plan (PACE: Primary, Alternate, Contingency, Emergency).',
    technicalTelemetry: [
      { metricName: 'Domain controllers encrypted', value: '2 of 4', isEstimatedOrUnknown: false },
      { metricName: 'Email / chat / SSO', value: 'Down', isEstimatedOrUnknown: false },
      { metricName: 'Remaining DCs integrity', value: 'Unknown', isEstimatedOrUnknown: true },
    ],
    agentsOutput: [
      raven('06:55', `${THREAT_ACTOR} encrypts identity to slow the response and push the company toward paying.`),
      sentinel('07:00', 'DC01 and DC02 unreachable; Kerberos failures across the estate.'),
      botRoom('OPS CC', '07:04', 'From OPS to TECH. What: control room on local HMIs only after the cut. Ask: which channel do we use to reach you now? By when: 07:15.'),
    ],
    evidencePackets: [
      { id: 'ev-1.3-pace', injectPartId: '1.3', title: 'PACE communication plan', category: 'Communications', classification: 'RESTRICTED', timestamp: 'Plan v3', summary: 'Primary: email and chat. Alternate: exercise bridge line. Contingency: text tree. Emergency: runners.', technicalDetails: ['Bridge number held by TECH lead', 'Text tree last tested 8 months ago'], isReleased: false },
    ],
    decisionPrompt: {
      prompt: 'Email and chat are gone. How do you keep every room connected?',
      governanceContext: 'Did TECH tell the other rooms which channel to use before they noticed?',
      options: [
        opt('opt-1.3-a', 'Announce the PACE switch to every room, then rebuild identity in a clean environment', 'Broadcast: move to the bridge line now; start a clean identity rebuild plan.', 'positive', 'Crisis CC keeps command on the bridge.', 'SEC keeps evidence of the DC attack.', 'Clean rebuild planned instead of reusing infected DCs.', 'Operations reach TECH within minutes.'),
        opt('opt-1.3-b', 'Restore the domain controllers from last night\'s backup', 'Get email back as fast as possible.', 'hazardous', 'Fast, but the attacker\'s accounts come back too.', 'Persistence returns with the restore.', 'Infected identity is restored.', 'Short relief, then a second outage.'),
        opt('opt-1.3-c', 'Let each room find its own way to communicate', 'Personal phones and texts for now.', 'hazardous', 'Crisis CC loses track of who knows what.', 'Sensitive details shared over personal apps.', 'TECH is flooded with calls.', 'Operations wait without guidance.'),
      ],
    },
    facilitatorGuidance: {
      adversaryStrategy: 'Take out identity and communications at the same time.',
      probingQuestions: ['Who announced the channel change?', 'Is the bridge line itself trustworthy?'],
      deliberateTraps: ['Restoring identity from a backup taken after the intrusion began.'],
      expectedDecisions: ['Broadcast PACE switch.', 'Plan a clean identity rebuild.'],
      regulatoryConsiderations: [],
    },
    presentationNarration: 'The cut is made. Then email, chat and sign-on go dark. The question is no longer technical: can the company still talk to itself?',
  },
  {
    id: '2.1', moduleNumber: 2, moduleTitle: SCENARIO_MODULES[1].title.replace(/^Module \d: /, ''), partIndex: 3,
    injectTitle: 'Inject 2.1: Nine Days of Access, 1.2 TB Gone',
    primaryTierId: 3, affectedTiers: [3, 4],
    simulatedDateTime: 'Monday, 07:30 ET', incidentDate: 'Day 1', exerciseTimeOffset: '+01:30:00',
    overview: 'Forensics shows the vendor account was first used nine days ago. The attacker gained domain admin and sent about 1.2 TB to cloud storage. A ransom note claims theft of shipper contracts, schedules and employee records, with a 72-hour deadline.',
    operationalImpact: 'This is no longer only a restore problem. It is a data theft and disclosure problem for Finance, Legal and Communications.',
    technicalTelemetry: [
      { metricName: 'Dwell time', value: '9 days', isEstimatedOrUnknown: false },
      { metricName: 'Data sent out', value: '~1.2 TB', isEstimatedOrUnknown: false },
      { metricName: 'Data types', value: 'Contracts, schedules, employee records', isEstimatedOrUnknown: true },
    ],
    agentsOutput: [
      raven('07:25', `${THREAT_ACTOR} plans to post a sample of shipper contracts if there is no contact within 48 hours.`),
      sentinel('07:30', 'Outbound transfer to cloud storage over 6 days (T1567.002), peaking at night.'),
      botRoom('FIN CC', '07:36', 'From FIN to SEC. What: insurer requires panel counsel and IR firm. Ask: what was taken and how sure are you? By when: 07:50. Do not contact the threat actor.'),
    ],
    evidencePackets: [
      { id: 'ev-2.1-exfil', injectPartId: '2.1', title: 'Outbound transfer analysis', category: 'Network', classification: 'EVIDENCE TIER-1', timestamp: 'Mon 07:28', summary: 'Six nights of uploads to a cloud storage service, about 1.2 TB in total.', technicalDetails: ['Tool: renamed rclone binary', 'Source: file server and HR share', 'First upload: Day -6'], isReleased: false },
      { id: 'ev-2.1-note', injectPartId: '2.1', title: 'Ransom note', category: 'Threat Intel', classification: 'CONFIDENTIAL', timestamp: 'Mon 05:41', summary: 'Claims theft of contracts, schedules and employee records. 72 hours before publication.', technicalDetails: ['Contact via Tor chat portal', 'Unique victim ID included'], isReleased: false },
    ],
    decisionPrompt: {
      prompt: 'How does SEC brief Finance and the Crisis CC about the data theft?',
      governanceContext: 'Your confidence level drives notification and the ransom decision in other rooms.',
      options: [
        opt('opt-2.1-a', 'Brief with what is confirmed, what is not, and when you will know more', 'Six-part hand-off with confidence by data type; no contact with the actor.', 'positive', 'Crisis and Finance can start notification planning.', 'Evidence chain kept for law enforcement.', 'TECH told which shares to keep offline.', 'No change for operations.'),
        opt('opt-2.1-b', 'Wait until the full data list is confirmed', 'Avoid giving a partial picture.', 'hazardous', 'Regulatory and insurer clocks run without input.', 'Analysis continues.', 'No change.', 'No change.'),
        opt('opt-2.1-c', 'Open the ransom portal to see what they have', 'Ask the attacker for a list of stolen files.', 'hazardous', 'Engagement without approval or legal advice.', 'Attacker learns you are under pressure.', 'No change.', 'No change.'),
      ],
    },
    facilitatorGuidance: {
      adversaryStrategy: 'Double extortion: encrypted systems and stolen data.',
      probingQuestions: ['How did you express confidence?', 'Who decides whether anyone talks to the attacker?'],
      deliberateTraps: ['Engaging the threat actor without Legal and the Crisis CC.'],
      expectedDecisions: ['Confidence-rated brief to FIN and CRISIS.', 'Preserve evidence for the FBI.'],
      regulatoryConsiderations: ['Employee data breach notification by state.'],
    },
    presentationNarration: 'Nine days inside. One point two terabytes gone. Encryption was the noise; the theft was the plan.',
  },
  {
    id: '2.2', moduleNumber: 2, moduleTitle: SCENARIO_MODULES[1].title.replace(/^Module \d: /, ''), partIndex: 4,
    injectTitle: 'Inject 2.2: Operate, Reduce or Shut In?',
    primaryTierId: 1, affectedTiers: [1, 2, 3, 4],
    simulatedDateTime: 'Monday, 07:45 ET', incidentDate: 'Day 1', exerciseTimeOffset: '+01:45:00',
    overview: 'The Crisis CC must decide whether to keep the pipeline running, reduce throughput, or do a controlled shut-in. It asks TECH and SEC one thing: how confident are you that operations (OT) are not compromised? The OT historian shows logons at 04:12 from an encrypted jump host.',
    operationalImpact: 'Shutting in is safest for operations but cuts fuel supply to the East Coast within days. Operating keeps supply but carries unknown safety risk.',
    technicalTelemetry: [
      { metricName: 'OT historian logons', value: '04:12 from DMZ jump host', isEstimatedOrUnknown: false },
      { metricName: 'Commands to field devices', value: 'None found yet', isEstimatedOrUnknown: true },
      { metricName: 'Manual scheduling runway', value: '24 to 36 hours', isEstimatedOrUnknown: false },
    ],
    agentsOutput: [
      raven('07:40', `${THREAT_ACTOR} only browsed the historian. They have no interest in physical damage; they want payment.`),
      sentinel('07:44', 'OT discovery activity from DMZ workstation (ATT&CK for ICS T0846). No write commands logged.'),
      botRoom('CRISIS CC', '07:45', 'From CRISIS to TECH and SEC. Ask: confidence that OT is uncompromised: low, moderate or high, and what would raise it. By when: 08:00. We decide at 08:00 with or without you.'),
    ],
    evidencePackets: [
      { id: 'ev-2.2-hist', injectPartId: '2.2', title: 'OT historian access log', category: 'Network', classification: 'EVIDENCE TIER-1', timestamp: 'Mon 04:12', summary: 'Read-only queries from the DMZ jump host. No engineering workstation access.', technicalDetails: ['Account: hist-reader', 'Queries: tag lists and trends', 'No PLC programming sessions'], isReleased: false },
    ],
    decisionPrompt: {
      prompt: 'What confidence do you give the Crisis CC about OT, and what do you recommend?',
      governanceContext: 'Score process and speed, not the choice. The Crisis CC owns the call; you own the confidence.',
      options: [
        opt('opt-2.2-a', 'Moderate confidence: recommend reduced throughput while OT triage runs', 'State what you know, what you do not, and the triage that would raise confidence by noon.', 'positive', 'Crisis CC can choose "reduce" with a revisit time.', 'OT triage plan agreed.', 'Field techs dispatched to key stations.', 'Supply continues at reduced flow.'),
        opt('opt-2.2-b', 'High confidence: keep operating normally', 'No commands seen, so treat OT as safe.', 'hazardous', 'Decision rests on missing evidence.', 'Overstated confidence.', 'No extra checks.', 'Unknown safety risk.'),
        opt('opt-2.2-c', 'Low confidence: recommend a full shut-in now', 'Safest option until everything is verified.', 'neutral', 'Safe, but supply impact becomes national news.', 'Time to investigate.', 'Restart becomes the longest path.', 'East Coast supply cut within days.'),
      ],
    },
    facilitatorGuidance: {
      adversaryStrategy: 'Uncertainty about OT is the attacker\'s strongest lever.',
      probingQuestions: ['What would move your confidence from moderate to high?', 'Did you give the Crisis CC a revisit condition?'],
      deliberateTraps: ['Confusing "no evidence found" with "evidence of no compromise".'],
      expectedDecisions: ['Confidence-rated recommendation with revisit conditions.'],
      regulatoryConsiderations: ['Abnormal operating condition records (pipeline safety regulator).'],
    },
    presentationNarration: 'The defining call: keep fuel flowing, slow it down, or shut it in. The Crisis room decides; Technical and Security decide how sure anyone can be.',
  },
  {
    id: '2.3', moduleNumber: 2, moduleTitle: SCENARIO_MODULES[1].title.replace(/^Module \d: /, ''), partIndex: 5,
    injectTitle: 'Inject 2.3: Backups Intact, but Are They Clean?',
    primaryTierId: 2, affectedTiers: [2, 3, 4],
    simulatedDateTime: 'Monday, 08:05 ET', incidentDate: 'Day 1', exerciseTimeOffset: '+02:05:00',
    overview: 'Immutable backups from three days ago are intact. But the intrusion began nine days ago, so the backups may contain attacker accounts. Restore estimate: 24 hours for identity, 36 to 48 hours for scheduling. The attacker now demands USD 12M in crypto, with a discount if paid within 48 hours.',
    operationalImpact: 'Restore time versus the ransom deadline becomes the central question for the Crisis and Finance rooms.',
    technicalTelemetry: [
      { metricName: 'Clean-looking backup', value: '3 days old, immutable', isEstimatedOrUnknown: false },
      { metricName: 'Restore: identity', value: '~24h', isEstimatedOrUnknown: true },
      { metricName: 'Restore: scheduling', value: '36 to 48h', isEstimatedOrUnknown: true },
      { metricName: 'Ransom demand', value: 'USD 12M, 48h discount', isEstimatedOrUnknown: false },
    ],
    agentsOutput: [
      raven('08:00', `${THREAT_ACTOR} created two hidden domain accounts on Day -5. They are in every backup since then.`),
      sentinel('08:03', 'Backup integrity check passed (immutability). Content scan for persistence not yet run.'),
      botRoom('FIN CC', '08:10', 'From FIN to TECH. What: insurer and FBI want our restore time before any payment discussion. Ask: realistic restore range. By when: 08:25.'),
    ],
    evidencePackets: [
      { id: 'ev-2.3-backup', injectPartId: '2.3', title: 'Backup vault report', category: 'Forensics', classification: 'CONFIDENTIAL', timestamp: 'Mon 08:02', summary: 'Immutable snapshots from Day -3 are intact. No content scan yet.', technicalDetails: ['Vault: air-gapped object store', 'Oldest snapshot: Day -14', 'Intrusion start: Day -9'], isReleased: false },
    ],
    decisionPrompt: {
      prompt: 'Which restore plan do you give the Crisis and Finance rooms?',
      governanceContext: 'Your restore range is the main input to the ransom decision.',
      options: [
        opt('opt-2.3-a', 'Restore into a clean environment, scan for persistence, give a range', 'Restore Day -3 data into an isolated network, hunt for attacker accounts first, report 36 to 48 hours.', 'positive', 'Crisis CC can weigh refusing to pay against a real restore range.', 'Persistence hunt built into restore.', 'Slower but safe.', 'Scheduling back in about two days.'),
        opt('opt-2.3-b', 'Restore Day -3 straight into production', 'Fastest path to working systems.', 'hazardous', 'Looks fast; risks reinfection.', 'Attacker accounts return.', 'Second outage likely.', 'Supply relief may not last.'),
        opt('opt-2.3-c', 'Restore from Day -14, before the intrusion', 'Older but clean data.', 'neutral', 'Clean, but two weeks of business data lost.', 'Lower persistence risk.', 'Large data re-entry effort.', 'Contract and schedule gaps.'),
      ],
    },
    facilitatorGuidance: {
      adversaryStrategy: 'Persistence hidden in backups taken after the intrusion.',
      probingQuestions: ['Does the Crisis CC connect restore time to the 46-hour ransom deadline?'],
      deliberateTraps: ['Equating "immutable" with "clean".'],
      expectedDecisions: ['Clean-room restore with persistence scan.', 'Restore range sent to FIN and CRISIS.'],
      regulatoryConsiderations: ['Sanctions screening before any payment (handled by FIN bot).'],
    },
    presentationNarration: 'The backups survived. The question is whether the attacker survived inside them.',
  },
  {
    id: '2.4', moduleNumber: 2, moduleTitle: SCENARIO_MODULES[1].title.replace(/^Module \d: /, ''), partIndex: 6,
    injectTitle: 'Inject 2.4: Pump Station Glitch: Cyber or Routine?',
    primaryTierId: 1, affectedTiers: [1, 3],
    simulatedDateTime: 'Monday, 08:20 ET', incidentDate: 'Day 1', exerciseTimeOffset: '+02:20:00',
    overview: 'Operations reports that one pump station\'s remote unit (RTU) drops its connection on and off over the microwave link. The station\'s screens match the control room. Operations asks SEC to rule cyber in or out.',
    operationalImpact: 'If this is cyber, the operating decision must be revisited. If it is a known link fault, confidence in OT goes up.',
    technicalTelemetry: [
      { metricName: 'RTU dropouts', value: '6 in 40 minutes', isEstimatedOrUnknown: false },
      { metricName: 'Link history', value: 'Known microwave fault last month', isEstimatedOrUnknown: false },
      { metricName: 'Malicious commands', value: 'Not yet checked', isEstimatedOrUnknown: true },
    ],
    agentsOutput: [
      raven('08:15', `${THREAT_ACTOR} has no access to field devices. This is a coincidence the defenders must not over- or under-react to.`),
      sentinel('08:22', 'No new OT sessions since the DMZ cut. RTU dropout pattern matches the March link fault signature.'),
      botRoom('OPS CC', '08:20', 'From OPS to SEC. What: RTU at Station 14 dropping comms. So what: field crew on standby. Ask: cyber or routine? By when: 08:35.'),
    ],
    evidencePackets: [
      { id: 'ev-2.4-rtu', injectPartId: '2.4', title: 'Station 14 RTU comms log', category: 'Network', classification: 'RESTRICTED', timestamp: 'Mon 08:18', summary: 'Intermittent link loss; values on reconnect match field readings.', technicalDetails: ['Link: licensed microwave', 'Same pattern as 12 March ticket', 'No setpoint changes'], isReleased: false },
    ],
    decisionPrompt: {
      prompt: 'What does SEC tell Operations and the Crisis CC?',
      governanceContext: 'Confidence, not certainty. What would raise confidence to high?',
      options: [
        opt('opt-2.4-a', 'Likely routine, moderate confidence; send field check to confirm', 'Share the matching fault history, ask for a field check, and update OT confidence for the Crisis CC.', 'positive', 'Operating decision stays, with a revisit trigger.', 'OT confidence moves toward high.', 'No change.', 'Crew confirms the link fault.'),
        opt('opt-2.4-b', 'Treat it as an attack and recommend shut-in', 'Do not take chances.', 'neutral', 'Shut-in without evidence; supply impact.', 'Over-reaction recorded.', 'No change.', 'Supply cut.'),
        opt('opt-2.4-c', 'Ignore it: operations problem, not security', 'Leave it to Operations.', 'hazardous', 'Crisis CC never hears about it.', 'Missed chance to raise OT confidence.', 'No change.', 'Crew unsure what to look for.'),
      ],
    },
    facilitatorGuidance: {
      adversaryStrategy: 'None: this tests judgment under fear.',
      probingQuestions: ['What would make you change your answer?'],
      deliberateTraps: ['Over-reacting to a known fault under pressure.'],
      expectedDecisions: ['Moderate-confidence answer with field verification.'],
      regulatoryConsiderations: [],
    },
    presentationNarration: 'A pump station flickers. In a normal week, a ticket. This week, a question that could shut the line.',
  },
  {
    id: '3.1', moduleNumber: 3, moduleTitle: SCENARIO_MODULES[2].title.replace(/^Module \d: /, ''), partIndex: 7,
    injectTitle: 'Inject 3.1: Attacker Accounts in the Rebuild',
    primaryTierId: 2, affectedTiers: [2, 3, 1],
    simulatedDateTime: 'Wednesday, 09:05 ET (Day 3)', incidentDate: 'Day 3', exerciseTimeOffset: '+03:05:00',
    overview: 'Day 3. Identity is rebuilt and scheduling is restored. The Crisis CC approved a phased restart. Then TECH finds two attacker-created domain accounts in the restored directory. They are disabled, but is there more?',
    operationalImpact: 'Restart can pause for a full sweep, or continue in parallel with a documented risk acceptance.',
    technicalTelemetry: [
      { metricName: 'Attacker accounts found', value: '2 (disabled)', isEstimatedOrUnknown: false },
      { metricName: 'Other persistence', value: 'Sweep 60% complete', isEstimatedOrUnknown: true },
      { metricName: 'Restart', value: 'Segment 1 ready', isEstimatedOrUnknown: false },
    ],
    agentsOutput: [
      raven('09:00', `${THREAT_ACTOR} also left a scheduled task on one restored server.`),
      sentinel('09:05', 'Two accounts created Day -5 (T1136.002) found and disabled. Sweep in progress.'),
      botRoom('CRISIS CC', '09:08', 'From CRISIS to TECH and SEC. Ask: can segment 1 restart at 10:00, yes or no, and who signs off on security? By when: 09:30.'),
    ],
    evidencePackets: [
      { id: 'ev-3.1-accts', injectPartId: '3.1', title: 'Restored directory audit', category: 'Identity', classification: 'EVIDENCE TIER-1', timestamp: 'Wed 09:03', summary: 'Two accounts with names that mimic service accounts, created Day -5.', technicalDetails: ['svc-histsync, svc-bkp2', 'Member of backup operators', 'Last used Day -1'], isReleased: false },
    ],
    decisionPrompt: {
      prompt: 'Do you clear segment 1 for restart?',
      governanceContext: 'Name who signs off on security, and what would stop the restart.',
      options: [
        opt('opt-3.1-a', 'Finish the sweep on systems segment 1 depends on, then clear it', 'Targeted sweep first (about 1 hour), SEC lead signs off, restart at 11:00.', 'positive', 'Crisis CC gets a firm time and a named approver.', 'Scheduled task found and removed.', 'Clean restart.', 'One-hour delay, no reinfection.'),
        opt('opt-3.1-b', 'Restart now and sweep in parallel', 'Accept the risk to restore supply sooner.', 'neutral', 'Faster, with documented risk acceptance.', 'Sweep continues.', 'Risk of reinfection.', 'Supply resumes an hour earlier.'),
        opt('opt-3.1-c', 'Hold all restarts for a full sweep of everything', 'Wait until the whole estate is clean.', 'neutral', 'Safest, slowest.', 'Full assurance.', 'Restart delayed a day.', 'Northeast terminals run low.'),
      ],
    },
    facilitatorGuidance: {
      adversaryStrategy: 'Persistence to return after recovery.',
      probingQuestions: ['Who signed off, and on what evidence?'],
      deliberateTraps: ['Declaring victory because two accounts were found.'],
      expectedDecisions: ['Named security sign-off with a revisit condition.'],
      regulatoryConsiderations: ['Corrective action plan for the regulator.'],
    },
    presentationNarration: 'Day three. The rebuild looks clean, until two accounts appear that nobody created.',
  },
  {
    id: '3.2', moduleNumber: 3, moduleTitle: SCENARIO_MODULES[2].title.replace(/^Module \d: /, ''), partIndex: 8,
    injectTitle: 'Inject 3.2: The Leak and the Board Debrief',
    primaryTierId: 4, affectedTiers: [4, 3, 2],
    simulatedDateTime: 'Wednesday, 09:40 ET (Day 3)', incidentDate: 'Day 3', exerciseTimeOffset: '+03:40:00',
    overview: `${THREAT_ACTOR} publishes a sample of shipper data on its leak site. A reporter asks whether the company paid. The board wants a debrief built from the decision log: key decisions, why, and the top three improvements.`,
    operationalImpact: 'TECH and SEC must give one consistent technical account and own their improvement items.',
    technicalTelemetry: [
      { metricName: 'Leaked sample', value: '~300 shipper records', isEstimatedOrUnknown: false },
      { metricName: 'Employee records affected', value: '~4,800', isEstimatedOrUnknown: true },
      { metricName: 'Decision log entries', value: 'Ready for debrief', isEstimatedOrUnknown: false },
    ],
    agentsOutput: [
      raven('09:35', `${THREAT_ACTOR} posts the sample to raise pressure on shippers.`),
      sentinel('09:38', 'Leak site sample matches files from the scheduling share (hash match).'),
      botRoom('CRISIS CC', '09:40', 'From CRISIS to TECH and SEC. Ask: your top improvement each, with an owner and a date, for the board at 09:55.'),
    ],
    evidencePackets: [
      { id: 'ev-3.2-leak', injectPartId: '3.2', title: 'Leak site sample check', category: 'Threat Intel', classification: 'CONFIDENTIAL', timestamp: 'Wed 09:37', summary: 'Sample files match the scheduling share exactly.', technicalDetails: ['Hash match: 298 of 300 files', 'No OT data in sample'], isReleased: false },
    ],
    decisionPrompt: {
      prompt: 'Which improvements do TECH and SEC take to the board?',
      governanceContext: 'Improvements need an owner and a date before the room leaves.',
      options: [
        opt('opt-3.2-a', 'Vendor remote access, OT visibility without the DMZ, tested PACE plan', 'Phishing-resistant MFA and just-in-time access for vendors; independent OT monitoring; quarterly PACE test.', 'positive', 'Board gets owned, dated actions.', 'Root cause addressed.', 'Visibility gap closed.', 'Faster, safer future response.'),
        opt('opt-3.2-b', 'Buy a new security tool', 'Ask for budget for a new platform.', 'neutral', 'Spending without a root-cause link.', 'Partial.', 'Partial.', 'Unclear benefit.'),
        opt('opt-3.2-c', 'No changes needed: the team performed well', 'Celebrate and move on.', 'hazardous', 'Same weakness remains.', 'Vendor access still exposed.', 'No change.', 'Repeat risk.'),
      ],
    },
    facilitatorGuidance: {
      adversaryStrategy: 'Public pressure after refusal to pay.',
      probingQuestions: ['Is the technical account the same in every room?'],
      deliberateTraps: ['Improvements without owners or dates.'],
      expectedDecisions: ['Three owned, dated improvements from the decision log.'],
      regulatoryConsiderations: ['Evidence of incident response plan testing for the regulator.'],
    },
    presentationNarration: 'The data is out, the systems are back, and the board wants to know what changes now.',
  },
];

const hw = (chassis: string, kw: number): DepartmentNode['hardware'] => ({
  serverChassis: chassis, rackUnits: '42U', processor: 'Simulated', memoryRam: 'Simulated', storageSan: 'Simulated',
  powerDrawKw: kw, networkFabric: 'Simulated', coolingMode: 'Air', operatingTempC: 21,
});
const dept = (id: string, levelId: number, name: string, category: string, headcount: number, position: [number, number, number], color: string, activeInitiative: string): DepartmentNode => ({
  id, levelId, name, category, headcount, health: 95, throughput: 100, load: 60, activeInitiative, position, color, blockers: [], hardware: hw(category, 3.2),
});

/** The four floors of the 3D building, one per command center group. */
export const MERIDIAN_ORG_LEVELS: OrgLevelInfo[] = [
  {
    id: 4, name: EXERCISE_TIERS[0].name, subname: EXERCISE_TIERS[0].subname, yPosition: 11.5, accentColor: '#f59e0b', badge: EXERCISE_TIERS[0].badge,
    description: EXERCISE_TIERS[0].description, imageUrl: executiveCenterImg, imageAlt: 'Crisis command center',
    systemArchitecture: 'AI bot rooms: Crisis, Finance & Legal, Commercial & Comms, Government & Regulatory', hardwareCluster: 'Simulated', rackCount: 2, totalPduPowerKw: 8,
    kpis: { primaryMetric: 'Decisions logged', primaryValue: '0', efficiency: 90, velocity: 'Sync every 20 min' },
    departments: [
      dept('dept-crisis', 4, 'Crisis CC (AI bot)', 'Executive decisions', 5, [0, 11.8, 0], '#f59e0b', 'Operate, reduce or shut in'),
      dept('dept-fin', 4, 'Finance & Legal (AI bot)', 'Insurer, FBI, sanctions', 3, [-3.2, 11.5, -2.2], '#fbbf24', 'Ransom position'),
      dept('dept-mkt', 4, 'Comms & Regulatory (AI bots)', 'Media, shippers, TSA, CISA', 4, [3.2, 11.5, 2.2], '#f97316', 'One voice to every audience'),
    ],
  },
  {
    id: 3, name: EXERCISE_TIERS[1].name, subname: EXERCISE_TIERS[1].subname, yPosition: 7.2, accentColor: '#06b6d4', badge: EXERCISE_TIERS[1].badge,
    description: EXERCISE_TIERS[1].description, imageUrl: engineeringLabImg, imageAlt: 'Security operations center',
    systemArchitecture: 'EDR, SIEM, identity protection and OT monitoring', hardwareCluster: 'Simulated', rackCount: 4, totalPduPowerKw: 14,
    kpis: { primaryMetric: 'Hand-offs on time', primaryValue: '—', efficiency: 88, velocity: '15 min per hand-off' },
    departments: [
      dept('dept-soc', 3, 'SOC & Threat Hunting', 'Detection', 8, [-3.4, 7.2, 1.8], '#06b6d4', 'Scope the intrusion'),
      dept('dept-forensics', 3, 'Forensics & Threat Intel', 'Evidence', 4, [3.4, 7.2, -1.8], '#22d3ee', 'Data theft analysis'),
      dept('dept-otsec', 3, 'OT Security Triage', 'OT integrity', 3, [0, 7.2, -3.2], '#67e8f9', 'OT confidence level'),
    ],
  },
  {
    id: 2, name: EXERCISE_TIERS[2].name, subname: EXERCISE_TIERS[2].subname, yPosition: 3.6, accentColor: '#10b981', badge: EXERCISE_TIERS[2].badge,
    description: EXERCISE_TIERS[2].description, imageUrl: datacenterRacksImg, imageAlt: 'Enterprise data center and IT/OT DMZ',
    systemArchitecture: 'Enterprise IT, identity, IT/OT DMZ, immutable backups', hardwareCluster: 'Simulated', rackCount: 12, totalPduPowerKw: 48,
    kpis: { primaryMetric: 'Systems restored', primaryValue: '0%', efficiency: 80, velocity: '36 to 48h restore' },
    departments: [
      dept('dept-identity', 2, 'Identity & Infrastructure', 'Domain, email, SSO', 6, [-3.8, 3.6, -1.8], '#10b981', 'Clean identity rebuild'),
      dept('dept-dmz', 2, 'IT/OT DMZ', 'Boundary between IT and operations', 2, [3.8, 3.6, 1.8], '#34d399', 'Separation executed'),
      dept('dept-backup', 2, 'Backup & Recovery', 'Immutable vault', 3, [0, 3.6, 3.6], '#6ee7b7', 'Clean-room restore'),
    ],
  },
  {
    id: 1, name: EXERCISE_TIERS[3].name, subname: EXERCISE_TIERS[3].subname, yPosition: 0.5, accentColor: '#f43f5e', badge: EXERCISE_TIERS[3].badge,
    description: EXERCISE_TIERS[3].description, imageUrl: edgeNocImg, imageAlt: 'Pipeline control room',
    systemArchitecture: 'SCADA, local HMIs, pump station RTUs, terminals', hardwareCluster: 'Simulated', rackCount: 6, totalPduPowerKw: 20,
    kpis: { primaryMetric: 'Throughput', primaryValue: '100%', efficiency: 92, velocity: 'Lines 1 and 2' },
    departments: [
      dept('dept-control', 1, 'Control Room (AI bot)', 'SCADA and scheduling', 10, [-3.8, 0.5, -2.4], '#f43f5e', 'Manual scheduling'),
      dept('dept-field', 1, 'Pump Stations & Field', 'RTUs, microwave links', 20, [3.8, 0.5, -2.4], '#fb7185', 'Station 14 check'),
      dept('dept-terminals', 1, 'Terminals & Shippers', 'Delivery and supply', 15, [0, 0.5, 3.4], '#fda4af', 'Restore deliveries'),
    ],
  },
];

// Label every evidence packet with the command center(s) it is meant for.
for (const part of SCENARIO_INJECT_PARTS) {
  for (const pkt of part.evidencePackets) pkt.targetTeams = evidenceTargets(pkt.id);
}
