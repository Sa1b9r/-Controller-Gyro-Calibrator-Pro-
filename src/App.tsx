import { AppHeader } from '@/components/AppHeader';
import { ArenaTab } from '@/components/ArenaTab';
import { ConfigTab } from '@/components/ConfigTab';
import { AuditTab } from '@/components/AuditTab';
import { ToastBox, useToast } from '@/components/Toast';
import { useCalibratorEngine } from '@/hooks/useCalibratorEngine';
import type { ControllerConfig } from '@/lib/physics';

export default function App() {
  const { toast, showToast } = useToast();
  const engine = useCalibratorEngine(showToast);

  const psaTesting = engine.psa.testing;
  const psaTestingText = psaTesting
    ? `PSA Крок ${engine.psa.step}: Тестуємо ${psaTesting.label} = ${
        psaTesting.param === 'hipfire'
          ? `${Math.round(psaTesting.value)} °/с`
          : `${psaTesting.value.toFixed(2)}x`
      } у 3D Verify 1:1`
    : '';

  const handleConfigChange = (key: keyof ControllerConfig, value: number) => {
    engine.setConfigField(key, value);
  };

  return (
    <div className="min-h-screen flex flex-col bg-grid-subtle selection:bg-cyan-500/30 selection:text-cyan-200">
      <AppHeader
        gpConnected={engine.engine.gpConnected}
        gpName={engine.engine.gpName}
        pollingHz={engine.engine.pollingHz}
        isADS={engine.engine.isADS}
        activeTab={engine.activeTab}
        onTabChange={engine.switchTab}
      />

      <ToastBox toast={toast} />

      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5">
        {engine.activeTab === 'arena' && (
          <ArenaTab
            arenaMode={engine.arenaMode}
            pattern={engine.pattern}
            duration={engine.duration}
            adaptiveGain={engine.adaptiveGain}
            config={engine.config}
            session={engine.session}
            hud={engine.hud}
            psaTestingActive={!!psaTesting}
            psaTestingText={psaTestingText}
            arenaCanvasRef={engine.arenaCanvasRef}
            radarCanvasRef={engine.radarCanvasRef}
            onModeChange={engine.setArenaMode}
            onConfigChange={handleConfigChange}
            onPatternChange={engine.setPattern}
            onDurationChange={engine.setDuration}
            onAdaptiveChange={engine.setAdaptiveGain}
            onToggleSession={engine.toggleSession}
            onApplyCalibration={engine.applyCalibration}
            onPointerLock={engine.requestPointerLock}
            onRecenter={engine.recenterCamera}
            onReturnPsa={engine.returnFromPsaTest}
          />
        )}

        {engine.activeTab === 'config' && (
          <ConfigTab
            config={engine.config}
            gyro={engine.gyro}
            history={engine.history}
            onConfigChange={handleConfigChange}
            onGyroMouse={engine.updateGyroFromMouse}
            onGyroCm={engine.updateGyroFromCm}
            onGyroVertRatio={engine.setGyroVertRatio}
            onLoadHistory={engine.loadHistoryEntry}
            onClearHistory={engine.clearHistory}
            onToast={showToast}
          />
        )}

        {engine.activeTab === 'audit' && (
          <AuditTab
            config={engine.config}
            engine={engine.engine}
            psa={engine.psa}
            circCanvasRef={engine.circCanvasRef}
            curveCanvasRef={engine.curveCanvasRef}
            hzCanvasRef={engine.hzCanvasRef}
            onStartDZ={engine.startDZCapture}
            onResetCirc={engine.resetCircularity}
            onPsaParamChange={engine.resetPsa}
            onPsaReset={() => engine.resetPsa()}
            onPsaTest={engine.testPsaInArena}
            onPsaPick={engine.pickPsaWinner}
            onPsaApply={engine.applyPsa}
          />
        )}
      </main>

      <footer className="border-t border-[#1f293d] bg-[#090c12] py-3.5 mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
          <div>
            Активний профіль:
            <span className="text-cyan-400"> Hipfire {Math.round(engine.config.yawDegPerSec)} °/с</span> ·
            <span className="text-amber-400"> ADS {engine.config.adsMultiplier.toFixed(2)}x</span> ·
            <span className="text-white"> Curve {engine.config.curveExponent.toFixed(2)}</span> ·
            <span className="text-emerald-400"> DZ {Math.round(engine.config.innerDeadzone * 100)}%</span>
          </div>
          <div>100% локально · Zero-dependency 3D Pinhole Engine</div>
        </div>
      </footer>
    </div>
  );
}
