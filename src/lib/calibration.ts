import type { ControllerConfig } from './physics';
import { RAD2DEG, clamp, computeRobustStats, wrapAngleDeg } from './physics';

export type ArenaMode = 'tracking' | 'flick' | 'verify';
export type ArenaPattern = 'arc' | 'sine' | 'strafe';

export interface TargetState {
  dist: number;
  radius: number;
  yaw: number;
  pitch: number;
  yawVel: number;
  pitchVel: number;
  prevYawVelSign: number;
  time: number;
  transientUntil: number;
  flickNextWide: boolean;
  flickIsWide: boolean;
  flickInitSignYaw: number;
  flickCrossedCenter: boolean;
  flickOvershot: boolean;
  flickStoppedShort: boolean;
  flickUndershot: boolean;
  flickSpawnTime: number;
}

export interface SessionState {
  running: boolean;
  elapsed: number;
  totalFrames: number;
  onTargetFrames: number;
  angErrSum: number;
  angErrSqSum: number;
  hipIdealSamples: number[];
  adsIdealSamples: number[];
  leadLagSmoothed: number;
  wideTotal: number;
  wideOvershoots: number;
  wideUndershoots: number;
  microTotal: number;
  microOvershoots: number;
  microUndershoots: number;
  recHipYaw: number | null;
  recAdsMult: number | null;
  recCurveExp: number | null;
  curveDiagText: string;
}

export function createTarget(): TargetState {
  return {
    dist: 22,
    radius: 1.35,
    yaw: 0,
    pitch: 0,
    yawVel: 0,
    pitchVel: 0,
    prevYawVelSign: 0,
    time: 0,
    transientUntil: 0,
    flickNextWide: true,
    flickIsWide: true,
    flickInitSignYaw: 0,
    flickCrossedCenter: false,
    flickOvershot: false,
    flickStoppedShort: false,
    flickUndershot: false,
    flickSpawnTime: 0,
  };
}

export function createSession(): SessionState {
  return {
    running: false,
    elapsed: 0,
    totalFrames: 0,
    onTargetFrames: 0,
    angErrSum: 0,
    angErrSqSum: 0,
    hipIdealSamples: [],
    adsIdealSamples: [],
    leadLagSmoothed: 0,
    wideTotal: 0,
    wideOvershoots: 0,
    wideUndershoots: 0,
    microTotal: 0,
    microOvershoots: 0,
    microUndershoots: 0,
    recHipYaw: null,
    recAdsMult: null,
    recCurveExp: null,
    curveDiagText: 'Крива: очікування даних',
  };
}

export function resetSessionMetrics(s: SessionState) {
  Object.assign(s, createSession(), { running: s.running });
}

export function updateTarget(
  target: TargetState,
  pattern: ArenaPattern,
  mode: ArenaMode,
  camYaw: number,
  camPitch: number,
  dt: number,
  now: number,
  rawX: number,
  rNorm: number
) {
  if (mode === 'tracking' || mode === 'verify') {
    target.time += dt;
    target.radius = 1.35;
    const prevYaw = target.yaw;
    const prevPitch = target.pitch;

    if (pattern === 'arc') {
      target.yaw = Math.sin(target.time * 0.95) * 32;
      target.pitch = Math.sin(target.time * 0.45) * 5;
    } else if (pattern === 'sine') {
      target.yaw = Math.sin(target.time * 1.25) * 34;
      target.pitch = Math.sin(target.time * 0.9) * 8.5;
    } else {
      target.yaw = (0.65 * Math.sin(target.time * 1.45) + 0.35 * Math.sin(target.time * 2.9)) * 32;
      target.pitch = Math.cos(target.time * 1.1) * 5.5;
    }

    target.yawVel = wrapAngleDeg(target.yaw - prevYaw) / Math.max(0.001, dt);
    target.pitchVel = (target.pitch - prevPitch) / Math.max(0.001, dt);

    const curSign = Math.sign(target.yawVel);
    if (curSign !== 0 && target.prevYawVelSign !== 0 && curSign !== target.prevYawVelSign) {
      target.transientUntil = now + 250;
    }
    if (curSign !== 0) target.prevYawVelSign = curSign;
  } else {
    const dYawToTarget = wrapAngleDeg(target.yaw - camYaw);
    const curSign = Math.sign(dYawToTarget);
    if (curSign !== 0 && curSign !== target.flickInitSignYaw && Math.abs(dYawToTarget) > 2.2) {
      target.flickCrossedCenter = true;
    }
    if (target.flickCrossedCenter && Math.sign(rawX) === curSign && rNorm > 0.08) {
      target.flickOvershot = true;
    }
    if (!target.flickCrossedCenter && Math.abs(dYawToTarget) > 4.0 && rNorm < 0.05 && (now - target.flickSpawnTime) > 220) {
      target.flickStoppedShort = true;
    }
    if (target.flickStoppedShort && Math.sign(rawX) === target.flickInitSignYaw && rNorm > 0.12) {
      target.flickUndershot = true;
    }
  }
}

