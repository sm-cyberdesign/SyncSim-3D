import { useEffect, useState } from 'react';
import type { TabletopSessionState } from '../types/multiplayer';
import { DEFAULT_SECONDS_PER_HOUR } from '../data/msel';

/** Current story time in minutes, moving smoothly between server updates while the clock runs. */
export function scenarioMinutesNow(session: TabletopSessionState, nowMs = Date.now()): number {
  const base = session.scenarioMinutes || 0;
  const running = session.status === 'active' && session.isClockRunning && !!session.scenarioAnchorMs;
  if (!running) return base;
  const rate = 60 / (session.secondsPerScenarioHour || DEFAULT_SECONDS_PER_HOUR); // scenario min per real second
  // scenarioMinutes and scenarioAnchorMs come from the same server snapshot, so count forward from it.
  const seconds = Math.max(0, (nowMs - (session.scenarioAnchorMs as number)) / 1000);
  return base + seconds * rate;
}

/** Re-renders once a second so clocks on screen keep moving. */
export function useScenarioMinutes(session: TabletopSessionState): number {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return scenarioMinutesNow(session);
}
