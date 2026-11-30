/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Play,
  Pause,
  Clock,
  AlertTriangle,
  Users,
  Shield,
  Crown,
  FileText,
  CheckCircle,
  XCircle,
  RotateCcw,
  Plus,
  Share2,
  Copy,
  ChevronRight,
  ChevronLeft,
  Eye,
  Sliders,
  Award,
  Download,
  AlertOctagon,
  Lock,
  Unlock,
} from 'lucide-react';
import {
  TabletopSessionState,
  EXERCISE_TEAMS,
  ACHIEVEMENTS,
  EvaluatorScore,
  TeamId,
  getSessionRoles,
  isBotRole,
  MAX_SEATS_PER_TEAM,
  MIN_SEATS_PER_TEAM,
} from '../types/multiplayer';
import { SCENARIO_INJECT_PARTS, MERIDIAN_ORG_LEVELS } from '../data/linePressureScenario';
import { APP_VERSION } from '../version';
import {
  MSEL,
  MselEntry,
  describeTrigger,
  describeCompletion,
  formatScenarioTime,
  formatScenarioElapsed,
  SPEED_OPTIONS,
  DEFAULT_SECONDS_PER_HOUR,
} from '../data/msel';
import { useScenarioMinutes } from '../utils/scenarioClock';
import { EVIDENCE_TARGET_LABELS, EvidenceTargetTeam } from '../types/exercise';
import {
  hostControlApi,
  evaluateSessionApi,
  hostAuthApi,
  lastHostAuthError,
  getHostToken,
  clearHostToken,
  getJoinUrl,
} from '../utils/multiplayerClient';

interface HostFacilitatorConsoleProps {
  session: TabletopSessionState;
  onRefreshSession: () => void;
  onSwitchTo3D: () => void;
  /** Signs the Range Master out of this session and returns to the welcome screen. */
  onSignOut?: () => void;
}

