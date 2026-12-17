import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Menu,
  GitBranch,
  ChevronDown,
  Play,
  Square,
  Plus,
  Trash2,
  Bookmark,
  Sparkles,
  Volume2,
  VolumeX,
  Sliders,
  X,
  Check,
  Headphones,
  Search,
  ArrowLeft,
  Copy,
  Divide,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  SlidersHorizontal,
} from 'lucide-react';
import { SCALE_TYPES, ScaleType } from '../../data/scaleData';
import { tryParseChordSymbol } from '../../utils/chordParser';
import { CHROMATIC_NOTES } from '../../data/constants';
import { CHORD_FORMULAS, CHORD_TYPE_CATEGORIES } from '../../data/chordFormulas';
import {
  ProgressionSection,
  ProgressionPreset,
  SavedProgression,
  TimeSignatureId,
  TIME_SIGNATURE_OPTIONS,
  SECTION_NAME_SUGGESTIONS,
  PROGRESSION_PRESETS,
  createBar,
  resizeBarCells,
  buildPresetSections,
  getPresetMainChordsSummary,
  getSectionChordsLine,
  getDiatonicChordPalette,
  buildPlaybackSteps,
  FlattenedBeatStep,
} from '../../data/progressionPresets';
import { useProgressions } from '../../hooks/useProgressions';
import { sound } from '../../utils/audioEngine';
import { RadialNotePicker } from './RadialNotePicker';
import { ScalePickerModal } from './ScalePickerModal';
import { getLabSessionState, updateLabSessionState } from '../../utils/labSessionState';

interface ChordProgressionViewProps {
  subView: 'list' | 'editor';
  routeProgressionId?: string | null;
  onOpenEditor: (progId?: string | null) => void;
  onBackToList: () => void;
  onOpenSidebar: () => void;
  onNavigateToJamming: () => void;
}

