export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function wrapAngleDeg(deg: number): number {
  return ((deg + 180) % 360 + 360) % 360 - 180;
}

export interface ControllerConfig {
  hfov: number;
  adsZoom: number;
  yawDegPerSec: number;
  pitchRatio: number;
  adsMultiplier: number;
  curveExponent: number;
  innerDeadzone: number;
  outerThreshold: number;
  outerBoost: number;
}

export const DEFAULT_CONFIG: ControllerConfig = {
  hfov: 103,
  adsZoom: 1.25,
  yawDegPerSec: 260,
  pitchRatio: 0.7,
  adsMultiplier: 0.55,
  curveExponent: 1.4,
  innerDeadzone: 0.05,
  outerThreshold: 0.02,
  outerBoost: 0,
};

export interface AngularVelocityResult {
  yawVel: number;
  pitchVel: number;
  rNorm: number;
  rCurved: number;
}

export function computeAngularVelocity(
  rawX: number,
  rawY: number,
  isADS: boolean,
  cfg: ControllerConfig,
  gainMultiplier = 1.0
): AngularVelocityResult {
  const r = Math.hypot(rawX, rawY);
  const inner = cfg.innerDeadzone;
  const outer = cfg.outerThreshold;
  const denom = Math.max(0.05, 1.0 - inner - outer);
  const rNorm = clamp((r - inner) / denom, 0, 1);

  if (rNorm <= 0) {
    return { yawVel: 0, pitchVel: 0, rNorm: 0, rCurved: 0 };
  }

  const rCurved = Math.pow(rNorm, cfg.curveExponent);

  let edgeBoost = 1.0;
  if (cfg.outerBoost > 0 && rNorm > 0.9) {
    const t = (rNorm - 0.9) / 0.1;
    edgeBoost = 1.0 + cfg.outerBoost * t * t;
  }

  const ux = rawX / r;
  const uy = rawY / r;
  const adsScale = isADS ? cfg.adsMultiplier : 1.0;

  const effYawDegPerSec = cfg.yawDegPerSec * gainMultiplier * adsScale * edgeBoost;
  const effPitchDegPerSec = effYawDegPerSec * cfg.pitchRatio;

  const yawVel = ux * rCurved * effYawDegPerSec;
  const pitchVel = -uy * rCurved * effPitchDegPerSec;

  return { yawVel, pitchVel, rNorm, rCurved };
}

export function getCurvePresetName(exp: number): string {
  if (exp <= 1.15) return 'Linear';
  if (exp <= 1.65) return 'Dynamic';
  if (exp <= 2.05) return 'Classic';
  return 'Exponential';
}

export function degPerSecToAimlabsScale(degPerSec: number): number {
  return clamp(degPerSec / 50.0, 0.1, 10.0);
}

export function computeRobustStats(samples: number[]) {
  if (!samples || samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const n = sorted.length;
  const median = n % 2 === 1
    ? sorted[Math.floor(n / 2)]
    : 0.5 * (sorted[n / 2 - 1] + sorted[n / 2]);

  const trimCount = Math.floor(n * 0.15);
  const trimmed = sorted.slice(trimCount, Math.max(trimCount + 1, n - trimCount));
  const trimmedMean = trimmed.reduce((acc, v) => acc + v, 0) / trimmed.length;
  const estimate = 0.5 * median + 0.5 * trimmedMean;

  return { estimate, median, trimmedMean, count: n };
}
