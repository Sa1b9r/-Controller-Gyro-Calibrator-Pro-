import type { ControllerConfig } from './physics';
import { degPerSecToAimlabsScale, getCurvePresetName } from './physics';

export interface GyroState {
  dpi: number;
  sens: number;
  cm360: number;
  vertRatio: number;
  rws: number;
  vertRws: number;
  steamDots: number;
  tightening: number;
}

export function cm360FromMouse(dpi: number, sens: number): number {
  const yaw = 0.022;
  return (360 / (sens * yaw) / dpi) * 2.54;
}

export function sensFromCm360(dpi: number, cm360: number): number {
  const yaw = 0.022;
  return 360 / ((cm360 / 2.54) * dpi * yaw);
}

export function computeGyroOutputs(gyro: GyroState) {
  gyro.rws = Math.min(6.5, Math.max(1.0, 94.5 / gyro.cm360));
  gyro.vertRws = gyro.rws * gyro.vertRatio;
  gyro.steamDots = Math.round(gyro.rws * 1080);
  gyro.tightening = Math.min(5.0, Math.max(1.0, gyro.rws * 1.05));
}

export interface AimlabsConfigData {
  profile: string;
  hfov_deg: number;
  look_sensitivity_x_aimlabs: number;
  look_sensitivity_y_aimlabs: number;
  yaw_deg_per_sec: number;
  pitch_deg_per_sec: number;
  vertical_to_horizontal_ratio: number;
  turn_360_ms: number;
  ads_sensitivity_multiplier: number;
  ads_yaw_deg_per_sec: number;
  response_curve_preset: string;
  response_curve_exponent: number;
  inner_deadzone_pct: number;
  outer_threshold_pct: number;
  outer_edge_boost_pct: number;
  gyro_optional: {
    natural_rws: number;
    vertical_rws: number;
    steam_dots_360: number;
    tightening_deg_per_sec: number;
  };
}

export function buildAimlabsConfigData(cfg: ControllerConfig, gyro: GyroState): AimlabsConfigData {
  const aimlabsX = degPerSecToAimlabsScale(cfg.yawDegPerSec);
  const pitchDeg = cfg.yawDegPerSec * cfg.pitchRatio;
  const aimlabsY = degPerSecToAimlabsScale(pitchDeg);
  const turn360Ms = Math.round((360 / Math.max(30, cfg.yawDegPerSec)) * 1000);

  return {
    profile: 'Aimlabs Controller & Gyro Calibrator Pro',
    hfov_deg: cfg.hfov,
    look_sensitivity_x_aimlabs: Number(aimlabsX.toFixed(2)),
    look_sensitivity_y_aimlabs: Number(aimlabsY.toFixed(2)),
    yaw_deg_per_sec: Math.round(cfg.yawDegPerSec),
    pitch_deg_per_sec: Math.round(pitchDeg),
    vertical_to_horizontal_ratio: Number(cfg.pitchRatio.toFixed(2)),
    turn_360_ms: turn360Ms,
    ads_sensitivity_multiplier: Number(cfg.adsMultiplier.toFixed(2)),
    ads_yaw_deg_per_sec: Math.round(cfg.yawDegPerSec * cfg.adsMultiplier),
    response_curve_preset: getCurvePresetName(cfg.curveExponent),
    response_curve_exponent: Number(cfg.curveExponent.toFixed(2)),
    inner_deadzone_pct: Math.round(cfg.innerDeadzone * 100),
    outer_threshold_pct: Math.round(cfg.outerThreshold * 100),
    outer_edge_boost_pct: Math.round(cfg.outerBoost * 100),
    gyro_optional: {
      natural_rws: Number(gyro.rws.toFixed(2)),
      vertical_rws: Number(gyro.vertRws.toFixed(2)),
      steam_dots_360: gyro.steamDots,
      tightening_deg_per_sec: Number(gyro.tightening.toFixed(1)),
    },
  };
}

export function buildAimlabsText(d: AimlabsConfigData): string {
  return [
    `=== AIMLABS CONTROLLER PROFILE ===`,
    `HFOV (16:9):               ${d.hfov_deg}°`,
    `Look Sensitivity X:        ${d.look_sensitivity_x_aimlabs}  (${d.yaw_deg_per_sec} °/с | 360° за ${d.turn_360_ms} мс)`,
    `Look Sensitivity Y:        ${d.look_sensitivity_y_aimlabs}  (${d.pitch_deg_per_sec} °/с | Ratio ${d.vertical_to_horizontal_ratio})`,
    `ADS Sensitivity Mult:      ${d.ads_sensitivity_multiplier}x (${d.ads_yaw_deg_per_sec} °/с)`,
    `Response Curve:            ${d.response_curve_preset} (Exponent ${d.response_curve_exponent})`,
    `Inner Deadzone:            ${d.inner_deadzone_pct}%`,
    `Outer Threshold:            ${d.outer_threshold_pct}%`,
    `Outer Edge Turn Boost:     +${d.outer_edge_boost_pct}%`,
    `--- GYRO (OPTIONAL) ---`,
    `Natural RWS:               ${d.gyro_optional.natural_rws}x (Vert ${d.gyro_optional.vertical_rws}x)`,
    `Steam Input Dots/360°:     ${d.gyro_optional.steam_dots_360}`,
    `Tightening Threshold:      ${d.gyro_optional.tightening_deg_per_sec} °/с (Deadzone 0°)`,
  ].join('\n');
}
