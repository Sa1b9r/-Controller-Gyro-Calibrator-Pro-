import type { RefObject } from 'react';
import type { ArenaMode, ArenaPattern, SessionState } from '@/lib/calibration';
import type { ControllerConfig } from '@/lib/physics';
import type { HudSnapshot } from '@/hooks/useCalibratorEngine';

interface ArenaTabProps {
  arenaMode: ArenaMode;
  pattern: ArenaPattern;
  duration: number;
  adaptiveGain: boolean;
  config: ControllerConfig;
  session: SessionState;
  hud: HudSnapshot;
  psaTestingActive: boolean;
  psaTestingText: string;
  arenaCanvasRef: RefObject<HTMLCanvasElement>;
  radarCanvasRef: RefObject<HTMLCanvasElement>;
  onModeChange: (m: ArenaMode) => void;
  onConfigChange: (key: keyof ControllerConfig, value: number) => void;
  onPatternChange: (p: ArenaPattern) => void;
  onDurationChange: (d: number) => void;
  onAdaptiveChange: (on: boolean) => void;
  onToggleSession: () => void;
  onApplyCalibration: () => void;
  onPointerLock: () => void;
  onRecenter: () => void;
  onReturnPsa: () => void;
}

const sliderCls = 'w-full';
const amberSlider = 'w-full amber-slider';
const emeraldSlider = 'w-full emerald-slider';

