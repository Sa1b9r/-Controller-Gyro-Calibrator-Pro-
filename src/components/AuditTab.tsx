import type { RefObject } from 'react';
import type { PsaState } from '@/hooks/useCalibratorEngine';
import type { ControllerConfig } from '@/lib/physics';

interface AuditTabProps {
  config: ControllerConfig;
  engine: { gpConnected: boolean; dzCapturing: boolean; dzPct: number; circErrorPct: number; pollingHz: number };
  psa: PsaState;
  circCanvasRef: RefObject<HTMLCanvasElement>;
  curveCanvasRef: RefObject<HTMLCanvasElement>;
  hzCanvasRef: RefObject<HTMLCanvasElement>;
  onStartDZ: () => void;
  onResetCirc: () => void;
  onPsaParamChange: (param: 'hipfire' | 'ads') => void;
  onPsaReset: () => void;
  onPsaTest: (which: 'low' | 'high') => void;
  onPsaPick: (which: 'low' | 'high') => void;
  onPsaApply: () => void;
}

export function AuditTab(p: AuditTabProps) {
  const isHip = p.psa.param === 'hipfire';
  const fmtPsa = (v: number) => (isHip ? `${Math.round(v)} °/с` : `${v.toFixed(2)}x`);

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Hardware audit */}
        <div className="lg:col-span-6 bg-[#111622] border border-[#1f293d] rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-[#1f293d] pb-3">
            <div>
              <span className="text-[10px] font-mono uppercase text-emerald-400">Hardware Telemetry</span>
              <h2 className="text-base font-bold text-white">Аудит Правого Стіка & Deadzone</h2>
            </div>
            <button onClick={p.onStartDZ} className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/50 text-xs font-semibold transition cursor-pointer">
              2с Авто-тест Deadzone
            </button>
          </div>

          {p.engine.dzCapturing && (
            <div className="bg-[#090c12] border border-emerald-500/40 rounded-xl p-3 space-y-1.5">
              <div className="flex justify-between text-xs font-mono text-emerald-300">
                <span>Не чіпай стік — вимірюємо шум спокою...</span>
                <span>{Math.round(p.engine.dzPct)}%</span>
              </div>
              <div className="w-full h-1.5 bg-[#111622] rounded-full overflow-hidden">
                <div className="h-full bg-emerald-400 transition-all duration-75" style={{ width: `${p.engine.dzPct}%` }} />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#090c12] border border-[#1f293d] rounded-xl p-3 flex flex-col items-center">
              <div className="w-full flex justify-between text-[11px] font-mono mb-2">
                <span className="text-slate-400">КРУГЛІСТЬ (CIRCULARITY)</span>
                <span className="text-amber-400 font-bold">{p.engine.circErrorPct.toFixed(1)}%</span>
              </div>
              <canvas ref={p.circCanvasRef} width={200} height={200} className="w-[180px] h-[180px]" />
              <button onClick={p.onResetCirc} className="mt-2 text-[10px] font-mono text-slate-400 hover:text-cyan-300 cursor-pointer">Скинути слід кола</button>
            </div>

            <div className="bg-[#090c12] border border-[#1f293d] rounded-xl p-3 flex flex-col items-center">
              <div className="w-full flex justify-between text-[11px] font-mono mb-2">
                <span className="text-slate-400">КРИВА ВІДГУКУ</span>
                <span className="text-cyan-400 font-bold">Exp {p.config.curveExponent.toFixed(2)}</span>
              </div>
              <canvas ref={p.curveCanvasRef} width={200} height={200} className="w-[180px] h-[180px]" />
              <div className="mt-2 text-[10px] font-mono text-slate-500">Точна функція computeAngularVelocity</div>
            </div>
          </div>

          <div className="bg-[#090c12] border border-[#1f293d] rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400">ГРАФІК ЧАСТОТИ ОПИТУВАННЯ (POLLING RATE)</span>
              <span className="text-emerald-400 font-bold">{p.engine.pollingHz} Hz</span>
            </div>
            <canvas ref={p.hzCanvasRef} width={480} height={90} className="w-full h-[85px] block" />
          </div>
        </div>

        {/* PSA refinement */}
        <div className="lg:col-span-6 bg-[#111622] border border-[#1f293d] rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1f293d] pb-3">
            <div>
              <span className="text-[10px] font-mono uppercase text-amber-400">Perfect Sensitivity Approximation</span>
              <h2 className="text-base font-bold text-white">PSA Доточка (5 кроків бінарного звуження)</h2>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={p.psa.param}
                onChange={(e) => p.onPsaParamChange(e.target.value as 'hipfire' | 'ads')}
                className="bg-[#090c12] border border-[#1f293d] rounded-xl px-2.5 py-1.5 text-xs font-mono text-white"
              >
                <option value="hipfire">Hipfire (°/с)</option>
                <option value="ads">ADS Множник (x)</option>
              </select>
              <button onClick={p.onPsaReset} className="px-3 py-1.5 rounded-xl bg-[#090c12] hover:border-cyan-500/50 border border-[#1f293d] text-xs font-mono text-slate-300 cursor-pointer">
                Перезапустити
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Автоматично завантажує твою відкалібровану сенсу. Протестуй <span className="text-cyan-300 font-semibold">Варіант A (Нижчий)</span> та <span className="text-amber-300 font-semibold">Варіант B (Вищий)</span> прямо у <strong>3D Verify 1:1 Арені</strong>, а потім обери той, що відчувається природніше.
          </p>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-400">Крок: <strong className="text-white">{p.psa.step} / {p.psa.maxSteps}</strong></span>
              <span className="text-cyan-400">Поточна база: <strong>{fmtPsa(p.psa.base)}</strong></span>
            </div>
            <div className="w-full h-2 bg-[#090c12] rounded-full overflow-hidden border border-[#1f293d]">
              <div className="h-full bg-gradient-to-r from-cyan-500 to-amber-500 transition-all duration-300" style={{ width: `${(p.psa.step / p.psa.maxSteps) * 100}%` }} />
            </div>
          </div>

          {!p.psa.done ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-[#090c12] border border-cyan-500/40 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono text-[11px] font-bold">ВАРІАНТ A (Повільніше)</span>
                </div>
                <div className="text-2xl font-bold font-mono text-white">{fmtPsa(p.psa.low)}</div>
                <div className="flex flex-col gap-2">
                  <button onClick={() => p.onPsaTest('low')} className="w-full py-2 rounded-xl bg-[#111622] hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-xs font-semibold transition cursor-pointer">
                    Тестувати A у 3D Арені
                  </button>
                  <button onClick={() => p.onPsaPick('low')} className="w-full py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs uppercase transition cursor-pointer">
                    Обрати A як кращий
                  </button>
                </div>
              </div>

              <div className="bg-[#090c12] border border-amber-500/40 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[11px] font-bold">ВАРІАНТ B (Швидше)</span>
                </div>
                <div className="text-2xl font-bold font-mono text-white">{fmtPsa(p.psa.high)}</div>
                <div className="flex flex-col gap-2">
                  <button onClick={() => p.onPsaTest('high')} className="w-full py-2 rounded-xl bg-[#111622] hover:bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-semibold transition cursor-pointer">
                    Тестувати B у 3D Арені
                  </button>
                  <button onClick={() => p.onPsaPick('high')} className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase transition cursor-pointer">
                    Обрати B як кращий
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl p-5 bg-gradient-to-br from-cyan-500/15 to-emerald-500/15 border border-emerald-500/40 text-center space-y-3">
              <div className="text-xs font-mono uppercase text-emerald-400">PSA Доточку завершено</div>
              <div className="text-2xl font-bold text-white">Фінальне значення: <span className="text-cyan-300 font-mono">{fmtPsa(p.psa.base)}</span></div>
              <button onClick={p.onPsaApply} className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition cursor-pointer">
                Застосувати в Aimlabs Конфіг
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
