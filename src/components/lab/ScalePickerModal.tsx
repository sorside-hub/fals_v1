import React, { useState, useEffect, useMemo } from 'react';
import { X, Check, Music } from 'lucide-react';
import { SCALE_TYPES, ScaleType } from '../../data/scaleData';

interface ScalePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedScaleId: string;
  onSelectScale: (scaleId: string) => void;
  title?: string;
  allowAll?: boolean;
  allLabel?: string;
}

const CATEGORY_TABS = [
  { id: 'all', label: 'Semua' },
  { id: 'popular', label: 'Populer' },
  { id: 'modes', label: 'Modus' },
  { id: 'exotic', label: 'Eksotis' },
] as const;

const CATEGORY_TITLES: Record<ScaleType['category'], string> = {
  popular: 'Populer',
  modes: 'Modus Modal',
  exotic: 'Eksotis & Spesifik',
};

export const ScalePickerModal: React.FC<ScalePickerModalProps> = ({
  isOpen,
  onClose,
  selectedScaleId,
  onSelectScale,
  title = 'Pilih Skala',
  allowAll = false,
  allLabel = 'Semua Skala',
}) => {
  const [categoryTab, setCategoryTab] = useState<'all' | 'popular' | 'modes' | 'exotic'>('all');

  useEffect(() => {
    if (!isOpen) return;
    setCategoryTab('all');

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const groupedScales = useMemo(() => {
    const categories: ScaleType['category'][] =
      categoryTab === 'all' ? ['popular', 'modes', 'exotic'] : [categoryTab];

    return categories
      .map((cat) => ({
        category: cat,
        label: CATEGORY_TITLES[cat],
        items: SCALE_TYPES.filter((s) => s.category === cat),
      }))
      .filter((group) => group.items.length > 0);
  }, [categoryTab]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-xs sm:p-4 animate-fade-in cursor-pointer"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-[#FAF9F5] border-t sm:border border-[#E5E4DE] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[82vh] sm:max-h-[84vh] animate-scale-in select-none cursor-default overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Drawer Handle + Header */}
        <div className="px-4 pt-2.5 pb-3 border-b border-[#E5E4DE] bg-[#FAF9F5] shrink-0 space-y-2.5">
          <div className="w-10 h-1 rounded-full bg-[#D6D3D1] mx-auto sm:hidden" />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-lg bg-[#1C1917] text-[#FAF9F5] flex items-center justify-center shrink-0">
                <Music className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#1C1917] truncate">
                {title}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-lg bg-[#FFFFFF] hover:bg-[#F5F4EE] border border-[#E5E4DE] text-[#78716C] hover:text-[#1C1917] flex items-center justify-center transition cursor-pointer shrink-0"
              title="Tutup (Esc)"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Category Tabs */}
          <div className="grid grid-cols-4 gap-1 p-1 bg-[#F5F4EE] border border-[#E5E4DE] rounded-xl text-[11px] font-mono font-bold">
            {CATEGORY_TABS.map((tab) => {
              const isActiveTab = categoryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryTab(tab.id)}
                  className={`py-1.5 px-2 rounded-lg transition cursor-pointer ${
                    isActiveTab
                      ? 'bg-[#FFFFFF] text-[#1C1917] shadow-2xs font-black'
                      : 'text-[#78716C] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Scale Cards */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
          {allowAll && categoryTab === 'all' && (
            <button
              type="button"
              onClick={() => {
                onSelectScale('all');
                onClose();
              }}
              className={`w-full text-left px-3.5 py-2.5 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-2 shadow-2xs active:scale-[0.99] ${
                selectedScaleId === 'all'
                  ? 'bg-[#1C1917] text-[#FAF9F5] border-[#1C1917]'
                  : 'bg-[#FFFFFF] hover:bg-[#F5F4EE] text-[#1C1917] border-[#E5E4DE] hover:border-[#1C1917]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold">{allLabel}</div>
                <div
                  className={`text-[11px] ${
                    selectedScaleId === 'all' ? 'text-[#FAF9F5]/75' : 'text-[#78716C]'
                  }`}
                >
                  Tampilkan seluruh kategori skala di daftar ini
                </div>
              </div>
              {selectedScaleId === 'all' && (
                <div className="w-5 h-5 rounded-full bg-[#D97706] text-[#FAF9F5] flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3" />
                </div>
              )}
            </button>
          )}

          {groupedScales.map((group) => (
            <div key={group.category} className="space-y-2">
              {categoryTab === 'all' && (
                <div className="px-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#78716C]">
                  {group.label}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {group.items.map((scale) => {
                  const isSelected = selectedScaleId === scale.id;
                  return (
                    <button
                      key={scale.id}
                      type="button"
                      onClick={() => {
                        onSelectScale(scale.id);
                        onClose();
                      }}
                      className={`text-left p-3 rounded-2xl border transition cursor-pointer flex flex-col justify-between gap-1.5 shadow-2xs active:scale-[0.99] ${
                        isSelected
                          ? 'bg-[#1C1917] text-[#FAF9F5] border-[#1C1917]'
                          : 'bg-[#FFFFFF] hover:bg-[#F5F4EE] text-[#1C1917] border-[#E5E4DE] hover:border-[#1C1917]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs sm:text-[13px] font-bold leading-snug truncate">
                            {scale.name}
                          </div>
                          <div
                            className={`text-[10px] font-mono mt-0.5 ${
                              isSelected ? 'text-[#FBBF24]' : 'text-[#D97706]'
                            }`}
                          >
                            {scale.formulaNames}
                          </div>
                        </div>

                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-[#D97706] text-[#FAF9F5] flex items-center justify-center shrink-0 mt-0.5">
                            <Check className="w-3 h-3" />
                          </div>
                        )}
                      </div>

                      <p
                        className={`text-[11px] leading-snug line-clamp-2 ${
                          isSelected ? 'text-[#FAF9F5]/80' : 'text-[#78716C]'
                        }`}
                      >
                        {scale.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