export function ArenaTab(p: ArenaTabProps) {
  const modeBtnCls = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-xs font-semibold transition border cursor-pointer ${
      active
        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
        : 'text-slate-400 hover:text-white border-transparent'
    }`;

  const tot = p.session.totalFrames > 0 ? (p.session.onTargetFrames / p.session.totalFrames) * 100 : 0;
  const meanErr = p.session.totalFrames > 0 ? p.session.angErrSum / p.session.totalFrames : 0;
  const variance = p.session.totalFrames > 1
    ? Math.max(0, (p.session.angErrSqSum / p.session.totalFrames) - meanErr * meanErr)
    : 0;
  const stdDev = Math.sqrt(variance);
  const stability = p.session.totalFrames > 10 ? Math.min(Math.max(100 - stdDev * 14, 0), 100) : 0;

  const totalFlicks = p.session.wideTotal + p.session.microTotal;
  let overUnderText: string;
  let curveRecText: string;
  if (totalFlicks > 0) {
    const oPct = Math.round(((p.session.wideOvershoots + p.session.microOvershoots) / totalFlicks) * 100);
    const uPct = Math.round(((p.session.wideUndershoots + p.session.microUndershoots) / totalFlicks) * 100);
    overUnderText = `Over ${oPct}% / Under ${uPct}%`;
    curveRecText = p.session.curveDiagText;
  } else {
    const ll = p.session.leadLagSmoothed;
    overUnderText = ll > 0.6 ? 'Випередження (+)' : ll < -0.6 ? 'Відставання (-)' : 'Збалансовано (0)';
    curveRecText = ll > 0.6 ? 'Порада: зменшити сенсу' : ll < -0.6 ? 'Порада: збільшити сенсу' : 'Крива: оптимальна';
  }

  const markerColor = p.hud.markerGood
    ? 'bg-emerald-400'
    : p.hud.leadLagVal > 0 ? 'bg-rose-400' : 'bg-cyan-400';

  return (
    <section className="space-y-4">
      {/* Session control bar */}
      <div className="bg-[#111622] border border-[#1f293d] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#090c12] p-1 rounded-xl border border-[#1f293d]">
          <button className={modeBtnCls(p.arenaMode === 'tracking')} onClick={() => p.onModeChange('tracking')}>1. Плавний трекінг (Smoothbot)</button>
          <button className={modeBtnCls(p.arenaMode === 'flick')} onClick={() => p.onModeChange('flick')}>2. Фліки і Мікро (Grid/Flick)</button>
          <button className={modeBtnCls(p.arenaMode === 'verify')} onClick={() => p.onModeChange('verify')}>3. Verify 1:1 (Чистий тест)</button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={p.pattern}
            onChange={(e) => p.onPatternChange(e.target.value as ArenaPattern)}
            className={`bg-[#090c12] border border-[#1f293d] rounded-xl px-3 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-cyan-500 ${p.arenaMode === 'flick' ? 'hidden' : ''}`}
          >
            <option value="arc">Плавна дуга</option>
            <option value="sine">Синусоїда</option>
            <option value="strafe">Стрейф (Apex/CoD)</option>
          </select>

          <select
            value={p.duration}
            onChange={(e) => p.onDurationChange(parseInt(e.target.value, 10))}
            className="bg-[#090c12] border border-[#1f293d] rounded-xl px-3 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
          >
            <option value={30}>Сесія: 30с</option>
            <option value={60}>Сесія: 60с</option>
          </select>

          <label className={`flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#090c12] border border-[#1f293d] text-xs cursor-pointer select-none ${p.arenaMode === 'tracking' ? '' : 'hidden'}`}>
            <input type="checkbox" checked={p.adaptiveGain} onChange={(e) => p.onAdaptiveChange(e.target.checked)} className="accent-cyan-500 w-3.5 h-3.5 cursor-pointer" />
            <span className="text-slate-300 font-medium">Adaptive Gain</span>
          </label>

          <button
            onClick={p.onToggleSession}
            className={`px-4 py-1.5 rounded-xl font-bold text-xs uppercase tracking-wider transition shadow-lg cursor-pointer ${
              p.session.running
                ? 'bg-rose-500 hover:bg-rose-400 text-white shadow-rose-500/20'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'
            }`}
          >
            {p.session.running ? '■ Завершити сесію' : '▶ Старт калібрування'}
          </button>

          <button
            onClick={p.onApplyCalibration}
            className="px-3.5 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/50 font-semibold text-xs transition cursor-pointer"
          >
            Застосувати результат у Verify & Конфіг
          </button>
        </div>
      </div>

      {/* PSA banner */}
      {p.psaTestingActive && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex items-center gap-2 text-amber-200">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span>{p.psaTestingText}</span>
          </div>
          <button onClick={p.onReturnPsa} className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold hover:bg-amber-400 transition cursor-pointer">
            Повернутися до вибору PSA
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 3D viewport */}
        <div className="lg:col-span-9 flex flex-col gap-3">
          <div className="relative w-full h-[430px] sm:h-[490px] rounded-2xl overflow-hidden border border-[#1f293d] bg-[#06080d] shadow-2xl">
            <canvas ref={p.arenaCanvasRef} className="w-full h-full block cursor-crosshair" />

            {/* Top-left HUD */}
            <div className="absolute top-3 left-3 flex flex-col gap-2 pointer-events-none max-w-[260px]">
              <div className="bg-[#090c12]/85 backdrop-blur-md border border-[#1f293d] rounded-xl px-3 py-2 font-mono text-xs space-y-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-400">СТАТУС:</span>
                  <span className={`font-bold ${
                    p.hud.lockState === 'locked' ? 'text-emerald-400'
                      : p.hud.lockState === 'tracking' ? 'text-cyan-400' : 'text-slate-300'
                  }`}>
                    {p.hud.lockState === 'locked' ? 'LOCKED ON TARGET'
                      : p.hud.lockState === 'tracking' ? 'ТРЕКІНГ...' : 'ВІЛЬНИЙ РЕЖИМ'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-400">ТАЙМЕР:</span>
                  <span className="text-white font-bold">{p.hud.timerText}</span>
                </div>
                <div className="w-full h-1.5 bg-[#111622] rounded-full overflow-hidden mt-1">
                  <div className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-100" style={{ width: `${p.hud.progressPct}%` }} />
                </div>
              </div>

              {p.hud.showGainBox && (
                <div className="bg-[#090c12]/85 backdrop-blur-md border border-cyan-500/40 rounded-xl px-3 py-2 font-mono text-[11px] space-y-0.5">
                  <div className="text-cyan-400 font-bold uppercase text-[10px]">Adaptive Gain (1:1 сумісний)</div>
                  <div className="text-slate-200">
                    <span>{p.hud.gainBase}</span>°/с × <span className="text-amber-300 font-bold">{p.hud.gainMult.toFixed(2)}</span> = <span className="text-emerald-400 font-bold">{p.hud.gainEff}</span>°/с
                  </div>
                </div>
              )}

              {p.hud.transient && (
                <div className="bg-amber-500/20 border border-amber-500/40 text-amber-200 rounded-lg px-2.5 py-1 font-mono text-[10px]">
                  ⏳ Фільтр реакції (250мс)
                </div>
              )}
            </div>

            {/* Top-right lead/lag gauge */}
            <div className="absolute top-3 right-3 bg-[#090c12]/85 backdrop-blur-md border border-[#1f293d] rounded-xl px-3.5 py-2.5 w-56 sm:w-64 pointer-events-none">
              <div className="flex items-center justify-between text-[10px] font-mono mb-1.5">
                <span className="text-cyan-400 font-semibold">Повільно (-)</span>
                <span className="text-white font-bold">{p.hud.leadLagVal >= 0 ? '+' : ''}{p.hud.leadLagVal.toFixed(1)}°</span>
                <span className="text-rose-400 font-semibold">Швидко (+)</span>
              </div>
              <div className="relative w-full h-2.5 bg-[#111622] rounded-full border border-[#1f293d] overflow-hidden">
                <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-emerald-400/80 -translate-x-1/2 z-10" />
                <div className={`absolute top-0 bottom-0 w-3 rounded-full transition-all duration-75 ${markerColor}`} style={{ left: `calc(${p.hud.markerPct}% - 6px)` }} />
              </div>
              <div className="flex justify-between text-[9px] font-mono text-slate-500 mt-1">
                <span>Відставання (Lag)</span>
                <span className="text-emerald-400">Ідеально (0)</span>
                <span>Випередження (Lead)</span>
              </div>
            </div>

            {/* Bottom controls hint */}
            <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
              <div className="bg-[#090c12]/85 backdrop-blur-sm border border-[#1f293d] rounded-xl px-3 py-1.5 font-mono text-[10px] sm:text-[11px] text-slate-400">
                <span className="text-cyan-300">Геймпад:</span> R-Стік (камера) · L2 (ADS) · R2 (вогонь) · R3 (центр) |
                <span className="text-amber-300">Миша:</span> Drag або Pointer Lock · ПКМ (ADS) · Пробіл (вогонь)
              </div>
              <div className="flex items-center gap-2">
                <button onClick={p.onPointerLock} className="px-2.5 py-1.5 rounded-lg bg-[#111622]/90 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-mono text-[11px] transition cursor-pointer">
                  🔒 Pointer Lock
                </button>
                <button onClick={p.onRecenter} className="px-2.5 py-1.5 rounded-lg bg-[#111622]/90 hover:bg-slate-800 text-slate-200 border border-[#1f293d] font-mono text-[11px] transition cursor-pointer">
                  ⌖ Центр (R3)
                </button>
              </div>
            </div>
          </div>

          {/* Telemetry cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="bg-[#111622] border border-[#1f293d] rounded-xl p-3">
              <div className="text-[10px] font-mono uppercase text-slate-400">Time-on-Target</div>
              <div className="text-xl font-bold font-mono text-emerald-400 mt-0.5">{tot.toFixed(1)}%</div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                Стабільність: {p.session.totalFrames > 10 ? `${Math.round(stability)}%` : '—'}
              </div>
            </div>

            <div className="bg-[#111622] border border-[#1f293d] rounded-xl p-3">
              <div className="text-[10px] font-mono uppercase text-slate-400">Сер. кутова помилка</div>
              <div className="text-xl font-bold font-mono text-white mt-0.5">{meanErr.toFixed(2)}°</div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5">Вибірка: {p.session.hipIdealSamples.length + p.session.adsIdealSamples.length} семплів</div>
            </div>

            <div className="bg-[#111622] border border-cyan-500/30 rounded-xl p-3">
              <div className="text-[10px] font-mono uppercase text-cyan-400">Ідеальний Hipfire</div>
              <div className="text-xl font-bold font-mono text-cyan-300 mt-0.5">
                {p.session.recHipYaw !== null ? `${Math.round(p.session.recHipYaw)} °/с` : '— °/с'}
              </div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                {p.session.recHipYaw !== null
                  ? `${p.session.recHipYaw - p.config.yawDegPerSec >= 0 ? '+' : ''}${Math.round(p.session.recHipYaw - p.config.yawDegPerSec)} °/с до бази`
                  : `Семплів: ${p.session.hipIdealSamples.length}/15`}
              </div>
            </div>

            <div className="bg-[#111622] border border-amber-500/30 rounded-xl p-3">
              <div className="text-[10px] font-mono uppercase text-amber-400">Ідеальний ADS</div>
              <div className="text-xl font-bold font-mono text-amber-300 mt-0.5">
                {p.session.recAdsMult !== null ? `${p.session.recAdsMult.toFixed(2)}x` : '— x'}
              </div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                {p.session.recAdsMult !== null ? `Семплів ADS: ${p.session.adsIdealSamples.length}` : 'Затисни L2 у трекінгу'}
              </div>
            </div>

            <div className="bg-[#111622] border border-[#1f293d] rounded-xl p-3 col-span-2 sm:col-span-1">
              <div className="text-[10px] font-mono uppercase text-slate-400">Діагноз Over/Under</div>
              <div className="text-sm font-bold font-mono text-slate-200 mt-1">{overUnderText}</div>
              <div className="text-[10px] font-mono text-cyan-400 mt-0.5 truncate">{curveRecText}</div>
            </div>
          </div>
        </div>

        {/* Right sidebar */}
        <div className="lg:col-span-3 space-y-3">
          <div className="bg-[#111622] border border-[#1f293d] rounded-2xl p-3.5 flex flex-col items-center">
            <div className="w-full flex items-center justify-between text-[11px] font-mono mb-2">
              <span className="text-cyan-400 font-bold uppercase">Радар Правого Стіка</span>
              <span className="text-slate-400">{p.hud.radarMag.toFixed(2)}</span>
            </div>
            <canvas ref={p.radarCanvasRef} width={150} height={150} className="w-[140px] h-[140px]" />
            <div className="w-full grid grid-cols-2 gap-2 mt-2 text-center font-mono text-[10px]">
              <div className="bg-[#090c12] rounded-lg py-1 px-2 border border-[#1f293d]">
                <span className="text-slate-500 block">RAW X / Y</span>
                <span className="text-slate-200">{p.hud.radarXY}</span>
              </div>
              <div className="bg-[#090c12] rounded-lg py-1 px-2 border border-[#1f293d]">
                <span className="text-slate-500 block">КУТ. ШВИДК.</span>
                <span className="text-cyan-300 font-semibold">{p.hud.radarVel} °/с</span>
              </div>
            </div>
          </div>

          <div className="bg-[#111622] border border-[#1f293d] rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1f293d] pb-2">
              <span className="text-xs font-bold uppercase font-mono text-white">Фізика камери (1:1)</span>
              <span className="text-[11px] font-mono text-cyan-400">HFOV {p.config.hfov}°</span>
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Hipfire швидкість</span>
                <span className="font-mono text-cyan-300 font-semibold">{Math.round(p.config.yawDegPerSec)} °/с</span>
              </div>
              <input type="range" min={80} max={550} step={5} value={p.config.yawDegPerSec} onChange={(e) => p.onConfigChange('yawDegPerSec', parseFloat(e.target.value))} className={sliderCls} />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">ADS Множник</span>
                <span className="font-mono text-amber-300 font-semibold">{p.config.adsMultiplier.toFixed(2)}x</span>
              </div>
              <input type="range" min={0.2} max={1.1} step={0.02} value={p.config.adsMultiplier} onChange={(e) => p.onConfigChange('adsMultiplier', parseFloat(e.target.value))} className={amberSlider} />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Крива (Експонента)</span>
                <span className="font-mono text-white font-semibold">{p.config.curveExponent.toFixed(2)}</span>
              </div>
              <input type="range" min={1} max={2.5} step={0.05} value={p.config.curveExponent} onChange={(e) => p.onConfigChange('curveExponent', parseFloat(e.target.value))} className={sliderCls} />
              <div className="flex justify-between text-[9px] font-mono text-slate-500 mt-0.5">
                <span>1.0 Linear</span>
                <span>1.8 Classic</span>
                <span>2.2 Exp</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-400">Inner DZ</span>
                  <span className="font-mono text-emerald-400">{Math.round(p.config.innerDeadzone * 100)}%</span>
                </div>
                <input type="range" min={0} max={25} step={1} value={Math.round(p.config.innerDeadzone * 100)} onChange={(e) => p.onConfigChange('innerDeadzone', parseInt(e.target.value, 10) / 100)} className={emeraldSlider} />
              </div>
              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-400">Outer Thr</span>
                  <span className="font-mono text-emerald-400">{Math.round(p.config.outerThreshold * 100)}%</span>
                </div>
                <input type="range" min={0} max={15} step={1} value={Math.round(p.config.outerThreshold * 100)} onChange={(e) => p.onConfigChange('outerThreshold', parseInt(e.target.value, 10) / 100)} className={emeraldSlider} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Горизонтальний FOV</span>
                <span className="font-mono text-slate-200">{p.config.hfov}°</span>
              </div>
              <input type="range" min={70} max={120} step={1} value={p.config.hfov} onChange={(e) => p.onConfigChange('hfov', parseInt(e.target.value, 10))} className={sliderCls} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
