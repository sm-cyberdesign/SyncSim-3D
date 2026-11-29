/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  OrgLevelInfo,
  SimulationParameters,
  HistoricalSnapshot,
  Collaborator,
  SpatialAnnotation,
  ParameterProposal,
  CinematicStep,
} from '../types/simulation';

import { MERIDIAN_ORG_LEVELS } from './linePressureScenario';

export const INITIAL_PARAMETERS: SimulationParameters = {
  workloadDemand: 100, // 100% nominal pipeline throughput
  automationRate: 65, // 65% automated Tier 1 containment coverage
  crossDeptLatency: 1.2, // 1.2x cross-tier crisis escalation factor
  incidentRate: 4.2, // 4.2% anomalous request/threat score rate
  rdBudgetMultiplier: 1.5, // 1.5x resilience & security capital buffer
  talentDensity: 100, // 100% SOC & Incident Command staffing capacity
};

export const ORG_LEVELS: OrgLevelInfo[] = MERIDIAN_ORG_LEVELS;

export const HISTORICAL_SNAPSHOTS: HistoricalSnapshot[] = [
  {
    id: 'snap-silent-ledger-baseline',
    title: 'Line Pressure — Nominal Day-0 Baseline',
    date: 'Sunday before STARTEX',
    description:
      'Normal Monday before the attack: Lines 1 and 2 at expected pressure and flow, scheduling portal online, no critical alerts.',
    durationSeconds: 180,
    parameters: {
      workloadDemand: 100,
      automationRate: 70,
      crossDeptLatency: 1.0,
      incidentRate: 1.2,
      rdBudgetMultiplier: 1.5,
      talentDensity: 105,
    },
    avgEfficiency: 95.8,
    peakThroughput: 19800,
    incidentCount: 0,
    summaryHighlights: [
      'Batch schedules published for both product lines',
      'SCADA and historian replication healthy',
      'Immutable backups taken nightly; vendor remote access enabled',
    ],
    telemetryHistory: Array.from({ length: 24 }).map((_, i) => ({
      timestamp: i * 3,
      systemThroughput: 18200 + Math.sin(i * 0.4) * 800,
      efficiencyIndex: 96 + Math.cos(i * 0.3) * 1.5,
      cycleTimeHours: 0.8,
      errorRatePercent: 0.4 + Math.sin(i * 0.2) * 0.1,
      activePackets: 45,
      revenuePerMin: 32000 + i * 400,
    })),
  },
  {
    id: 'snap-previous-tabletop-q2',
    title: 'Q2 2026 Executive Tabletop — Branch Edge Ransomware Drill',
    date: 'May 14, 2026',
    description:
      'Prior simulated ransomware exercise testing retail branch network offline survivability and manual cash receipt procedures.',
    durationSeconds: 120,
    parameters: {
      workloadDemand: 125,
      automationRate: 55,
      crossDeptLatency: 1.8,
      incidentRate: 6.8,
      rdBudgetMultiplier: 1.2,
      talentDensity: 90,
    },
    avgEfficiency: 82.4,
    peakThroughput: 14200,
    incidentCount: 4,
    summaryHighlights: [
      'Branch cash drawer offline limits enforced at $2,500',
      'Tested cellular 5G backup for teller balance inquiries',
      'Identified dependency on third-party vendor single-sign-on tokens',
    ],
    telemetryHistory: Array.from({ length: 24 }).map((_, i) => ({
      timestamp: i * 3,
      systemThroughput: 13500 + Math.sin(i * 0.5) * 600,
      efficiencyIndex: 82 + Math.cos(i * 0.4) * 3,
      cycleTimeHours: 1.6,
      errorRatePercent: 4.8 + Math.cos(i) * 0.5,
      activePackets: 68,
      revenuePerMin: 22000 + i * 300,
    })),
  },
];

export const INITIAL_COLLABORATORS: Collaborator[] = [
  {
    id: 'lead-incident-commander',
    name: 'You (Incident Commander)',
    role: 'Cyber Incident Command Lead',
    avatarColor: '#06b6d4',
    status: 'active',
    currentFocusLevel: 3,
    cursorPos: [0, 7.2, 0],
  },
  {
    id: 'ciso-meridian',
    name: 'Dana Reyes, SOC Lead',
    role: 'Security Command Center',
    avatarColor: '#f59e0b',
    status: 'active',
    currentFocusLevel: 3,
    cursorPos: [-3.4, 7.2, 1.8],
  },
  {
    id: 'cro-governance',
    name: 'Crisis CC (AI bot)',
    role: 'Executive decisions (AI bot)',
    avatarColor: '#10b981',
    status: 'editing',
    currentFocusLevel: 4,
    cursorPos: [-3.2, 11.5, -2.2],
  },
  {
    id: 'head-banking-infra',
    name: 'Sam Okafor, IT/OT Lead',
    role: 'Technical Command Center',
    avatarColor: '#ec4899',
    status: 'active',
    currentFocusLevel: 2,
    cursorPos: [0, 3.6, 3.6],
  },
];

