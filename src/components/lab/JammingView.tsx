import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Menu,
  Headphones,
  ChevronDown,
  Play,
  Square,
  Volume2,
  VolumeX,
  GitBranch,
  Bookmark,
  Sparkles,
  X,
  FolderOpen,
  ArrowLeft,
} from 'lucide-react';
import { SCALE_TYPES, ScaleType } from '../../data/scaleData';
import { getScaleNotes } from '../../utils/scaleCalculations';
import { tryParseChordSymbol } from '../../utils/chordParser';
import {
  ProgressionSection,
  ProgressionPreset,
  SavedProgression,
  buildPresetSections,
  getPresetMainChordsSummary,
  getSectionChordsLine,
  getPresetsForScale,
  getTimeSignatureMeta,
  buildPlaybackSteps,
  resolveChordAtPosition,
  getNextChordAfterStep,
  FlattenedBeatStep,
} from '../../data/progressionPresets';
import { useProgressions } from '../../hooks/useProgressions';
import { sound } from '../../utils/audioEngine';
import { RadialNotePicker } from './RadialNotePicker';
import { ScalePickerModal } from './ScalePickerModal';
import { ProgressionFretboardDiagram } from './ProgressionFretboardDiagram';
import { getLabSessionState, updateLabSessionState } from '../../utils/labSessionState';

interface JammingViewProps {
  onOpenSidebar: () => void;
  onBack: () => void;
  onNavigateToProgressions: () => void;
}

