import { useEffect, useState } from 'react';

export interface ToastMessage {
  id: number;
  text: string;
  tone: string;
}

export function useToast() {
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = (text: string, tone = 'cyan') => {
    setToast({ id: Date.now(), text, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  return { toast, showToast };
}

const dotColors: Record<string, string> = {
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  cyan: 'bg-cyan-400',
};

export function ToastBox({ toast }: { toast: ToastMessage | null }) {
  return (
    <div
      className={`fixed bottom-5 right-5 z-50 transform transition-all duration-300 pointer-events-none ${
        toast ? 'translate-y-0 opacity-100' : 'translate-y-24 opacity-0'
      }`}
    >
      <div className="bg-[#111622] border border-cyan-500/60 text-cyan-100 px-4 py-3 rounded-xl shadow-2xl shadow-cyan-500/20 flex items-center gap-3 text-xs sm:text-sm font-medium max-w-md">
        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColors[toast?.tone ?? 'cyan'] ?? 'bg-cyan-400'}`} />
        <span>{toast?.text ?? ''}</span>
      </div>
    </div>
  );
}
