import React from 'react';
import { TabType } from '../types';
import { PenLine, Sparkles, Music2 } from 'lucide-react';

interface NavProps {
  currentTab: TabType;
  onSelectTab: (tab: TabType) => void;
  bankBarCount: number;
}

const NAV_TABS: { id: TabType; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'lyrics', label: 'Lirik', icon: PenLine },
  { id: 'bank', label: 'Amunisi', icon: Sparkles },
  { id: 'lab', label: 'Lab', icon: Music2 },
];

export const TopNavbar: React.FC<NavProps> = ({
  currentTab,
  onSelectTab,
  bankBarCount,
}) => {
  return (
    <header className="hidden md:block sticky top-0 z-40 w-full bg-[#FAF9F5]/95 backdrop-blur-md border-b border-[#E5E4DE]">
      <div className="w-full px-5 lg:px-8 xl:px-10 h-14 flex items-center justify-between gap-4">
        {/* Brand Identity */}
        <button
          type="button"
          onClick={() => onSelectTab('lyrics')}
          className="flex items-center gap-2.5 cursor-pointer group focus:outline-none"
          title="Kembali ke Studio Lirik"
        >
          <div className="w-8 h-8 rounded-xl bg-[#1C1917] text-[#FAF9F5] flex items-center justify-center font-mono font-black text-sm shadow-2xs group-hover:bg-[#292524] transition">
            F
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-base font-black tracking-tight text-[#1C1917]">
              FALS
            </span>
            <span className="text-[10.5px] font-mono font-medium text-[#78716C] hidden lg:inline">
              Songwriting Studio
            </span>
          </div>
        </button>

        {/* Segmented Desktop Tab Navigation */}
        <nav
          aria-label="Navigasi Utama"
          className="flex items-center gap-1 p-1 bg-[#F5F4EE] border border-[#E5E4DE] rounded-xl shadow-2xs"
        >
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#1C1917] text-[#FAF9F5] shadow-2xs'
                    : 'text-[#78716C] hover:text-[#1C1917] hover:bg-[#FFFFFF]/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.id === 'bank' && bankBarCount > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono font-bold ${
                      isActive
                        ? 'bg-[#FAF9F5]/15 text-[#FAF9F5]'
                        : 'bg-[#E5E4DE]/70 text-[#57534E]'
                    }`}
                  >
                    {bankBarCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};

export const BottomNav: React.FC<NavProps> = ({
  currentTab,
  onSelectTab,
}) => {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF9F5]/95 backdrop-blur-md border-t border-[#E5E4DE] pb-safe shadow-md">
      <div className="grid grid-cols-3 h-14 max-w-md mx-auto items-center px-4">
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`flex flex-col items-center justify-center h-full relative transition-all cursor-pointer py-1.5 ${
                isActive ? 'text-[#1C1917]' : 'text-[#78716C] hover:text-[#44403C]'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 transition-transform ${isActive ? 'scale-110 text-[#1C1917]' : ''}`} />
              </div>
              <span className={`text-[11px] tracking-tight mt-1 font-medium leading-none ${isActive ? 'font-black text-[#1C1917]' : ''}`}>
                {tab.label}
              </span>
              {isActive && (
                <span className="absolute bottom-1 w-6 h-0.5 bg-[#1C1917] rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