export const JammingView: React.FC<JammingViewProps> = ({
  onOpenSidebar,
  onBack,
  onNavigateToProgressions,
}) => {
  const initialSession = getLabSessionState();

  const [rootNote, setRootNote] = useState<string>(initialSession.progRootNote);
  const [selectedScaleId, setSelectedScaleId] = useState<string>(initialSession.progScaleId);
  const [bpm, setBpm] = useState<number>(initialSession.progBpm);
  const [metronomeEnabled, setMetronomeEnabled] = useState<boolean>(initialSession.progMetronome);
  const [patternIndex, setPatternIndex] = useState<number>(initialSession.progPatternIndex);
  const [displayLabelMode, setDisplayLabelMode] = useState<'note' | 'degree'>(
    initialSession.progDisplayLabelMode
  );
  const [sections, setSections] = useState<ProgressionSection[]>(initialSession.progSections);
  const [activeSectionIndex, setActiveSectionIndex] = useState<number>(
    initialSession.progActiveSectionIndex
  );
  const [loadedProgId, setLoadedProgId] = useState<string | null>(initialSession.progLoadedId);
  const [loadedProgTitle, setLoadedProgTitle] = useState<string>(initialSession.progLoadedTitle);

  // Play scope: Full song (Intro -> Outro) or Loop current section
  const [playScope, setPlayScope] = useState<'full' | 'section'>('full');

  // Inspected beat cell when stopped
  const [selectedTarget, setSelectedTarget] = useState<{
    sectionIndex: number;
    barIndex: number;
    cellIndex: number;
  }>({
    sectionIndex: initialSession.progActiveSectionIndex || 0,
    barIndex: 0,
    cellIndex: 0,
  });

  // Playback engine state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playingStep, setPlayingStep] = useState<FlattenedBeatStep | null>(null);
  const [playingCursorIdx, setPlayingCursorIdx] = useState<number>(0);

  // Modals
  const [isRootPickerOpen, setIsRootPickerOpen] = useState(false);
  const [isScalePickerOpen, setIsScalePickerOpen] = useState(false);
  const [isSourcePickerOpen, setIsSourcePickerOpen] = useState(false);
  const [sourcePickerTab, setSourcePickerTab] = useState<'saved' | 'presets'>('saved');

  const { progressions } = useProgressions();

  // Live refs
  const isPlayingRef = useRef<boolean>(false);
  const sectionsRef = useRef<ProgressionSection[]>(sections);
  const bpmRef = useRef<number>(bpm);
  const metronomeRef = useRef<boolean>(metronomeEnabled);
  const playScopeRef = useRef<'full' | 'section'>(playScope);
  const activeSectionIdxRef = useRef<number>(activeSectionIndex);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    sectionsRef.current = sections;
    updateLabSessionState({ progSections: sections });
  }, [sections]);

  useEffect(() => {
    bpmRef.current = bpm;
    updateLabSessionState({ progBpm: bpm });
  }, [bpm]);

  useEffect(() => {
    metronomeRef.current = metronomeEnabled;
    updateLabSessionState({ progMetronome: metronomeEnabled });
  }, [metronomeEnabled]);

  useEffect(() => {
    playScopeRef.current = playScope;
  }, [playScope]);

  useEffect(() => {
    activeSectionIdxRef.current = activeSectionIndex;
    updateLabSessionState({ progActiveSectionIndex: activeSectionIndex });
  }, [activeSectionIndex]);

  useEffect(() => {
    updateLabSessionState({
      progRootNote: rootNote,
      progScaleId: selectedScaleId,
      progPatternIndex: patternIndex,
      progDisplayLabelMode: displayLabelMode,
      progLoadedId: loadedProgId,
      progLoadedTitle: loadedProgTitle,
    });
  }, [rootNote, selectedScaleId, patternIndex, displayLabelMode, loadedProgId, loadedProgTitle]);

  const activeScale = useMemo<ScaleType>(
    () => SCALE_TYPES.find((s) => s.id === selectedScaleId) || SCALE_TYPES[0],
    [selectedScaleId]
  );

  const scaleNotes = useMemo(
    () => getScaleNotes(rootNote, activeScale.intervals),
    [rootNote, activeScale.intervals]
  );

  const scaleMatchedPresets = useMemo(
    () => getPresetsForScale(selectedScaleId),
    [selectedScaleId]
  );

  const safeActiveSectionIndex = Math.min(activeSectionIndex, Math.max(0, sections.length - 1));

  // Build steps snapshot for next-chord lookup
  const currentStepsSnapshot = useMemo(
    () => buildPlaybackSteps(sections, playScope, safeActiveSectionIndex, bpm),
    [sections, playScope, safeActiveSectionIndex, bpm]
  );

  const stopPlayback = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    isPlayingRef.current = false;
    setIsPlaying(false);
    setPlayingStep(null);
    setPlayingCursorIdx(0);
    sound.stopActiveChord();
  };

  const startPlayback = () => {
    stopPlayback();
    const initialSteps = buildPlaybackSteps(
      sectionsRef.current,
      playScopeRef.current,
      activeSectionIdxRef.current,
      bpmRef.current
    );
    if (initialSteps.length === 0) return;

    isPlayingRef.current = true;
    setIsPlaying(true);

    let stepCursor = 0;

    const tick = () => {
      if (!isPlayingRef.current) return;

      const latestSteps = buildPlaybackSteps(
        sectionsRef.current,
        playScopeRef.current,
        activeSectionIdxRef.current,
        bpmRef.current
      );
      if (latestSteps.length === 0) {
        stopPlayback();
        return;
      }

      const safeIdx = stepCursor % latestSteps.length;
      const step = latestSteps[safeIdx];
      setPlayingStep(step);
      setPlayingCursorIdx(safeIdx);

      // Sync viewed section during Full Song playback
      if (playScopeRef.current === 'full' && step.sectionIndex !== activeSectionIdxRef.current) {
        setActiveSectionIndex(step.sectionIndex);
      }

      if (metronomeRef.current && !step.isHalfBeat) {
        sound.playClick(step.beatNumber === 0);
      }

      if (step.triggerChord && step.cell.chord) {
        const parsed = tryParseChordSymbol(step.cell.chord);
        if (parsed) {
          sound.playChord(
            parsed.root,
            parsed.intervals,
            3,
            true,
            'guitar',
            parsed.bass
          );
        }
      } else if (step.triggerRest) {
        sound.stopActiveChord();
      }

      stepCursor = (safeIdx + 1) % latestSteps.length;
      timerRef.current = setTimeout(tick, step.durationMs);
    };

    tick();
  };

  const togglePlay = () => {
    if (isPlaying) {
      stopPlayback();
    } else {
      startPlayback();
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      isPlayingRef.current = false;
      sound.stopActiveChord();
    };
  }, []);

  const displayedSectionIndex =
    isPlaying && playingStep ? playingStep.sectionIndex : safeActiveSectionIndex;
  const displayedSection = sections[displayedSectionIndex] || sections[0];
  const displayedTimeSigMeta = getTimeSignatureMeta(displayedSection?.timeSignature);

  const safeBarIdx = Math.min(
    selectedTarget.barIndex,
    Math.max(0, (displayedSection?.bars.length || 1) - 1)
  );
  const safeCellIdx = Math.min(
    selectedTarget.cellIndex,
    Math.max(0, (displayedSection?.bars[safeBarIdx]?.cells.length || 1) - 1)
  );

  const activeBarIndex = isPlaying && playingStep ? playingStep.barIndex : safeBarIdx;
  const activeCellIndex = isPlaying && playingStep ? playingStep.cellIndex : safeCellIdx;
  const activeBarObj = displayedSection?.bars[activeBarIndex];

  const activeChordSymbol =
    isPlaying && playingStep
      ? playingStep.activeChordSymbol
      : resolveChordAtPosition(sections, displayedSectionIndex, activeBarIndex, activeCellIndex);

  const activeSlotLabel = useMemo(() => {
    if (!activeBarObj) return undefined;
    if (isPlaying && playingStep) {
      return `Ketuk ${playingStep.beatNumber + 1}${playingStep.isHalfBeat ? '&' : ''}`;
    }
    const beatNum = activeBarObj.isSubdivided ? Math.floor(activeCellIndex / 2) + 1 : activeCellIndex + 1;
    const isHalf = activeBarObj.isSubdivided && activeCellIndex % 2 === 1;
    return `Ketuk ${beatNum}${isHalf ? '&' : ''}`;
  }, [activeBarObj, isPlaying, playingStep, activeCellIndex]);

  const nextChordSymbol = useMemo(() => {
    if (currentStepsSnapshot.length === 0) return '';
    if (isPlaying) {
      return getNextChordAfterStep(currentStepsSnapshot, playingCursorIdx);
    }
    const matchIdx = currentStepsSnapshot.findIndex(
      (st) =>
        st.sectionIndex === displayedSectionIndex &&
        st.barIndex === activeBarIndex &&
        st.cellIndex === activeCellIndex
    );
    return getNextChordAfterStep(currentStepsSnapshot, matchIdx >= 0 ? matchIdx : 0);
  }, [
    currentStepsSnapshot,
    isPlaying,
    playingCursorIdx,
    displayedSectionIndex,
    activeBarIndex,
    activeCellIndex,
  ]);

  const previewChordAudio = (symbol: string) => {
    if (!symbol) return;
    const parsed = tryParseChordSymbol(symbol);
    if (parsed) {
      sound.playChord(parsed.root, parsed.intervals, 3, true, 'guitar', parsed.bass);
    }
  };

  const handleSelectSectionTab = (idx: number) => {
    setActiveSectionIndex(idx);
    setSelectedTarget({ sectionIndex: idx, barIndex: 0, cellIndex: 0 });
  };

  const handleSelectCellInspect = (barIdx: number, cellIdx: number) => {
    setSelectedTarget({
      sectionIndex: safeActiveSectionIndex,
      barIndex: barIdx,
      cellIndex: cellIdx,
    });
    const resolved = resolveChordAtPosition(sections, safeActiveSectionIndex, barIdx, cellIdx);
    if (!isPlaying && resolved) {
      previewChordAudio(resolved);
    }
  };

  const handleLoadSaved = (item: SavedProgression) => {
    if (isPlaying) stopPlayback();
    setRootNote(item.rootNote);
    setSelectedScaleId(item.scaleId);
    setBpm(item.bpm);
    setSections(item.sections);
    setActiveSectionIndex(0);
    setLoadedProgId(item.id);
    setLoadedProgTitle(item.title);
    setPatternIndex(0);
    setSelectedTarget({ sectionIndex: 0, barIndex: 0, cellIndex: 0 });
    setIsSourcePickerOpen(false);
    const firstChord = resolveChordAtPosition(item.sections, 0, 0, 0);
    if (firstChord) previewChordAudio(firstChord);
  };

  const handleApplyPreset = (preset: ProgressionPreset) => {
    if (isPlaying) stopPlayback();
    const builtSections = buildPresetSections(preset, rootNote);
    setSections(builtSections);
    setActiveSectionIndex(0);
    setBpm(preset.defaultBpm);
    setLoadedProgId(null);
    setLoadedProgTitle(preset.title);
    setPatternIndex(0);
    setSelectedTarget({ sectionIndex: 0, barIndex: 0, cellIndex: 0 });
    setIsSourcePickerOpen(false);
    const firstChord = resolveChordAtPosition(builtSections, 0, 0, 0);
    if (firstChord) previewChordAudio(firstChord);
  };

  const getCellBeatLabel = (isSubdivided: boolean | undefined, cellIdx: number) => {
    if (!isSubdivided) return `${cellIdx + 1}`;
    const mainBeat = Math.floor(cellIdx / 2) + 1;
    return cellIdx % 2 === 0 ? `${mainBeat}` : `${mainBeat}&`;
  };

  return (
    <div className="w-full space-y-3 sm:space-y-4">
      {/* 1. Header Tab Lab */}
      <div className="flex items-center justify-between gap-2 p-3 sm:p-4 bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl shadow-2xs">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (isPlaying) stopPlayback();
              onBack();
            }}
            className="hidden md:flex w-8 h-8 shrink-0 items-center justify-center rounded-xl border border-[#E5E4DE] bg-[#FAF9F5] hover:bg-[#F5F4EE] text-[#1C1917] transition cursor-pointer shadow-2xs active:scale-95"
            title="Kembali"
          >
            <ArrowLeft className="w-4 h-4 text-[#57534E]" />
          </button>
          <Headphones className="w-4 h-4 text-[#1C1917] shrink-0" />
          <span className="text-base font-bold text-[#1C1917] tracking-tight truncate">
            Jamming & Melodi
          </span>
          {loadedProgTitle && (
            <span className="hidden sm:inline text-xs font-mono text-[#78716C] truncate">
              · {loadedProgTitle}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (isPlaying) stopPlayback();
              updateLabSessionState({ progSubView: 'editor' });
              onNavigateToProgressions();
            }}
            className="px-2.5 py-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] text-[#1C1917] text-[11px] font-mono font-bold flex items-center gap-1.5 transition cursor-pointer active:scale-95 whitespace-nowrap"
          >
            <GitBranch className="w-3.5 h-3.5 text-[#78716C]" />
            <span>Edit Progresi</span>
          </button>

          <button
            type="button"
            onClick={onOpenSidebar}
            className="lg:hidden w-8 h-8 flex items-center justify-center bg-[#FFFFFF] hover:bg-[#F5F4EE] border border-[#E5E4DE] rounded-lg transition cursor-pointer shadow-2xs text-[#1C1917] shrink-0 active:scale-95"
            title="Buka Menu Laboratorium"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Backing Source + Section Follower + Transport Strip */}
      <div className="p-3.5 sm:p-4 bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl shadow-2xs space-y-3">
        {/* Backing Progression Bar + Source Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[#F0EFEA]">
          <div className="min-w-0 space-y-0.5">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#78716C]">
              Bahan Progresi ({sections.length} Bagian)
            </div>
            <div className="text-xs sm:text-sm font-mono font-bold text-[#1C1917] truncate">
              {sections.map((s) => `${s.name} (${s.timeSignature})`).join(' → ')}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setSourcePickerTab(progressions.length > 0 ? 'saved' : 'presets');
              setIsSourcePickerOpen(true);
            }}
            className="px-3 py-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] hover:border-[#1C1917] text-xs font-mono font-bold text-[#1C1917] flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-95 shrink-0 whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#D97706]" />
            <span>Pilih Progresi</span>
          </button>
        </div>

        {/* Controls Grid: Root + Jamming Scale + Scope + Transport */}
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
          <div className="grid grid-cols-[105px_1fr] sm:grid-cols-[118px_minmax(210px,260px)] gap-2">
            <div>
              <label className="block text-[10px] font-mono text-[#78716C] uppercase font-bold mb-1">
                Nada Dasar
              </label>
              <button
                type="button"
                onClick={() => setIsRootPickerOpen(true)}
                className="w-full h-9 px-2.5 bg-[#FAF9F5] hover:bg-[#F5F4EE] border-2 border-[#1C1917] rounded-xl flex items-center justify-between font-mono cursor-pointer transition shadow-2xs"
              >
                <span className="text-sm font-black text-[#1C1917]">{rootNote}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#78716C]" />
              </button>
            </div>

            <div>
              <span className="block text-[10px] font-mono text-[#78716C] uppercase font-bold mb-1">
                Skala Jamming Melodi
              </span>
              <button
                type="button"
                onClick={() => setIsScalePickerOpen(true)}
                className="w-full h-9 px-2.5 bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] hover:border-[#1C1917] rounded-xl flex items-center justify-between gap-2 text-xs font-mono font-bold text-[#1C1917] cursor-pointer transition shadow-2xs"
              >
                <span className="truncate">{activeScale.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#78716C] shrink-0" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5">
            <div className="h-9 flex items-center bg-[#FAF9F5] border border-[#E5E4DE] p-0.5 rounded-xl text-[10.5px] font-mono font-bold">
              <button
                type="button"
                onClick={() => setPlayScope('full')}
                className={`px-2 py-1 rounded-lg transition cursor-pointer whitespace-nowrap ${
                  playScope === 'full'
                    ? 'bg-[#1C1917] text-[#FAF9F5]'
                    : 'text-[#78716C] hover:text-[#1C1917]'
                }`}
              >
                Full Lagu
              </button>
              <button
                type="button"
                onClick={() => setPlayScope('section')}
                className={`px-2 py-1 rounded-lg transition cursor-pointer whitespace-nowrap ${
                  playScope === 'section'
                    ? 'bg-[#1C1917] text-[#FAF9F5]'
                    : 'text-[#78716C] hover:text-[#1C1917]'
                }`}
              >
                Bagian Ini
              </button>
            </div>

            <button
              type="button"
              onClick={togglePlay}
              className={`h-9 px-3.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95 whitespace-nowrap ${
                isPlaying
                  ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAF9F5] ring-2 ring-[#DC2626]/25'
                  : 'bg-[#1C1917] hover:bg-[#292524] text-[#FAF9F5]'
              }`}
            >
              {isPlaying ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Berhenti</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Mulai Jamming</span>
                </>
              )}
            </button>

            <div className="h-9 flex items-center bg-[#FAF9F5] border border-[#E5E4DE] rounded-xl px-1 font-mono text-xs">
              <button
                type="button"
                onClick={() => setBpm((prev) => Math.max(40, prev - 5))}
                className="w-6 h-7 flex items-center justify-center text-[#78716C] hover:text-[#1C1917] font-bold cursor-pointer"
              >
                -
              </button>
              <span className="px-1 font-bold text-[#1C1917] tabular-nums min-w-[50px] text-center select-none">
                {bpm} <span className="text-[9px] text-[#78716C] font-normal">BPM</span>
              </span>
              <button
                type="button"
                onClick={() => setBpm((prev) => Math.min(200, prev + 5))}
                className="w-6 h-7 flex items-center justify-center text-[#78716C] hover:text-[#1C1917] font-bold cursor-pointer"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMetronomeEnabled((prev) => !prev)}
              className={`h-9 px-2.5 rounded-xl border text-[10.5px] font-mono font-bold flex items-center gap-1 transition cursor-pointer ${
                metronomeEnabled
                  ? 'bg-[#FFFBEB] border-[#D97706] text-[#D97706]'
                  : 'bg-[#FAF9F5] border-[#E5E4DE] text-[#78716C]'
              }`}
              title="Metronom"
            >
              {metronomeEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Section Tabs + Active Section Live Beat Grid Follower */}
        <div className="pt-2.5 border-t border-[#F0EFEA] space-y-2.5">
          {/* Section Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            {sections.map((sec, idx) => {
              const isViewed = displayedSectionIndex === idx;
              const isSecPlaying = isPlaying && playingStep?.sectionIndex === idx;

              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => handleSelectSectionTab(idx)}
                  className={`px-3 py-1 rounded-xl text-xs font-mono transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    isSecPlaying
                      ? 'bg-[#D97706] text-[#FAF9F5] font-black shadow-xs'
                      : isViewed
                      ? 'bg-[#1C1917] text-[#FAF9F5] font-bold'
                      : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] text-[#1C1917] border border-[#E5E4DE] font-semibold'
                  }`}
                >
                  <span>{sec.name}</span>
                  <span
                    className={`text-[10px] ${
                      isSecPlaying || isViewed ? 'text-[#FAF9F5]/80' : 'text-[#78716C]'
                    }`}
                  >
                    {sec.timeSignature}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Section Bars + Beat Follower Cells */}
          {displayedSection && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {displayedSection.bars.map((bar, barIdx) => {
                const isBarActive = activeBarIndex === barIdx;
                const cellCount = bar.cells.length;
                const gridColsClass = bar.isSubdivided
                  ? 'grid-cols-4'
                  : cellCount === 2
                  ? 'grid-cols-2'
                  : cellCount === 3
                  ? 'grid-cols-3'
                  : cellCount === 4
                  ? 'grid-cols-4'
                  : cellCount === 5
                  ? 'grid-cols-5'
                  : cellCount === 6
                  ? 'grid-cols-6'
                  : 'grid-cols-7';

                return (
                  <div
                    key={bar.id}
                    className={`rounded-xl border p-1.5 transition-all ${
                      isPlaying && isBarActive
                        ? 'bg-[#FFFBEB]/80 border-[#D97706] ring-1 ring-[#D97706]/30'
                        : 'bg-[#FAF9F5] border-[#E5E4DE]'
                    }`}
                  >
                    <div className="flex items-center justify-between px-1 mb-1">
                      <span
                        className={`text-[9.5px] font-mono font-bold tabular-nums ${
                          isPlaying && isBarActive ? 'text-[#D97706]' : 'text-[#78716C]'
                        }`}
                      >
                        Bar {barIdx + 1} · {displayedSection.timeSignature}
                      </span>
                    </div>

                    <div className={`grid gap-1 ${gridColsClass}`}>
                      {bar.cells.map((cell, cellIdx) => {
                        const isCellActive = isBarActive && activeCellIndex === cellIdx;
                        const beatLabel = getCellBeatLabel(bar.isSubdivided, cellIdx);

                        return (
                          <button
                            key={cellIdx}
                            type="button"
                            onClick={() => handleSelectCellInspect(barIdx, cellIdx)}
                            className={`h-9 px-0.5 rounded-lg font-mono transition cursor-pointer flex flex-col items-center justify-center ${
                              isPlaying && isCellActive
                                ? 'bg-[#D97706] text-[#FAF9F5] shadow-xs'
                                : isCellActive
                                ? 'bg-[#1C1917] text-[#FAF9F5] shadow-xs'
                                : cell.action === 'chord'
                                ? 'bg-[#FFFFFF] hover:bg-[#F5F4EE] text-[#1C1917] border border-[#D6D3D1]'
                                : cell.action === 'rest'
                                ? 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]'
                                : 'bg-[#FFFFFF]/60 hover:bg-[#F5F4EE] text-[#A8A29E] border border-[#E5E4DE]'
                            }`}
                          >
                            <span
                              className={`text-[8px] leading-none ${
                                isCellActive ? 'text-[#FAF9F5]/80' : 'text-[#A8A29E]'
                              }`}
                            >
                              {beatLabel}
                            </span>
                            <span
                              className={`text-[10.5px] truncate max-w-full leading-tight ${
                                cell.action === 'chord' ? 'font-black' : 'font-semibold'
                              }`}
                            >
                              {cell.action === 'chord'
                                ? cell.chord
                                : cell.action === 'rest'
                                ? '×'
                                : '—'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 3. Hero Stage: Live Triad + Scale Fretboard Diagram */}
      <ProgressionFretboardDiagram
        rootNote={rootNote}
        selectedScale={activeScale}
        scaleNotes={scaleNotes}
        activeChordSymbol={activeChordSymbol}
        nextChordSymbol={nextChordSymbol}
        isPlaying={isPlaying}
        onTogglePlay={togglePlay}
        bpm={bpm}
        activeSectionName={displayedSection?.name}
        activeBarNumber={activeBarIndex + 1}
        activeSlotLabel={activeSlotLabel}
        currentBeat={
          isPlaying && playingStep
            ? playingStep.beatNumber
            : -1
        }
        beatsPerBar={displayedTimeSigMeta.beatsPerBar}
        displayLabelMode={displayLabelMode}
        onDisplayLabelModeChange={setDisplayLabelMode}
        patternIndex={patternIndex}
        onPatternIndexChange={setPatternIndex}
      />

      {/* Radial Root Note Picker Modal */}
      <RadialNotePicker
        isOpen={isRootPickerOpen}
        onClose={() => setIsRootPickerOpen(false)}
        selectedNote={rootNote}
        onSelectNote={setRootNote}
        title="Pilih Nada Dasar Jamming"
      />

      {/* Progression Source Picker Modal (Saved Songs + Scale-Matched Song Presets) */}
      {isSourcePickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setIsSourcePickerOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-[#FFFFFF] text-[#1C1917] border border-[#E5E4DE] rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3.5 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#F0EFEA] pb-2.5 shrink-0">
              <div className="font-mono font-black text-sm">Pilih Bahan Progresi Jamming</div>
              <button
                type="button"
                onClick={() => setIsSourcePickerOpen(false)}
                className="w-7 h-7 rounded-lg bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] flex items-center justify-center text-[#78716C] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center bg-[#FAF9F5] border border-[#E5E4DE] p-0.5 rounded-xl text-xs font-mono font-bold shrink-0">
              <button
                type="button"
                onClick={() => setSourcePickerTab('saved')}
                className={`flex-1 py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  sourcePickerTab === 'saved'
                    ? 'bg-[#1C1917] text-[#FAF9F5]'
                    : 'text-[#78716C] hover:text-[#1C1917]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>Progresi Saya ({progressions.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setSourcePickerTab('presets')}
                className={`flex-1 py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  sourcePickerTab === 'presets'
                    ? 'bg-[#1C1917] text-[#FAF9F5]'
                    : 'text-[#78716C] hover:text-[#1C1917]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  Rekomendasi {rootNote} {activeScale.name}
                </span>
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-2 pr-0.5 [scrollbar-width:thin] [scrollbar-color:#D6D3D1_transparent]">
              {sourcePickerTab === 'saved' ? (
                progressions.length === 0 ? (
                  <div className="p-6 rounded-xl bg-[#FAF9F5] border border-[#F0EFEA] text-center space-y-2">
                    <div className="text-xs font-bold text-[#1C1917]">
                      Belum ada progresi tersimpan
                    </div>
                    <p className="text-[11px] text-[#78716C]">
                      Buat dan simpan progresimu di modul <strong>Progresi Akor</strong> atau pilih
                      dari tab <strong>Rekomendasi</strong>.
                    </p>
                  </div>
                ) : (
                  progressions.map((item) => {
                    const scaleName =
                      SCALE_TYPES.find((s) => s.id === item.scaleId)?.name || 'Mayor (Ionian)';
                    const firstSecChords = item.sections[0]
                      ? getSectionChordsLine(item.sections[0])
                      : '—';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleLoadSaved(item)}
                        className="w-full text-left p-3 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] hover:border-[#1C1917] transition cursor-pointer space-y-1 active:scale-[0.99]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1C1917] truncate">
                            {item.title}
                          </span>
                          <span className="text-[10px] font-mono text-[#78716C] shrink-0 tabular-nums">
                            {item.bpm} BPM
                          </span>
                        </div>
                        <div className="text-xs font-mono font-black text-[#D97706] truncate">
                          {firstSecChords}
                        </div>
                        <div className="text-[10.5px] font-mono text-[#78716C]">
                          {item.rootNote} {scaleName} · {item.sections.map((s) => s.name).join(' → ')}
                        </div>
                      </button>
                    );
                  })
                )
              ) : (
                scaleMatchedPresets.map((preset) => {
                  const chordSummary = getPresetMainChordsSummary(preset, rootNote);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className="w-full text-left p-3 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] hover:border-[#1C1917] transition cursor-pointer space-y-1 active:scale-[0.99]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#1C1917] truncate">
                          {preset.title}
                        </span>
                        <span className="text-[10px] font-mono text-[#78716C] shrink-0 tabular-nums">
                          {preset.defaultBpm} BPM
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono">
                        <span className="font-black text-[#D97706]">{chordSummary}</span>
                        <span className="text-[#D6D3D1]" aria-hidden="true">·</span>
                        <span className="text-[#78716C]">{preset.romanSummary}</span>
                      </div>
                      <p className="text-[11px] text-[#78716C] leading-snug">{preset.feeling}</p>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      <ScalePickerModal
        isOpen={isScalePickerOpen}
        onClose={() => setIsScalePickerOpen(false)}
        selectedScaleId={selectedScaleId}
        onSelectScale={(scaleId) => {
          setSelectedScaleId(scaleId);
          setPatternIndex(0);
        }}
        title="Pilih Skala Jamming"
      />
    </div>
  );
};