export const ChordProgressionView: React.FC<ChordProgressionViewProps> = ({
  subView,
  routeProgressionId,
  onOpenEditor,
  onBackToList,
  onOpenSidebar,
  onNavigateToJamming,
}) => {
  const initialSession = getLabSessionState();

  // List filter & search state
  const [listFilter, setListFilter] = useState<'all' | 'saved' | 'presets'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [presetKeyRoot, setPresetKeyRoot] = useState<string>(initialSession.progRootNote || 'C');
  const [presetScaleFilter, setPresetScaleFilter] = useState<string>('all');
  const [isPresetKeyPickerOpen, setIsPresetKeyPickerOpen] = useState(false);
  const [isPresetScalePickerOpen, setIsPresetScalePickerOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<SavedProgression | null>(null);

  // Active Song Progression Editor state
  const [titleInput, setTitleInput] = useState<string>(initialSession.progLoadedTitle);
  const [rootNote, setRootNote] = useState<string>(initialSession.progRootNote);
  const [selectedScaleId, setSelectedScaleId] = useState<string>(initialSession.progScaleId);
  const [bpm, setBpm] = useState<number>(initialSession.progBpm);
  const [metronomeEnabled, setMetronomeEnabled] = useState<boolean>(initialSession.progMetronome);
  const [sections, setSections] = useState<ProgressionSection[]>(initialSession.progSections);
  const [activeSectionIndex, setActiveSectionIndex] = useState<number>(
    initialSession.progActiveSectionIndex
  );
  const [loadedProgId, setLoadedProgId] = useState<string | null>(initialSession.progLoadedId);

  // Selected beat cell inside active section
  const [selectedCellTarget, setSelectedCellTarget] = useState<{ barIndex: number; cellIndex: number }>({
    barIndex: 0,
    cellIndex: 0,
  });

  // Playback engine state
  const [playScope, setPlayScope] = useState<'section' | 'full'>('full');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playingStep, setPlayingStep] = useState<FlattenedBeatStep | null>(null);

  // Modals & UI notices
  const [isRootPickerOpen, setIsRootPickerOpen] = useState(false);
  const [isEditorScalePickerOpen, setIsEditorScalePickerOpen] = useState(false);
  const [isSectionSettingsOpen, setIsSectionSettingsOpen] = useState(false);
  const [isMobileChordSheetOpen, setIsMobileChordSheetOpen] = useState(false);
  const [collapsedSectionIds, setCollapsedSectionIds] = useState<Record<string, boolean>>({});
  const [chordPaletteTab, setChordPaletteTab] = useState<'basic' | 'ext'>('basic');
  const [isCustomChordModalOpen, setIsCustomChordModalOpen] = useState(false);
  const [customChordRoot, setCustomChordRoot] = useState<string>('C');
  const [customChordQuality, setCustomChordQuality] = useState<string>('');
  const [customChordBass, setCustomChordBass] = useState<string>('');
  const [customChordCategory, setCustomChordCategory] = useState<string>('Utama');
  const [isCustomBassExpanded, setIsCustomBassExpanded] = useState<boolean>(false);
  const [isAddSectionModalOpen, setIsAddSectionModalOpen] = useState(false);
  const [newSectionName, setNewSectionName] = useState<string>('Chorus');
  const [newSectionTimeSig, setNewSectionTimeSig] = useState<TimeSignatureId>('4/4');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const { progressions, saveProgression, deleteProgression, isSyncedUser } = useProgressions();

  // Live playback & Song Sheet DOM refs
  const isPlayingRef = useRef<boolean>(false);
  const sectionsRef = useRef<ProgressionSection[]>(sections);
  const bpmRef = useRef<number>(bpm);
  const metronomeRef = useRef<boolean>(metronomeEnabled);
  const playScopeRef = useRef<'section' | 'full'>(playScope);
  const activeSectionIdxRef = useRef<number>(activeSectionIndex);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sectionRefs = useRef<Record<number, HTMLDivElement | null>>({});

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
      progLoadedId: loadedProgId,
      progLoadedTitle: titleInput,
      progSubView: subView,
    });
  }, [rootNote, selectedScaleId, loadedProgId, titleInput, subView]);

  // Stop playback cleanly & close editor sheets if browser/hardware Back returns to list
  useEffect(() => {
    if (subView !== 'editor') {
      if (isPlayingRef.current) stopPlayback();
      setIsMobileChordSheetOpen(false);
      setIsSectionSettingsOpen(false);
    }
  }, [subView]);

  // Hydrate saved progression if loaded directly via deep-link URL
  useEffect(() => {
    if (subView === 'editor' && routeProgressionId && routeProgressionId !== loadedProgId) {
      const matched = progressions.find((p) => p.id === routeProgressionId);
      if (matched) {
        setTitleInput(matched.title);
        setRootNote(matched.rootNote);
        setSelectedScaleId(matched.scaleId);
        setBpm(matched.bpm);
        setSections(matched.sections);
        setActiveSectionIndex(0);
        setLoadedProgId(matched.id);
        setSelectedCellTarget({ barIndex: 0, cellIndex: 0 });
      }
    }
  }, [subView, routeProgressionId, loadedProgId, progressions]);

  const activeScale = useMemo<ScaleType>(
    () => SCALE_TYPES.find((s) => s.id === selectedScaleId) || SCALE_TYPES[0],
    [selectedScaleId]
  );

  const diatonicPalette = useMemo(
    () => getDiatonicChordPalette(rootNote, selectedScaleId),
    [rootNote, selectedScaleId]
  );

  const safeActiveSectionIndex = Math.min(activeSectionIndex, Math.max(0, sections.length - 1));
  const activeSection = sections[safeActiveSectionIndex];

  const safeSelectedBarIndex = Math.min(
    selectedCellTarget.barIndex,
    Math.max(0, (activeSection?.bars.length || 1) - 1)
  );
  const safeSelectedCellIndex = Math.min(
    selectedCellTarget.cellIndex,
    Math.max(0, (activeSection?.bars[safeSelectedBarIndex]?.cells.length || 1) - 1)
  );

  const stopPlayback = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    isPlayingRef.current = false;
    setIsPlaying(false);
    setPlayingStep(null);
    sound.stopActiveChord();
  };

  const startPlayback = (overrideScope?: 'section' | 'full', startAtSectionIdx?: number) => {
    stopPlayback();
    const targetScope = overrideScope || playScopeRef.current;
    if (overrideScope) {
      setPlayScope(overrideScope);
      playScopeRef.current = overrideScope;
    }

    const targetActiveSec =
      startAtSectionIdx !== undefined ? startAtSectionIdx : activeSectionIdxRef.current;
    if (startAtSectionIdx !== undefined) {
      setActiveSectionIndex(startAtSectionIdx);
      activeSectionIdxRef.current = startAtSectionIdx;
    }

    const initialSteps = buildPlaybackSteps(
      sectionsRef.current,
      targetScope,
      targetActiveSec,
      bpmRef.current
    );
    if (initialSteps.length === 0) return;

    isPlayingRef.current = true;
    setIsPlaying(true);

    let stepCursor = 0;
    if (targetScope === 'full' && startAtSectionIdx !== undefined) {
      const jumpIdx = initialSteps.findIndex((st) => st.sectionIndex === startAtSectionIdx);
      if (jumpIdx >= 0) stepCursor = jumpIdx;
    }

    let lastFollowedSectionIdx = -1;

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

      const step = latestSteps[stepCursor % latestSteps.length];
      setPlayingStep(step);

      // Auto-follow section tab, expand if collapsed, and scroll smoothly during Full Lagu playback
      if (playScopeRef.current === 'full' && step.sectionIndex !== lastFollowedSectionIdx) {
        lastFollowedSectionIdx = step.sectionIndex;
        if (step.sectionIndex !== activeSectionIdxRef.current) {
          setActiveSectionIndex(step.sectionIndex);
          activeSectionIdxRef.current = step.sectionIndex;
        }
        setCollapsedSectionIds((prev) =>
          prev[step.sectionId] ? { ...prev, [step.sectionId]: false } : prev
        );
        requestAnimationFrame(() => {
          sectionRefs.current[step.sectionIndex]?.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
          });
        });
      }

      // Click metronome only on main beats (not on '&' half-beats)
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

      stepCursor = (stepCursor + 1) % latestSteps.length;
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

  const previewChordAudio = (symbol: string) => {
    if (!symbol) return;
    const parsed = tryParseChordSymbol(symbol);
    if (parsed) {
      sound.playChord(parsed.root, parsed.intervals, 3, true, 'guitar', parsed.bass);
    }
  };

  // === LIST VIEW HANDLERS ===
  const handleCreateNewProgression = () => {
    if (isPlaying) stopPlayback();
    const defaultRoot = presetKeyRoot || 'C';
    const defaultScale = presetScaleFilter !== 'all' ? presetScaleFilter : 'diatonic-major';
    const freshSections: ProgressionSection[] = [
      {
        id: `sec-intro-${Date.now()}`,
        name: 'Intro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [createBar('4/4', defaultRoot), createBar('4/4', defaultRoot)],
      },
      {
        id: `sec-verse-${Date.now()}`,
        name: 'Verse',
        timeSignature: '4/4',
        repeat: 1,
        bars: [
          createBar('4/4', defaultRoot),
          createBar('4/4', ''),
          createBar('4/4', ''),
          createBar('4/4', ''),
        ],
      },
      {
        id: `sec-chorus-${Date.now()}`,
        name: 'Chorus',
        timeSignature: '4/4',
        repeat: 1,
        bars: [
          createBar('4/4', ''),
          createBar('4/4', ''),
          createBar('4/4', ''),
          createBar('4/4', ''),
        ],
      },
    ];

    setTitleInput('');
    setRootNote(defaultRoot);
    setSelectedScaleId(defaultScale);
    setBpm(88);
    setSections(freshSections);
    setActiveSectionIndex(1); // start ready to fill Verse
    setLoadedProgId(null);
    setSelectedCellTarget({ barIndex: 0, cellIndex: 0 });
    updateLabSessionState({
      progRootNote: defaultRoot,
      progScaleId: defaultScale,
      progBpm: 88,
      progSections: freshSections,
      progActiveSectionIndex: 1,
      progLoadedId: null,
      progLoadedTitle: '',
      progSubView: 'editor',
    });
    onOpenEditor(null);
  };

  const applySavedToSession = (item: SavedProgression) => {
    if (isPlaying) stopPlayback();
    setTitleInput(item.title);
    setRootNote(item.rootNote);
    setSelectedScaleId(item.scaleId);
    setBpm(item.bpm);
    setSections(item.sections);
    setActiveSectionIndex(0);
    setLoadedProgId(item.id);
    setSelectedCellTarget({ barIndex: 0, cellIndex: 0 });

    updateLabSessionState({
      progRootNote: item.rootNote,
      progScaleId: item.scaleId,
      progBpm: item.bpm,
      progSections: item.sections,
      progActiveSectionIndex: 0,
      progLoadedId: item.id,
      progLoadedTitle: item.title,
      progPatternIndex: 0,
    });
  };

  const handleOpenSavedInEditor = (item: SavedProgression) => {
    applySavedToSession(item);
    onOpenEditor(item.id);
  };

  const applyPresetToSession = (preset: ProgressionPreset) => {
    if (isPlaying) stopPlayback();
    const builtSections = buildPresetSections(preset, presetKeyRoot);
    setTitleInput(preset.title);
    setRootNote(presetKeyRoot);
    setSelectedScaleId(preset.recommendedScaleId);
    setBpm(preset.defaultBpm);
    setSections(builtSections);
    setActiveSectionIndex(0);
    setLoadedProgId(null); // fresh editable copy until user saves
    setSelectedCellTarget({ barIndex: 0, cellIndex: 0 });

    updateLabSessionState({
      progRootNote: presetKeyRoot,
      progScaleId: preset.recommendedScaleId,
      progBpm: preset.defaultBpm,
      progSections: builtSections,
      progActiveSectionIndex: 0,
      progLoadedId: null,
      progLoadedTitle: preset.title,
      progPatternIndex: 0,
    });
  };

  const handleOpenPresetInEditor = (preset: ProgressionPreset) => {
    applyPresetToSession(preset);
    onOpenEditor(null);
  };

  const handleJamFromList = (target: { type: 'saved'; item: SavedProgression } | { type: 'preset'; preset: ProgressionPreset }) => {
    if (target.type === 'saved') {
      applySavedToSession(target.item);
    } else {
      applyPresetToSession(target.preset);
    }
    onNavigateToJamming();
  };

  // === EDITOR SECTION HANDLERS ===
  const toggleSectionCollapsed = (secId: string) => {
    setCollapsedSectionIds((prev) => ({
      ...prev,
      [secId]: !prev[secId],
    }));
  };

  const handleAddSection = () => {
    const cleanName = newSectionName.trim() || `Bagian ${sections.length + 1}`;
    const newSec: ProgressionSection = {
      id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName,
      timeSignature: newSectionTimeSig,
      repeat: 1,
      bars: [
        createBar(newSectionTimeSig, diatonicPalette[0]?.symbol || rootNote),
        createBar(newSectionTimeSig, diatonicPalette[3]?.symbol || ''),
      ],
    };
    const nextSections = [...sections, newSec];
    const nextIdx = nextSections.length - 1;
    setSections(nextSections);
    setActiveSectionIndex(nextIdx);
    setSelectedCellTarget({ barIndex: 0, cellIndex: 0 });
    setIsAddSectionModalOpen(false);
    requestAnimationFrame(() => {
      sectionRefs.current[nextIdx]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    });
  };

  const handleDuplicateSection = () => {
    if (!activeSection) return;
    const copy: ProgressionSection = {
      ...activeSection,
      id: `sec-dup-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `${activeSection.name} 2`,
      bars: activeSection.bars.map((b, bIdx) => ({
        ...b,
        id: `b-dup-${bIdx}-${Date.now()}`,
        cells: b.cells.map((c) => ({ ...c })),
      })),
    };
    const nextSections = [
      ...sections.slice(0, safeActiveSectionIndex + 1),
      copy,
      ...sections.slice(safeActiveSectionIndex + 1),
    ];
    const nextIdx = safeActiveSectionIndex + 1;
    setSections(nextSections);
    setActiveSectionIndex(nextIdx);
    setSelectedCellTarget({ barIndex: 0, cellIndex: 0 });
    requestAnimationFrame(() => {
      sectionRefs.current[nextIdx]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    });
  };

  const handleDeleteActiveSection = () => {
    if (sections.length <= 1) return;
    if (isPlaying) stopPlayback();
    const nextSections = sections.filter((_, idx) => idx !== safeActiveSectionIndex);
    setSections(nextSections);
    setActiveSectionIndex(Math.max(0, safeActiveSectionIndex - 1));
    setSelectedCellTarget({ barIndex: 0, cellIndex: 0 });
  };

  const handleUpdateActiveSectionTimeSig = (ts: TimeSignatureId) => {
    setSections((prev) =>
      prev.map((sec, idx) => {
        if (idx !== safeActiveSectionIndex) return sec;
        return {
          ...sec,
          timeSignature: ts,
          bars: sec.bars.map((bar) => resizeBarCells(bar, ts)),
        };
      })
    );
    setSelectedCellTarget({ barIndex: safeSelectedBarIndex, cellIndex: 0 });
  };

  const handleUpdateActiveSectionRepeat = (repeat: number) => {
    setSections((prev) =>
      prev.map((sec, idx) => (idx === safeActiveSectionIndex ? { ...sec, repeat } : sec))
    );
  };

  const handleUpdateActiveSectionName = (name: string) => {
    setSections((prev) =>
      prev.map((sec, idx) => (idx === safeActiveSectionIndex ? { ...sec, name } : sec))
    );
  };

  const handleAddBarToSection = (targetSecIdx: number = safeActiveSectionIndex) => {
    const targetSec = sections[targetSecIdx];
    if (!targetSec || targetSec.bars.length >= 16) return;
    const lastBar = targetSec.bars[targetSec.bars.length - 1];
    const cloned = lastBar
      ? {
          ...lastBar,
          id: `bar-add-${Date.now()}`,
          cells: lastBar.cells.map((c) => ({ ...c })),
        }
      : createBar(targetSec.timeSignature, diatonicPalette[0]?.symbol || rootNote);

    setActiveSectionIndex(targetSecIdx);
    setCollapsedSectionIds((prev) =>
      prev[targetSec.id] ? { ...prev, [targetSec.id]: false } : prev
    );
    setSections((prev) =>
      prev.map((sec, idx) =>
        idx === targetSecIdx ? { ...sec, bars: [...sec.bars, cloned] } : sec
      )
    );
  };

  const handleRemoveLastBarFromSection = (targetSecIdx: number = safeActiveSectionIndex) => {
    const targetSec = sections[targetSecIdx];
    if (!targetSec || targetSec.bars.length <= 1) return;
    setActiveSectionIndex(targetSecIdx);
    setSections((prev) =>
      prev.map((sec, idx) =>
        idx === targetSecIdx
          ? { ...sec, bars: sec.bars.slice(0, sec.bars.length - 1) }
          : sec
      )
    );
    setSelectedCellTarget({
      barIndex: Math.max(0, Math.min(safeSelectedBarIndex, targetSec.bars.length - 2)),
      cellIndex: 0,
    });
  };

  const handleToggleSubdividedBar = (
    secIdx: number,
    barIdx: number,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    if (!sections[secIdx]) return;
    setActiveSectionIndex(secIdx);
    setSections((prev) =>
      prev.map((sec, sIdx) => {
        if (sIdx !== secIdx) return sec;
        return {
          ...sec,
          bars: sec.bars.map((bar, bIdx) => {
            if (bIdx !== barIdx) return bar;
            return resizeBarCells(bar, sec.timeSignature, !bar.isSubdivided);
          }),
        };
      })
    );
    setSelectedCellTarget({ barIndex: barIdx, cellIndex: 0 });
  };

  const handleSelectCell = (secIdx: number, barIdx: number, cellIdx: number) => {
    const targetSec = sections[secIdx];
    if (!targetSec) return;
    setActiveSectionIndex(secIdx);
    setSelectedCellTarget({ barIndex: barIdx, cellIndex: cellIdx });
    setCollapsedSectionIds((prev) =>
      prev[targetSec.id] ? { ...prev, [targetSec.id]: false } : prev
    );
    setIsMobileChordSheetOpen(true);
    const cell = targetSec.bars[barIdx]?.cells[cellIdx];
    if (!isPlaying && cell?.action === 'chord' && cell.chord) {
      previewChordAudio(cell.chord);
    }
  };

  const stepSelectedCell = (delta: -1 | 1) => {
    if (sections.length === 0) return;
    let sIdx = safeActiveSectionIndex;
    let bIdx = safeSelectedBarIndex;
    let cIdx = safeSelectedCellIndex + delta;

    if (delta > 0) {
      const currBarLen = sections[sIdx]?.bars[bIdx]?.cells.length || 1;
      if (cIdx >= currBarLen) {
        if (bIdx < (sections[sIdx]?.bars.length || 1) - 1) {
          bIdx += 1;
          cIdx = 0;
        } else {
          sIdx = (sIdx + 1) % sections.length;
          bIdx = 0;
          cIdx = 0;
        }
      }
    } else {
      if (cIdx < 0) {
        if (bIdx > 0) {
          bIdx -= 1;
          cIdx = Math.max(0, (sections[sIdx]?.bars[bIdx]?.cells.length || 1) - 1);
        } else {
          sIdx = (sIdx - 1 + sections.length) % sections.length;
          bIdx = Math.max(0, (sections[sIdx]?.bars.length || 1) - 1);
          cIdx = Math.max(0, (sections[sIdx]?.bars[bIdx]?.cells.length || 1) - 1);
        }
      }
    }

    const nextSec = sections[sIdx];
    setActiveSectionIndex(sIdx);
    setSelectedCellTarget({ barIndex: bIdx, cellIndex: cIdx });
    if (nextSec) {
      setCollapsedSectionIds((prev) =>
        prev[nextSec.id] ? { ...prev, [nextSec.id]: false } : prev
      );
      const nextCell = nextSec.bars[bIdx]?.cells[cIdx];
      if (!isPlaying && nextCell?.action === 'chord' && nextCell.chord) {
        previewChordAudio(nextCell.chord);
      }
    }
  };

  const openCustomChordFromSelected = () => {
    const currentCell = activeSection?.bars[safeSelectedBarIndex]?.cells[safeSelectedCellIndex];
    if (currentCell?.action === 'chord' && currentCell.chord) {
      const parsed = tryParseChordSymbol(currentCell.chord);
      if (parsed) {
        const matchedFormula = CHORD_FORMULAS[parsed.type];
        const nextSymbol = matchedFormula ? matchedFormula.symbol : '';
        const matchedCat = CHORD_TYPE_CATEGORIES.find((cat) =>
          cat.types.some((t) => t.symbol === nextSymbol)
        );
        setCustomChordRoot(parsed.root);
        setCustomChordQuality(nextSymbol);
        setCustomChordBass(parsed.bass || '');
        setIsCustomBassExpanded(Boolean(parsed.bass));
        setCustomChordCategory(matchedCat ? matchedCat.category : 'Utama');
      } else {
        setCustomChordRoot(rootNote);
        setCustomChordQuality('');
        setCustomChordBass('');
        setIsCustomBassExpanded(false);
        setCustomChordCategory('Utama');
      }
    } else {
      setCustomChordRoot(rootNote);
      setCustomChordQuality('');
      setCustomChordBass('');
      setIsCustomBassExpanded(false);
      setCustomChordCategory('Utama');
    }
    setIsCustomChordModalOpen(true);
  };

  const handleAssignCellAction = (
    action: 'chord' | 'sustain' | 'rest',
    chordSymbol?: string,
    playSound: boolean = true
  ) => {
    setSections((prev) =>
      prev.map((sec, sIdx) => {
        if (sIdx !== safeActiveSectionIndex) return sec;
        return {
          ...sec,
          bars: sec.bars.map((bar, bIdx) => {
            if (bIdx !== safeSelectedBarIndex) return bar;
            return {
              ...bar,
              cells: bar.cells.map((cell, cIdx) => {
                if (cIdx !== safeSelectedCellIndex) return cell;
                if (action === 'chord' && chordSymbol) {
                  return { action: 'chord', chord: chordSymbol };
                }
                if (action === 'rest') {
                  return { action: 'rest' };
                }
                return { action: 'sustain' };
              }),
            };
          }),
        };
      })
    );

    if (playSound && action === 'chord' && chordSymbol && !isPlaying) {
      previewChordAudio(chordSymbol);
    }
  };

  const handleSaveEditorProgression = () => {
    const cleanTitle =
      titleInput.trim() ||
      `${rootNote} ${activeScale.name} (${sections.map((s) => s.name).join(' · ')})`;

    const saved = saveProgression({
      id: loadedProgId || undefined,
      title: cleanTitle,
      rootNote,
      scaleId: selectedScaleId,
      bpm,
      instrument: 'guitar',
      sections,
    });
    setLoadedProgId(saved.id);
    setTitleInput(saved.title);
    setSaveNotice(
      isSyncedUser
        ? 'Tersimpan & tersinkron ke Supabase!'
        : 'Tersimpan lokal (login di halaman utama untuk sync Supabase).'
    );
    setTimeout(() => setSaveNotice(null), 2600);
  };

  const handleOpenJammingEditor = () => {
    if (isPlaying) stopPlayback();
    updateLabSessionState({
      progRootNote: rootNote,
      progScaleId: selectedScaleId,
      progBpm: bpm,
      progMetronome: metronomeEnabled,
      progSections: sections,
      progActiveSectionIndex: safeActiveSectionIndex,
      progLoadedId: loadedProgId,
      progLoadedTitle: titleInput.trim() || `${rootNote} ${activeScale.name}`,
      progPatternIndex: 0,
    });
    onNavigateToJamming();
  };

  // === FILTERED LIST ITEMS ===
  const filteredSaved = useMemo(() => {
    if (listFilter === 'presets') return [];
    const q = searchQuery.trim().toLowerCase();
    return progressions.filter((p) => {
      if (presetScaleFilter !== 'all' && p.scaleId !== presetScaleFilter) return false;
      if (!q) return true;
      const sectionNames = p.sections.map((s) => s.name).join(' ').toLowerCase();
      const chords = p.sections.map((s) => getSectionChordsLine(s)).join(' ').toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.rootNote.toLowerCase().includes(q) ||
        sectionNames.includes(q) ||
        chords.includes(q)
      );
    });
  }, [progressions, listFilter, searchQuery, presetScaleFilter]);

  const filteredPresets = useMemo(() => {
    if (listFilter === 'saved') return [];
    const q = searchQuery.trim().toLowerCase();
    return PROGRESSION_PRESETS.filter((preset) => {
      if (
        presetScaleFilter !== 'all' &&
        !preset.compatibleScaleIds.includes(presetScaleFilter)
      ) {
        return false;
      }
      if (!q) return true;
      const preview = getPresetMainChordsSummary(preset, presetKeyRoot).toLowerCase();
      return (
        preset.title.toLowerCase().includes(q) ||
        preset.romanSummary.toLowerCase().includes(q) ||
        preset.feeling.toLowerCase().includes(q) ||
        preview.includes(q)
      );
    });
  }, [listFilter, presetScaleFilter, searchQuery, presetKeyRoot]);

  // Helper to get beat column label inside Beat Grid
  const getCellBeatLabel = (bar: { isSubdivided?: boolean }, cellIdx: number) => {
    if (!bar.isSubdivided) return `${cellIdx + 1}`;
    const mainBeat = Math.floor(cellIdx / 2) + 1;
    return cellIdx % 2 === 0 ? `${mainBeat}` : `${mainBeat}&`;
  };

  // =========================================================================
  // RENDER 1: UNIFIED LIST VIEW (PROGRESI SAYA + REKOMENDASI)
  // =========================================================================
  if (subView === 'list') {
    return (
      <div className="w-full space-y-3 sm:space-y-4">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2 p-3 sm:p-4 bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <GitBranch className="w-4 h-4 text-[#1C1917] shrink-0" />
            <span className="text-base font-bold text-[#1C1917] tracking-tight truncate">
              Progresi Akor
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCreateNewProgression}
              className="flex items-center justify-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 bg-[#1C1917] text-[#FAF9F5] rounded-xl text-xs font-semibold hover:bg-[#292524] transition cursor-pointer shadow-xs active:scale-95 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Progresi</span>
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

        {/* Filter Tabs, Key/Scale Preset Filter, & Search */}
        <div className="flex flex-col lg:flex-row items-center lg:justify-between gap-2.5">
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 max-w-full">
            {/* Source Filter Tabs */}
            <div className="inline-flex items-center gap-1 p-1 bg-[#F5F4EE] border border-[#E5E4DE] rounded-xl overflow-x-auto scrollbar-none text-xs max-w-full">
              {[
                {
                  key: 'all',
                  label: `Semua (${progressions.length + PROGRESSION_PRESETS.length})`,
                },
                { key: 'saved', label: `Progresi Saya (${progressions.length})` },
                { key: 'presets', label: `Rekomendasi (${PROGRESSION_PRESETS.length})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setListFilter(t.key as 'all' | 'saved' | 'presets')}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition whitespace-nowrap cursor-pointer ${
                    listFilter === t.key
                      ? 'bg-[#FFFFFF] text-[#1C1917] shadow-2xs font-semibold'
                      : 'text-[#78716C] hover:text-[#1C1917]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Key & Scale Filter for Presets / List */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPresetKeyPickerOpen(true)}
                className="h-8 px-2.5 bg-[#FFFFFF] hover:bg-[#F5F4EE] border border-[#E5E4DE] rounded-xl text-xs font-mono font-bold text-[#1C1917] flex items-center gap-1 cursor-pointer shadow-2xs"
                title="Ubah nada dasar tampilan rekomendasi"
              >
                <span className="text-[#78716C] font-normal">Nada:</span>
                <span>{presetKeyRoot}</span>
                <ChevronDown className="w-3 h-3 text-[#78716C]" />
              </button>

              <button
                type="button"
                onClick={() => setIsPresetScalePickerOpen(true)}
                className="h-8 px-2.5 bg-[#FFFFFF] hover:bg-[#F5F4EE] border border-[#E5E4DE] hover:border-[#1C1917] rounded-xl text-xs font-mono font-semibold text-[#1C1917] flex items-center gap-1.5 cursor-pointer shadow-2xs transition max-w-[190px] sm:max-w-[230px]"
                title="Filter berdasarkan skala"
              >
                <span className="text-[#78716C] font-normal shrink-0">Skala:</span>
                <span className="truncate font-bold">
                  {presetScaleFilter === 'all'
                    ? 'Semua'
                    : SCALE_TYPES.find((s) => s.id === presetScaleFilter)?.name || 'Semua'}
                </span>
                <ChevronDown className="w-3 h-3 text-[#78716C] shrink-0" />
              </button>
            </div>
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-72">
            <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul lagu, bagian, atau akor..."
              className="w-full h-9 pl-8 pr-3 bg-[#FFFFFF] border border-[#E5E4DE] focus:border-[#1C1917] rounded-xl text-xs text-[#1C1917] outline-hidden shadow-2xs"
            />
          </div>
        </div>

        {/* Unified Card Grid */}
        {filteredSaved.length === 0 && filteredPresets.length === 0 ? (
          <div className="p-8 text-center bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl text-[#78716C] space-y-2">
            <p className="text-sm font-semibold text-[#1C1917]">
              Tidak ada progresi di filter ini
            </p>
            <p className="text-xs">
              Klik <strong>+ Progresi</strong> atau ubah filter skala/pencarian di atas.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {/* A. USER SAVED PROGRESSIONS */}
            {filteredSaved.map((item) => {
              const scaleName =
                SCALE_TYPES.find((s) => s.id === item.scaleId)?.name || 'Mayor (Ionian)';
              const sectionFlow = item.sections.map((s) => s.name).join(' → ');
              const previewChords = item.sections[0]
                ? getSectionChordsLine(item.sections[0])
                : '—';

              return (
                <div
                  key={item.id}
                  onClick={() => handleOpenSavedInEditor(item)}
                  className="p-4 bg-[#FFFFFF] border border-[#E5E4DE] hover:border-[#1C1917] rounded-2xl transition-all cursor-pointer shadow-2xs group flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-[#D97706] font-bold">
                          <Bookmark className="w-3 h-3 shrink-0" />
                          <span>Milik Saya</span>
                          <span className="text-[#D6D3D1]" aria-hidden="true">·</span>
                          <span className="text-[#78716C] font-normal">
                            {item.rootNote} {scaleName}
                          </span>
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-[#1C1917] group-hover:underline truncate">
                          {item.title}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setItemToDelete(item);
                        }}
                        className="p-1.5 rounded-lg text-[#A8A29E] hover:text-[#DC2626] hover:bg-[#FAF9F5] transition cursor-pointer shrink-0"
                        title="Hapus progresi ini"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="text-xs font-mono text-[#78716C] truncate">
                      {sectionFlow}
                    </div>
                    <div className="text-xs font-mono font-black text-[#D97706] truncate">
                      {previewChords}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F0EFEA] text-[11px] font-mono text-[#78716C]">
                    <span className="tabular-nums">
                      {item.sections.length} Bagian · {item.bpm} BPM
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleJamFromList({ type: 'saved', item });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] hover:bg-[#D97706] text-[#D97706] hover:text-[#FAF9F5] border border-[#D97706]/30 font-bold flex items-center gap-1 transition cursor-pointer"
                    >
                      <Headphones className="w-3 h-3" />
                      <span>Jamming</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {/* B. RECOMMENDED FULL-SONG PRESETS */}
            {filteredPresets.map((preset) => {
              const scaleName =
                SCALE_TYPES.find((s) => s.id === preset.recommendedScaleId)?.name ||
                'Mayor (Ionian)';
              const chordSummary = getPresetMainChordsSummary(preset, presetKeyRoot);
              const sectionFlow = preset.sections.map((s) => s.name).join(' → ');

              return (
                <div
                  key={preset.id}
                  onClick={() => handleOpenPresetInEditor(preset)}
                  className="p-4 bg-[#FFFFFF] border border-[#E5E4DE] hover:border-[#1C1917] rounded-2xl transition-all cursor-pointer shadow-2xs group flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-mono">
                      <Sparkles className="w-3 h-3 text-[#D97706] shrink-0" />
                      <span className="font-bold text-[#1C1917]">Rekomendasi</span>
                      <span className="text-[#D6D3D1]" aria-hidden="true">·</span>
                      <span className="text-[#78716C] truncate">
                        {presetKeyRoot} {scaleName}
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-[#1C1917] group-hover:underline truncate">
                      {preset.title}
                    </h3>

                    <div className="text-xs font-mono text-[#78716C] truncate">
                      {sectionFlow}
                    </div>
                    <div className="text-xs font-mono font-black text-[#D97706] truncate">
                      {chordSummary}
                    </div>
                    <p className="text-[11px] text-[#78716C] leading-snug line-clamp-2">
                      {preset.feeling}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F0EFEA] text-[11px] font-mono text-[#78716C]">
                    <span className="tabular-nums">
                      {preset.sections.length} Bagian · {preset.defaultBpm} BPM
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleJamFromList({ type: 'preset', preset });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] hover:bg-[#D97706] text-[#D97706] hover:text-[#FAF9F5] border border-[#D97706]/30 font-bold flex items-center gap-1 transition cursor-pointer"
                    >
                      <Headphones className="w-3 h-3" />
                      <span>Jamming</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Preset Key & Scale Picker Modals */}
        <RadialNotePicker
          isOpen={isPresetKeyPickerOpen}
          onClose={() => setIsPresetKeyPickerOpen(false)}
          selectedNote={presetKeyRoot}
          onSelectNote={setPresetKeyRoot}
          title="Pilih Nada Dasar Rekomendasi"
        />

        <ScalePickerModal
          isOpen={isPresetScalePickerOpen}
          onClose={() => setIsPresetScalePickerOpen(false)}
          selectedScaleId={presetScaleFilter}
          onSelectScale={setPresetScaleFilter}
          title="Filter Skala Progresi"
          allowAll
          allLabel="Semua Skala"
        />

        {/* Delete Confirmation Modal */}
        {itemToDelete && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-fade-in cursor-pointer"
            onClick={() => setItemToDelete(null)}
          >
            <div
              className="w-full max-w-xs bg-[#FAF9F5] border border-[#E5E4DE] rounded-2xl shadow-xl p-5 space-y-3 cursor-default"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-sm font-bold text-[#1C1917]">Hapus Progresi?</h3>
              <p className="text-xs text-[#78716C] leading-relaxed">
                Progresi <span className="font-bold text-[#1C1917]">&ldquo;{itemToDelete.title}&rdquo;</span> akan dihapus permanen.
              </p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E4DE]">
                <button
                  type="button"
                  onClick={() => setItemToDelete(null)}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#78716C] hover:text-[#1C1917] hover:bg-[#EAE8DF] rounded-lg transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteProgression(itemToDelete.id);
                    if (loadedProgId === itemToDelete.id) {
                      setLoadedProgId(null);
                      setTitleInput('');
                    }
                    setItemToDelete(null);
                  }}
                  className="px-3.5 py-1.5 text-xs font-bold bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-lg transition cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // RENDER 2: SUB-HALAMAN EDITOR PROGRESI (COMPACT STUDIO WORKSPACE)
  // =========================================================================
  const selectedBar = activeSection?.bars[safeSelectedBarIndex];
  const selectedCell = selectedBar?.cells[safeSelectedCellIndex];
  const basicChords = diatonicPalette.filter((d) => !d.isExtension);
  const extendedChords = diatonicPalette.filter((d) => d.isExtension);
  const activePaletteList = chordPaletteTab === 'ext' ? extendedChords : basicChords;

  const renderChordPaletteContent = (compactMobile: boolean) => {
    if (!selectedBar || !selectedCell) return null;

    return (
      <div className="space-y-3">
        {/* Beat Slot Header + Quick Prev/Next Beat Stepper */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#78716C]">
              Slot Ketukan Aktif
            </div>
            <div className="text-xs sm:text-sm font-mono font-black text-[#1C1917] truncate">
              {activeSection.name} · Bar {safeSelectedBarIndex + 1} · Ketuk{' '}
              {getCellBeatLabel(selectedBar, safeSelectedCellIndex)}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => stepSelectedCell(-1)}
              className="w-8 h-8 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] flex items-center justify-center text-[#1C1917] cursor-pointer transition active:scale-95"
              title="Ketukan Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => stepSelectedCell(1)}
              className="w-8 h-8 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] flex items-center justify-center text-[#1C1917] cursor-pointer transition active:scale-95"
              title="Ketukan Berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {compactMobile && (
              <button
                type="button"
                onClick={() => setIsMobileChordSheetOpen(false)}
                className="w-8 h-8 rounded-xl bg-[#FFFFFF] hover:bg-[#F5F4EE] border border-[#E5E4DE] flex items-center justify-center text-[#78716C] cursor-pointer transition"
                title="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* 3 Balanced Slot Mode Actions */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => handleAssignCellAction('sustain', undefined, false)}
            className={`h-9 px-2 rounded-xl border text-[11px] font-mono font-bold cursor-pointer transition active:scale-[0.98] ${
              selectedCell.action === 'sustain'
                ? 'bg-[#1C1917] text-[#FAF9F5] border-[#1C1917]'
                : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] border-[#E5E4DE] text-[#57534E]'
            }`}
            title="Teruskan akor sebelumnya di ketuk ini"
          >
            Tahan (—)
          </button>

          <button
            type="button"
            onClick={() => handleAssignCellAction('rest', undefined, false)}
            className={`h-9 px-2 rounded-xl border text-[11px] font-mono font-bold cursor-pointer transition active:scale-[0.98] ${
              selectedCell.action === 'rest'
                ? 'bg-[#DC2626] text-[#FAF9F5] border-[#DC2626]'
                : 'bg-[#FAF9F5] hover:bg-[#FEE2E2] border-[#E5E4DE] text-[#57534E] hover:text-[#DC2626]'
            }`}
            title="Matikan bunyi akor di ketuk ini"
          >
            Diam (×)
          </button>

          <button
            type="button"
            onClick={openCustomChordFromSelected}
            className="h-9 px-2 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] hover:border-[#1C1917] text-[11px] font-mono font-bold text-[#1C1917] flex items-center justify-center gap-1 cursor-pointer transition active:scale-[0.98]"
          >
            <Sliders className="w-3 h-3 text-[#78716C] shrink-0" />
            <span className="truncate">Bebas</span>
          </button>
        </div>

        {/* Clean Diatonic Chord Tabs (Dasar I-vii° vs Variasi 7th) */}
        <div className="space-y-2 pt-2 border-t border-[#F0EFEA]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#78716C]">
              Akor Skala ({rootNote})
            </span>

            {extendedChords.length > 0 && (
              <div className="inline-flex items-center p-0.5 bg-[#F5F4EE] border border-[#E5E4DE] rounded-lg text-[10px] font-mono font-bold">
                <button
                  type="button"
                  onClick={() => setChordPaletteTab('basic')}
                  className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
                    chordPaletteTab === 'basic'
                      ? 'bg-[#FFFFFF] text-[#1C1917] shadow-2xs'
                      : 'text-[#78716C] hover:text-[#1C1917]'
                  }`}
                >
                  Dasar
                </button>
                <button
                  type="button"
                  onClick={() => setChordPaletteTab('ext')}
                  className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
                    chordPaletteTab === 'ext'
                      ? 'bg-[#FFFFFF] text-[#1C1917] shadow-2xs'
                      : 'text-[#78716C] hover:text-[#1C1917]'
                  }`}
                >
                  7th
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {activePaletteList.map((item) => {
              const isActiveSlotChord =
                selectedCell.action === 'chord' && selectedCell.chord === item.symbol;

              return (
                <button
                  key={`${item.roman}-${item.symbol}`}
                  type="button"
                  onClick={() => handleAssignCellAction('chord', item.symbol, true)}
                  className={`h-11 px-1.5 rounded-xl font-mono transition cursor-pointer flex flex-col items-center justify-center active:scale-95 ${
                    isActiveSlotChord
                      ? 'bg-[#1C1917] text-[#FAF9F5] font-black shadow-xs'
                      : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] text-[#1C1917] border border-[#E5E4DE] hover:border-[#1C1917] font-bold'
                  }`}
                  title={`${item.roman} · ${item.role}`}
                >
                  <span className="text-xs leading-tight truncate max-w-full">{item.symbol}</span>
                  <span
                    className={`text-[9px] leading-none mt-0.5 ${
                      isActiveSlotChord ? 'text-[#FBBF24]' : 'text-[#78716C]'
                    }`}
                  >
                    {item.roman}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full space-y-3 sm:space-y-4">
      {/* 1. UNIFIED COMPACT STUDIO CONTROL CARD */}
      <div className="p-3 sm:p-4 bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl shadow-2xs space-y-2.5">
        {/* Row 1: Desktop Back + Inline Title + Actions + Mobile Lab Menu */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => {
                if (isPlaying) stopPlayback();
                onBackToList();
              }}
              className="hidden md:flex w-8 h-8 shrink-0 items-center justify-center rounded-xl border border-[#E5E4DE] bg-[#FAF9F5] hover:bg-[#F5F4EE] text-[#1C1917] transition cursor-pointer shadow-2xs active:scale-95"
              title="Kembali ke Daftar Progresi"
            >
              <ArrowLeft className="w-4 h-4 text-[#57534E]" />
            </button>

            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Judul Progresi / Lagu..."
              className="flex-1 min-w-0 h-8 px-2.5 bg-[#FAF9F5] hover:bg-[#F5F4EE]/70 focus:bg-[#FFFFFF] border border-[#E5E4DE]/70 focus:border-[#1C1917] rounded-xl text-sm font-bold text-[#1C1917] focus:outline-none truncate"
            />

            <button
              type="button"
              onClick={onOpenSidebar}
              className="lg:hidden w-8 h-8 flex items-center justify-center bg-[#FFFFFF] hover:bg-[#F5F4EE] border border-[#E5E4DE] rounded-lg transition cursor-pointer shadow-2xs text-[#1C1917] shrink-0 active:scale-95"
              title="Buka Menu Laboratorium"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleSaveEditorProgression}
              className="h-8 px-3 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF9F5] text-xs font-mono font-bold flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-95 whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Simpan</span>
            </button>

            <button
              type="button"
              onClick={handleOpenJammingEditor}
              className="h-8 px-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-[#FAF9F5] text-xs font-mono font-bold flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-95 whitespace-nowrap"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Jamming</span>
            </button>
          </div>
        </div>

        {saveNotice && (
          <div className="px-3 py-1.5 rounded-xl bg-[#ECFDF5] border border-[#10B981]/30 text-[#065F46] text-[11px] font-mono font-semibold flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{saveNotice}</span>
          </div>
        )}

        {/* Row 2: Key/Scale + 1-Line Transport Strip */}
        <div className="pt-2.5 border-t border-[#F0EFEA] flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          {/* Key & Scale Pickers (1 clean row) */}
          <div className="grid grid-cols-[96px_1fr] sm:grid-cols-[106px_minmax(190px,240px)] gap-1.5">
            <button
              type="button"
              onClick={() => setIsRootPickerOpen(true)}
              className="h-9 px-2.5 bg-[#FAF9F5] hover:bg-[#F5F4EE] border-2 border-[#1C1917] rounded-xl flex items-center justify-between gap-1 font-mono cursor-pointer transition shadow-2xs"
              title="Nada Dasar"
            >
              <span className="text-[10px] text-[#78716C] font-semibold">Key:</span>
              <span className="text-sm font-black text-[#1C1917]">{rootNote}</span>
              <ChevronDown className="w-3 h-3 text-[#78716C] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setIsEditorScalePickerOpen(true)}
              className="h-9 px-2.5 bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] hover:border-[#1C1917] rounded-xl flex items-center justify-between gap-1.5 text-xs font-mono font-bold text-[#1C1917] cursor-pointer transition shadow-2xs min-w-0"
              title="Skala Utama"
            >
              <span className="truncate">{activeScale.name}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#78716C] shrink-0" />
            </button>
          </div>

          {/* Transport Controls: Guaranteed single-row on mobile & desktop */}
          <div className="flex items-center justify-between lg:justify-end gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              className={`h-9 px-3 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95 whitespace-nowrap shrink-0 ${
                isPlaying
                  ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAF9F5] ring-2 ring-[#DC2626]/25'
                  : 'bg-[#1C1917] hover:bg-[#292524] text-[#FAF9F5]'
              }`}
            >
              {isPlaying ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Putar</span>
                </>
              )}
            </button>

            <div className="h-9 flex items-center bg-[#FAF9F5] border border-[#E5E4DE] p-0.5 rounded-xl text-[10.5px] font-mono font-bold shrink-0">
              <button
                type="button"
                onClick={() => setPlayScope('full')}
                className={`px-2 py-1 rounded-lg transition cursor-pointer whitespace-nowrap ${
                  playScope === 'full'
                    ? 'bg-[#1C1917] text-[#FAF9F5]'
                    : 'text-[#78716C] hover:text-[#1C1917]'
                }`}
              >
                Full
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
                Bagian
              </button>
            </div>

            <div className="h-9 flex items-center bg-[#FAF9F5] border border-[#E5E4DE] rounded-xl px-1 font-mono text-xs shrink-0">
              <button
                type="button"
                onClick={() => setBpm((prev) => Math.max(40, prev - 5))}
                className="w-5 sm:w-6 h-7 flex items-center justify-center text-[#78716C] hover:text-[#1C1917] font-bold cursor-pointer"
                title="Kurangi BPM"
              >
                -
              </button>
              <span
                className="px-1 font-bold text-[#1C1917] tabular-nums text-center select-none text-[11.5px]"
                title={`${bpm} BPM`}
              >
                {bpm}
                <span className="hidden sm:inline text-[9px] text-[#78716C] font-normal ml-0.5">
                  BPM
                </span>
              </span>
              <button
                type="button"
                onClick={() => setBpm((prev) => Math.min(200, prev + 5))}
                className="w-5 sm:w-6 h-7 flex items-center justify-center text-[#78716C] hover:text-[#1C1917] font-bold cursor-pointer"
                title="Tambah BPM"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMetronomeEnabled((prev) => !prev)}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition cursor-pointer shrink-0 ${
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
      </div>

      {/* 2. ADAPTIVE WORKSPACE: Left Vertical Song Sheet | Right Sticky Chord Dock (Desktop) */}
      <div
        className={`grid grid-cols-1 lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_340px] gap-3 sm:gap-4 items-start ${
          isPlaying ? 'pb-14 lg:pb-0' : ''
        }`}
      >
        {/* LEFT: VERTICAL COLLAPSIBLE SONG SHEET (ALL SECTIONS IN FLOW) */}
        <div className="space-y-3">
          {sections.map((sec, sIdx) => {
            const isSecSelected = safeActiveSectionIndex === sIdx;
            const isSecPlaying = isPlaying && playingStep?.sectionIndex === sIdx;
            const isCollapsed = Boolean(collapsedSectionIds[sec.id]) && !isSecPlaying;

            return (
              <div
                key={sec.id}
                ref={(el) => {
                  sectionRefs.current[sIdx] = el;
                }}
                className={`scroll-mt-20 p-3 sm:p-4 bg-[#FFFFFF] border rounded-2xl shadow-2xs transition-colors space-y-3 ${
                  isSecPlaying
                    ? 'border-[#D97706] ring-1 ring-[#D97706]/25'
                    : isSecSelected
                    ? 'border-[#1C1917]'
                    : 'border-[#E5E4DE]'
                }`}
              >
                {/* Compact 1-Row Section Card Header */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSectionIndex(sIdx);
                      setIsSectionSettingsOpen(true);
                    }}
                    className="flex items-center gap-2 min-w-0 px-2.5 py-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] hover:border-[#1C1917] transition cursor-pointer group"
                    title="Atur nama bagian, birama, pengulangan, duplikat, atau hapus"
                  >
                    <span className="text-xs sm:text-sm font-mono font-black text-[#1C1917] truncate">
                      {sec.name}
                    </span>
                    <span className="text-[10.5px] font-mono font-semibold text-[#78716C] shrink-0">
                      {sec.timeSignature}
                      {sec.repeat > 1 ? ` · ×${sec.repeat}` : ''}
                    </span>
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#78716C] group-hover:text-[#1C1917] shrink-0" />
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Quick Bar Count Stepper */}
                    <div className="h-8 flex items-center bg-[#FAF9F5] border border-[#E5E4DE] rounded-xl px-1 font-mono text-[11px] font-bold shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRemoveLastBarFromSection(sIdx)}
                        disabled={sec.bars.length <= 1}
                        className="w-6 h-6 flex items-center justify-center text-[#78716C] hover:text-[#1C1917] disabled:opacity-30 cursor-pointer"
                        title="Kurangi 1 Bar"
                      >
                        -
                      </button>
                      <span className="px-1.5 text-[#1C1917] tabular-nums">
                        {sec.bars.length} Bar
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddBarToSection(sIdx)}
                        disabled={sec.bars.length >= 16}
                        className="w-6 h-6 flex items-center justify-center text-[#78716C] hover:text-[#1C1917] disabled:opacity-30 cursor-pointer"
                        title="Tambah 1 Bar"
                      >
                        +
                      </button>
                    </div>

                    {/* Collapse / Expand Section */}
                    <button
                      type="button"
                      onClick={() => toggleSectionCollapsed(sec.id)}
                      className="w-8 h-8 flex items-center justify-center rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] text-[#78716C] hover:text-[#1C1917] cursor-pointer transition"
                      title={isCollapsed ? 'Buka detail bar bagian ini' : 'Lipat bagian ini'}
                    >
                      {isCollapsed ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronUp className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Collapsed Summary Line OR Full Beat Grid */}
                {isCollapsed ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSectionIndex(sIdx);
                      setSelectedCellTarget({ barIndex: 0, cellIndex: 0 });
                      toggleSectionCollapsed(sec.id);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] font-mono text-xs font-bold text-[#57534E] truncate cursor-pointer transition"
                    title="Klik untuk membuka bar bagian ini"
                  >
                    {getSectionChordsLine(sec)}
                  </button>
                ) : (
                  <div className="pt-2.5 border-t border-[#F0EFEA] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {sec.bars.map((bar, barIdx) => {
                      const isBarPlaying =
                        isSecPlaying && playingStep?.barIndex === barIdx;

                      const cellCount = bar.cells.length;
                      const gridColsClass = bar.isSubdivided
                        ? 'grid-cols-4 sm:grid-cols-4'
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
                          className={`rounded-xl border p-2.5 transition-all space-y-2 ${
                            isBarPlaying
                              ? 'bg-[#FFFBEB]/70 border-[#D97706] ring-1 ring-[#D97706]/30'
                              : 'bg-[#FAF9F5] border-[#E5E4DE]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10.5px] font-mono font-bold tabular-nums ${
                                isBarPlaying ? 'text-[#D97706]' : 'text-[#78716C]'
                              }`}
                            >
                              Bar {barIdx + 1}
                            </span>

                            <button
                              type="button"
                              onClick={(e) => handleToggleSubdividedBar(sIdx, barIdx, e)}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border flex items-center gap-1 transition cursor-pointer ${
                                bar.isSubdivided
                                  ? 'bg-[#1C1917] text-[#FAF9F5] border-[#1C1917]'
                                  : 'bg-[#FFFFFF] text-[#78716C] hover:text-[#1C1917] border-[#E5E4DE]'
                              }`}
                              title="Aktifkan/matikan setengah ketuk (&) untuk syncopation di bar ini"
                            >
                              <Divide className="w-2.5 h-2.5" />
                              <span>Sub ½</span>
                            </button>
                          </div>

                          <div className={`grid gap-1 ${gridColsClass}`}>
                            {bar.cells.map((cell, cellIdx) => {
                              const isSelected =
                                isSecSelected &&
                                safeSelectedBarIndex === barIdx &&
                                safeSelectedCellIndex === cellIdx;
                              const isCellPlaying =
                                isBarPlaying && playingStep?.cellIndex === cellIdx;
                              const beatLabel = getCellBeatLabel(bar, cellIdx);
                              const isHalf = Boolean(bar.isSubdivided) && cellIdx % 2 === 1;

                              return (
                                <button
                                  key={cellIdx}
                                  type="button"
                                  onClick={() => handleSelectCell(sIdx, barIdx, cellIdx)}
                                  className={`h-12 px-1 rounded-lg font-mono transition cursor-pointer flex flex-col items-center justify-center active:scale-[0.97] ${
                                    isCellPlaying
                                      ? 'bg-[#D97706] text-[#FAF9F5] shadow-xs'
                                      : isSelected
                                      ? 'bg-[#1C1917] text-[#FAF9F5] shadow-xs'
                                      : cell.action === 'chord'
                                      ? 'bg-[#FFFFFF] hover:bg-[#F5F4EE] text-[#1C1917] border border-[#D6D3D1]'
                                      : cell.action === 'rest'
                                      ? 'bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA]'
                                      : isHalf
                                      ? 'bg-[#F5F4EE]/60 hover:bg-[#EAE8DF] text-[#A8A29E] border border-dashed border-[#E5E4DE]'
                                      : 'bg-[#FFFFFF]/70 hover:bg-[#F5F4EE] text-[#A8A29E] border border-[#E5E4DE]'
                                  }`}
                                >
                                  <span
                                    className={`text-[8.5px] leading-none mb-0.5 tabular-nums ${
                                      isCellPlaying || isSelected ? 'text-[#FAF9F5]/75' : 'text-[#A8A29E]'
                                    }`}
                                  >
                                    {beatLabel}
                                  </span>
                                  <span
                                    className={`text-xs truncate max-w-full leading-tight ${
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
            );
          })}

          {/* Append Section Footer Action */}
          <button
            type="button"
            onClick={() => {
              setNewSectionName(
                sections.some((s) => s.name === 'Chorus')
                  ? sections.some((s) => s.name === 'Bridge')
                    ? 'Outro'
                    : 'Bridge'
                  : 'Chorus'
              );
              setNewSectionTimeSig(activeSection?.timeSignature || '4/4');
              setIsAddSectionModalOpen(true);
            }}
            className="w-full h-11 rounded-2xl bg-[#FFFFFF] hover:bg-[#FFFBEB] border border-dashed border-[#D6D3D1] hover:border-[#D97706] text-[#78716C] hover:text-[#D97706] text-xs font-mono font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Bagian Lagu</span>
          </button>

          {/* Subtle Mobile Tap Prompt */}
          <div className="lg:hidden text-center text-[11px] font-mono text-[#78716C]">
            Tap kotak ketukan di bagian mana saja untuk mengisi akor, tahan, atau jeda.
          </div>
        </div>

        {/* RIGHT (DESKTOP lg+): STICKY CHORD ASSIGNMENT + QUICK TRANSPORT DOCK */}
        <div className="hidden lg:block lg:sticky lg:top-18 p-4 bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl shadow-2xs space-y-3">
          {renderChordPaletteContent(false)}

          <div className="pt-2.5 border-t border-[#F0EFEA] flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-[#78716C] truncate tabular-nums">
              {isPlaying && playingStep
                ? `${playingStep.sectionName} · Bar ${playingStep.barIndex + 1} · ${
                    playingStep.activeChordSymbol || 'Diam'
                  }`
                : `${sections.length} Bagian · ${bpm} BPM`}
            </span>
            <button
              type="button"
              onClick={togglePlay}
              className={`h-8 px-3 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 active:scale-95 ${
                isPlaying
                  ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAF9F5]'
                  : 'bg-[#1C1917] hover:bg-[#292524] text-[#FAF9F5]'
              }`}
            >
              {isPlaying ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" />
                  <span>Putar</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* MOBILE (< lg): COMPACT FLOATING PLAYBACK STOP BAR (Shown only while playing) */}
      {isPlaying && playingStep && !isMobileChordSheetOpen && (
        <div className="lg:hidden fixed bottom-16 left-3 right-3 z-30 animate-fade-in">
          <div className="h-11 px-3 rounded-2xl bg-[#1C1917] text-[#FAF9F5] shadow-xl border border-[#292524] flex items-center justify-between gap-2">
            <div className="min-w-0 font-mono text-xs font-bold truncate tabular-nums">
              <span className="text-[#FBBF24] mr-1.5">●</span>
              {playingStep.sectionName} · Bar {playingStep.barIndex + 1} ·{' '}
              <span className="text-[#FBBF24]">
                {playingStep.activeChordSymbol || 'Diam'}
              </span>
            </div>
            <button
              type="button"
              onClick={stopPlayback}
              className="h-7 px-3 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAF9F5] text-[11px] font-mono font-bold flex items-center gap-1 shrink-0 cursor-pointer active:scale-95"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
            </button>
          </div>
        </div>
      )}

      {/* MOBILE (< lg): COMPACT BOTTOM SHEET CHORD PICKER ON CELL TAP */}
      {isMobileChordSheetOpen && selectedBar && selectedCell && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-end animate-fade-in"
          onClick={() => setIsMobileChordSheetOpen(false)}
        >
          <div
            className="w-full bg-[#FFFFFF] border-t border-[#E5E4DE] rounded-t-3xl shadow-2xl p-4 pb-6 space-y-3 animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#D6D3D1] mx-auto -mt-1 mb-1" />
            {renderChordPaletteContent(true)}
          </div>
        </div>
      )}

      {/* ATUR BAGIAN MODAL / DRAWER (Name, Custom Birama, Repeat, Duplicate, Delete) */}
      {isSectionSettingsOpen && activeSection && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
          onClick={() => setIsSectionSettingsOpen(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-[#FAF9F5] text-[#1C1917] border-t sm:border border-[#E5E4DE] rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 shadow-2xl space-y-4 animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#D6D3D1] mx-auto sm:hidden -mt-1" />

            <div className="flex items-center justify-between border-b border-[#E5E4DE] pb-2.5">
              <div className="font-mono font-black text-sm">Atur Bagian Lagu</div>
              <button
                type="button"
                onClick={() => setIsSectionSettingsOpen(false)}
                className="w-7 h-7 rounded-lg bg-[#FFFFFF] hover:bg-[#F5F4EE] border border-[#E5E4DE] flex items-center justify-center text-[#78716C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Section Name */}
            <div className="space-y-1.5">
              <div className="text-[10.5px] font-mono font-bold text-[#78716C] uppercase">
                Nama Bagian
              </div>
              <input
                type="text"
                value={activeSection.name}
                onChange={(e) => handleUpdateActiveSectionName(e.target.value)}
                className="w-full h-9 px-3 bg-[#FFFFFF] border border-[#E5E4DE] focus:border-[#1C1917] rounded-xl text-xs font-mono font-bold text-[#1C1917] focus:outline-none"
                placeholder="Nama bagian..."
              />
              <div className="flex flex-wrap gap-1">
                {SECTION_NAME_SUGGESTIONS.map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleUpdateActiveSectionName(label)}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-mono font-bold cursor-pointer transition ${
                      activeSection.name === label
                        ? 'bg-[#1C1917] text-[#FAF9F5]'
                        : 'bg-[#FFFFFF] hover:bg-[#F5F4EE] border border-[#E5E4DE] text-[#57534E]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Birama Grid */}
            <div className="space-y-1.5">
              <div className="text-[10.5px] font-mono font-bold text-[#78716C] uppercase">
                Birama
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {TIME_SIGNATURE_OPTIONS.map((ts) => (
                  <button
                    key={ts.id}
                    type="button"
                    onClick={() => handleUpdateActiveSectionTimeSig(ts.id)}
                    className={`py-1.5 px-2 rounded-xl text-xs font-mono font-bold cursor-pointer transition border ${
                      activeSection.timeSignature === ts.id
                        ? 'bg-[#1C1917] text-[#FAF9F5] border-[#1C1917]'
                        : 'bg-[#FFFFFF] hover:bg-[#F5F4EE] border-[#E5E4DE] text-[#1C1917]'
                    }`}
                  >
                    {ts.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Repeat */}
            <div className="space-y-1.5">
              <div className="text-[10.5px] font-mono font-bold text-[#78716C] uppercase">
                Pengulangan (Saat Putar Full)
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[1, 2, 4].map((rep) => (
                  <button
                    key={rep}
                    type="button"
                    onClick={() => handleUpdateActiveSectionRepeat(rep)}
                    className={`py-1.5 rounded-xl text-xs font-mono font-bold cursor-pointer transition border ${
                      activeSection.repeat === rep
                        ? 'bg-[#1C1917] text-[#FAF9F5] border-[#1C1917]'
                        : 'bg-[#FFFFFF] hover:bg-[#F5F4EE] border-[#E5E4DE] text-[#1C1917]'
                    }`}
                  >
                    ×{rep}
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E4DE]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    handleDuplicateSection();
                    setIsSectionSettingsOpen(false);
                  }}
                  className="h-9 px-3 rounded-xl bg-[#FFFFFF] hover:bg-[#F5F4EE] border border-[#E5E4DE] text-xs font-mono font-bold text-[#1C1917] flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Copy className="w-3.5 h-3.5 text-[#78716C]" />
                  <span>Duplikat</span>
                </button>

                {sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      handleDeleteActiveSection();
                      setIsSectionSettingsOpen(false);
                    }}
                    className="h-9 px-3 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-xs font-mono font-bold text-[#DC2626] flex items-center gap-1 cursor-pointer transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsSectionSettingsOpen(false)}
                className="h-9 px-4 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF9F5] text-xs font-mono font-bold cursor-pointer transition"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Radial Root Note Picker Modal */}
      <RadialNotePicker
        isOpen={isRootPickerOpen}
        onClose={() => setIsRootPickerOpen(false)}
        selectedNote={rootNote}
        onSelectNote={setRootNote}
        title="Pilih Nada Dasar Lagu"
      />

      {/* Add Section Modal */}
      {isAddSectionModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
          onClick={() => setIsAddSectionModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-[#FFFFFF] text-[#1C1917] border-t sm:border border-[#E5E4DE] rounded-t-3xl sm:rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#F0EFEA] pb-2.5">
              <div className="font-mono font-black text-sm">Tambah Bagian Lagu</div>
              <button
                type="button"
                onClick={() => setIsAddSectionModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] flex items-center justify-center text-[#78716C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-[10.5px] font-mono font-bold text-[#78716C] uppercase">
                Pilih Nama Bagian
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SECTION_NAME_SUGGESTIONS.map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setNewSectionName(label)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold cursor-pointer transition ${
                      newSectionName === label
                        ? 'bg-[#1C1917] text-[#FAF9F5]'
                        : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] text-[#1C1917]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                placeholder="Atau ketik nama kustom..."
                className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E4DE] focus:border-[#1C1917] rounded-xl text-xs font-mono text-[#1C1917] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <div className="text-[10.5px] font-mono font-bold text-[#78716C] uppercase">
                Birama Bagian Ini
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {TIME_SIGNATURE_OPTIONS.map((ts) => (
                  <button
                    key={ts.id}
                    type="button"
                    onClick={() => setNewSectionTimeSig(ts.id)}
                    className={`py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer transition ${
                      newSectionTimeSig === ts.id
                        ? 'bg-[#1C1917] text-[#FAF9F5]'
                        : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] text-[#1C1917]'
                    }`}
                  >
                    {ts.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F0EFEA]">
              <button
                type="button"
                onClick={() => setIsAddSectionModalOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E4DE] text-xs font-mono font-bold text-[#78716C] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleAddSection}
                className="px-4 py-2 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF9F5] text-xs font-mono font-bold cursor-pointer"
              >
                Tambah
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Chord Picker Modal (Synced 22 Qualities + Slash Bass) */}
      {isCustomChordModalOpen && (() => {
        const customChordPreview = `${customChordRoot}${customChordQuality}${
          customChordBass ? `/${customChordBass}` : ''
        }`;
        const parsedPreview = tryParseChordSymbol(customChordPreview);
        const activeCatObj =
          CHORD_TYPE_CATEGORIES.find((cat) => cat.category === customChordCategory) ||
          CHORD_TYPE_CATEGORIES[0];

        return (
          <div
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
            onClick={() => setIsCustomChordModalOpen(false)}
          >
            <div
              className="w-full sm:max-w-md bg-[#FFFFFF] text-[#1C1917] border-t sm:border border-[#E5E4DE] rounded-t-3xl sm:rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3.5 max-h-[88vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#D6D3D1] mx-auto sm:hidden -mt-1" />

              <div className="flex items-center justify-between gap-2 border-b border-[#F0EFEA] pb-2.5">
                <div className="min-w-0">
                  <div className="font-mono font-black text-base text-[#1C1917] truncate">
                    {customChordPreview}
                  </div>
                  <div className="text-[11px] font-mono text-[#78716C] truncate">
                    {parsedPreview?.displayName || 'Akor Bebas'} · {parsedPreview?.formulaNames || ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => previewChordAudio(customChordPreview)}
                    className="w-8 h-8 rounded-lg bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-[#D97706] cursor-pointer transition"
                    title="Dengar preview akor"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCustomChordModalOpen(false)}
                    className="w-8 h-8 rounded-lg bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] flex items-center justify-center text-[#78716C] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 1. Nada Dasar Akor */}
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-mono font-bold text-[#78716C] uppercase">
                  Nada Dasar Akor
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {CHROMATIC_NOTES.map((note) => (
                    <button
                      key={note}
                      type="button"
                      onClick={() => setCustomChordRoot(note)}
                      className={`py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer transition ${
                        customChordRoot === note
                          ? 'bg-[#1C1917] text-[#FAF9F5]'
                          : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] text-[#1C1917]'
                      }`}
                    >
                      {note}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Variasi / Kualitas Akor (22 jenis terkelompok persis Kamus Akor) */}
              <div className="space-y-2 pt-1 border-t border-[#F0EFEA]">
                <div className="text-[10.5px] font-mono font-bold text-[#78716C] uppercase">
                  Variasi Akor
                </div>

                {/* Category Tabs */}
                <div className="flex items-center gap-1 p-0.5 bg-[#FAF9F5] border border-[#E5E4DE] rounded-xl overflow-x-auto scrollbar-none">
                  {CHORD_TYPE_CATEGORIES.map((cat) => {
                    const isCatActive = customChordCategory === cat.category;
                    const hasSelectedInCat = cat.types.some(
                      (t) => t.symbol === customChordQuality
                    );
                    return (
                      <button
                        key={cat.category}
                        type="button"
                        onClick={() => setCustomChordCategory(cat.category)}
                        className={`flex-1 min-w-fit px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 ${
                          isCatActive
                            ? 'bg-[#1C1917] text-[#FAF9F5] shadow-2xs'
                            : 'text-[#78716C] hover:text-[#1C1917]'
                        }`}
                      >
                        <span>{cat.shortLabel}</span>
                        {hasSelectedInCat && !isCatActive && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Types in Active Category */}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {activeCatObj.types.map((t) => {
                    const isSelected = customChordQuality === t.symbol;
                    return (
                      <button
                        key={t.label}
                        type="button"
                        onClick={() => setCustomChordQuality(t.symbol)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-mono font-bold cursor-pointer transition truncate ${
                          isSelected
                            ? 'bg-[#1C1917] text-[#FAF9F5]'
                            : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] text-[#1C1917]'
                        }`}
                      >
                        {t.symbol === '' ? 'Mayor (M)' : t.symbol}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Slash Bass (Opsional) */}
              <div className="space-y-1.5 pt-1 border-t border-[#F0EFEA]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-mono font-bold text-[#78716C] uppercase">
                    Bass / Slash (Opsional)
                  </span>
                  <div className="flex items-center gap-1.5">
                    {customChordBass && (
                      <button
                        type="button"
                        onClick={() => setCustomChordBass('')}
                        className="px-2 py-0.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[10px] font-mono font-bold text-[#DC2626] cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsCustomBassExpanded((prev) => !prev)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold cursor-pointer transition flex items-center gap-1 ${
                        customChordBass
                          ? 'bg-[#1C1917] text-[#FAF9F5] border-[#1C1917]'
                          : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] text-[#1C1917] border-[#E5E4DE]'
                      }`}
                    >
                      <span>{customChordBass ? `/${customChordBass}` : 'Standar'}</span>
                      <ChevronDown
                        className={`w-3 h-3 transition-transform ${
                          isCustomBassExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {isCustomBassExpanded && (
                  <div className="grid grid-cols-6 gap-1.5 pt-1">
                    {CHROMATIC_NOTES.map((note) => (
                      <button
                        key={note}
                        type="button"
                        onClick={() =>
                          setCustomChordBass((prev) => (prev === note ? '' : note))
                        }
                        className={`py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer transition ${
                          customChordBass === note
                            ? 'bg-[#D97706] text-[#FAF9F5]'
                            : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] border border-[#E5E4DE] text-[#1C1917]'
                        }`}
                      >
                        /{note}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F0EFEA]">
                <button
                  type="button"
                  onClick={() => setIsCustomChordModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E4DE] text-xs font-mono font-bold text-[#78716C] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleAssignCellAction('chord', customChordPreview, true);
                    setIsCustomChordModalOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF9F5] text-xs font-mono font-bold cursor-pointer"
                >
                  Pakai {customChordPreview}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <ScalePickerModal
        isOpen={isEditorScalePickerOpen}
        onClose={() => setIsEditorScalePickerOpen(false)}
        selectedScaleId={selectedScaleId}
        onSelectScale={setSelectedScaleId}
        title="Pilih Skala Utama"
      />
    </div>
  );
};