export const INITIAL_ANNOTATIONS: SpatialAnnotation[] = [
  {
    id: 'annot-1',
    authorId: 'ciso-meridian',
    authorName: 'Dana Reyes, SOC Lead',
    levelId: 2,
    position: [3.8, 4.2, 1.8],
    content: 'IT/OT DMZ: enterprise paths blocked at 06:41. Historian replication stopped; local HMIs up.',
    createdAt: '12m ago',
    votes: 4,
  },
  {
    id: 'annot-2',
    authorId: 'head-banking-infra',
    authorName: 'Sam Okafor, IT/OT Lead',
    levelId: 2,
    position: [0, 4.2, 3.6],
    content: 'BACKUPS: Day -3 immutable snapshots intact. Persistence scan required before restore.',
    createdAt: '8m ago',
    votes: 6,
  },
  {
    id: 'annot-3',
    authorId: 'cro-governance',
    authorName: 'Crisis CC (AI bot)',
    levelId: 4,
    position: [-3.2, 12.2, -2.2],
    content: 'CRISIS CC: decision at 08:00: operate, reduce or shut in. Needs OT confidence from TECH and SEC.',
    createdAt: '4m ago',
    votes: 5,
  },
];

export const INITIAL_PROPOSALS: ParameterProposal[] = [
  {
    id: 'prop-1',
    proposerName: 'Dana Reyes, SOC Lead',
    title: 'Enforce Global Tier 1 Automation & Micro-Segmentation',
    description:
      'Elevate Sentinel automated containment parameters to 85% to immediately revoke rogue sessions, while preserving human gating for Tier 2/3 core database isolation.',
    changes: {
      automationRate: 85,
      crossDeptLatency: 1.1,
    },
    votesYes: 3,
    votesNo: 0,
    hasUserVoted: false,
  },
  {
    id: 'prop-2',
    proposerName: 'Sam Okafor, IT/OT Lead',
    title: 'Air-Gapped Immutable Backup Re-validation Window',
    description:
      'Authorize 6-hour clean-room transaction journal reconciliation window to ensure zero malware residue in production restore.',
    changes: {
      workloadDemand: 80,
      incidentRate: 1.5,
    },
    votesYes: 2,
    votesNo: 1,
    hasUserVoted: false,
  },
];

export const CINEMATIC_STEPS: CinematicStep[] = [
  {
    id: 1,
    title: 'Module 1: The Vendor Door',
    phase: 'Module 1: Detect and Contain',
    focusLevel: 3,
    cameraPosition: [-11, 10, 11],
    cameraTarget: [0, 7.2, 0],
    narration:
      'Monday, 03:47. A maintenance vendor account approves a login after fourteen MFA prompts. Nine days earlier, BLACK CURRENT had already slipped in through the same door.',
    durationMs: 9500,
  },
  {
    id: 2,
    title: 'Module 1: Ransomware on Enterprise IT',
    phase: 'Module 1: Detect and Contain',
    focusLevel: 2,
    cameraPosition: [12, 6.5, -9],
    cameraTarget: [0, 3.6, 0],
    narration:
      'At 05:40, encryption spreads across sixty enterprise servers. Backups are tampered with. The Technical command center prepares to cut IT off from the operations network.',
    durationMs: 10000,
  },
  {
    id: 3,
    title: 'Module 2: Operate, Reduce or Shut In',
    phase: 'Module 2: Stabilize Under Pressure',
    focusLevel: 1,
    cameraPosition: [-13, 4, -10],
    cameraTarget: [0, 0.5, 0],
    narration:
      'SCADA keeps running, but nobody can prove it is clean. The Crisis room asks Technical and Security one question: how confident are you?',
    durationMs: 10500,
  },
  {
    id: 4,
    title: 'Module 2: Double Extortion',
    phase: 'Module 2: Stabilize Under Pressure',
    focusLevel: 4,
    cameraPosition: [10, 15, 12],
    cameraTarget: [0, 11.5, 0],
    narration:
      'One point two terabytes are gone. BLACK CURRENT demands twelve million dollars. The AI bot rooms for Finance, Communications and Regulators all need answers from the two human command centers.',
    durationMs: 10000,
  },
  {
    id: 5,
    title: 'Module 3: Clean Restart',
    phase: 'Module 3: Restart and Learn',
    focusLevel: 2,
    cameraPosition: [10, 6, 8],
    cameraTarget: [0, 3.6, 0],
    narration:
      'Day three. Identity is rebuilt in a clean environment, but two attacker accounts survived in the backups. Restart waits for a security sign-off.',
    durationMs: 10500,
  },
  {
    id: 6,
    title: 'Module 3: Board Debrief',
    phase: 'Module 3: Restart and Learn',
    focusLevel: 0,
    cameraPosition: [18, 14, 22],
    cameraTarget: [0, 6, 0],
    narration:
      'The decision log becomes the board brief: who decided what, on which evidence, and the three improvements that close the vendor door for good.',
    durationMs: 11000,
  },
];