export function spawnFlickTarget(target: TargetState, camYaw: number, camPitch: number) {
  const isWide = target.flickNextWide;
  target.flickNextWide = !target.flickNextWide;
  target.flickIsWide = isWide;

  const minAngle = isWide ? 25 : 5;
  const maxAngle = isWide ? 42 : 12;
  const angleMag = minAngle + Math.random() * (maxAngle - minAngle);
  const dir = Math.random() < 0.5 ? -1 : 1;

  let targetYaw = camYaw + dir * angleMag;
  if (targetYaw > 48) targetYaw = camYaw - angleMag;
  if (targetYaw < -48) targetYaw = camYaw + angleMag;

  const pitchMag = isWide ? (Math.random() * 14 - 7) : (Math.random() * 6 - 3);
  const targetPitch = clamp(camPitch + pitchMag, -22, 22);

  target.yaw = targetYaw;
  target.pitch = targetPitch;
  target.yawVel = 0;
  target.pitchVel = 0;
  target.radius = isWide ? 1.45 : 1.05;

  target.flickInitSignYaw = Math.sign(wrapAngleDeg(target.yaw - camYaw)) || 1;
  target.flickCrossedCenter = false;
  target.flickOvershot = false;
  target.flickStoppedShort = false;
  target.flickUndershot = false;
  target.flickSpawnTime = performance.now();
}

export function handleFlickShot(
  target: TargetState,
  session: SessionState,
  angularError: number
): boolean {
  const targetAngRadius = Math.asin(clamp(target.radius / target.dist, 0, 1)) * RAD2DEG;
  if (angularError > targetAngRadius + 0.8) {
    session.totalFrames++;
    return false;
  }

  if (target.flickIsWide) {
    session.wideTotal++;
    if (target.flickOvershot) session.wideOvershoots++;
    else if (target.flickUndershot) session.wideUndershoots++;
  } else {
    session.microTotal++;
    if (target.flickOvershot) session.microOvershoots++;
    else if (target.flickUndershot) session.microUndershoots++;
  }
  session.onTargetFrames++;
  session.totalFrames++;
  return true;
}

export function computeSessionRecommendations(
  session: SessionState,
  cfg: ControllerConfig,
  mode: ArenaMode,
  adaptiveGainEnabled: boolean,
  liveGain: number
) {
  const s = session;
  if (mode === 'tracking') {
    if (adaptiveGainEnabled && s.hipIdealSamples.length < 15) {
      s.recHipYaw = clamp(cfg.yawDegPerSec * liveGain, 80, 550);
    }
    const hipStats = computeRobustStats(s.hipIdealSamples);
    if (hipStats && hipStats.count >= 15) {
      s.recHipYaw = clamp(hipStats.estimate, 80, 550);
    }
    const adsStats = computeRobustStats(s.adsIdealSamples);
    if (adsStats && adsStats.count >= 15) {
      s.recAdsMult = clamp(adsStats.estimate, 0.2, 1.1);
    }
  } else if (mode === 'flick') {
    const wOver = s.wideTotal > 0 ? s.wideOvershoots / s.wideTotal : 0;
    const wUnder = s.wideTotal > 0 ? s.wideUndershoots / s.wideTotal : 0;
    const mOver = s.microTotal > 0 ? s.microOvershoots / s.microTotal : 0;
    const mUnder = s.microTotal > 0 ? s.microUndershoots / s.microTotal : 0;

    if (s.wideTotal >= 3) {
      const speedDelta = (wUnder - wOver) * 0.22;
      s.recHipYaw = clamp(cfg.yawDegPerSec * (1 + speedDelta), 80, 550);
    }
    if (s.microTotal >= 3) {
      if (mOver > 0.35 && mOver > mUnder) {
        s.recCurveExp = clamp(cfg.curveExponent + 0.2, 1.0, 2.4);
        s.curveDiagText = `Мікро-переліт → Крива ↑ ${s.recCurveExp.toFixed(2)}`;
      } else if (mUnder > 0.35 && mUnder > mOver) {
        s.recCurveExp = clamp(cfg.curveExponent - 0.2, 1.0, 2.4);
        s.curveDiagText = `Мікро-недоліт → Крива ↓ ${s.recCurveExp.toFixed(2)}`;
      } else {
        s.recCurveExp = cfg.curveExponent;
        s.curveDiagText = `Крива ${cfg.curveExponent.toFixed(2)} оптимальна`;
      }
    }
  }
}

export interface HistoryEntry {
  id: number;
  timeStr: string;
  mode: ArenaMode;
  duration: number;
  totPct: string;
  meanErr: string;
  baseHip: number;
  recHip: number | null;
  recAds: number | null;
  recCurve: number | null;
}

export function recordHistoryEntry(
  session: SessionState,
  cfg: ControllerConfig,
  mode: ArenaMode
): HistoryEntry | null {
  if (session.elapsed < 4) return null;
  const tot = session.totalFrames > 0
    ? (session.onTargetFrames / session.totalFrames) * 100
    : 0;
  const meanErr = session.totalFrames > 0
    ? session.angErrSum / session.totalFrames
    : 0;
  return {
    id: Date.now(),
    timeStr: new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    mode,
    duration: Math.round(session.elapsed),
    totPct: tot.toFixed(1),
    meanErr: meanErr.toFixed(2),
    baseHip: Math.round(cfg.yawDegPerSec),
    recHip: session.recHipYaw !== null ? Math.round(session.recHipYaw) : null,
    recAds: session.recAdsMult !== null ? Number(session.recAdsMult.toFixed(2)) : null,
    recCurve: session.recCurveExp !== null ? Number(session.recCurveExp.toFixed(2)) : null,
  };
}
