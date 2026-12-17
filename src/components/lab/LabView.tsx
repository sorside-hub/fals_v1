import React, { useState, useMemo } from 'react';
import { Menu, ChevronDown, BookOpen, Disc } from 'lucide-react';
import { parseChordSymbol } from '../../utils/chordParser';
import { getFullChordShapes, ChordShapeVoicing } from '../../utils/guitarChordVoicings';
import { sound } from '../../utils/audioEngine';
import { RadialNotePicker } from './RadialNotePicker';
import { GuitarFretboardDiagram } from './GuitarFretboardDiagram';
import { LabDrawerSidebar, LabDesktopSidebar, LabFeature } from './LabDrawerSidebar';
import { ScaleView } from './ScaleView';
import { CustomDrumBuilderView } from './CustomDrumBuilderView';
import { ChordProgressionView } from './ChordProgressionView';
import { JammingView } from './JammingView';
import { getLabSessionState, updateLabSessionState } from '../../utils/labSessionState';
import { CHORD_TYPE_CATEGORIES } from '../../data/chordFormulas';
import { CHROMATIC_NOTES } from '../../data/constants';

interface LabViewProps {
  activeFeature: LabFeature;
  progressionSubView: 'list' | 'editor';
  progressionId?: string | null;
  onSelectFeature: (feat: LabFeature) => void;
  onOpenProgressionEditor: (progId?: string | null) => void;
  onBackFromProgressionEditor: () => void;
  onBackFromJamming: () => void;
}

