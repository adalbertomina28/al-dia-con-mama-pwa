import { Pill, HeartPulse, ClipboardList, History } from 'lucide-react';

export type NavTab = 'diarios' | 'sos' | 'resumen' | 'actividad';

interface BottomNavProps {
  activeTab: NavTab;
  onChange: (tab: NavTab) => void;
  criticalCount: number;
}

const ITEMS: { id: NavTab; label: string; icon: typeof Pill }[] = [
  { id: 'diarios', label: 'Inicio', icon: Pill },
  { id: 'sos', label: 'SOS', icon: HeartPulse },
  { id: 'resumen', label: 'Resumen', icon: ClipboardList },
  { id: 'actividad', label: 'Actividad', icon: History },
];

export function BottomNav({ activeTab, onChange, criticalCount }: BottomNavProps) {
  return (
    <nav
      aria-label="Navegación principal"
      className="no-print fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-stone-200 pb-safe shadow-[0_-4px_12px_rgba(0,0,0,0.04)]"
    >
      <div className="max-w-lg mx-auto grid grid-cols-4 px-1 pt-1">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`relative min-h-14 flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
                isActive
                  ? 'text-teal-700 font-semibold'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              <div className="relative">
                <Icon className="w-6 h-6" strokeWidth={isActive ? 2.4 : 1.9} />
                {item.id === 'diarios' && criticalCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-5 h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                    {criticalCount}
                  </span>
                )}
              </div>
              <span className="text-xs leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
