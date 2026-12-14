import { useCallback, useEffect, useRef, useState } from 'react';
import type { ControllerConfig } from '@/lib/physics';
import { DEFAULT_CONFIG, clamp, computeAngularVelocity, wrapAngleDeg } from '@/lib/physics';
import type { GyroState } from '@/lib/aimlabs';
import { cm360FromMouse, computeGyroOutputs, sensFromCm360 } from '@/lib/aimlabs';
import type { ArenaMode, ArenaPattern, HistoryEntry, SessionState, TargetState } from '@/lib/calibration';
import {
  computeSessionRecommendations,
  createSession,
  createTarget,
  handleFlickShot,
  recordHistoryEntry,
  resetSessionMetrics,
  spawnFlickTarget,
  updateTarget,
} from '@/lib/calibration';
import { getAngularErrorToTarget, render3DArena } from '@/lib/arena3d';
import { drawCircularity, drawCompactRadar, drawPollingRate, drawResponseCurve } from '@/lib/draw';

export type TabId = 'arena' | 'config' | 'audit';

export interface PsaState {
  param: 'hipfire' | 'ads';
  step: number;
  maxSteps: number;
  base: number;
  low: number;
  high: number;
  done: boolean;
  testing: { param: 'hipfire' | 'ads'; label: string; value: number; savedValue: number } | null;
}

export interface HudSnapshot {
  lockState: 'waiting' | 'locked' | 'tracking' | 'free';
  timerText: string;
  progressPct: number;
  leadLagVal: number;
  markerPct: number;
  markerGood: boolean;
  transient: boolean;
  showGainBox: boolean;
  gainBase: number;
  gainMult: number;
  gainEff: number;
  radarMag: number;
  radarXY: string;
  radarVel: number;
}

export interface EngineSnapshot {
  gpConnected: boolean;
  gpName: string;
  pollingHz: number;
  isADS: boolean;
  dzCapturing: boolean;
  dzPct: number;
  circErrorPct: number;
}

