import { useState } from 'react';
import type { GyroState } from '@/lib/aimlabs';
import { buildAimlabsConfigData, buildAimlabsText } from '@/lib/aimlabs';
import type { HistoryEntry } from '@/lib/calibration';
import type { ControllerConfig } from '@/lib/physics';
import { copyTextToClipboard } from '@/lib/draw';

interface ConfigTabProps {
  config: ControllerConfig;
  gyro: GyroState;
  history: HistoryEntry[];
  onConfigChange: (key: keyof ControllerConfig, value: number) => void;
  onGyroMouse: (dpi: number, sens: number) => void;
  onGyroCm: (dpi: number, cm360: number) => void;
  onGyroVertRatio: (pct: number) => void;
  onLoadHistory: (idx: number) => void;
  onClearHistory: () => void;
  onToast: (msg: string, tone?: string) => void;
}

export function ConfigTab(p: ConfigTabProps) {
  const data = buildAimlabsConfigData(p.config, p.gyro);
  const previewText = buildAimlabsText(data);

  const copyTxt = () =>
    copyTextToClipboard(previewText, () => p.onToast('Aimlabs Конфіг (TXT) скопійовано!', 'emerald'), () => p.onToast('Не вдалося скопіювати автоматично.', 'rose'));
  const copyJson = () =>
    copyTextToClipboard(JSON.stringify(data, null, 2), () => p.onToast('Aimlabs Конфіг (JSON) скопійовано!', 'emerald'), () => p.onToast('Не вдалося скопіювати автоматично.', 'rose'));

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-[#111622] border border-cyan-500/30 rounded-2xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1f293d] pb-3.5">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400">Ready-to-Use Export</span>
                <h2 className="text-lg font-bold text-white">Налаштування Геймпада для Aimlabs</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={copyTxt} className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition cursor-pointer">
                  Копіювати Aimlabs Конфіг (TXT)
                </button>
                <button onClick={copyJson} className="px-3.5 py-2 rounded-xl bg-[#090c12] hover:border-cyan-500/60 text-cyan-300 border border-[#1f293d] font-mono text-xs transition cursor-pointer">
                  Копіювати JSON
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono">
              <div className="bg-[#090c12] border border-[#1f293d] rounded-xl p-3.5">
                <div className="text-[10px] text-slate-400 uppercase">Aimlabs HFOV</div>
                <div className="text-2xl font-bold text-white mt-1">{data.hfov_deg}°</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Стандарт 16:9</div>
              </div>

              <div className="bg-[#090c12] border border-cyan-500/30 rounded-xl p-3.5">
                <div className="text-[10px] text-cyan-400 uppercase">Look Sens X (Horiz)</div>
                <div className="text-2xl font-bold text-cyan-300 mt-1">{data.look_sensitivity_x_aimlabs.toFixed(2)}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{data.yaw_deg_per_sec} °/с · 360° за {data.turn_360_ms} мс</div>
              </div>

              <div className="bg-[#090c12] border border-cyan-500/30 rounded-xl p-3.5">
                <div className="text-[10px] text-cyan-400 uppercase">Look Sens Y (Vert)</div>
                <div className="text-2xl font-bold text-cyan-200 mt-1">{data.look_sensitivity_y_aimlabs.toFixed(2)}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{data.pitch_deg_per_sec} °/с · Ratio {data.vertical_to_horizontal_ratio}</div>
              </div>

              <div className="bg-[#090c12] border border-amber-500/30 rounded-xl p-3.5">
                <div className="text-[10px] text-amber-400 uppercase">ADS Sens Multiplier</div>
                <div className="text-2xl font-bold text-amber-300 mt-1">{data.ads_sensitivity_multiplier.toFixed(2)}x</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{data.ads_yaw_deg_per_sec} °/с в зумі {p.config.adsZoom}x</div>
              </div>

              <div className="bg-[#090c12] border border-[#1f293d] rounded-xl p-3.5">
                <div className="text-[10px] text-slate-400 uppercase">Response Curve</div>
                <div className="text-xl font-bold text-white mt-1">{data.response_curve_preset}</div>
                <div className="text-[10px] text-cyan-400 mt-0.5">Експонента: {data.response_curve_exponent.toFixed(2)}</div>
              </div>

              <div className="bg-[#090c12] border border-emerald-500/30 rounded-xl p-3.5">
                <div className="text-[10px] text-emerald-400 uppercase">Deadzones</div>
                <div className="text-xl font-bold text-emerald-300 mt-1">{data.inner_deadzone_pct}% / {data.outer_threshold_pct}%</div>
                <div className="text-[10px] text-slate-400 mt-0.5">Inner DZ / Outer Thr</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#1f293d]">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Vertical-to-Horizontal Ratio</span>
                  <span className="font-mono text-cyan-300 font-semibold">{p.config.pitchRatio.toFixed(2)} ({Math.round(p.config.pitchRatio * 100)}%)</span>
                </div>
                <input type="range" min={0.45} max={1} step={0.05} value={p.config.pitchRatio} onChange={(e) => p.onConfigChange('pitchRatio', parseFloat(e.target.value))} className="w-full" />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Outer Edge Turn Boost</span>
                  <span className="font-mono text-amber-300 font-semibold">+{Math.round(p.config.outerBoost * 100)}%</span>
                </div>
                <input type="range" min={0} max={50} step={5} value={Math.round(p.config.outerBoost * 100)} onChange={(e) => p.onConfigChange('outerBoost', parseInt(e.target.value, 10) / 100)} className="w-full amber-slider" />
              </div>
            </div>

            <div className="bg-[#090c12] border border-[#1f293d] rounded-xl p-3.5">
              <div className="text-[10px] font-mono uppercase text-slate-500 mb-1.5">Попередній перегляд конфігу (Aimlabs Controller Profile)</div>
              <pre className="text-xs font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">{previewText}</pre>
            </div>
          </div>

          <div className="bg-[#111622] border border-[#1f293d] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1f293d] pb-2.5">
              <h3 className="text-sm font-bold text-white uppercase font-mono">Історія калібрувальних сесій</h3>
              <button onClick={p.onClearHistory} className="text-xs font-mono text-slate-400 hover:text-rose-400 transition cursor-pointer">Очистити</button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {p.history.length === 0 ? (
                <div className="text-xs text-slate-500 font-mono py-4 text-center">
                  Ще немає збережених сесій. Запусти 30с або 60с тест на вкладці «3D Арена Калібрування».
                </div>
              ) : (
                p.history.map((h, idx) => (
                  <div key={h.id} className="bg-[#090c12] border border-[#1f293d] rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <div className="flex items-center gap-2.5">
                      <span className="text-slate-500">{h.timeStr}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${
                        h.mode === 'verify' ? 'bg-emerald-500/20 text-emerald-300'
                          : h.mode === 'flick' ? 'bg-amber-500/20 text-amber-300' : 'bg-cyan-500/20 text-cyan-300'
                      }`}>{h.mode}</span>
                      <span className="text-emerald-400 font-bold">ToT {h.totPct}%</span>
                      <span className="text-slate-400">Err {h.meanErr}°</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-cyan-300">{h.recHip ? `Rec: ${h.recHip}°/с` : `Base: ${h.baseHip}°/с`}</span>
                      {h.recAds ? <span className="text-amber-300">ADS {h.recAds}x</span> : null}
                      <button onClick={() => p.onLoadHistory(idx)} className="px-2 py-1 rounded bg-[#111622] hover:bg-cyan-500/20 text-cyan-300 border border-[#1f293d] text-[10px] cursor-pointer">
                        Завантажити
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <GyroConverterPanel {...p} />
      </div>
    </section>
  );
}

function GyroConverterPanel(p: ConfigTabProps) {
  const [dpi, setDpi] = useState(String(p.gyro.dpi));
  const [sens, setSens] = useState(p.gyro.sens.toFixed(2));
  const [cm360, setCm360] = useState(p.gyro.cm360.toFixed(1));

  const applyMouse = (dpiStr: string, sensStr: string) => {
    const d = parseFloat(dpiStr) || 800;
    const s = parseFloat(sensStr) || 1.35;
    p.onGyroMouse(d, s);
    setCm360(p.gyro.cm360.toFixed(1));
  };

  const applyCm = (cmStr: string) => {
    p.onGyroCm(parseFloat(dpi) || 800, parseFloat(cmStr) || 38.5);
    setSens(p.gyro.sens.toFixed(3));
  };

  return (
    <div className="lg:col-span-5 space-y-5">
      <div className="bg-[#111622] border border-amber-500/30 rounded-2xl p-5 space-y-4">
        <div className="border-b border-[#1f293d] pb-3">
          <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400">Опціональний модуль</span>
          <h2 className="text-base font-bold text-white">Aimlabs Миша → Гіроскоп / Steam Input</h2>
          <p className="text-xs text-slate-400 mt-1">
            Переведи свою м'язову пам'ять із миші в точні значення Natural RWS та Steam Dots для гри з гіроскопом.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">DPI Миші</label>
            <input
              type="number" value={dpi} min={100} max={16000} step={50}
              onChange={(e) => { setDpi(e.target.value); applyMouse(e.target.value, sens); }}
              className="w-full bg-[#090c12] border border-[#1f293d] rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Сенса Aimlabs (Yaw 0.022)</label>
            <input
              type="number" value={sens} min={0.05} max={30} step={0.01}
              onChange={(e) => { setSens(e.target.value); applyMouse(dpi, e.target.value); }}
              className="w-full bg-[#090c12] border border-[#1f293d] rounded-xl px-3 py-2 text-sm font-mono text-cyan-300 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Або введи напряму <span className="text-amber-400 font-semibold">см / 360°</span></label>
          <input
            type="number" value={cm360} min={5} max={120} step={0.5}
            onChange={(e) => { setCm360(e.target.value); applyCm(e.target.value); }}
            className="w-full bg-[#090c12] border border-amber-500/40 rounded-xl px-3 py-2 text-sm font-mono text-amber-300 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-400">Вертикальний коефіцієнт Гіро (Pitch/Yaw)</span>
            <span className="font-mono text-amber-300 font-semibold">{Math.round(p.gyro.vertRatio * 100)}%</span>
          </div>
          <input
            type="range" min={40} max={100} step={5} value={Math.round(p.gyro.vertRatio * 100)}
            onChange={(e) => p.onGyroVertRatio(parseInt(e.target.value, 10))}
            className="w-full amber-slider"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 font-mono">
          <div className="bg-[#090c12] border border-[#1f293d] rounded-xl p-3">
            <div className="text-[10px] text-slate-400">Natural RWS (Horiz)</div>
            <div className="text-2xl font-bold text-amber-400 mt-1">{p.gyro.rws.toFixed(2)}x</div>
            <div className="text-[10px] text-slate-500">1° рук = {p.gyro.rws.toFixed(2)}° в грі</div>
          </div>
          <div className="bg-[#090c12] border border-[#1f293d] rounded-xl p-3">
            <div className="text-[10px] text-slate-400">Vertical RWS</div>
            <div className="text-2xl font-bold text-amber-200 mt-1">{p.gyro.vertRws.toFixed(2)}x</div>
            <div className="text-[10px] text-slate-500">Контроль віддачі</div>
          </div>
          <div className="bg-[#090c12] border border-[#1f293d] rounded-xl p-3">
            <div className="text-[10px] text-slate-400">Steam Dots / 360°</div>
            <div className="text-2xl font-bold text-white mt-1">{p.gyro.steamDots}</div>
            <div className="text-[10px] text-slate-500">Steam Input / DS4W</div>
          </div>
          <div className="bg-[#090c12] border border-[#1f293d] rounded-xl p-3">
            <div className="text-[10px] text-slate-400">Tightening (Фільтр)</div>
            <div className="text-2xl font-bold text-cyan-300 mt-1">{p.gyro.tightening.toFixed(1)} °/с</div>
            <div className="text-[10px] text-slate-500">Deadzone Гіро = 0°</div>
          </div>
        </div>
      </div>
    </div>
  );
}