export const LabView: React.FC<LabViewProps> = ({
  activeFeature,
  progressionSubView,
  progressionId,
  onSelectFeature,
  onOpenProgressionEditor,
  onBackFromProgressionEditor,
  onBackFromJamming,
}) => {
  const initialSession = getLabSessionState();

  // Navigation & Drawer state
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Chord Formula state (persisted for current app session, resets to C Major on cold start)
  const [rootNote, setRootNote] = useState<string>(initialSession.chordRootNote);
  const [chordType, setChordType] = useState<string>(initialSession.chordType);
  const [bassNote, setBassNote] = useState<string>(initialSession.chordBassNote);
  const [chordShapeIndex, setChordShapeIndex] = useState<number>(initialSession.chordShapeIndex);
  const [activeChordCategory, setActiveChordCategory] = useState<string>(() => {
    const matched = CHORD_TYPE_CATEGORIES.find((cat) =>
      cat.types.some((t) => t.symbol === initialSession.chordType)
    );
    return matched ? matched.category : 'Utama';
  });

  const handleSelectFeature = (feat: LabFeature) => {
    updateLabSessionState({ activeFeature: feat });
    onSelectFeature(feat);
  };

  const handleRootChange = (note: string) => {
    setRootNote(note);
    setChordShapeIndex(0);
    updateLabSessionState({ chordRootNote: note, chordShapeIndex: 0 });
  };

  const handleChordTypeChange = (type: string) => {
    setChordType(type);
    setChordShapeIndex(0);
    const matched = CHORD_TYPE_CATEGORIES.find((cat) =>
      cat.types.some((t) => t.symbol === type)
    );
    if (matched) setActiveChordCategory(matched.category);
    updateLabSessionState({ chordType: type, chordShapeIndex: 0 });
  };

  const handleBassChange = (bass: string) => {
    setBassNote(bass);
    setChordShapeIndex(0);
    updateLabSessionState({ chordBassNote: bass, chordShapeIndex: 0 });
  };

  const handleShapeIndexChange = (idx: number) => {
    setChordShapeIndex(idx);
    updateLabSessionState({ chordShapeIndex: idx });
  };

  // Pickers modal state
  const [isRootPickerOpen, setIsRootPickerOpen] = useState(false);
  const [isBassPickerOpen, setIsBassPickerOpen] = useState(false);

  // Full chord symbol representation (e.g. 'C', 'Am', 'C/G', 'F#m7/C#')
  const fullChordSymbol = useMemo(() => {
    const base = `${rootNote}${chordType}`;
    return bassNote ? `${base}/${bassNote}` : base;
  }, [rootNote, chordType, bassNote]);

  // Parse chord notes and intervals
  const parsedChord = useMemo(() => {
    return parseChordSymbol(fullChordSymbol);
  }, [fullChordSymbol]);

  // Compute Full CAGED Guitar Chord shapes
  const guitarShapes = useMemo<ChordShapeVoicing[]>(() => {
    return getFullChordShapes(
      parsedChord.root,
      parsedChord.type,
      parsedChord.notes,
      parsedChord.intervals,
      parsedChord.bass
    );
  }, [parsedChord]);

  // Quick slash inversion options derived from active chord tones (3rd, 5th, 7th/6th)
  const quickInversions = useMemo(() => {
    if (!parsedChord.isValid || !parsedChord.root || parsedChord.type === 'power5') {
      return [];
    }
    const rootIdx = CHROMATIC_NOTES.indexOf(parsedChord.root);
    if (rootIdx === -1) return [];

    const degreeNames: Record<number, string> = {
      1: 'b9',
      2: parsedChord.intervals.includes(14) ? '9' : '2',
      3: parsedChord.intervals.includes(15) ? '#9' : 'b3',
      4: '3',
      5: parsedChord.intervals.includes(17) ? '11' : '4',
      6: parsedChord.intervals.includes(18) ? '#11' : 'b5',
      7: '5',
      8: parsedChord.intervals.includes(20) ? 'b13' : '#5',
      9: parsedChord.intervals.includes(21) ? '13' : '6',
      10: 'b7',
      11: '7',
    };

    const items: { note: string; degree: string }[] = [];
    const seenNotes = new Set<string>([parsedChord.root]);

    for (const iv of parsedChord.intervals) {
      const mod = ((iv % 12) + 12) % 12;
      if (mod === 0) continue;
      const note = CHROMATIC_NOTES[(rootIdx + mod) % 12];
      if (!seenNotes.has(note)) {
        seenNotes.add(note);
        items.push({ note, degree: degreeNames[mod] || `${mod}` });
        if (items.length >= 3) break;
      }
    }

    return items;
  }, [parsedChord]);

  const handlePlayChord = () => {
    sound.playChord(parsedChord.root, parsedChord.intervals, 3, true, 'guitar', parsedChord.bass);
  };

  return (
    <div className="w-full flex flex-col lg:flex-row lg:items-start gap-4 lg:gap-6 animate-fade-in">
      {/* Persistent Desktop Left Sidebar (lg+) */}
      <aside className="hidden lg:block w-60 xl:w-64 shrink-0 sticky top-18">
        <LabDesktopSidebar
          activeFeature={activeFeature}
          onSelectFeature={handleSelectFeature}
        />
      </aside>

      {/* Main Active Lab Module Workspace */}
      <div className="flex-1 min-w-0 w-full">
        {activeFeature === 'scales' ? (
          <ScaleView onOpenSidebar={() => setIsSidebarOpen(true)} />
        ) : activeFeature === 'progressions' ? (
          <ChordProgressionView
            subView={progressionSubView}
            routeProgressionId={progressionId}
            onOpenEditor={onOpenProgressionEditor}
            onBackToList={onBackFromProgressionEditor}
            onOpenSidebar={() => setIsSidebarOpen(true)}
            onNavigateToJamming={() => handleSelectFeature('jamming')}
          />
        ) : activeFeature === 'jamming' ? (
          <JammingView
            onOpenSidebar={() => setIsSidebarOpen(true)}
            onBack={onBackFromJamming}
            onNavigateToProgressions={() => onOpenProgressionEditor(getLabSessionState().progLoadedId)}
          />
        ) : activeFeature === 'backing-track' ? (
          <div className="w-full space-y-4">
            {/* Header Tab Lab */}
            <div className="flex items-center justify-between p-3 sm:p-4 bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl shadow-2xs">
              <div className="flex items-center gap-2">
                <Disc className="w-4 h-4 text-[#1C1917]" />
                <span className="text-base font-bold text-[#1C1917] tracking-tight">Drum Sequencer Builder</span>
              </div>

              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="lg:hidden w-8 h-8 flex items-center justify-center bg-[#FFFFFF] hover:bg-[#F5F4EE] border border-[#E5E4DE] rounded-lg transition cursor-pointer shadow-2xs text-[#1C1917] shrink-0 active:scale-95"
                title="Buka Menu Laboratorium"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>

            <CustomDrumBuilderView />
          </div>
        ) : (
          <div className="w-full space-y-3 sm:space-y-4">
            {/* 1. Header Tab Lab: Title + Drawer Menu Trigger (Mobile/Tablet only) */}
            <div className="flex items-center justify-between p-3 sm:p-4 bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl shadow-2xs">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#1C1917]" />
                <span className="text-base font-bold text-[#1C1917] tracking-tight">Kamus Akor</span>
              </div>

              {/* Tombol Menu Garis 3 untuk membuka Drawer Sidebar (Mobile/Tablet) */}
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="lg:hidden w-8 h-8 flex items-center justify-center bg-[#FFFFFF] hover:bg-[#F5F4EE] border border-[#E5E4DE] rounded-lg transition cursor-pointer shadow-2xs text-[#1C1917] shrink-0 active:scale-95"
                title="Buka Menu Laboratorium"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>

            {/* 2. ADAPTIVE WORKSPACE: 1 Column Compact on Mobile | 2 Columns (Controls Left + Sticky Diagram Right) on Desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(295px,350px)_1fr] xl:grid-cols-[minmax(330px,400px)_1fr] gap-3 sm:gap-4 items-start">
              {/* LEFT COLUMN: UNIFIED COMPACT CONTROL PANEL */}
              <div className="p-3 sm:p-4 bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl shadow-2xs space-y-3">
                {/* Root & Bass Triggers */}
                <div className="flex items-center gap-2 sm:gap-2.5">
                  {/* 1. Root Note Trigger */}
                  <div className="flex-1 min-w-0">
                    <label className="block text-[10px] font-mono text-[#78716C] uppercase font-bold mb-1">
                      Nada Dasar
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsRootPickerOpen(true)}
                      className="w-full h-10 px-3 bg-[#FAF9F5] hover:bg-[#F5F4EE] border-2 border-[#1C1917] rounded-xl flex items-center justify-between font-mono cursor-pointer transition shadow-2xs active:scale-[0.99]"
                    >
                      <span className="text-base sm:text-lg font-black text-[#1C1917]">{rootNote}</span>
                      <ChevronDown className="w-4 h-4 text-[#78716C]" />
                    </button>
                  </div>

                  {/* Separator Slash */}
                  <div className="pt-4 text-lg font-mono font-bold text-[#A8A29E] select-none">
                    /
                  </div>

                  {/* 2. Slash Bass Trigger */}
                  <div className="flex-1 min-w-0">
                    <label className="block text-[10px] font-mono text-[#78716C] uppercase font-bold mb-1">
                      Bass (Opsional)
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsBassPickerOpen(true)}
                      className={`w-full h-10 px-3 bg-[#FAF9F5] hover:bg-[#F5F4EE] border rounded-xl flex items-center justify-between font-mono cursor-pointer transition shadow-2xs active:scale-[0.99] ${
                        bassNote ? 'border-[#1C1917] font-black' : 'border-[#D6D3D1] font-semibold text-[#78716C]'
                      }`}
                    >
                      <span className="text-sm sm:text-base text-[#1C1917] truncate">{bassNote || 'Standar'}</span>
                      <ChevronDown className="w-4 h-4 text-[#78716C] shrink-0" />
                    </button>
                  </div>
                </div>

                {/* Quick Slash / Inversi Chips */}
                {quickInversions.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#78716C] shrink-0">
                      Inversi:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleBassChange('')}
                      className={`px-2 py-0.5 rounded-lg text-[10.5px] font-mono transition cursor-pointer shrink-0 ${
                        !bassNote
                          ? 'bg-[#1C1917] text-[#FAF9F5] font-bold'
                          : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] text-[#78716C] border border-[#E5E4DE]'
                      }`}
                    >
                      Standar
                    </button>
                    {quickInversions.map((inv) => {
                      const isActive = bassNote === inv.note;
                      return (
                        <button
                          key={inv.note}
                          type="button"
                          onClick={() => handleBassChange(isActive ? '' : inv.note)}
                          className={`px-2 py-0.5 rounded-lg text-[10.5px] font-mono transition cursor-pointer shrink-0 ${
                            isActive
                              ? 'bg-[#D97706] text-[#FAF9F5] font-black shadow-2xs'
                              : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] text-[#1C1917] border border-[#E5E4DE] font-semibold'
                          }`}
                          title={`Inversi bass ${inv.note} (${inv.degree})`}
                        >
                          /{inv.note}{' '}
                          <span className={isActive ? 'text-[#FAF9F5]/80' : 'text-[#78716C]'}>
                            ({inv.degree})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Variasi Akor Selector */}
                <div className="pt-2.5 border-t border-[#F0EFEA] space-y-2">
                  <span className="block text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#78716C]">
                    Variasi Akor
                  </span>

                  {/* MOBILE/TABLET (< lg): Compact Category Tabs + Active Group Chips */}
                  <div className="lg:hidden space-y-2">
                    <div className="flex items-center gap-1 p-0.5 bg-[#FAF9F5] border border-[#E5E4DE] rounded-xl overflow-x-auto scrollbar-none">
                      {CHORD_TYPE_CATEGORIES.map((cat) => {
                        const isCatTabActive = activeChordCategory === cat.category;
                        const hasSelectedChord = cat.types.some((t) => t.symbol === chordType);
                        return (
                          <button
                            key={cat.category}
                            type="button"
                            onClick={() => setActiveChordCategory(cat.category)}
                            className={`flex-1 min-w-fit px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 ${
                              isCatTabActive
                                ? 'bg-[#1C1917] text-[#FAF9F5] shadow-2xs'
                                : 'text-[#78716C] hover:text-[#1C1917]'
                            }`}
                          >
                            <span>{cat.shortLabel}</span>
                            {hasSelectedChord && !isCatTabActive && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(
                        CHORD_TYPE_CATEGORIES.find((cat) => cat.category === activeChordCategory) ||
                        CHORD_TYPE_CATEGORIES[0]
                      ).types.map((t) => {
                        const isSelected = chordType === t.symbol;
                        return (
                          <button
                            key={t.symbol}
                            type="button"
                            onClick={() => handleChordTypeChange(t.symbol)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer shadow-2xs active:scale-95 ${
                              isSelected
                                ? 'bg-[#1C1917] text-[#FAF9F5] font-black ring-1 ring-[#1C1917]'
                                : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] text-[#1C1917] border border-[#E5E4DE] font-semibold'
                            }`}
                          >
                            <span>{t.symbol === '' ? 'Mayor (M)' : t.symbol}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* DESKTOP (lg+): Full Category List for 1-Click Access */}
                  <div className="hidden lg:block space-y-2.5">
                    {CHORD_TYPE_CATEGORIES.map((cat) => (
                      <div key={cat.category} className="space-y-1">
                        <span className="text-[9.5px] font-mono text-[#A8A29E] uppercase font-bold block">
                          {cat.category}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {cat.types.map((t) => {
                            const isSelected = chordType === t.symbol;

                            return (
                              <button
                                key={t.symbol}
                                type="button"
                                onClick={() => handleChordTypeChange(t.symbol)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer shadow-2xs active:scale-95 ${
                                  isSelected
                                    ? 'bg-[#1C1917] text-[#FAF9F5] font-black ring-1 ring-[#1C1917]'
                                    : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] text-[#1C1917] border border-[#E5E4DE] font-semibold'
                                }`}
                              >
                                <span>{t.symbol === '' ? 'Mayor (M)' : t.symbol}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: STICKY GUITAR FRETBOARD DIAGRAM CARD */}
              <div className="lg:sticky lg:top-18 min-w-0">
                <GuitarFretboardDiagram
                  chordName={fullChordSymbol}
                  displayName={parsedChord.displayName}
                  formulaNames={parsedChord.formulaNames}
                  feeling={parsedChord.feeling}
                  notes={parsedChord.notes}
                  shapes={guitarShapes}
                  onPlayFullChord={handlePlayChord}
                  initialShapeIndex={chordShapeIndex}
                  onShapeIndexChange={handleShapeIndexChange}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Radial Root Note Picker Modal */}
      <RadialNotePicker
        isOpen={isRootPickerOpen}
        onClose={() => setIsRootPickerOpen(false)}
        selectedNote={rootNote}
        onSelectNote={handleRootChange}
        title="Pilih Nada Dasar (Root)"
      />

      {/* Radial Slash Bass Note Picker Modal */}
      <RadialNotePicker
        isOpen={isBassPickerOpen}
        onClose={() => setIsBassPickerOpen(false)}
        selectedNote={bassNote}
        onSelectNote={handleBassChange}
        title="Pilih Nada Bass (Slash)"
        allowEmpty={true}
        emptyLabel="Reset (Gunakan Nada Dasar Asli)"
      />

      {/* Mobile/Tablet Lab Drawer Sidebar (< lg) */}
      <LabDrawerSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activeFeature={activeFeature}
        onSelectFeature={(feat) => {
          handleSelectFeature(feat);
          setIsSidebarOpen(false);
        }}
      />
    </div>
  );
};
