// MSEL: the master list of injects, in order, with who each one is for,
// what makes it fire and whether it waits for a response.
// Server-safe (no image imports). Replace codes, triggers and times with Pablo's MSEL when it arrives.
import type { EvidenceTargetTeam } from '../types/exercise';

/**
 * How an inject gets sent once the exercise has started.
 * - start:    a set number of scenario minutes after Start
 * - chain:    right after the previous inject is sent ("domino")
 * - time:     a set number of scenario minutes after the previous inject is sent
 * - response: when the previous inject has been acknowledged and answered
 */
export type InjectTrigger =
  | { type: 'start'; afterMinutes: number }
  | { type: 'chain' }
  | { type: 'time'; afterMinutes: number }
  | { type: 'response' };

export interface MselEntry {
  id: string; // evidence packet id
  code: string; // MSEL code shown to the Range Master
  title: string;
  targetTeams: EvidenceTargetTeam[];
  trigger: InjectTrigger;
  /** true: the target command center must acknowledge and respond before it counts as done. */
  waitsForResponse: boolean;
  /** Optional story-time jump when this inject fires (scenario minutes since Monday 06:00). */
  jumpToScenarioMinute?: number;
}

/** Scenario minute 0 is Monday 06:00 ET. */
export const SCENARIO_START_LABEL = 'Monday 06:00 ET';

export const MSEL: MselEntry[] = [
  { id: 'ev-1.1-mfa', code: '1.1a', title: 'Vendor remote access MFA log', targetTeams: ['security'], trigger: { type: 'start', afterMinutes: 10 }, waitsForResponse: true },
  { id: 'ev-1.1-share', code: '1.1b', title: 'Scheduling share file listing', targetTeams: ['tech'], trigger: { type: 'chain' }, waitsForResponse: true },
  { id: 'ev-1.2-edr', code: '1.2', title: 'EDR mass encryption summary', targetTeams: ['security'], trigger: { type: 'time', afterMinutes: 10 }, waitsForResponse: true },
  { id: 'ev-1.3-pace', code: '1.3', title: 'PACE communication plan', targetTeams: ['tech', 'security'], trigger: { type: 'response' }, waitsForResponse: false },
  { id: 'ev-2.1-note', code: '2.1a', title: 'Ransom note', targetTeams: ['security'], trigger: { type: 'time', afterMinutes: 40 }, waitsForResponse: true },
  { id: 'ev-2.1-exfil', code: '2.1b', title: 'Outbound transfer analysis', targetTeams: ['security'], trigger: { type: 'chain' }, waitsForResponse: true },
  { id: 'ev-2.2-hist', code: '2.2', title: 'OT historian access log', targetTeams: ['tech', 'security'], trigger: { type: 'time', afterMinutes: 45 }, waitsForResponse: true },
  { id: 'ev-2.3-backup', code: '2.3', title: 'Backup vault report', targetTeams: ['tech'], trigger: { type: 'time', afterMinutes: 20 }, waitsForResponse: true },
  { id: 'ev-2.4-rtu', code: '2.4', title: 'Station 14 RTU comms log', targetTeams: ['tech'], trigger: { type: 'time', afterMinutes: 15 }, waitsForResponse: true },
  { id: 'ev-3.1-accts', code: '3.1', title: 'Restored directory audit', targetTeams: ['tech', 'security'], trigger: { type: 'response' }, waitsForResponse: true, jumpToScenarioMinute: 2 * 24 * 60 + 3 * 60 + 5 },
  { id: 'ev-3.2-leak', code: '3.2', title: 'Leak site sample check', targetTeams: ['security'], trigger: { type: 'time', afterMinutes: 35 }, waitsForResponse: true },
];

/** Rounds in order; an inject belongs to the round in its evidence id (ev-1.2-edr -> 1.2). */
export const PART_ORDER = ['1.1', '1.2', '1.3', '2.1', '2.2', '2.3', '2.4', '3.1', '3.2'];
export function partIndexForInject(id: string): number {
  return PART_ORDER.indexOf(id.split('-')[1] || '');
}

export function findMselEntry(id: string): MselEntry | undefined {
  return MSEL.find((m) => m.id === id);
}

/** Speed dial: real seconds per one scenario hour. */
export const SPEED_OPTIONS: { secondsPerHour: number; label: string }[] = [
  { secondsPerHour: 30, label: '1 hr = 30 sec' },
  { secondsPerHour: 60, label: '1 hr = 1 min' },
  { secondsPerHour: 120, label: '1 hr = 2 min' },
  { secondsPerHour: 300, label: '1 hr = 5 min' },
  { secondsPerHour: 600, label: '1 hr = 10 min' },
  { secondsPerHour: 1800, label: '1 hr = 30 min' },
  { secondsPerHour: 3600, label: 'Real time' },
];
export const DEFAULT_SECONDS_PER_HOUR = 300;

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** "Mon 06:40 ET" from scenario minutes (0 = Monday 06:00). */
export function formatScenarioTime(scenarioMinutes: number): string {
  const total = Math.max(0, Math.floor(scenarioMinutes)) + 6 * 60;
  const day = Math.floor(total / (24 * 60));
  const mins = total % (24 * 60);
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  return `${DAYS[day % 7].slice(0, 3)} ${hh}:${mm} ET`;
}

/** "+2h 05m" elapsed story time. */
export function formatScenarioElapsed(scenarioMinutes: number): string {
  const m = Math.max(0, Math.floor(scenarioMinutes));
  const d = Math.floor(m / (24 * 60));
  const h = Math.floor((m % (24 * 60)) / 60);
  const mm = String(m % 60).padStart(2, '0');
  return d > 0 ? `+${d}d ${h}h ${mm}m` : `+${h}h ${mm}m`;
}

const teamName = (t: EvidenceTargetTeam) => (t === 'tech' ? 'Technical CC' : 'Security CC');

/** Plain-English trigger, e.g. "10 scenario min after 1.1a is sent". */
export function describeTrigger(entry: MselEntry): string {
  const idx = MSEL.findIndex((m) => m.id === entry.id);
  const prev = idx > 0 ? MSEL[idx - 1].code : 'Start';
  switch (entry.trigger.type) {
    case 'start':
      return entry.trigger.afterMinutes > 0 ? `${entry.trigger.afterMinutes} scenario min after Start` : 'At Start';
    case 'chain':
      return `Right after ${prev} is sent`;
    case 'time':
      return `${entry.trigger.afterMinutes} scenario min after ${prev} is sent`;
    case 'response':
      return `When ${prev} is answered`;
  }
}

export function describeCompletion(entry: MselEntry): string {
  if (!entry.waitsForResponse) return 'Information only (done when sent)';
  return `Waits for ${entry.targetTeams.map(teamName).join(' + ')} to acknowledge and respond`;
}
