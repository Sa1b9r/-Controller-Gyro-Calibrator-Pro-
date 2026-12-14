import { DEG2RAD, RAD2DEG, clamp, wrapAngleDeg } from './physics';
import type { ControllerConfig } from './physics';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CameraBasis {
  forward: Vec3;
  right: Vec3;
  up: Vec3;
}

export interface CameraState {
  yaw: number;
  pitch: number;
}

export function sphericalToCartesian(yawDeg: number, pitchDeg: number, dist: number): Vec3 {
  const y = yawDeg * DEG2RAD;
  const p = pitchDeg * DEG2RAD;
  const cp = Math.cos(p);
  return {
    x: Math.sin(y) * cp * dist,
    y: Math.sin(p) * dist,
    z: Math.cos(y) * cp * dist,
  };
}

export function getCameraBasis(cam: CameraState): CameraBasis {
  const y = cam.yaw * DEG2RAD;
  const p = cam.pitch * DEG2RAD;
  const sy = Math.sin(y), cy = Math.cos(y);
  const sp = Math.sin(p), cp = Math.cos(p);
  return {
    forward: { x: sy * cp, y: sp, z: cy * cp },
    right: { x: cy, y: 0, z: -sy },
    up: { x: -sy * sp, y: cp, z: -cy * sp },
  };
}

export function project3D(
  pt: Vec3,
  basis: CameraBasis,
  focalLen: number,
  halfW: number,
  halfH: number
): { x: number; y: number; z: number } | null {
  const cz = pt.x * basis.forward.x + pt.y * basis.forward.y + pt.z * basis.forward.z;
  if (cz <= 0.2) return null;
  const cx = pt.x * basis.right.x + pt.y * basis.right.y + pt.z * basis.right.z;
  const cy = pt.x * basis.up.x + pt.y * basis.up.y + pt.z * basis.up.z;
  return {
    x: halfW + (cx / cz) * focalLen,
    y: halfH - (cy / cz) * focalLen,
    z: cz,
  };
}

export function getAngularErrorToTarget(
  cam: CameraState,
  targetYaw: number,
  targetPitch: number
): number {
  const basis = getCameraBasis(cam);
  const tp = sphericalToCartesian(targetYaw, targetPitch, 1.0);
  const dot = clamp(
    basis.forward.x * tp.x + basis.forward.y * tp.y + basis.forward.z * tp.z,
    -1, 1
  );
  return Math.acos(dot) * RAD2DEG;
}

