export function AppHeader({
  gpConnected,
  gpName,
  pollingHz,
  isADS,
  activeTab,
  onTabChange,
}: {
  gpConnected: boolean;
  gpName: string;
  pollingHz: number;
  isADS: boolean;
  activeTab: string;
  onTabChange: (tab: 'arena' | 'config' | 'audit') => void;
}) {
  const tabs: { id: 'arena' | 'config' | 'audit'; label: string }[] = [
    { id: 'arena', label: '1. 3D Арена Калібрування' },
    { id: 'config', label: '2. Конфіг Aimlabs & Гіроскоп' },
    { id: 'audit', label: '3. Стік-Аудит & PSA Доточка' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#090c12]/90 backdrop-blur-md border-b border-[#1f293d]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 via-slate-900 to-emerald-500/20 border border-cyan-500/40 flex items-center justify-center shadow-lg shadow-cyan-500/10">
            <CrosshairIcon />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white flex items-center gap-2">
              Aimlabs Controller & Gyro <span className="text-cyan-400">Calibrator Pro</span>
              <span className="hidden md:inline-block text-[10px] font-mono uppercase px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">3D FP Engine</span>
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-400">Наукова 3D-калібровка Hipfire, ADS, кривої відгуку та гіроскопа без штучного асисту</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#111622] border border-[#1f293d] text-xs font-mono">
            <span className={`w-2.5 h-2.5 rounded-full ${gpConnected ? 'bg-emerald-400' : 'bg-amber-500 animate-pulse'}`} />
            <span className="text-slate-300 truncate max-w-[150px] sm:max-w-[210px]">
              Геймпад: {gpConnected ? gpName : 'очікування...'}
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-emerald-400 font-semibold">{pollingHz} Hz</span>
          </div>
          <span className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border ${
            isADS
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
          }`}>
            {isADS ? 'ADS (ZOOM)' : 'HIPFIRE'}
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav className="flex space-x-2 overflow-x-auto pb-2.5 pt-1" aria-label="Tabs">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => onTabChange(t.id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition whitespace-nowrap border cursor-pointer ${
                activeTab === t.id
                  ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                  : 'text-slate-400 hover:text-white hover:bg-[#111622] border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}

function CrosshairIcon() {
  return (
    <svg className="w-6 h-6 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 2v4m0 12v4M2 12h4m12 0h4m-7-7l2-2m-8 8l-2 2m0-8l2 2m8 8l2-2M12 8a4 4 0 100 8 4 4 0 000-8z" />
    </svg>
  );
}