export const LIVE_EVENTS_SEQUENCE = [
  {
    progressMin: 0.0,
    progressMax: 0.22,
    activeLevelId: 3,
    levelStatus: 'Vendor MFA fatigue and hidden access',
    levelStatusBadge: 'VENDOR INTRUSION',
    badgeColor: '#e11d48',
    departmentActions: {
      'dept-soc': 'Vendor session vnd-maint-07 flagged after 14 MFA prompts',
      'dept-forensics': 'Tracing nine days of vendor account use',
      'dept-otsec': 'No OT alerts yet',
    },
    conduitLabel: 'Attacker inside enterprise IT ▾',
    voicePhrase: 'BLACK CURRENT used a maintenance vendor account to get inside enterprise IT.',
    calmVoicePhrase: 'A vendor account is under review. Security and Technical are comparing what they see.',
    urgentVoicePhrase: 'Security alert! Vendor account approved after fourteen MFA prompts!',
    energizedVoicePhrase: 'Security and Technical are sharing findings fast!',
  },
  {
    progressMin: 0.22,
    progressMax: 0.48,
    activeLevelId: 2,
    levelStatus: 'Ransomware on enterprise IT; IT/OT DMZ severed',
    levelStatusBadge: 'IT/OT SEPARATION',
    badgeColor: '#10b981',
    departmentActions: {
      'dept-identity': 'Two domain controllers encrypted; email down',
      'dept-dmz': 'Enterprise-to-DMZ paths blocked',
      'dept-backup': 'Remaining backups taken offline',
    },
    conduitLabel: 'IT cut off from operations ▾',
    voicePhrase: 'Ransomware hit sixty servers. Technical cut enterprise IT off from the operations network.',
    calmVoicePhrase: 'The IT/OT boundary is closed. Teams moved to the backup communication plan.',
    urgentVoicePhrase: 'Encryption spreading! Domain controllers down!',
    energizedVoicePhrase: 'Separation executed cleanly. Operations network protected!',
  },
  {
    progressMin: 0.48,
    progressMax: 0.72,
    activeLevelId: 1,
    levelStatus: 'Operating at reduced throughput',
    levelStatusBadge: 'OPERATIONS IMPACT',
    badgeColor: '#f43f5e',
    departmentActions: {
      'dept-control': 'Local HMIs only; manual scheduling',
      'dept-field': 'Station 14 RTU link fault confirmed',
      'dept-terminals': 'Delivery windows revised',
    },
    conduitLabel: 'Pipeline at reduced flow ▴',
    voicePhrase: 'The Crisis room chose reduced throughput while Security checks the operations network.',
    calmVoicePhrase: 'Operations continue at reduced flow with field checks.',
    urgentVoicePhrase: 'Pump station alarm! Is it cyber or routine?',
    energizedVoicePhrase: 'Field check confirms a known link fault. Confidence rising!',
  },
  {
    progressMin: 0.72,
    progressMax: 0.92,
    activeLevelId: 4,
    levelStatus: 'Double extortion and the ransom decision',
    levelStatusBadge: 'CRISIS DECISIONS',
    badgeColor: '#f59e0b',
    departmentActions: {
      'dept-crisis': 'Ransom refused; negotiate for time with FBI',
      'dept-fin': 'Insurer and sanctions review complete',
      'dept-mkt': 'One statement to shippers, media and states',
    },
    conduitLabel: 'Crisis decisions cascade ▾',
    voicePhrase: 'The Crisis room refused to pay, based on a restore estimate from the Technical command center.',
    calmVoicePhrase: 'Decisions are logged with owners and revisit conditions.',
    urgentVoicePhrase: 'Ransom deadline running! Data sample posted!',
    energizedVoicePhrase: 'Clear decision rights and one voice to every audience!',
  },
  {
    progressMin: 0.92,
    progressMax: 1.0,
    activeLevelId: 0,
    levelStatus: 'Clean restart and board debrief',
    levelStatusBadge: 'RECOVERY',
    badgeColor: '#10b981',
    departmentActions: {
      'dept-identity': 'Identity rebuilt clean; attacker accounts removed',
      'dept-soc': 'Persistence sweep complete',
      'dept-control': 'Phased restart by segment',
    },
    conduitLabel: 'Line Pressure complete ▴',
    voicePhrase: 'Line Pressure is complete. Coastline Fuel restarted the pipeline safely without paying the ransom.',
    calmVoicePhrase: 'Exercise complete. The decision log is ready for the after-action report.',
    urgentVoicePhrase: 'Post-incident review: close the vendor door and test the backup communication plan.',
    energizedVoicePhrase: 'Strong finish! Safe restart and clear improvements!',
  },
];
