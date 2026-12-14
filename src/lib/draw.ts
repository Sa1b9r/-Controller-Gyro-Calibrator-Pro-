import { computeAngularVelocity } from './physics';
import type { ControllerConfig } from './physics';

export function drawCompactRadar(
  ctx: CanvasRenderingContext2D,
  rawX: number,
  rawY: number,
  cfg: ControllerConfig
) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const cx = w / 2, cy = h / 2, r = w / 2 - 10;
  ctx.clearRect(0, 0, w, h);

  ctx.beginPath();
  ctx.arc(cx, cy, r * (1 - cfg.outerThreshold), 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = '#1f293d';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(2, r * cfg.innerDeadzone), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
  ctx.stroke();

  ctx.strokeStyle = 'rgba(31, 41, 61, 0.8)';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
  ctx.stroke();

  const sx = cx + rawX * r;
  const sy = cy + rawY * r;
  ctx.beginPath();
  ctx.arc(sx, sy, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#06b6d4';
  ctx.fill();
}

export function drawCircularity(
  ctx: CanvasRenderingContext2D,
  rawX: number,
  rawY: number,
  circSectors: number[]
) {
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const cx = cw / 2, cy = ch / 2, cr = cw / 2 - 14;
  ctx.clearRect(0, 0, cw, ch);

  ctx.beginPath();
  ctx.arc(cx, cy, cr, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  let hasAny = false;
  for (let i = 0; i < 72; i++) {
    const mag = circSectors[i];
    if (mag > 0) {
      const ang = (i / 72) * Math.PI * 2;
      const px = cx + Math.cos(ang) * mag * cr;
      const py = cy + Math.sin(ang) * mag * cr;
      if (!hasAny) { ctx.moveTo(px, py); hasAny = true; }
      else ctx.lineTo(px, py);
    }
  }
  if (hasAny) {
    ctx.closePath();
    ctx.fillStyle = 'rgba(6, 182, 212, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(cx + rawX * cr, cy + rawY * cr, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
}

export function drawResponseCurve(
  ctx: CanvasRenderingContext2D,
  cfg: ControllerConfig,
  rawX: number,
  rawY: number
) {
  const gw = ctx.canvas.width, gh = ctx.canvas.height;
  const pad = 18;
  const pw = gw - pad * 2, ph = gh - pad * 2;
  ctx.clearRect(0, 0, gw, gh);

  ctx.strokeStyle = '#1f293d';
  ctx.strokeRect(pad, pad, pw, ph);

  ctx.beginPath();
  ctx.moveTo(pad, pad + ph);
  ctx.lineTo(pad + pw, pad);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.setLineDash([3, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  for (let i = 0; i <= 50; i++) {
    const xIn = i / 50;
    const res = computeAngularVelocity(xIn, 0, false, cfg, 1.0);
    const yOut = res.yawVel / Math.max(1, cfg.yawDegPerSec);
    const px = pad + xIn * pw;
    const py = pad + ph - Math.min(Math.max(yOut, 0), 1) * ph;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const liveMag = Math.min(Math.max(Math.hypot(rawX, rawY), 0), 1);
  const liveRes = computeAngularVelocity(liveMag, 0, false, cfg, 1.0);
  const liveOut = liveRes.yawVel / Math.max(1, cfg.yawDegPerSec);
  ctx.beginPath();
  ctx.arc(pad + liveMag * pw, pad + ph - Math.min(Math.max(liveOut, 0), 1) * ph, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#10b981';
  ctx.fill();
}

export function drawPollingRate(
  ctx: CanvasRenderingContext2D,
  hzHistory: number[]
) {
  const hw = ctx.canvas.width, hh = ctx.canvas.height;
  ctx.clearRect(0, 0, hw, hh);
  const maxHz = Math.max(250, ...hzHistory);
  ctx.beginPath();
  for (let i = 0; i < hzHistory.length; i++) {
    const x = (i / (hzHistory.length - 1)) * hw;
    const y = hh - 6 - (hzHistory[i] / maxHz) * (hh - 14);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function copyTextToClipboard(text: string, onSuccess: () => void, onError: () => void) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.left = '-9999px';
  ta.style.top = '0';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try {
    document.execCommand('copy');
    onSuccess();
  } catch {
    onError();
  }
  document.body.removeChild(ta);
}
