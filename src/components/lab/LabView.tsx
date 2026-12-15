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

// Categories of Chord Extensions / Qualities
interface ChordTypeCategory {
  category: string;
  shortLabel: string;
  types: {
    symbol: string;
    label: string;
    formula: string;
  }[];
}

const CHORD_TYPE_CATEGORIES: ChordTypeCategory[] = [
  {
    category: 'Utama',
    shortLabel: 'Utama',
    types: [
      { symbol: '', label: 'Mayor', formula: '1 - 3 - 5' },
      { symbol: 'm', label: 'Minor', formula: '1 - b3 - 5' },
      { symbol: '5', label: 'Power', formula: '1 - 5' },
    ],
  },
  {
    category: 'Seventh (7th)',
    shortLabel: '7th',
    types: [
      { symbol: '7', label: 'Dom 7', formula: '1 - 3 - 5 - b7' },
      { symbol: 'maj7', label: 'Maj 7', formula: '1 - 3 - 5 - 7' },
      { symbol: 'm7', label: 'Min 7', formula: '1 - b3 - 5 - b7' },
      { symbol: 'mmaj7', label: 'Min/Maj7', formula: '1 - b3 - 5 - 7' },
    ],
  },
  {
    category: 'Suspended & Add',
    shortLabel: 'Sus/Add',
    types: [
      { symbol: 'sus2', label: 'Sus 2', formula: '1 - 2 - 5' },
      { symbol: 'sus4', label: 'Sus 4', formula: '1 - 4 - 5' },
      { symbol: '7sus4', label: '7sus4', formula: '1 - 4 - 5 - b7' },
      { symbol: 'add9', label: 'Add 9', formula: '1 - 3 - 5 - 9' },
      { symbol: '6', label: 'Maj 6', formula: '1 - 3 - 5 - 6' },
      { symbol: 'm6', label: 'Min 6', formula: '1 - b3 - 5 - 6' },
    ],
  },
  {
    category: 'Extended (9/11/13)',
    shortLabel: 'Ext',
    types: [
      { symbol: '9', label: 'Dom 9', formula: '1 - 3 - 5 - b7 - 9' },
      { symbol: 'maj9', label: 'Maj 9', formula: '1 - 3 - 5 - 7 - 9' },
      { symbol: 'm9', label: 'Min 9', formula: '1 - b3 - 5 - b7 - 9' },
      { symbol: '11', label: '11th', formula: '1 - 3 - 5 - b7 - 9 - 11' },
    ],
  },
  {
    category: 'Diminished & Augmented',
    shortLabel: 'Dim/Aug',
    types: [
      { symbol: 'dim', label: 'Dim', formula: '1 - b3 - b5' },
      { symbol: 'dim7', label: 'Dim 7', formula: '1 - b3 - b5 - bb7' },
      { symbol: 'm7b5', label: 'Half-Dim (ø)', formula: '1 - b3 - b5 - b7' },
      { symbol: 'aug', label: 'Aug (+)', formula: '1 - 3 - #5' },
      { symbol: 'aug7', label: 'Aug 7', formula: '1 - 3 - #5 - b7' },
    ],
  },
];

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