export function HostFacilitatorConsole({
  session,
  onRefreshSession,
  onSwitchTo3D,
  onSignOut,
}: HostFacilitatorConsoleProps) {
  // Host Passcode Protection
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return getHostToken(session.code) !== '';
    } catch {
      return false;
    }
  });
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'control' | 'roster' | 'evidence' | 'intel' | 'evaluator'>('control');
  const [copiedLink, setCopiedLink] = useState(false);
  const [haltReasonInput, setHaltReasonInput] = useState('RANGE MASTER INITIATED REAL-WORLD INCIDENT STOP. THIS IS AN EXERCISE STOP.');
  const [isHaltConfirmOpen, setIsHaltConfirmOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [seatError, setSeatError] = useState<string | null>(null);
  const [evidenceFilter, setEvidenceFilter] = useState<'all' | EvidenceTargetTeam>('all');
  const scenarioNow = useScenarioMinutes(session);
  const injectState = (id: string) => session.injectStatus?.[id] || { state: 'waiting' as const, responses: [] };
  const packetById = (id: string) => SCENARIO_INJECT_PARTS.flatMap((p) => p.evidencePackets).find((e) => e.id === id);
  const speed = session.secondsPerScenarioHour || DEFAULT_SECONDS_PER_HOUR;
  /** Scenario minute an inject is due, when its trigger is time-based and known. */
  const dueAt = (entry: MselEntry): number | null => {
    const i = MSEL.findIndex((m) => m.id === entry.id);
    if (entry.trigger.type === 'start') return entry.trigger.afterMinutes;
    if (entry.trigger.type === 'time' && i > 0) {
      const prevSent = injectState(MSEL[i - 1].id).sentAtScenarioMinute;
      return typeof prevSent === 'number' ? prevSent + entry.trigger.afterMinutes : null;
    }
    return null;
  };
  const nextInject = MSEL.find((m) => injectState(m.id).state === 'waiting');
  const sentCount = MSEL.filter((m) => injectState(m.id).state !== 'waiting').length;

  // Evaluator state
  const [evalScores, setEvalScores] = useState<EvaluatorScore>(
    session.evaluation || {
      operationalContinuity: 20,
      regulatoryCompliance: 22,
      customerTrust: 19,
      financialPrudence: 21,
      evaluatorNotes: 'Strong initial containment stance; monitored communication channels closely.',
      awardedBadges: ['ach_evidence_first', 'ach_containment_speed'],
    }
  );

  const currentPart = SCENARIO_INJECT_PARTS[session.currentPartIndex] || SCENARIO_INJECT_PARTS[0];
  const joinUrl = getJoinUrl(session.code);

  const handleCopyLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(joinUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleControl = async (action: string, params: Record<string, any> = {}) => {
    setIsLoading(true);
    try {
      await hostControlApi(session.code, action, params);
      onRefreshSession();
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSeatControl = async (action: string, params: Record<string, any>) => {
    setSeatError(null);
    setIsLoading(true);
    try {
      await hostControlApi(session.code, action, params);
      onRefreshSession();
    } catch (err) {
      setSeatError(err instanceof Error ? err.message : 'That change did not go through. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveEvaluation = async () => {
    setIsLoading(true);
    try {
      await evaluateSessionApi(session.code, evalScores);
      onRefreshSession();
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleBadge = (badgeId: string) => {
    setEvalScores((prev) => {
      const exists = prev.awardedBadges.includes(badgeId);
      return {
        ...prev,
        awardedBadges: exists
          ? prev.awardedBadges.filter((b) => b !== badgeId)
          : [...prev.awardedBadges, badgeId],
      };
    });
  };

  // Export After-Action Report (AAR)
  const handleExportAAR = () => {
    const aarData = {
      exerciseName: 'SyncSim 3D — Line Pressure',
      institution: 'Coastline Fuel Pipeline Co.',
      sessionCode: session.code,
      timestamp: new Date().toISOString(),
      totalDurationSeconds: session.totalElapsedSeconds,
      status: session.status,
      participants: Object.values(session.participants).map((p) => ({
        name: p.displayName,
        role: p.roleId,
        team: p.teamId,
      })),
      decisions: session.decisions,
      proposals: session.proposals,
      evaluation: session.evaluation,
    };

    const blob = new Blob([JSON.stringify(aarData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AAR_Report_Silent_Ledger_${session.code}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Remaining round time
  const remainingSeconds = Math.max(0, session.roundDurationSeconds - session.roundElapsedSeconds);
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;

  // Passcode verification gate
  if (!isAuthenticated) {
    const handleLoginSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      const ok = await hostAuthApi(session.code, passcodeInput.trim()).catch(() => false);
      if (ok) {
        setIsAuthenticated(true);
      } else {
        setAuthError(lastHostAuthError || 'Invalid Range Master passcode. Ask the exercise director.');
      }
    };

    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-950 text-slate-100 p-4 select-none">
        <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-sm w-full p-6 shadow-2xl space-y-4">
          <div className="flex items-center space-x-2.5 text-amber-400">
            <Lock className="w-5 h-5" />
            <h2 className="font-bold text-base text-white">Range Master Sign-In</h2>
          </div>
          <p className="text-xs text-slate-400">
            This console is reserved for the tabletop exercise director and evaluators.
          </p>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-slate-300 mb-1">
                EXERCISE DIRECTOR PASSCODE
              </label>
              <input
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Range Master passcode"
                autoFocus
                className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono text-sm focus:outline-none focus:border-amber-400 min-h-[44px]"
              />
            </div>

            {authError && (
              <div className="p-2.5 rounded bg-rose-950/60 border border-rose-800 text-rose-300 text-xs">
                {authError}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={onSwitchTo3D}
                className="text-xs font-mono text-slate-400 hover:text-white cursor-pointer py-2"
              >
                ← Return to 3D View
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs min-h-[44px] cursor-pointer"
              >
                Unlock Console
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100 overflow-hidden font-sans border border-slate-800">
      {/* Top Facilitator Header */}
      <header className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              title="Console menu"
              className="flex items-center justify-center w-8 h-8 bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/40 cursor-pointer transition-colors"
            >
              <Sliders className="w-4 h-4" />
            </button>
            {isMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsMenuOpen(false)} aria-hidden="true" />
                <div role="menu" className="absolute left-0 top-10 z-50 w-64 bg-slate-900 border border-slate-700 shadow-xl text-xs">
                  <div className="px-3 py-2 border-b border-slate-800 font-mono text-slate-400 space-y-0.5">
                    <div>Session <span className="text-amber-400 font-semibold">{session.code}</span></div>
                    <div>Round {session.currentPartIndex + 1} of {SCENARIO_INJECT_PARTS.length} · {session.status.replace('_', ' ')}</div>
                    <div>Version v{APP_VERSION}</div>
                  </div>
                  <button role="menuitem" type="button" onClick={() => { handleCopyLink(); setIsMenuOpen(false); }} className="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 cursor-pointer">
                    {copiedLink ? 'Player join link copied' : 'Copy player join link'}
                  </button>
                  <button role="menuitem" type="button" onClick={() => { setIsQrOpen(true); setIsMenuOpen(false); }} className="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 cursor-pointer">
                    Show join QR code
                  </button>
                  <button role="menuitem" type="button" onClick={() => { setActiveTab('roster'); setIsMenuOpen(false); }} className="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 cursor-pointer">
                    Players &amp; roles
                  </button>
                  <button role="menuitem" type="button" onClick={() => { setIsMenuOpen(false); onSwitchTo3D(); }} className="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 cursor-pointer">
                    Open shared 3D display
                  </button>
                  <button role="menuitem" type="button" onClick={() => { setIsMenuOpen(false); clearHostToken(session.code); setIsAuthenticated(false); onSignOut?.(); }} className="w-full text-left px-3 py-2 border-t border-slate-800 hover:bg-slate-800 text-slate-200 cursor-pointer">
                    Sign out
                  </button>
                </div>
              </>
            )}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs uppercase tracking-wider text-amber-400 font-mono font-semibold">
                Range Master Console
              </span>
              <span className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 font-mono border border-slate-700">
                Code: {session.code}
              </span>
              <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 font-mono border border-slate-700" title="Published version">
                v{APP_VERSION}
              </span>
              <span
                className={`text-[10px] px-2 py-0.5 uppercase font-mono font-semibold ${
                  session.status === 'emergency_halt'
                    ? 'bg-red-900/60 text-red-200 border border-red-700 animate-pulse'
                    : session.status === 'active'
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    : 'bg-amber-950 text-amber-300 border border-amber-800'
                }`}
              >
                {session.status.replace('_', ' ')}
              </span>
            </div>
            <h1 className="text-sm font-semibold text-white">
              Coastline Fuel Pipeline Co. — Line Pressure Tabletop
            </h1>
          </div>
        </div>

        {/* Global Controls & Mode Switcher */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsHaltConfirmOpen(true)}
            className="flex items-center space-x-1 px-2.5 py-1.5 bg-red-950 hover:bg-red-900 text-red-200 border border-red-700 text-xs font-mono font-semibold cursor-pointer transition-colors"
            title="Range Master Real-World Incident Stop"
          >
            <AlertOctagon className="w-3.5 h-3.5 text-red-400" />
            <span>EMERGENCY HALT</span>
          </button>

        </div>
      </header>

      {/* Join QR code (opened from the top-left console menu) */}
      {isQrOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4" onClick={() => setIsQrOpen(false)}>
          <div role="dialog" aria-label="Participant join QR code" className="bg-slate-900 border border-slate-700 p-5 space-y-3 text-center max-w-xs w-full" onClick={(e) => e.stopPropagation()}>
            <div className="text-[11px] font-mono text-amber-400 uppercase tracking-wider font-semibold">Participant Join QR Code</div>
            <p className="text-xs text-slate-400">Players scan with their phone camera to join.</p>
            <div className="p-3 bg-white inline-block border border-slate-700 mx-auto">
              <QRCodeSVG value={joinUrl} size={180} level="M" />
            </div>
            <div className="text-xs font-mono text-slate-300">
              Session code: <span className="font-bold text-amber-400">{session.code}</span>
            </div>
            <p className="text-[10px] text-slate-500 font-mono break-all">{joinUrl}</p>
            <div className="flex gap-2 justify-center">
              <button type="button" onClick={handleCopyLink} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono border border-slate-700 cursor-pointer">
                {copiedLink ? 'Copied!' : 'Copy join link'}
              </button>
              <button type="button" onClick={() => setIsQrOpen(false)} className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Emergency Halt Banner if active */}
      {session.status === 'emergency_halt' && (
        <div className="bg-red-950/80 border-b-2 border-red-600 px-4 py-2 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-red-200 text-xs font-mono">
            <AlertOctagon className="w-4 h-4 text-red-400 animate-pulse" />
            <span className="font-bold">EXERCISE STOP ACTIVE:</span>
            <span>{session.haltReason || 'Real-world incident or Range Master pause'}</span>
          </div>
          <button
            onClick={() => handleControl('resume')}
            className="px-2.5 py-1 bg-red-800 hover:bg-red-700 text-white text-xs font-mono border border-red-500 cursor-pointer"
          >
            Resume Exercise
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="px-4 bg-slate-900/60 border-b border-slate-800 flex items-center space-x-1 overflow-x-auto text-xs">
        <button
          onClick={() => setActiveTab('control')}
          className={`px-3 py-2 border-b-2 font-medium cursor-pointer transition-colors ${
            activeTab === 'control'
              ? 'border-amber-400 text-amber-300 bg-slate-800/40'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Exercise Timeline & Controls
        </button>
        <button
          onClick={() => setActiveTab('roster')}
          className={`px-3 py-2 border-b-2 font-medium cursor-pointer transition-colors flex items-center space-x-1.5 ${
            activeTab === 'roster'
              ? 'border-amber-400 text-amber-300 bg-slate-800/40'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Team Roster & Roles</span>
          <span className="px-1.5 py-0.2 bg-slate-800 text-[10px] font-mono border border-slate-700">
            {Object.keys(session.participants).length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('evidence')}
          className={`px-3 py-2 border-b-2 font-medium cursor-pointer transition-colors flex items-center space-x-1.5 ${
            activeTab === 'evidence'
              ? 'border-amber-400 text-amber-300 bg-slate-800/40'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Inject Console</span>
          <span className="px-1.5 py-0.2 bg-slate-800 text-[10px] font-mono border border-slate-700">
            {sentCount} / {MSEL.length} sent
          </span>
        </button>
        <button
          onClick={() => setActiveTab('intel')}
          className={`px-3 py-2 border-b-2 font-medium cursor-pointer transition-colors flex items-center space-x-1.5 ${
            activeTab === 'intel'
              ? 'border-amber-400 text-amber-300 bg-slate-800/40'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Adversary Intel (Raven / Traps)</span>
        </button>
        <button
          onClick={() => setActiveTab('evaluator')}
          className={`px-3 py-2 border-b-2 font-medium cursor-pointer transition-colors flex items-center space-x-1.5 ${
            activeTab === 'evaluator'
              ? 'border-amber-400 text-amber-300 bg-slate-800/40'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Evaluator Rubric & AAR</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
        {/* TAB: CONTROL */}
        {activeTab === 'control' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Active Inject & Timeline Actions */}
            <div className="lg:col-span-2 space-y-5">
              {/* Active Part Header Card */}
              <div className="p-4 bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="px-2 py-0.5 bg-blue-900/60 text-blue-300 font-mono text-xs font-semibold border border-blue-700">
                      Inject {currentPart.id} ({session.currentPartIndex + 1}/{SCENARIO_INJECT_PARTS.length})
                    </span>
                    <span className="text-xs text-slate-400 font-mono">
                      Module {currentPart.moduleNumber}: {currentPart.moduleTitle}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-amber-400 bg-amber-950/60 px-2 py-0.5 border border-amber-800">
                    Sim: {currentPart.simulatedDateTime}
                  </span>
                </div>

                <h2 className="text-base font-bold text-white">{currentPart.injectTitle}</h2>
                <p className="text-xs text-slate-300 leading-relaxed">{currentPart.overview}</p>

                {/* Operational Impact Notice */}
                <div className="p-2.5 bg-slate-950 border-l-2 border-amber-500 text-xs text-slate-300">
                  <strong className="text-amber-400 font-mono uppercase mr-1.5">Impact:</strong>
                  {currentPart.operationalImpact}
                </div>

                {/* Submissions Status for this Part */}
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Official Decision Status:</span>
                  {session.decisions[currentPart.id] ? (
                    <div className="flex items-center space-x-1.5 text-emerald-400 font-mono">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Committed by {session.decisions[currentPart.id].submittedByName}</span>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-1.5 text-amber-400 font-mono">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Pending Table Consensus</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Facilitator Round Controls */}
              <div className="p-4 bg-slate-900 border border-slate-800 space-y-4">
                <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider font-mono">
                  Round Pacing & Inject Progression
                </h3>

                {/* Timer Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3 bg-slate-950 border border-slate-800">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-slate-500 font-mono uppercase">Scenario Time</span>
                    <span className="text-2xl font-mono font-bold text-amber-400">{formatScenarioTime(scenarioNow)}</span>
                    <span className="text-[11px] font-mono text-slate-400">{formatScenarioElapsed(scenarioNow)} since Monday 06:00</span>
                  </div>

                  <label className="flex flex-col">
                    <span className="text-[10px] text-slate-500 font-mono uppercase">Speed dial</span>
                    <select
                      value={speed}
                      disabled={isLoading}
                      onChange={(e) => handleControl('set_speed', { secondsPerHour: Number(e.target.value) })}
                      className="mt-1 bg-slate-900 border border-slate-700 text-slate-100 text-sm font-mono px-2 py-1.5 cursor-pointer"
                      aria-label="Exercise speed: real time per scenario hour"
                    >
                      {SPEED_OPTIONS.map((o) => (
                        <option key={o.secondsPerHour} value={o.secondsPerHour}>{o.label}</option>
                      ))}
                    </select>
                  </label>

                  <div className="flex flex-col">
                    <span className="text-[10px] text-slate-500 font-mono uppercase">Exercise Total</span>
                    <span className="text-2xl font-mono font-bold text-slate-200">
                      {Math.floor(session.totalElapsedSeconds / 60)}m {session.totalElapsedSeconds % 60}s
                    </span>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    {session.isClockRunning ? (
                      <button
                        onClick={() => handleControl('pause')}
                        disabled={isLoading}
                        className="flex-1 flex items-center justify-center space-x-1 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold border border-amber-400 cursor-pointer"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </button>
                    ) : session.status === 'lobby' ? (
                      <button
                        onClick={() => handleControl('start_exercise')}
                        disabled={isLoading}
                        className="flex-1 flex items-center justify-center space-x-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold border border-emerald-400 cursor-pointer"
                        title="Start the exercise and the round 1 clock"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Start</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleControl('resume')}
                        disabled={isLoading}
                        className="flex-1 flex items-center justify-center space-x-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold border border-emerald-400 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Resume</span>
                      </button>
                    )}

                  </div>
                </div>

                {/* Inject timeline (replaces Previous / Next) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span className="uppercase text-slate-500">Inject timeline</span>
                    <span>{sentCount} of {MSEL.length} sent</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MSEL.map((m) => {
                      const st = injectState(m.id).state;
                      const isNext = nextInject?.id === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setActiveTab('evidence')}
                          title={`${m.code} ${m.title} — ${st === 'waiting' ? 'not sent yet' : st === 'sent' ? 'sent, waiting for a response' : 'done'}`}
                          className={`px-2 py-1 text-[11px] font-mono border cursor-pointer ${
                            st === 'done'
                              ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800'
                              : st === 'sent'
                              ? 'bg-amber-950/70 text-amber-300 border-amber-700'
                              : isNext
                              ? 'bg-slate-900 text-white border-slate-400'
                              : 'bg-slate-950 text-slate-500 border-slate-800'
                          }`}
                        >
                          {m.code}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-3 text-[10px] font-mono text-slate-500">
                    <span><span className="inline-block w-2 h-2 bg-slate-600 mr-1" />Not sent</span>
                    <span><span className="inline-block w-2 h-2 bg-amber-500 mr-1" />Sent, waiting for response</span>
                    <span><span className="inline-block w-2 h-2 bg-emerald-500 mr-1" />Done</span>
                  </div>
                  {nextInject ? (
                    <div className="p-2.5 bg-slate-950 border border-slate-800 text-xs space-y-0.5">
                      <div className="text-slate-200">
                        <span className="font-mono text-amber-400">Next: {nextInject.code}</span> {nextInject.title}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Fires: {describeTrigger(nextInject)}
                        {(() => {
                          const due = dueAt(nextInject);
                          if (due === null) return null;
                          const realSec = Math.max(0, Math.round(((due - scenarioNow) * speed) / 60));
                          return (
                            <span className="text-slate-300">
                              {' '}· at {formatScenarioTime(due)}
                              {session.status === 'active' ? ` (about ${realSec >= 60 ? `${Math.round(realSec / 60)} min` : `${realSec} sec`} real time)` : ''}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="text-[11px] text-slate-500">For: {nextInject.targetTeams.map((t) => EVIDENCE_TARGET_LABELS[t]).join(' + ')}</div>
                    </div>
                  ) : (
                    <div className="p-2.5 bg-emerald-950/40 border border-emerald-800 text-xs text-emerald-300">All injects have been sent.</div>
                  )}
                </div>
              </div>

              {/* Proposals Feed from Players */}
              <div className="p-4 bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider font-mono">
                    Participant Proposals ({session.proposals.length})
                  </h3>
                  <span className="text-[10px] text-slate-500 font-mono">Updated via SSE Stream</span>
                </div>

                {session.proposals.length === 0 ? (
                  <p className="text-xs text-slate-500 italic py-3 text-center">
                    No proposals submitted yet. Participants are reviewing evidence and discussing.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {session.proposals.map((prop) => (
                      <div
                        key={prop.id}
                        className="p-2.5 bg-slate-950 border border-slate-800 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-200">
                            {prop.participantName}{' '}
                            <span className="text-slate-500 font-normal">({prop.roleId})</span>
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            Inject {prop.partId} • {prop.upvotes.length} votes
                          </span>
                        </div>
                        <p className="text-slate-300">{prop.customActionText}</p>
                        {prop.rationale && (
                          <p className="text-[11px] text-slate-400 italic">Rationale: {prop.rationale}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Col: Live Session Summary */}
            <div className="space-y-5">
              {/* Discussion Log Stream */}
              <div className="p-4 bg-slate-900 border border-slate-800 space-y-2">
                <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider font-mono">
                  Master Chronolog Feed
                </h3>
                <div className="h-48 overflow-y-auto space-y-1.5 text-xs pr-1 font-mono">
                  {session.discussionLog.map((log) => (
                    <div
                      key={log.id}
                      className={`p-1.5 border-l-2 text-[11px] ${
                        log.isSystemNotice
                          ? 'border-amber-500 bg-amber-950/20 text-amber-200'
                          : 'border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>{log.participantName}</span>
                        <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                      </div>
                      <div className="text-slate-200">{log.message}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: ROSTER */}
        {activeTab === 'roster' && (() => {
          const teamIds = Object.keys(EXERCISE_TEAMS) as TeamId[];
          const allSeats = teamIds.flatMap((t) => getSessionRoles(session, t));
          const botCount = allSeats.filter((r) => isBotRole(session, r.id)).length;
          const filledCount = allSeats.filter((r) => !isBotRole(session, r.id) && session.claimedRoleTokens[r.id]).length;
          const humanSeats = allSeats.length - botCount;
          return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-white uppercase font-mono">
                  Command Center Seats
                </h2>
                <p className="text-xs text-slate-400 max-w-xl">
                  Set up each command center before you start. Add or remove seats, and switch any seat between a person and an AI bot. Bot seats cannot be picked by players.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-mono">
                <span className="text-emerald-400 bg-emerald-950/80 px-2.5 py-1 border border-emerald-800">
                  {filledCount} / {humanSeats} player seats filled
                </span>
                <span className="text-violet-300 bg-violet-950/60 px-2.5 py-1 border border-violet-800">
                  {botCount} AI bot {botCount === 1 ? 'seat' : 'seats'}
                </span>
              </div>
            </div>

            {seatError && (
              <div className="p-2.5 text-xs bg-rose-950/60 border border-rose-800 text-rose-200 flex items-center justify-between">
                <span>{seatError}</span>
                <button type="button" onClick={() => setSeatError(null)} className="text-rose-300 hover:text-white cursor-pointer">Dismiss</button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {teamIds.map((teamId) => {
                const team = EXERCISE_TEAMS[teamId];
                const seats = getSessionRoles(session, teamId);
                const canAdd = seats.length < MAX_SEATS_PER_TEAM;
                return (
                <div
                  key={team.id}
                  className="bg-slate-900 border border-slate-800 flex flex-col overflow-hidden"
                  style={{ borderTopColor: team.color, borderTopWidth: '3px' }}
                >
                  <div className="p-3 bg-slate-900/90 border-b border-slate-800 flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center space-x-2">
                        {team.id === 'tech' && <Crown className="w-4 h-4 text-blue-400" />}
                        {team.id === 'security' && <Shield className="w-4 h-4 text-cyan-400" />}
                        <h3 className="text-xs font-bold text-white uppercase">{team.name}</h3>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">{team.subtitle} · {seats.length} {seats.length === 1 ? 'seat' : 'seats'}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canAdd || isLoading}
                      onClick={() => handleSeatControl('add_seat', { teamId })}
                      className="shrink-0 px-2.5 py-1.5 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title={canAdd ? 'Add a seat to this command center' : `Maximum ${MAX_SEATS_PER_TEAM} seats`}
                    >
                      + Add seat
                    </button>
                  </div>

                  <div className="p-3 space-y-3 flex-1">
                    {seats.map((role) => {
                      const isBot = isBotRole(session, role.id);
                      const claimantToken = session.claimedRoleTokens[role.id];
                      const claimant = !isBot && claimantToken ? session.participants[claimantToken] : null;
                      const isLead = role.decisionAuthority === 'Primary Decision Maker';

                      return (
                        <div
                          key={role.id}
                          className={`p-2.5 border text-xs space-y-1.5 transition-colors ${
                            isBot
                              ? 'bg-violet-950/30 border-violet-800/80'
                              : claimant
                              ? 'bg-slate-950 border-emerald-800/80'
                              : 'bg-slate-950/50 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-200">{role.title}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.2 bg-slate-800 text-slate-400 border border-slate-700">
                              {role.callsign}
                            </span>
                          </div>

                          <div className="text-[11px] text-slate-400">
                            <span className="text-amber-400/90 font-mono">Authority:</span>{' '}
                            {role.decisionAuthority}
                          </div>

                          <div className="pt-1.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                            {isBot ? (
                              <span className="font-mono text-violet-300 font-semibold">AI bot</span>
                            ) : claimant ? (
                              <div className="flex items-center space-x-1.5">
                                <span className={`w-2 h-2 rounded-full ${claimant.isOnline ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                                <span className="font-mono text-emerald-300 font-semibold">{claimant.displayName}</span>
                              </div>
                            ) : (
                              <span className="text-slate-500 font-mono italic">Waiting for a player</span>
                            )}

                            <div className="flex items-center gap-1.5">
                              <div className="flex border border-slate-700" role="group" aria-label={`${role.title}: player or AI bot`}>
                                <button
                                  type="button"
                                  disabled={isLoading || !isBot}
                                  onClick={() => handleSeatControl('set_seat_mode', { roleId: role.id, mode: 'human' })}
                                  className={`px-2 py-1 text-[10px] font-mono cursor-pointer disabled:cursor-default ${!isBot ? 'bg-emerald-700 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'}`}
                                  aria-pressed={!isBot}
                                >
                                  Player
                                </button>
                                <button
                                  type="button"
                                  disabled={isLoading || isBot}
                                  onClick={() => {
                                    if (claimant && !window.confirm(`${claimant.displayName} is in this seat. Switch it to an AI bot? They will go back to the role list on their phone.`)) return;
                                    handleSeatControl('set_seat_mode', { roleId: role.id, mode: 'bot' });
                                  }}
                                  className={`px-2 py-1 text-[10px] font-mono cursor-pointer disabled:cursor-default ${isBot ? 'bg-violet-700 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'}`}
                                  aria-pressed={isBot}
                                >
                                  AI bot
                                </button>
                              </div>
                              {!isLead && (
                                <button
                                  type="button"
                                  disabled={isLoading || seats.length <= MIN_SEATS_PER_TEAM}
                                  onClick={() => {
                                    const msg = claimant
                                      ? `Remove the ${role.title} seat? ${claimant.displayName} will go back to the role list on their phone.`
                                      : `Remove the ${role.title} seat?`;
                                    if (window.confirm(msg)) handleSeatControl('remove_seat', { roleId: role.id });
                                  }}
                                  className="px-2 py-1 text-[10px] font-mono text-red-400 hover:text-red-300 border border-red-900/70 cursor-pointer disabled:opacity-40"
                                  title="Remove this seat"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500">
              The team lead seat can't be removed, but you can switch it to an AI bot. The other command centers (Crisis, Operations, Finance &amp; Legal, Commercial &amp; Comms, Government) are always AI bots.
            </p>
          </div>
          );
        })()}

        {/* TAB: EVIDENCE */}
        {activeTab === 'evidence' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-white uppercase font-mono">
                  Inject Console (MSEL)
                </h2>
                <p className="text-xs text-slate-400 max-w-2xl">
                  Injects fire on their own after you press Start: some right after the one before, some after scenario time passes, some when a team answers. Each one shows who it is for, what triggers it and what it waits for. Use Send now to push one early.
                </p>
              </div>
              <div className="flex border border-slate-700 text-[11px] font-mono" role="group" aria-label="Show injects for">
                {([['all', 'All'], ['tech', 'Technical CC'], ['security', 'Security CC']] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setEvidenceFilter(key)}
                    aria-pressed={evidenceFilter === key}
                    className={`px-2.5 py-1 cursor-pointer ${evidenceFilter === key ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-slate-900 text-slate-300 hover:text-white'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {MSEL.filter((m) => evidenceFilter === 'all' || m.targetTeams.includes(evidenceFilter)).map((m) => {
                const ev = packetById(m.id);
                const st = injectState(m.id);
                const due = st.state === 'waiting' ? dueAt(m) : null;
                const statusLabel =
                  st.state === 'done' ? 'Done' : st.state === 'sent' ? 'Sent · waiting for response' : nextInject?.id === m.id ? 'Next up' : 'Not sent yet';
                return (
                  <div
                    key={m.id}
                    className={`p-3.5 border text-xs space-y-2 ${
                      st.state === 'done'
                        ? 'bg-slate-900 border-emerald-700/80'
                        : st.state === 'sent'
                        ? 'bg-slate-900 border-amber-600/80'
                        : 'bg-slate-950/80 border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-amber-400">{m.code}</span>
                        <span className="font-mono font-bold text-slate-200">{m.title}</span>
                        {ev && (
                          <span className="text-[10px] font-mono px-1.5 py-0.2 bg-slate-800 text-slate-400 border border-slate-700">{ev.classification}</span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-mono font-semibold px-2 py-0.5 border ${
                          st.state === 'done'
                            ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                            : st.state === 'sent'
                            ? 'bg-amber-950 text-amber-300 border-amber-700'
                            : 'bg-slate-900 text-slate-400 border-slate-700'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
                      <div>
                        <div className="font-mono uppercase text-[10px] text-slate-500">Target</div>
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {m.targetTeams.map((t) => (
                            <span
                              key={t}
                              className={`font-mono font-semibold px-1.5 py-0.5 border ${
                                t === 'tech' ? 'bg-blue-950/70 text-blue-300 border-blue-800' : 'bg-cyan-950/70 text-cyan-300 border-cyan-800'
                              }`}
                            >
                              {EVIDENCE_TARGET_LABELS[t]}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="font-mono uppercase text-[10px] text-slate-500">Trigger</div>
                        <div className="text-slate-300 mt-0.5">
                          {describeTrigger(m)}
                          {due !== null && <span className="text-slate-400"> · due {formatScenarioTime(due)}</span>}
                        </div>
                      </div>
                      <div>
                        <div className="font-mono uppercase text-[10px] text-slate-500">Waits for</div>
                        <div className="text-slate-300 mt-0.5">{describeCompletion(m)}</div>
                      </div>
                    </div>

                    {ev && <p className="text-slate-300 leading-relaxed">{ev.summary}</p>}

                    {st.responses.length > 0 && (
                      <div className="space-y-1">
                        {st.responses.map((r, i) => (
                          <div key={i} className="p-2 bg-slate-950 border-l-2 border-emerald-600 text-[11px]">
                            <span className="font-mono text-emerald-300">{EVIDENCE_TARGET_LABELS[r.teamId]} · {r.participantName}</span>
                            <span className="text-slate-500 font-mono"> at {formatScenarioTime(r.atScenarioMinute)}</span>
                            <div className="text-slate-200 mt-0.5">{r.text}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-slate-400">
                        {typeof st.sentAtScenarioMinute === 'number'
                          ? `Sent ${formatScenarioTime(st.sentAtScenarioMinute)}${st.sentBy === 'range_master' ? ' by Range Master' : ' automatically'}`
                          : ev
                          ? `Category: ${ev.category}`
                          : ''}
                      </span>
                      {st.state === 'waiting' && (
                        <button
                          onClick={() => handleControl('send_inject', { injectId: m.id })}
                          disabled={isLoading}
                          className="flex items-center space-x-1 px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white font-mono text-[11px] cursor-pointer"
                          title="Send this inject now instead of waiting for its trigger"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Send now</span>
                        </button>
                      )}
                      {st.state === 'sent' && (
                        <button
                          onClick={() => handleControl('mark_inject_done', { injectId: m.id })}
                          disabled={isLoading}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 font-mono text-[11px] cursor-pointer"
                          title="Use when the team answered out loud instead of in the app"
                        >
                          Mark answered
                        </button>
                      )}
                      {st.state === 'done' && (
                        <span className="flex items-center space-x-1 text-emerald-400 font-mono text-[11px]">
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Done{typeof st.doneAtScenarioMinute === 'number' ? ` ${formatScenarioTime(st.doneAtScenarioMinute)}` : ''}</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB: INTEL */}
        {activeTab === 'intel' && (
          <div className="space-y-4">
            <div className="p-3 bg-red-950/40 border border-red-800 text-xs space-y-1">
              <div className="flex items-center space-x-2 text-red-400 font-mono font-semibold">
                <AlertTriangle className="w-4 h-4" />
                <span>CONFIDENTIAL RANGE MASTER INTELLIGENCE — NOT FOR PLAYERS</span>
              </div>
              <p className="text-slate-300">
                Adversary tactics (Black Current & Raven AI), deliberate cognitive traps, probing questions, and regulatory compliance tripwires for Inject {currentPart.id}.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Adversary Strategy */}
              <div className="p-4 bg-slate-900 border border-slate-800 space-y-2">
                <h4 className="font-mono text-amber-400 font-semibold uppercase">
                  Raven / Black Current Maneuvers
                </h4>
                <p className="text-slate-300 leading-relaxed">
                  {currentPart.facilitatorGuidance.adversaryStrategy}
                </p>
              </div>

              {/* Deliberate Traps */}
              <div className="p-4 bg-slate-900 border border-slate-800 space-y-2">
                <h4 className="font-mono text-red-400 font-semibold uppercase">
                  Deliberate Table Traps
                </h4>
                <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                  {currentPart.facilitatorGuidance.deliberateTraps.map((trap, i) => (
                    <li key={i}>{trap}</li>
                  ))}
                </ul>
              </div>

              {/* Probing Facilitator Questions */}
              <div className="p-4 bg-slate-900 border border-slate-800 space-y-2">
                <h4 className="font-mono text-blue-400 font-semibold uppercase">
                  Probing Questions for Discussion
                </h4>
                <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                  {currentPart.facilitatorGuidance.probingQuestions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>

              {/* Regulatory Considerations */}
              <div className="p-4 bg-slate-900 border border-slate-800 space-y-2">
                <h4 className="font-mono text-purple-400 font-semibold uppercase">
                  Regulatory & Legal Tripwires
                </h4>
                <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                  {currentPart.facilitatorGuidance.regulatoryConsiderations.map((reg, i) => (
                    <li key={i}>{reg}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* TAB: EVALUATOR & AAR */}
        {activeTab === 'evaluator' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-white uppercase font-mono">
                  Evaluator Rubric & After-Action Review (AAR)
                </h2>
                <p className="text-xs text-slate-400">
                  Assess team performance across four operational dimensions and award scenario achievements.
                </p>
              </div>
              <button
                onClick={handleExportAAR}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono border border-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export AAR Report (JSON)</span>
              </button>
            </div>

            {/* Rubric Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-3.5 bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-blue-400 font-semibold">Operational Continuity</span>
                  <span className="text-white font-bold">{evalScores.operationalContinuity}/25</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="25"
                  value={evalScores.operationalContinuity}
                  onChange={(e) =>
                    setEvalScores({ ...evalScores, operationalContinuity: parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-blue-500 cursor-pointer"
                />
                <p className="text-[10px] text-slate-400">Containment vs payment pipe availability balance.</p>
              </div>

              <div className="p-3.5 bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-purple-400 font-semibold">Regulatory Compliance</span>
                  <span className="text-white font-bold">{evalScores.regulatoryCompliance}/25</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="25"
                  value={evalScores.regulatoryCompliance}
                  onChange={(e) =>
                    setEvalScores({ ...evalScores, regulatoryCompliance: parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-purple-500 cursor-pointer"
                />
                <p className="text-[10px] text-slate-400">72-hr NYDFS 500, SEC 8-K, and evidence chain.</p>
              </div>

              <div className="p-3.5 bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-teal-400 font-semibold">Customer Trust</span>
                  <span className="text-white font-bold">{evalScores.customerTrust}/25</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="25"
                  value={evalScores.customerTrust}
                  onChange={(e) =>
                    setEvalScores({ ...evalScores, customerTrust: parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-teal-500 cursor-pointer"
                />
                <p className="text-[10px] text-slate-400">Branch teller liquidity caps and truthful PR scripts.</p>
              </div>

              <div className="p-3.5 bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-amber-400 font-semibold">Financial Prudence</span>
                  <span className="text-white font-bold">{evalScores.financialPrudence}/25</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="25"
                  value={evalScores.financialPrudence}
                  onChange={(e) =>
                    setEvalScores({ ...evalScores, financialPrudence: parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-amber-500 cursor-pointer"
                />
                <p className="text-[10px] text-slate-400">Overdraft protection, Fed window timing, OFAC adherence.</p>
              </div>
            </div>

            {/* Evaluator Notes & Badges */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-900 border border-slate-800 space-y-3">
                <h4 className="text-xs font-mono font-semibold text-slate-300 uppercase">
                  Evaluator Observations & Recommendations
                </h4>
                <textarea
                  rows={4}
                  value={evalScores.evaluatorNotes}
                  onChange={(e) => setEvalScores({ ...evalScores, evaluatorNotes: e.target.value })}
                  placeholder="Record table dynamics, delayed decisions, or commendable team communication..."
                  className="w-full bg-slate-950 border border-slate-800 p-2 text-xs text-slate-200 font-sans focus:outline-none focus:border-amber-500"
                />
                <button
                  onClick={handleSaveEvaluation}
                  disabled={isLoading}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium cursor-pointer"
                >
                  Save Rubric Scores
                </button>
              </div>

              <div className="p-4 bg-slate-900 border border-slate-800 space-y-3">
                <h4 className="text-xs font-mono font-semibold text-slate-300 uppercase">
                  Award Table Achievements
                </h4>
                <div className="space-y-2">
                  {ACHIEVEMENTS.map((ach) => {
                    const isAwarded = evalScores.awardedBadges.includes(ach.id);
                    return (
                      <div
                        key={ach.id}
                        onClick={() => toggleBadge(ach.id)}
                        className={`p-2 border text-xs cursor-pointer flex items-center justify-between transition-colors ${
                          isAwarded
                            ? 'bg-amber-950/40 border-amber-500 text-amber-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <div>
                          <div className="font-semibold text-slate-200">{ach.title}</div>
                          <div className="text-[10px] text-slate-400">{ach.description}</div>
                        </div>
                        <Award
                          className={`w-4 h-4 ml-2 flex-shrink-0 ${
                            isAwarded ? 'text-amber-400' : 'text-slate-600'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Emergency Halt Confirmation Modal */}
      {isHaltConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-red-600 max-w-md w-full p-5 space-y-4">
            <div className="flex items-center space-x-2 text-red-400 font-mono font-bold text-sm">
              <AlertOctagon className="w-5 h-5 text-red-500 animate-pulse" />
              <span>CONFIRM EMERGENCY EXERCISE HALT</span>
            </div>
            <p className="text-xs text-slate-300">
              This initiates an immediate tabletop stop across all player devices. Use only if a real-world cybersecurity or banking incident occurs, or if catastrophic facilitator disruption arises.
            </p>
            <div className="space-y-1">
              <label className="text-[10px] text-slate-400 uppercase font-mono">Halt Notice Text:</label>
              <input
                type="text"
                value={haltReasonInput}
                onChange={(e) => setHaltReasonInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 p-2 text-xs text-red-200 font-mono"
              />
            </div>
            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                onClick={() => setIsHaltConfirmOpen(false)}
                className="px-3 py-1.5 bg-slate-800 text-slate-300 text-xs border border-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setIsHaltConfirmOpen(false);
                  handleControl('emergency_halt', { haltReason: haltReasonInput });
                }}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-mono font-bold cursor-pointer"
              >
                EXECUTE EXERCISE STOP
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
