// Which command center each Line Pressure evidence packet is meant for.
// Kept apart from the scenario file so the server can read it (the scenario file imports images).
import type { EvidenceTargetTeam } from '../types/exercise';

export const EVIDENCE_TARGETS: Record<string, EvidenceTargetTeam[]> = {
  'ev-1.1-mfa': ['security'],
  'ev-1.1-share': ['tech'],
  'ev-1.2-edr': ['security'],
  'ev-1.3-pace': ['tech', 'security'],
  'ev-2.1-exfil': ['security'],
  'ev-2.1-note': ['security'],
  'ev-2.2-hist': ['tech', 'security'],
  'ev-2.3-backup': ['tech'],
  'ev-2.4-rtu': ['tech'],
  'ev-3.1-accts': ['tech', 'security'],
  'ev-3.2-leak': ['security'],
};

export function evidenceTargets(evidenceId: string): EvidenceTargetTeam[] {
  return EVIDENCE_TARGETS[evidenceId] || ['tech', 'security'];
}
