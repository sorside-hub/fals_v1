import React, { useState, useMemo } from 'react';
import { Menu, ChevronDown, Music } from 'lucide-react';
import { SCALE_TYPES, ScaleType } from '../../data/scaleData';
import { getScaleNotes } from '../../utils/scaleCalculations';
import { RadialNotePicker } from './RadialNotePicker';
import { ScaleFretboardDiagram } from './ScaleFretboardDiagram';
import { getLabSessionState, updateLabSessionState } from '../../utils/labSessionState';

interface ScaleViewProps {
  onOpenSidebar: () => void;
}

const SCALE_CATEGORIES = [
  { id: 'popular', label: 'Populer (Jamming)', shortLabel: 'Populer' },
  { id: 'modes', label: 'Modus Modal', shortLabel: 'Modus' },
  { id: 'exotic', label: 'Eksotis & Spesifik', shortLabel: 'Eksotis' },
] as const;

export const ScaleView: React.FC<ScaleViewProps> = ({ onOpenSidebar }) => {
  const initialSession = getLabSessionState();
  const [rootNote, setRootNote] = useState<string>(initialSession.scaleRootNote);
  const [selectedScaleId, setSelectedScaleId] = useState<string>(initialSession.selectedScaleId);
  const [isRootPickerOpen, setIsRootPickerOpen] = useState(false);

  // Find active scale definition
  const activeScale = useMemo<ScaleType>(() => {
    return (
      SCALE_TYPES.find((s) => s.id === selectedScaleId) || SCALE_TYPES[0]
    );
  }, [selectedScaleId]);

  const [activeScaleCategory, setActiveScaleCategory] = useState<string>(() => {
    const initialScale = SCALE_TYPES.find((s) => s.id === initialSession.selectedScaleId) || SCALE_TYPES[0];
    return initialScale.category || 'popular';
  });

  const handleRootChange = (note: string) => {
    setRootNote(note);
    updateLabSessionState({ scaleRootNote: note });
  };

  const handleScaleChange = (scaleId: string) => {
    setSelectedScaleId(scaleId);
    const matched = SCALE_TYPES.find((s) => s.id === scaleId);
    if (matched) setActiveScaleCategory(matched.category);
    updateLabSessionState({ selectedScaleId: scaleId, scalePatternIndex: 0 });
  };

  // Compute enharmonically spelled notes of active scale
  const scaleNotes = useMemo(() => {
    return getScaleNotes(rootNote, activeScale.intervals);
  }, [rootNote, activeScale]);

  const displayRoot = scaleNotes[0] || rootNote;

  return (
    <div className="w-full space-y-3 sm:space-y-4">
      {/* 1. Header Tab Lab: Title + Drawer Menu Trigger (Mobile/Tablet only) */}
      <div className="flex items-center justify-between p-3 sm:p-4 bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl shadow-2xs">
        <div className="flex items-center gap-2">
          <Music className="w-4 h-4 text-[#1C1917]" />
          <span className="text-base font-bold text-[#1C1917] tracking-tight">Skala & Modus</span>
        </div>

        <button
          type="button"
          onClick={onOpenSidebar}
          className="lg:hidden w-8 h-8 flex items-center justify-center bg-[#FFFFFF] hover:bg-[#F5F4EE] border border-[#E5E4DE] rounded-lg transition cursor-pointer shadow-2xs text-[#1C1917] shrink-0 active:scale-95"
          title="Buka Menu Laboratorium"
        >
          <Menu className="w-4 h-4" />
        </button>
      </div>

      {/* 2. ADAPTIVE WORKSPACE: 1 Column Compact on Mobile | 2 Columns (Controls Left + Sticky Diagram Right) on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(295px,350px)_1fr] xl:grid-cols-[minmax(330px,400px)_1fr] gap-3 sm:gap-4 items-start">
        {/* LEFT COLUMN: UNIFIED COMPACT SCALE CONTROL PANEL */}
        <div className="p-3 sm:p-4 bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl shadow-2xs space-y-3">
          {/* Root Picker */}
          <div>
            <label className="block text-[10px] font-mono text-[#78716C] uppercase font-bold mb-1">
              Nada Dasar Skala (Root)
            </label>
            <button
              type="button"
              onClick={() => setIsRootPickerOpen(true)}
              className="w-full h-10 px-3 bg-[#FAF9F5] hover:bg-[#F5F4EE] border-2 border-[#1C1917] rounded-xl flex items-center justify-between font-mono cursor-pointer transition shadow-2xs active:scale-[0.99]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-base sm:text-lg font-black text-[#1C1917] shrink-0">{displayRoot}</span>
                <span className="text-xs font-mono font-semibold text-[#78716C] truncate">
                  {activeScale.name}
                </span>
              </div>
              <ChevronDown className="w-4 h-4 text-[#78716C] shrink-0" />
            </button>
          </div>

          {/* Scale Type Selector */}
          <div className="pt-2.5 border-t border-[#F0EFEA] space-y-2">
            <span className="block text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#78716C]">
              Pilih Jenis Skala
            </span>

            {/* MOBILE/TABLET (< lg): Compact Category Tabs + Active Group Scales */}
            <div className="lg:hidden space-y-2">
              <div className="flex items-center gap-1 p-0.5 bg-[#FAF9F5] border border-[#E5E4DE] rounded-xl">
                {SCALE_CATEGORIES.map((cat) => {
                  const isCatTabActive = activeScaleCategory === cat.id;
                  const hasSelectedScale = activeScale.category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveScaleCategory(cat.id)}
                      className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-mono font-bold transition cursor-pointer flex items-center justify-center gap-1 ${
                        isCatTabActive
                          ? 'bg-[#1C1917] text-[#FAF9F5] shadow-2xs'
                          : 'text-[#78716C] hover:text-[#1C1917]'
                      }`}
                    >
                      <span>{cat.shortLabel}</span>
                      {hasSelectedScale && !isCatTabActive && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SCALE_TYPES.filter((s) => s.category === activeScaleCategory).map((scale) => {
                  const isSelected = selectedScaleId === scale.id;
                  return (
                    <button
                      key={scale.id}
                      type="button"
                      onClick={() => handleScaleChange(scale.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer shadow-2xs active:scale-95 ${
                        isSelected
                          ? 'bg-[#1C1917] text-[#FAF9F5] font-black ring-1 ring-[#1C1917]'
                          : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] text-[#1C1917] border border-[#E5E4DE] font-semibold'
                      }`}
                    >
                      <span>{scale.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* DESKTOP (lg+): Full Category List for 1-Click Access */}
            <div className="hidden lg:block space-y-2.5">
              {SCALE_CATEGORIES.map((cat) => {
                const scalesInCat = SCALE_TYPES.filter((s) => s.category === cat.id);
                if (scalesInCat.length === 0) return null;

                return (
                  <div key={cat.id} className="space-y-1">
                    <span className="text-[9.5px] font-mono text-[#A8A29E] uppercase font-bold block">
                      {cat.label}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {scalesInCat.map((scale) => {
                        const isSelected = selectedScaleId === scale.id;

                        return (
                          <button
                            key={scale.id}
                            type="button"
                            onClick={() => handleScaleChange(scale.id)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer shadow-2xs active:scale-95 ${
                              isSelected
                                ? 'bg-[#1C1917] text-[#FAF9F5] font-black ring-1 ring-[#1C1917]'
                                : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] text-[#1C1917] border border-[#E5E4DE] font-semibold'
                            }`}
                          >
                            <span>{scale.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: STICKY SCALE FRETBOARD DIAGRAM */}
        <div className="lg:sticky lg:top-18 min-w-0">
          <ScaleFretboardDiagram
            rootNote={rootNote}
            selectedScale={activeScale}
            scaleNotes={scaleNotes}
          />
        </div>
      </div>

      {/* Radial Root Note Picker Modal */}
      <RadialNotePicker
        isOpen={isRootPickerOpen}
        onClose={() => setIsRootPickerOpen(false)}
        selectedNote={rootNote}
        onSelectNote={handleRootChange}
        title="Pilih Nada Dasar Skala (Root)"
      />
    </div>
  );
};