const fmtTimer = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export function useCalibratorEngine(showToast: (msg: string, tone?: string) => void) {
  const configRef = useRef<ControllerConfig>({ ...DEFAULT_CONFIG });
  const gyroRef = useRef<GyroState>({
    dpi: 800, sens: 1.35, cm360: 38.5, vertRatio: 0.6,
    rws: 2.45, vertRws: 1.47, steamDots: 2646, tightening: 2.6,
  });
  const camRef = useRef({ yaw: 0, pitch: 0 });
  const targetRef = useRef<TargetState>(createTarget());
  const sessionRef = useRef<SessionState>(createSession());
  const historyRef = useRef<HistoryEntry[]>([]);
  const psaRef = useRef<PsaState>({
    param: 'hipfire', step: 1, maxSteps: 5, base: 260, low: 130, high: 390,
    done: false, testing: null,
  });
  const auditRef = useRef({
    capturingDZ: false, dzStartTime: 0, dzMaxNoise: 0,
    circSectors: new Array(72).fill(0) as number[], circErrorPct: 0,
  });
  const inputRef = useRef({
    gpConnected: false, gpName: '', rawX: 0, rawY: 0, isADS: false,
    prevFire: false, prevRecenter: false,
    lastPollTime: 0, pollIntervals: [] as number[], pollingHz: 0,
    hzHistory: new Array(60).fill(0) as number[],
    pointerLocked: false, mouseDragging: false,
    lastMouseX: 0, lastMouseY: 0,
    mouseDeltaYaw: 0, mouseDeltaPitch: 0, mouseADS: false,
  });
  const modeRef = useRef<{ mode: ArenaMode; pattern: ArenaPattern; duration: number; adaptive: boolean; liveGain: number }>({
    mode: 'tracking', pattern: 'sine', duration: 60, adaptive: false, liveGain: 1.0,
  });
  const tabRef = useRef<TabId>('arena');

  const [activeTab, setActiveTabState] = useState<TabId>('arena');
  const [arenaMode, setArenaModeState] = useState<ArenaMode>('tracking');
  const [pattern, setPatternState] = useState<ArenaPattern>('sine');
  const [duration, setDurationState] = useState(60);
  const [adaptiveGain, setAdaptiveGainState] = useState(false);
  const [config, setConfig] = useState<ControllerConfig>({ ...DEFAULT_CONFIG });
  const [gyro, setGyro] = useState<GyroState>({ ...gyroRef.current });
  const [session, setSession] = useState<SessionState>(createSession());
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [psa, setPsa] = useState<PsaState>({ ...psaRef.current });
  const [hud, setHud] = useState<HudSnapshot>({
    lockState: 'waiting', timerText: '00:00 / 01:00', progressPct: 0,
    leadLagVal: 0, markerPct: 50, markerGood: true, transient: false,
    showGainBox: false, gainBase: 260, gainMult: 1, gainEff: 260,
    radarMag: 0, radarXY: '0.00 / 0.00', radarVel: 0,
  });
  const [engine, setEngine] = useState<EngineSnapshot>({
    gpConnected: false, gpName: '', pollingHz: 0, isADS: false,
    dzCapturing: false, dzPct: 0, circErrorPct: 0,
  });

  const arenaCanvasRef = useRef<HTMLCanvasElement>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement>(null);
  const circCanvasRef = useRef<HTMLCanvasElement>(null);
  const curveCanvasRef = useRef<HTMLCanvasElement>(null);
  const hzCanvasRef = useRef<HTMLCanvasElement>(null);

  const syncConfig = useCallback(() => {
    setConfig({ ...configRef.current });
  }, []);

  const syncPsa = useCallback(() => {
    setPsa({ ...psaRef.current });
  }, []);

  const switchTab = useCallback((tab: TabId) => {
    tabRef.current = tab;
    setActiveTabState(tab);
  }, []);

  const recenterCamera = useCallback(() => {
    camRef.current.yaw = 0;
    camRef.current.pitch = 0;
  }, []);

  const setArenaMode = useCallback((mode: ArenaMode) => {
    modeRef.current.mode = mode;
    setArenaModeState(mode);
    const m = modeRef.current;
    if (mode === 'tracking') {
      // keep adaptive as-is
    } else {
      m.adaptive = false;
      m.liveGain = 1.0;
      setAdaptiveGainState(false);
      if (mode === 'flick') spawnFlickTarget(targetRef.current, camRef.current.yaw, camRef.current.pitch);
    }
    resetSessionMetrics(sessionRef.current);
    setSession({ ...sessionRef.current });
  }, []);

  const setPattern = useCallback((p: ArenaPattern) => {
    modeRef.current.pattern = p;
    setPatternState(p);
    targetRef.current.time = 0;
  }, []);

  const setDuration = useCallback((d: number) => {
    modeRef.current.duration = d;
    setDurationState(d);
  }, []);

  const setAdaptiveGain = useCallback((on: boolean) => {
    const m = modeRef.current;
    m.adaptive = on && m.mode === 'tracking';
    m.liveGain = 1.0;
    setAdaptiveGainState(m.adaptive);
  }, []);

  const setConfigField = useCallback(<K extends keyof ControllerConfig>(key: K, value: number) => {
    configRef.current[key] = value as ControllerConfig[K];
    syncConfig();
  }, [syncConfig]);

  const updateGyroFromMouse = useCallback((dpi: number, sens: number) => {
    const g = gyroRef.current;
    g.dpi = Math.max(50, dpi || 800);
    g.sens = Math.max(0.01, sens || 1.35);
    g.cm360 = clamp(cm360FromMouse(g.dpi, g.sens), 4, 150);
    computeGyroOutputs(g);
    setGyro({ ...g });
  }, []);

  const updateGyroFromCm = useCallback((dpi: number, cm360: number) => {
    const g = gyroRef.current;
    g.dpi = Math.max(50, dpi || 800);
    g.cm360 = clamp(cm360 || 38.5, 4, 150);
    g.sens = sensFromCm360(g.dpi, g.cm360);
    computeGyroOutputs(g);
    setGyro({ ...g });
  }, []);

  const setGyroVertRatio = useCallback((pct: number) => {
    const g = gyroRef.current;
    g.vertRatio = (pct || 60) / 100;
    computeGyroOutputs(g);
    setGyro({ ...g });
  }, []);

  const finishSession = useCallback((manualStop: boolean) => {
    const s = sessionRef.current;
    s.running = false;
    const m = modeRef.current;
    computeSessionRecommendations(s, configRef.current, m.mode, m.adaptive, m.liveGain);
    const entry = recordHistoryEntry(s, configRef.current, m.mode);
    if (entry) {
      historyRef.current = [entry, ...historyRef.current].slice(0, 15);
      setHistory(historyRef.current);
    }
    setSession({ ...s });
    showToast(manualStop ? 'Сесію зупинено. Результати проаналізовано.' : 'Калібрування завершено! Можеш застосувати результат.', 'emerald');
  }, [showToast]);

  const toggleSession = useCallback(() => {
    const s = sessionRef.current;
    if (s.running) {
      finishSession(true);
      return;
    }
    resetSessionMetrics(s);
    recenterCamera();
    s.running = true;
    if (modeRef.current.mode === 'flick') {
      spawnFlickTarget(targetRef.current, camRef.current.yaw, camRef.current.pitch);
    }
    setSession({ ...s });
    showToast(`Сесія (${modeRef.current.duration}с) запущена!`, 'cyan');
  }, [finishSession, recenterCamera, showToast]);

  const loadHistoryEntry = useCallback((idx: number) => {
    const item = historyRef.current[idx];
    if (!item) return;
    if (item.recHip) configRef.current.yawDegPerSec = item.recHip;
    if (item.recAds) configRef.current.adsMultiplier = item.recAds;
    if (item.recCurve) configRef.current.curveExponent = item.recCurve;
    syncConfig();
    showToast('Параметри сесії відновлено!', 'cyan');
  }, [showToast, syncConfig]);

  const clearHistory = useCallback(() => {
    historyRef.current = [];
    setHistory([]);
    showToast('Історію сесій очищено.', 'amber');
  }, [showToast]);

  const applyCalibration = useCallback(() => {
    const s = sessionRef.current;
    const m = modeRef.current;
    computeSessionRecommendations(s, configRef.current, m.mode, m.adaptive, m.liveGain);
    let applied = false;

    if (m.adaptive && m.mode === 'tracking' && Math.abs(m.liveGain - 1.0) > 0.01) {
      configRef.current.yawDegPerSec = Math.round(clamp(configRef.current.yawDegPerSec * m.liveGain, 80, 550));
      m.liveGain = 1.0;
      applied = true;
    } else if (s.recHipYaw !== null) {
      configRef.current.yawDegPerSec = Math.round(s.recHipYaw);
      applied = true;
    }
    if (s.recAdsMult !== null) {
      configRef.current.adsMultiplier = Number(s.recAdsMult.toFixed(2));
      applied = true;
    }
    if (s.recCurveExp !== null) {
      configRef.current.curveExponent = Number(s.recCurveExp.toFixed(2));
      applied = true;
    }

    if (!applied) {
      showToast('Спочатку проведи коротку сесію (30с/60с), щоб зібрати достатньо даних.', 'amber');
      return;
    }

    syncConfig();
    initPsaInternal();
    setArenaMode('verify');
    showToast(`Застосовано 1:1 у Verify & Конфіг: ${Math.round(configRef.current.yawDegPerSec)} °/с, ADS ${configRef.current.adsMultiplier.toFixed(2)}x, Крива ${configRef.current.curveExponent.toFixed(2)}`, 'emerald');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setArenaMode, showToast, syncConfig]);

  function initPsaInternal() {
    const p = psaRef.current;
    p.step = 1;
    p.done = false;
    p.base = p.param === 'hipfire' ? configRef.current.yawDegPerSec : configRef.current.adsMultiplier;
    updatePsaBrackets();
    syncPsa();
  }

  function updatePsaBrackets() {
    const factors = [
      [0.65, 1.35],
      [0.78, 1.22],
      [0.86, 1.14],
      [0.92, 1.08],
      [0.96, 1.04],
    ];
    const p = psaRef.current;
    const idx = clamp(p.step - 1, 0, factors.length - 1);
    p.low = p.base * factors[idx][0];
    p.high = p.base * factors[idx][1];
  }

  const resetPsa = useCallback((param?: 'hipfire' | 'ads') => {
    const p = psaRef.current;
    if (param) p.param = param;
    p.step = 1;
    p.done = false;
    p.base = p.param === 'hipfire' ? configRef.current.yawDegPerSec : configRef.current.adsMultiplier;
    updatePsaBrackets();
    syncPsa();
  }, [syncPsa]);

  const testPsaInArena = useCallback((which: 'low' | 'high') => {
    const p = psaRef.current;
    const val = which === 'low' ? p.low : p.high;
    const isHip = p.param === 'hipfire';
    const savedValue = isHip ? configRef.current.yawDegPerSec : configRef.current.adsMultiplier;

    if (!p.testing) {
      p.testing = { param: p.param, label: which === 'low' ? 'Варіант A (Повільніше)' : 'Варіант B (Швидше)', value: val, savedValue };
    }
    if (isHip) configRef.current.yawDegPerSec = Math.round(val);
    else configRef.current.adsMultiplier = Number(val.toFixed(2));
    syncConfig();
    syncPsa();
    switchTab('arena');
    setArenaMode('verify');
  }, [setArenaMode, syncConfig, syncPsa, switchTab]);

  const returnFromPsaTest = useCallback(() => {
    const p = psaRef.current;
    if (p.testing) {
      if (p.testing.param === 'hipfire') configRef.current.yawDegPerSec = p.testing.savedValue;
      else configRef.current.adsMultiplier = p.testing.savedValue;
      p.testing = null;
      syncConfig();
      syncPsa();
    }
    switchTab('audit');
  }, [switchTab, syncConfig, syncPsa]);

  const pickPsaWinner = useCallback((which: 'low' | 'high') => {
    const p = psaRef.current;
    if (p.testing) {
      if (p.testing.param === 'hipfire') configRef.current.yawDegPerSec = p.testing.savedValue;
      else configRef.current.adsMultiplier = p.testing.savedValue;
      p.testing = null;
      syncConfig();
    }
    const chosen = which === 'low' ? p.low : p.high;
    p.base = 0.5 * (p.base + chosen);
    if (p.step >= p.maxSteps) {
      p.done = true;
    } else {
      p.step++;
      updatePsaBrackets();
    }
    syncPsa();
  }, [syncConfig, syncPsa]);

  const applyPsa = useCallback(() => {
    const p = psaRef.current;
    if (p.param === 'hipfire') {
      configRef.current.yawDegPerSec = clamp(Math.round(p.base), 80, 550);
    } else {
      configRef.current.adsMultiplier = clamp(Number(p.base.toFixed(2)), 0.2, 1.1);
    }
    syncConfig();
    showToast('PSA значення застосовано у Aimlabs Конфіг!', 'emerald');
    switchTab('config');
  }, [showToast, switchTab, syncConfig]);

  const startDZCapture = useCallback(() => {
    if (!inputRef.current.gpConnected) {
      showToast('Підключи геймпад і натисни будь-яку кнопку перед 2с тестом.', 'amber');
      return;
    }
    auditRef.current.capturingDZ = true;
    auditRef.current.dzStartTime = performance.now();
    auditRef.current.dzMaxNoise = 0;
    showToast('Відпусти правий стік на 2 секунди...', 'cyan');
  }, [showToast]);

  const resetCircularity = useCallback(() => {
    auditRef.current.circSectors.fill(0);
    auditRef.current.circErrorPct = 0;
    setEngine((e) => ({ ...e, circErrorPct: 0 }));
  }, []);

  const requestPointerLock = useCallback(() => {
    arenaCanvasRef.current?.requestPointerLock?.();
  }, []);

  // Main rAF loop
  useEffect(() => {
    let raf = 0;
    let lastFrameTime = performance.now();
    let uiTick = 0;
    let hudFlushCounter = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
      lastFrameTime = now;
      uiTick++;

      // Gamepad polling
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let activePad: Gamepad | null = null;
      for (let i = 0; i < pads.length; i++) {
        if (pads[i]) { activePad = pads[i]; break; }
      }
      const inp = inputRef.current;

      if (activePad) {
        if (!inp.gpConnected) {
          inp.gpConnected = true;
          inp.gpName = activePad.id.split('(')[0].trim() || activePad.id;
        }
        const rx = activePad.axes[2] || 0;
        const ry = activePad.axes[3] || 0;

        if (rx !== inp.rawX || ry !== inp.rawY) {
          const deltaMs = now - inp.lastPollTime;
          if (deltaMs > 0.4 && deltaMs < 100) {
            inp.pollIntervals.push(deltaMs);
            if (inp.pollIntervals.length > 32) inp.pollIntervals.shift();
            const avgMs = inp.pollIntervals.reduce((a, b) => a + b, 0) / inp.pollIntervals.length;
            inp.pollingHz = Math.round(1000 / avgMs);
            if (uiTick % 3 === 0) {
              inp.hzHistory.push(inp.pollingHz);
              inp.hzHistory.shift();
            }
          }
          inp.lastPollTime = now;
        }
        inp.rawX = rx;
        inp.rawY = ry;

        const l2 = activePad.buttons[6] ? activePad.buttons[6].value : 0;
        inp.isADS = (l2 > 0.25) || inp.mouseADS;

        const r2 = activePad.buttons[7] ? activePad.buttons[7].value : 0;
        const firePressed = r2 > 0.4 || (activePad.buttons[0] && activePad.buttons[0].pressed);
        if (firePressed && !inp.prevFire) {
          const angErr = getAngularErrorToTarget(camRef.current, targetRef.current.yaw, targetRef.current.pitch);
          handleFlickShot(targetRef.current, sessionRef.current, angErr);
        }
        inp.prevFire = firePressed;

        const recPressed = (activePad.buttons[11] && activePad.buttons[11].pressed) || (activePad.buttons[3] && activePad.buttons[3].pressed);
        if (recPressed && !inp.prevRecenter) recenterCamera();
        inp.prevRecenter = recPressed;

        // Circularity capture
        const rawMag = Math.hypot(rx, ry);
        const aud = auditRef.current;
        if (rawMag > 0.75) {
          const ang = (Math.atan2(ry, rx) + Math.PI * 2) % (Math.PI * 2);
          const sector = Math.floor((ang / (Math.PI * 2)) * 72) % 72;
          if (rawMag > aud.circSectors[sector]) {
            aud.circSectors[sector] = rawMag;
            const filled = aud.circSectors.filter((v) => v > 0.75);
            if (filled.length > 8) {
              aud.circErrorPct = (filled.reduce((acc, v) => acc + Math.abs(v - 1.0), 0) / filled.length) * 100;
            }
          }
        }

        if (aud.capturingDZ) {
          aud.dzMaxNoise = Math.max(aud.dzMaxNoise, rawMag);
          const elapsed = now - aud.dzStartTime;
          if (elapsed >= 2000) {
            aud.capturingDZ = false;
            const recDz = clamp(Math.ceil(aud.dzMaxNoise * 100) + 2, 2, 22);
            configRef.current.innerDeadzone = recDz / 100;
            syncConfig();
            showToast(`Шум спокою: ${(aud.dzMaxNoise * 100).toFixed(1)}% → Встановлено Inner Deadzone ${recDz}%`, 'emerald');
          }
        }
      } else {
        inp.isADS = inp.mouseADS;
      }

      const m = modeRef.current;

      if (tabRef.current === 'arena') {
        const gainToUse = (m.mode === 'tracking' && m.adaptive) ? m.liveGain : 1.0;
        const vel = computeAngularVelocity(inp.rawX, inp.rawY, inp.isADS, configRef.current, gainToUse);

        camRef.current.yaw = wrapAngleDeg(camRef.current.yaw + vel.yawVel * dt + inp.mouseDeltaYaw);
        camRef.current.pitch = clamp(camRef.current.pitch + vel.pitchVel * dt + inp.mouseDeltaPitch, -75, 75);
        inp.mouseDeltaYaw = 0;
        inp.mouseDeltaPitch = 0;

        const t = targetRef.current;
        const s = sessionRef.current;
        updateTarget(t, m.pattern, m.mode, camRef.current.yaw, camRef.current.pitch, dt, now, inp.rawX, vel.rNorm);

        const angErr = getAngularErrorToTarget(camRef.current, t.yaw, t.pitch);
        const targetAngRadius = Math.asin(clamp(t.radius / t.dist, 0, 1)) * (180 / Math.PI);
        const isLocked = angErr <= targetAngRadius;
        const inTransient = now < t.transientUntil;

        let signedLeadDeg = 0;
        if (m.mode !== 'flick' && Math.abs(t.yawVel) > 4) {
          const dYawCamMinusTarget = wrapAngleDeg(camRef.current.yaw - t.yaw);
          signedLeadDeg = dYawCamMinusTarget * Math.sign(t.yawVel);
          s.leadLagSmoothed = s.leadLagSmoothed * 0.88 + signedLeadDeg * 0.12;
        }

        if (s.running) {
          s.elapsed += dt;
          if (m.mode !== 'flick') {
            s.totalFrames++;
            if (isLocked) s.onTargetFrames++;
            s.angErrSum += angErr;
            s.angErrSqSum += angErr * angErr;

            const movingWithTarget = vel.rNorm > 0.06 && Math.sign(inp.rawX) === Math.sign(t.yawVel);
            if (!inTransient && movingWithTarget && Math.abs(t.yawVel) > 6 && angErr < 18) {
              const leadCorrection = clamp(1.0 - signedLeadDeg * 0.032, 0.7, 1.3);
              const impliedDegPerSec = (Math.abs(t.yawVel) / Math.max(0.08, vel.rCurved)) * leadCorrection;

              if (inp.isADS) {
                const impliedAdsMult = clamp(impliedDegPerSec / Math.max(50, configRef.current.yawDegPerSec), 0.18, 1.15);
                s.adsIdealSamples.push(impliedAdsMult);
              } else {
                s.hipIdealSamples.push(clamp(impliedDegPerSec, 75, 580));
              }

              if (m.mode === 'tracking' && m.adaptive && !inp.isADS) {
                const targetGain = clamp(impliedDegPerSec / Math.max(50, configRef.current.yawDegPerSec), 0.55, 1.85);
                m.liveGain = m.liveGain * 0.965 + targetGain * 0.035;
              }
            }
          }
          if (s.elapsed >= m.duration) finishSession(false);
        }

        // Render canvas
        const canvas = arenaCanvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          const rect = canvas.getBoundingClientRect();
          if (ctx && rect.width > 0 && rect.height > 0) {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const wantW = Math.round(rect.width * dpr);
            const wantH = Math.round(rect.height * dpr);
            if (canvas.width !== wantW || canvas.height !== wantH) {
              canvas.width = wantW;
              canvas.height = wantH;
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            render3DArena(
              ctx, rect.width, rect.height, camRef.current, configRef.current,
              inp.isADS, isLocked, t, m.mode
            );
          }
        }

        // Compact radar
        const radar = radarCanvasRef.current;
        if (radar) {
          const rctx = radar.getContext('2d');
          if (rctx) drawCompactRadar(rctx, inp.rawX, inp.rawY, configRef.current);
        }

        // HUD snapshot at ~30fps
        hudFlushCounter++;
        if (hudFlushCounter % 2 === 0) {
          const lockState = isLocked ? 'locked' : (s.running ? 'tracking' : 'free');
          setHud({
            lockState,
            timerText: `${fmtTimer(s.elapsed)} / ${fmtTimer(m.duration)}`,
            progressPct: clamp((s.elapsed / Math.max(1, m.duration)) * 100, 0, 100),
            leadLagVal: s.leadLagSmoothed,
            markerPct: 50 + clamp(s.leadLagSmoothed / 10.0, -1, 1) * 46,
            markerGood: Math.abs(s.leadLagSmoothed) < 1.2,
            transient: inTransient && m.mode !== 'flick',
            showGainBox: m.adaptive && m.mode === 'tracking',
            gainBase: Math.round(configRef.current.yawDegPerSec),
            gainMult: Number(m.liveGain.toFixed(2)),
            gainEff: Math.round(configRef.current.yawDegPerSec * m.liveGain),
            radarMag: Math.hypot(inp.rawX, inp.rawY),
            radarXY: `${inp.rawX.toFixed(2)} / ${inp.rawY.toFixed(2)}`,
            radarVel: Math.round(Math.hypot(vel.yawVel, vel.pitchVel)),
          });
        }
      } else if (tabRef.current === 'audit') {
        const aud = auditRef.current;
        setEngine((e) => {
          const patch: Partial<EngineSnapshot> = {};
          if (e.circErrorPct !== aud.circErrorPct) patch.circErrorPct = aud.circErrorPct;
          if (e.dzCapturing !== aud.capturingDZ) patch.dzCapturing = aud.capturingDZ;
          if (e.dzPct !== (aud.capturingDZ ? clamp(((now - aud.dzStartTime) / 2000) * 100, 0, 100) : 0)) {
            patch.dzPct = aud.capturingDZ ? clamp(((now - aud.dzStartTime) / 2000) * 100, 0, 100) : 0;
          }
          if (e.gpConnected !== inp.gpConnected) patch.gpConnected = inp.gpConnected;
          if (e.gpName !== inp.gpName) patch.gpName = inp.gpName;
          if (e.pollingHz !== inp.pollingHz) patch.pollingHz = inp.pollingHz;
          if (e.isADS !== inp.isADS) patch.isADS = inp.isADS;
          return Object.keys(patch).length ? { ...e, ...patch } : e;
        });

        const circ = circCanvasRef.current;
        if (circ) {
          const cctx = circ.getContext('2d');
          if (cctx) drawCircularity(cctx, inp.rawX, inp.rawY, aud.circSectors);
        }
        const curve = curveCanvasRef.current;
        if (curve) {
          const vctx = curve.getContext('2d');
          if (vctx) drawResponseCurve(vctx, configRef.current, inp.rawX, inp.rawY);
        }
        const hz = hzCanvasRef.current;
        if (hz) {
          const hctx = hz.getContext('2d');
          if (hctx) drawPollingRate(hctx, inp.hzHistory);
        }
      }

      // Slow snapshot every 10 frames
      if (uiTick % 10 === 0) {
        setEngine((e) => {
          const patch: Partial<EngineSnapshot> = {};
          if (e.gpConnected !== inp.gpConnected) patch.gpConnected = inp.gpConnected;
          if (e.gpName !== inp.gpName) patch.gpName = inp.gpName;
          if (e.pollingHz !== inp.pollingHz) patch.pollingHz = inp.pollingHz;
          if (e.isADS !== inp.isADS) patch.isADS = inp.isADS;
          return Object.keys(patch).length ? { ...e, ...patch } : e;
        });
        setSession({ ...sessionRef.current });
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finishSession, recenterCamera, showToast, syncConfig]);

  // Mouse / pointer-lock listeners
  useEffect(() => {
    const canvas = arenaCanvasRef.current;
    if (!canvas) return;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2) {
        inputRef.current.mouseADS = true;
      } else if (e.button === 0) {
        if (modeRef.current.mode === 'flick') {
          const angErr = getAngularErrorToTarget(camRef.current, targetRef.current.yaw, targetRef.current.pitch);
          handleFlickShot(targetRef.current, sessionRef.current, angErr);
        }
        if (!inputRef.current.pointerLocked) {
          inputRef.current.mouseDragging = true;
          inputRef.current.lastMouseX = e.clientX;
          inputRef.current.lastMouseY = e.clientY;
        }
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      const inp = inputRef.current;
      const adsScale = inp.mouseADS ? configRef.current.adsMultiplier : 1.0;
      const mouseDegPerPx = 0.08 * (configRef.current.yawDegPerSec / 260) * adsScale;
      if (inp.pointerLocked) {
        inp.mouseDeltaYaw += e.movementX * mouseDegPerPx;
        inp.mouseDeltaPitch -= e.movementY * mouseDegPerPx * configRef.current.pitchRatio;
      } else if (inp.mouseDragging) {
        const dx = e.clientX - inp.lastMouseX;
        const dy = e.clientY - inp.lastMouseY;
        inp.lastMouseX = e.clientX;
        inp.lastMouseY = e.clientY;
        inp.mouseDeltaYaw += dx * mouseDegPerPx * 1.4;
        inp.mouseDeltaPitch -= dy * mouseDegPerPx * 1.4 * configRef.current.pitchRatio;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) inputRef.current.mouseADS = false;
      if (e.button === 0) inputRef.current.mouseDragging = false;
    };

    const onContext = (e: MouseEvent) => e.preventDefault();

    const onKeyDown = (e: KeyboardEvent) => {
      if (tabRef.current !== 'arena') return;
      if (e.code === 'Space' && modeRef.current.mode === 'flick') {
        e.preventDefault();
        const angErr = getAngularErrorToTarget(camRef.current, targetRef.current.yaw, targetRef.current.pitch);
        handleFlickShot(targetRef.current, sessionRef.current, angErr);
      } else if (e.code === 'KeyR') {
        recenterCamera();
      }
    };

    const onPointerLockChange = () => {
      inputRef.current.pointerLocked = document.pointerLockElement === canvas;
    };

    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('contextmenu', onContext);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    return () => {
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('contextmenu', onContext);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
    };
  }, [recenterCamera]);

  return {
    activeTab, switchTab,
    arenaMode, setArenaMode,
    pattern, setPattern,
    duration, setDuration,
    adaptiveGain, setAdaptiveGain,
    config, setConfigField,
    gyro, updateGyroFromMouse, updateGyroFromCm, setGyroVertRatio,
    session,
    history, loadHistoryEntry, clearHistory,
    psa, resetPsa, testPsaInArena, returnFromPsaTest, pickPsaWinner, applyPsa,
    engine, hud,
    startDZCapture, resetCircularity,
    toggleSession, applyCalibration,
    recenterCamera, requestPointerLock,
    arenaCanvasRef, radarCanvasRef, circCanvasRef, curveCanvasRef, hzCanvasRef,
  };
}