export function render3DArena(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cam: CameraState,
  cfg: ControllerConfig,
  isADS: boolean,
  isLocked: boolean,
  target: { yaw: number; pitch: number; dist: number; radius: number; flickIsWide: boolean },
  arenaMode: string
) {
  const halfW = w / 2;
  const halfH = h / 2;
  const effHFov = isADS ? (cfg.hfov / cfg.adsZoom) : cfg.hfov;
  const focalLen = halfW / Math.tan((effHFov * DEG2RAD) / 2);
  const basis = getCameraBasis(cam);

  const horizonPt = project3D(sphericalToCartesian(cam.yaw, 0, 50), basis, focalLen, halfW, halfH);
  const horizonY = horizonPt ? clamp(horizonPt.y, -h, h * 2) : halfH;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0, '#050811');
  skyGrad.addColorStop(clamp(horizonY / h, 0.05, 0.95), '#0c1322');
  skyGrad.addColorStop(1, '#070a10');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  const arenaR = 32;
  ctx.lineWidth = 1;

  for (let yaw = -90; yaw <= 90; yaw += 15) {
    ctx.beginPath();
    let started = false;
    for (let pitch = -45; pitch <= 45; pitch += 5) {
      const p = project3D(sphericalToCartesian(yaw, pitch, arenaR), basis, focalLen, halfW, halfH);
      if (p) {
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      } else {
        started = false;
      }
    }
    ctx.strokeStyle = yaw === 0 ? 'rgba(6, 182, 212, 0.25)' : 'rgba(51, 65, 85, 0.28)';
    ctx.stroke();
  }

  for (let pitch = -45; pitch <= 45; pitch += 15) {
    ctx.beginPath();
    let started = false;
    for (let yaw = -90; yaw <= 90; yaw += 5) {
      const p = project3D(sphericalToCartesian(yaw, pitch, arenaR), basis, focalLen, halfW, halfH);
      if (p) {
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      } else {
        started = false;
      }
    }
    ctx.strokeStyle = pitch === 0 ? 'rgba(6, 182, 212, 0.38)' : 'rgba(51, 65, 85, 0.24)';
    ctx.stroke();
  }

  for (let ringZ = 10; ringZ <= 30; ringZ += 10) {
    ctx.beginPath();
    let started = false;
    for (let x = -28; x <= 28; x += 4) {
      const p = project3D({ x, y: -6.5, z: ringZ }, basis, focalLen, halfW, halfH);
      if (p) {
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      } else {
        started = false;
      }
    }
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.stroke();
  }

  const tPos = sphericalToCartesian(target.yaw, target.pitch, target.dist);
  const tProj = project3D(tPos, basis, focalLen, halfW, halfH);

  if (tProj) {
    const screenR = Math.max(6, (target.radius / tProj.z) * focalLen);

    const shadowProj = project3D({ x: tPos.x, y: -6.5, z: tPos.z }, basis, focalLen, halfW, halfH);
    if (shadowProj) {
      ctx.beginPath();
      ctx.ellipse(shadowProj.x, shadowProj.y, screenR * 0.9, screenR * 0.25, 0, 0, Math.PI * 2);
      ctx.fillStyle = isLocked ? 'rgba(16, 185, 129, 0.18)' : 'rgba(6, 182, 212, 0.14)';
      ctx.fill();
    }

    if (isLocked) {
      ctx.beginPath();
      ctx.arc(tProj.x, tProj.y, screenR * 1.38, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.20)';
      ctx.fill();
    }

    const sphereGrad = ctx.createRadialGradient(
      tProj.x - screenR * 0.32,
      tProj.y - screenR * 0.32,
      screenR * 0.1,
      tProj.x,
      tProj.y,
      screenR
    );
    if (isLocked) {
      sphereGrad.addColorStop(0, '#a7f3d0');
      sphereGrad.addColorStop(0.45, '#10b981');
      sphereGrad.addColorStop(1, '#064e3b');
    } else if (arenaMode === 'flick' && !target.flickIsWide) {
      sphereGrad.addColorStop(0, '#fde68a');
      sphereGrad.addColorStop(0.45, '#f59e0b');
      sphereGrad.addColorStop(1, '#78350f');
    } else {
      sphereGrad.addColorStop(0, '#a5f3fc');
      sphereGrad.addColorStop(0.45, '#06b6d4');
      sphereGrad.addColorStop(1, '#164e63');
    }

    ctx.beginPath();
    ctx.arc(tProj.x, tProj.y, screenR, 0, Math.PI * 2);
    ctx.fillStyle = sphereGrad;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = isLocked ? '#6ee7b7' : 'rgba(255,255,255,0.45)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(tProj.x, tProj.y, Math.max(2, screenR * 0.12), 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else {
    const dYaw = wrapAngleDeg(target.yaw - cam.yaw);
    const arrowX = dYaw > 0 ? w - 34 : 34;
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 20px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(dYaw > 0 ? '▶' : '◀', arrowX, halfH + 7);
  }

  if (isADS) {
    const vig = ctx.createRadialGradient(halfW, halfH, Math.min(w, h) * 0.25, halfW, halfH, Math.max(w, h) * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2, 6, 15, 0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  const gap = isADS ? 3 : 5;
  const len = isADS ? 7 : 10;
  const chColor = isLocked ? '#10b981' : (isADS ? '#f59e0b' : '#ffffff');

  ctx.strokeStyle = chColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(halfW - gap - len, halfH); ctx.lineTo(halfW - gap, halfH);
  ctx.moveTo(halfW + gap, halfH); ctx.lineTo(halfW + gap + len, halfH);
  ctx.moveTo(halfW, halfH - gap - len); ctx.lineTo(halfW, halfH - gap);
  ctx.moveTo(halfW, halfH + gap); ctx.lineTo(halfW, halfH + gap + len);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(halfW, halfH, 1.8, 0, Math.PI * 2);
  ctx.fillStyle = isLocked ? '#6ee7b7' : '#06b6d4';
  ctx.fill();
}
