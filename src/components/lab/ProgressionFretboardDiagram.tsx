import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ScaleType } from '../../data/scaleData';
import {
  ScaleNotePosition,
  getScaleFretboardPositions,
  getScalePatternCount,
  getScalePatternPositions,
  getChromaticIndex,
} from '../../utils/scaleCalculations';
import { tryParseChordSymbol } from '../../utils/chordParser';
import { getGuitarFretNote } from '../../utils/musicCalculations';
import { GUITAR_STRINGS } from '../../data/constants';
import {
  Play,
  Square,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowRight,
} from 'lucide-react';
import { sound } from '../../utils/audioEngine';

interface ProgressionFretboardDiagramProps {
  rootNote: string;
  selectedScale: ScaleType;
  scaleNotes: string[];
  activeChordSymbol: string;
  nextChordSymbol?: string;
  isPlaying: boolean;
  onTogglePlay: () => void;
  bpm: number;
  activeSectionName?: string;
  activeBarNumber: number;
  activeSlotLabel?: string;
  currentBeat: number; // 0..(beatsPerBar-1) when playing, -1 when idle
  beatsPerBar?: number;
  displayLabelMode: 'note' | 'degree';
  onDisplayLabelModeChange: (mode: 'note' | 'degree') => void;
  patternIndex: number;
  onPatternIndexChange: (idx: number) => void;
  onOpenScalePicker?: () => void;
}

const FULL_NECK_MAX_FRET = 17;
const FULL_NECK_TOP_Y = 34;
const FULL_NECK_FRET_HEIGHT = 41;

interface BorrowedTonePosition {
  stringNum: number;
  fret: number;
  note: string;
  octave: number;
  isRoot: boolean;
}

export const ProgressionFretboardDiagram: React.FC<ProgressionFretboardDiagramProps> = ({
  rootNote,
  selectedScale,
  scaleNotes,
  activeChordSymbol,
  nextChordSymbol,
  isPlaying,
  onTogglePlay,
  bpm,
  activeSectionName,
  activeBarNumber,
  activeSlotLabel,
  currentBeat,
  beatsPerBar = 4,
  displayLabelMode,
  onDisplayLabelModeChange,
  patternIndex,
  onPatternIndexChange,
  onOpenScalePicker,
}) => {
  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);
  const [activePluckedNoteKey, setActivePluckedNoteKey] = useState<string | null>(null);
  const pluckTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const displayRoot = scaleNotes[0] || rootNote;
  const patternCount = getScalePatternCount(selectedScale.intervals);
  const activePatternIndex = patternIndex % patternCount;

  // Parse active chord for dynamic triad / chord-tone highlighting
  const activeChordInfo = useMemo(() => {
    if (!activeChordSymbol) return null;
    const parsed = tryParseChordSymbol(activeChordSymbol);
    if (!parsed) return null;

    const chordRootSemi = getChromaticIndex(parsed.root);
    const chordNoteSemis = new Set<number>();
    parsed.notes.forEach((n) => {
      const semi = getChromaticIndex(n);
      if (semi !== -1) chordNoteSemis.add(semi);
    });

    return {
      symbol: parsed.rawSymbol,
      rootSemi: chordRootSemi,
      noteSemis: chordNoteSemis,
      notes: parsed.notes,
      formulaNames: parsed.formulaNames,
    };
  }, [activeChordSymbol]);

  // Scale box positions
  const {
    positions: boxPositions,
    minFret: calculatedMinFret,
    maxFret: calculatedMaxFret,
  } = useMemo(
    () =>
      getScalePatternPositions(
        rootNote,
        selectedScale.intervals,
        selectedScale.characteristicSemitones || [],
        activePatternIndex
      ),
    [rootNote, selectedScale.intervals, selectedScale.characteristicSemitones, activePatternIndex]
  );

  const boxMinFret = calculatedMinFret <= 0 ? 1 : calculatedMinFret;
  const boxMaxFret = Math.max(boxMinFret + 3, calculatedMaxFret);

  // Full Neck scale positions
  const fullPositions: ScaleNotePosition[] = useMemo(
    () =>
      getScaleFretboardPositions(
        rootNote,
        selectedScale.intervals,
        selectedScale.characteristicSemitones || [],
        0,
        FULL_NECK_MAX_FRET
      ),
    [rootNote, selectedScale.intervals, selectedScale.characteristicSemitones]
  );

  // Borrowed chord tones (when active chord contains a tone outside the current scale, e.g., V7 in Minor or iv in Major)
  const boxBorrowedPositions = useMemo<BorrowedTonePosition[]>(() => {
    if (!activeChordInfo) return [];
    const scaleKeys = new Set(boxPositions.map((p) => `${p.stringNum}-${p.fret}`));
    const extras: BorrowedTonePosition[] = [];

    for (const s of GUITAR_STRINGS) {
      // Open string when box starts at fret 1
      const fretsToCheck = boxMinFret === 1 ? [0] : [];
      for (let f = boxMinFret; f <= boxMaxFret; f++) {
        fretsToCheck.push(f);
      }
      for (const f of fretsToCheck) {
        if (scaleKeys.has(`${s.stringNumber}-${f}`)) continue;
        const { note, octaveDiff } = getGuitarFretNote(s.openNote, f);
        const semi = getChromaticIndex(note);
        if (activeChordInfo.noteSemis.has(semi)) {
          extras.push({
            stringNum: s.stringNumber,
            fret: f,
            note,
            octave: s.openOctave + octaveDiff,
            isRoot: semi === activeChordInfo.rootSemi,
          });
        }
      }
    }
    return extras;
  }, [activeChordInfo, boxPositions, boxMinFret, boxMaxFret]);

  const fullBorrowedPositions = useMemo<BorrowedTonePosition[]>(() => {
    if (!activeChordInfo) return [];
    const scaleKeys = new Set(fullPositions.map((p) => `${p.stringNum}-${p.fret}`));
    const extras: BorrowedTonePosition[] = [];

    for (const s of GUITAR_STRINGS) {
      for (let f = 0; f <= FULL_NECK_MAX_FRET; f++) {
        if (scaleKeys.has(`${s.stringNumber}-${f}`)) continue;
        const { note, octaveDiff } = getGuitarFretNote(s.openNote, f);
        const semi = getChromaticIndex(note);
        if (activeChordInfo.noteSemis.has(semi)) {
          extras.push({
            stringNum: s.stringNumber,
            fret: f,
            note,
            octave: s.openOctave + octaveDiff,
            isRoot: semi === activeChordInfo.rootSemi,
          });
        }
      }
    }
    return extras;
  }, [activeChordInfo, fullPositions]);

  useEffect(() => {
    return () => {
      pluckTimersRef.current.forEach((t) => clearTimeout(t));
      pluckTimersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (!isFullscreenOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreenOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreenOpen]);

  const handlePluckNote = (stringNum: number, fret: number, note: string, octave: number) => {
    const key = `${stringNum}-${fret}`;
    setActivePluckedNoteKey(key);
    sound.playGuitarNote(note, octave);
    const t = setTimeout(() => {
      pluckTimersRef.current.delete(t);
      setActivePluckedNoteKey((curr) => (curr === key ? null : curr));
    }, 240);
    pluckTimersRef.current.add(t);
  };

  // Visual role classifier relative to the active bar's chord
  const getScaleDotAppearance = (noteName: string, isPlucked: boolean) => {
    if (isPlucked) {
      return {
        fill: '#10B981',
        stroke: '#059669',
        textColor: '#FAF9F5',
        opacity: 1,
        strokeWidth: 2,
      };
    }

    if (activeChordInfo) {
      const semi = getChromaticIndex(noteName);
      if (semi === activeChordInfo.rootSemi) {
        return {
          fill: '#1C1917',
          stroke: '#1C1917',
          textColor: '#FAF9F5',
          opacity: 1,
          strokeWidth: 2,
        };
      }
      if (activeChordInfo.noteSemis.has(semi)) {
        return {
          fill: '#D97706',
          stroke: '#B45309',
          textColor: '#FAF9F5',
          opacity: 1,
          strokeWidth: 1.8,
        };
      }
      // Non-chord scale tone: visible guide, gently recessed so triad pops out
      return {
        fill: '#FAF9F5',
        stroke: '#D6D3D1',
        textColor: '#78716C',
        opacity: 0.72,
        strokeWidth: 1.3,
      };
    }

    // Rest / empty chord slot fallback: highlight scale root
    const isScaleRoot = getChromaticIndex(noteName) === getChromaticIndex(displayRoot);
    return isScaleRoot
      ? {
          fill: '#1C1917',
          stroke: '#1C1917',
          textColor: '#FAF9F5',
          opacity: 1,
          strokeWidth: 1.7,
        }
      : {
          fill: '#FAF9F5',
          stroke: '#A8A29E',
          textColor: '#1C1917',
          opacity: 1,
          strokeWidth: 1.5,
        };
  };

  // Box Diagram Geometry
  const numBoxFrets = Math.max(4, boxMaxFret - boxMinFret + 1);
  const padX = 36;
  const padY = 32;
  const stringSpacing = 28;
  const fretSpacing = 36;
  const widthBox = padX * 2 + 5 * stringSpacing; // 212px
  const heightBox = padY * 2 + numBoxFrets * fretSpacing;
  const getStringX = (stringNum: number) => padX + (6 - stringNum) * stringSpacing;

  return (
    <>
      <div className="w-full bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl p-3 sm:p-4 shadow-2xs space-y-3">
        {/* 1. Single-Row Header: Solo Scale Chip + Mode Toggle + Full Neck */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F0EFEA]">
          {onOpenScalePicker ? (
            <button
              type="button"
              onClick={onOpenScalePicker}
              className="px-2.5 py-1.5 bg-[#1C1917] hover:bg-[#292524] text-[#FAF9F5] rounded-xl font-mono font-black text-xs sm:text-sm shadow-2xs flex items-center gap-1.5 min-w-0 cursor-pointer transition active:scale-95"
              title="Ganti skala solo untuk jamming di atas progresi ini"
            >
              <span className="truncate">
                {displayRoot} {selectedScale.name}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#FAF9F5]/80 shrink-0" />
            </button>
          ) : (
            <span className="px-2.5 py-1 bg-[#1C1917] text-[#FAF9F5] rounded-xl font-mono font-black text-xs sm:text-sm shadow-2xs truncate">
              {displayRoot} {selectedScale.name}
            </span>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center bg-[#FAF9F5] border border-[#E5E4DE] p-0.5 rounded-xl text-[10.5px] font-mono font-bold">
              <button
                type="button"
                onClick={() => onDisplayLabelModeChange('note')}
                className={`px-2 py-1 rounded-lg transition cursor-pointer ${
                  displayLabelMode === 'note'
                    ? 'bg-[#1C1917] text-[#FAF9F5]'
                    : 'text-[#78716C] hover:text-[#1C1917]'
                }`}
              >
                Nada
              </button>
              <button
                type="button"
                onClick={() => onDisplayLabelModeChange('degree')}
                className={`px-2 py-1 rounded-lg transition cursor-pointer ${
                  displayLabelMode === 'degree'
                    ? 'bg-[#1C1917] text-[#FAF9F5]'
                    : 'text-[#78716C] hover:text-[#1C1917]'
                }`}
              >
                Rumus
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreenOpen(true)}
              className="px-2.5 py-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#FFFBEB] border border-[#E5E4DE] hover:border-[#D97706] flex items-center gap-1 text-[10.5px] font-mono text-[#D97706] font-extrabold transition cursor-pointer active:scale-95 whitespace-nowrap"
              title="Buka Full Neck Layar Penuh (Fret 0–17)"
            >
              <Maximize2 className="w-3 h-3 shrink-0" />
              <span className="hidden sm:inline">Full Neck</span>
              <span className="sm:hidden">Full</span>
            </button>
          </div>
        </div>

        {/* 2. Live Active Chord & Triad Target Banner */}
        <div className="p-2.5 sm:p-3 rounded-xl bg-[#FAF9F5] border border-[#E5E4DE] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Active Bar & Chord Badge */}
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#78716C] tabular-nums shrink-0">
                {activeSectionName ? `${activeSectionName} · ` : ''}Bar {activeBarNumber}
                {activeSlotLabel ? ` (${activeSlotLabel})` : ''}
              </span>
              <span className="text-[#D6D3D1]" aria-hidden="true">·</span>
              {activeChordInfo ? (
                <span className="px-2.5 py-0.5 rounded-lg bg-[#D97706] text-[#FAF9F5] font-mono font-black text-xs sm:text-sm shadow-2xs shrink-0">
                  {activeChordInfo.symbol}
                </span>
              ) : (
                <span className="text-xs font-mono font-semibold text-[#78716C]">
                  Istirahat / Kosong
                </span>
              )}
            </div>

            {/* Next Chord Preview + Live Beat Dots */}
            <div className="flex items-center gap-2.5">
              {nextChordSymbol && (
                <div className="flex items-center gap-1 text-[10.5px] font-mono text-[#78716C]">
                  <span>Next</span>
                  <ArrowRight className="w-3 h-3 text-[#A8A29E]" />
                  <span className="font-bold text-[#1C1917]">{nextChordSymbol}</span>
                </div>
              )}

              <div className="flex items-center gap-1" aria-label="Ketukan Bar">
                {Array.from({ length: beatsPerBar }).map((_, b) => {
                  const isBeatActive = isPlaying && currentBeat === b;
                  return (
                    <span
                      key={b}
                      className={`w-2 h-2 rounded-full transition-all duration-100 ${
                        isBeatActive
                          ? b === 0
                            ? 'bg-[#1C1917] scale-125'
                            : 'bg-[#D97706] scale-125'
                          : 'bg-[#E5E4DE]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Triad Notes of Active Chord */}
          {activeChordInfo && (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1.5 border-t border-[#EAE8DF] text-[10.5px] font-mono">
              <div>
                <span className="text-[#78716C]">Triad Target:</span>{' '}
                <span className="font-black text-[#1C1917]">
                  {activeChordInfo.notes.join(' - ')}
                </span>
              </div>
              <div className="text-[#78716C]">
                Rumus: <span className="font-semibold text-[#44403C]">{activeChordInfo.formulaNames}</span>
              </div>
            </div>
          )}
        </div>

        {/* 3. Pattern Selector Row (Pola 1 - Pola 7/5) */}
        <div className="flex items-center justify-center gap-1 sm:gap-1.5 flex-wrap">
          <span className="text-[10px] font-mono font-bold text-[#78716C] uppercase mr-1">
            Pola:
          </span>
          {Array.from({ length: patternCount }).map((_, posIdx) => (
            <button
              key={posIdx}
              type="button"
              onClick={() => onPatternIndexChange(posIdx)}
              className={`px-2 sm:px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer shadow-2xs active:scale-95 ${
                activePatternIndex === posIdx
                  ? 'bg-[#1C1917] text-[#FAF9F5]'
                  : 'bg-[#FAF9F5] hover:bg-[#F5F4EE] text-[#1C1917] border border-[#E5E4DE]'
              }`}
            >
              <span className="sm:hidden">P{posIdx + 1}</span>
              <span className="hidden sm:inline">Pola {posIdx + 1}</span>
            </button>
          ))}
        </div>

        {/* 4. Interactive Box Fretboard SVG with Prev/Next Pattern Buttons */}
        <div className="relative flex items-center justify-center gap-2 sm:gap-4 w-full">
          <button
            type="button"
            disabled={patternCount <= 1}
            onClick={() => onPatternIndexChange((activePatternIndex - 1 + patternCount) % patternCount)}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] active:scale-95 disabled:opacity-25 disabled:pointer-events-none border border-[#E5E4DE] flex items-center justify-center text-[#1C1917] cursor-pointer shadow-2xs shrink-0 transition"
            title="Pola Sebelumnya"
          >
            <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <div className="w-[210px] sm:w-[232px] max-w-full flex items-center justify-center overflow-visible">
            <svg
              viewBox={`0 0 ${widthBox} ${heightBox}`}
              className="w-full h-auto max-h-[340px] select-none overflow-visible"
            >
              {/* Nut or Fret Indicator */}
              {boxMinFret === 1 ? (
                <rect
                  x={padX}
                  y={padY - 3}
                  width={5 * stringSpacing}
                  height={4.5}
                  fill="#1C1917"
                  rx="1"
                />
              ) : (
                <text
                  x={padX - 18}
                  y={padY + fretSpacing / 2 + 3}
                  textAnchor="middle"
                  className="text-[11px] font-mono font-extrabold fill-[#78716C]"
                >
                  {boxMinFret}fr
                </text>
              )}

              {/* Fret Horizontal Lines */}
              {Array.from({ length: numBoxFrets + 1 }).map((_, fIdx) => {
                const fy = padY + fIdx * fretSpacing;
                const currentFretNum = boxMinFret + fIdx;
                const isMarkerFret = [3, 5, 7, 9, 15, 17].includes(currentFretNum);
                const isDoubleMarkerFret = currentFretNum === 12;

                return (
                  <g key={`prog-fret-${fIdx}`}>
                    <line
                      x1={padX}
                      y1={fy}
                      x2={padX + 5 * stringSpacing}
                      y2={fy}
                      stroke="#D6D3D1"
                      strokeWidth={1.2}
                    />
                    {fIdx < numBoxFrets && isMarkerFret && (
                      <circle
                        cx={padX + 2.5 * stringSpacing}
                        cy={fy + fretSpacing / 2}
                        r={3.2}
                        fill="#EAE8E0"
                      />
                    )}
                    {fIdx < numBoxFrets && isDoubleMarkerFret && (
                      <>
                        <circle
                          cx={padX + 1.5 * stringSpacing}
                          cy={fy + fretSpacing / 2}
                          r={3.2}
                          fill="#EAE8E0"
                        />
                        <circle
                          cx={padX + 3.5 * stringSpacing}
                          cy={fy + fretSpacing / 2}
                          r={3.2}
                          fill="#EAE8E0"
                        />
                      </>
                    )}
                  </g>
                );
              })}

              {/* 6 Vertical Guitar Strings */}
              {[6, 5, 4, 3, 2, 1].map((strNum) => {
                const sx = getStringX(strNum);
                const strokeW = strNum >= 5 ? 2.1 : strNum >= 3 ? 1.5 : 1.0;

                return (
                  <g key={`prog-str-${strNum}`}>
                    <line
                      x1={sx}
                      y1={padY}
                      x2={sx}
                      y2={padY + numBoxFrets * fretSpacing}
                      stroke="#78716C"
                      strokeWidth={strokeW}
                    />
                    <text
                      x={sx}
                      y={padY + numBoxFrets * fretSpacing + 16}
                      textAnchor="middle"
                      className="text-[9px] font-mono font-semibold fill-[#A8A29E]"
                    >
                      {strNum}
                    </text>
                  </g>
                );
              })}

              {/* Non-Scale Borrowed Chord Tones (Dashed Warm Ring) */}
              {boxBorrowedPositions.map((pos) => {
                const sx = getStringX(pos.stringNum);
                const isPlucked = activePluckedNoteKey === `${pos.stringNum}-${pos.fret}`;
                const cy =
                  pos.fret === 0
                    ? padY - 16
                    : padY + (pos.fret - boxMinFret) * fretSpacing + fretSpacing / 2;

                return (
                  <g
                    key={`prog-borrowed-${pos.stringNum}-${pos.fret}`}
                    className="cursor-pointer active:scale-95 transition-transform"
                    onClick={() => handlePluckNote(pos.stringNum, pos.fret, pos.note, pos.octave)}
                  >
                    <circle
                      cx={sx}
                      cy={cy}
                      r={pos.fret === 0 ? 8.5 : 9.5}
                      fill={isPlucked ? '#10B981' : pos.isRoot ? '#1C1917' : '#FFFBEB'}
                      stroke={isPlucked ? '#059669' : pos.isRoot ? '#1C1917' : '#D97706'}
                      strokeWidth={1.6}
                      strokeDasharray={isPlucked || pos.isRoot ? undefined : '2.5 1.5'}
                    />
                    <text
                      x={sx}
                      y={cy + 3}
                      textAnchor="middle"
                      className="text-[8px] font-mono font-black pointer-events-none"
                      fill={isPlucked || pos.isRoot ? '#FAF9F5' : '#D97706'}
                    >
                      {pos.note}
                    </text>
                  </g>
                );
              })}

              {/* Active Scale + Dynamic Triad Highlight Circles */}
              {boxPositions.map((pos) => {
                const sx = getStringX(pos.stringNum);
                const posKey = `${pos.stringNum}-${pos.fret}`;
                const isPlucked = activePluckedNoteKey === posKey;
                const label = displayLabelMode === 'note' ? pos.note : pos.degree;
                const appearance = getScaleDotAppearance(pos.note, isPlucked);

                if (pos.fret === 0) {
                  return (
                    <g
                      key={`prog-open-${pos.stringNum}`}
                      className="cursor-pointer active:scale-95 transition-all duration-150"
                      style={{ opacity: appearance.opacity }}
                      onClick={() => handlePluckNote(pos.stringNum, pos.fret, pos.note, pos.octave)}
                    >
                      <circle
                        cx={sx}
                        cy={padY - 16}
                        r={8.5}
                        fill={appearance.fill}
                        stroke={appearance.stroke}
                        strokeWidth={appearance.strokeWidth}
                      />
                      <text
                        x={sx}
                        y={padY - 13}
                        textAnchor="middle"
                        className="text-[8px] font-mono font-black pointer-events-none"
                        fill={appearance.textColor}
                      >
                        {label}
                      </text>
                    </g>
                  );
                }

                const fretIndex = pos.fret - boxMinFret;
                if (fretIndex >= 0 && fretIndex < numBoxFrets) {
                  const cy = padY + fretIndex * fretSpacing + fretSpacing / 2;
                  return (
                    <g
                      key={`prog-fret-${pos.stringNum}-${pos.fret}`}
                      className="cursor-pointer active:scale-95 transition-all duration-150"
                      style={{ opacity: appearance.opacity }}
                      onClick={() => handlePluckNote(pos.stringNum, pos.fret, pos.note, pos.octave)}
                    >
                      <circle
                        cx={sx}
                        cy={cy}
                        r={9.5}
                        fill={appearance.fill}
                        stroke={appearance.stroke}
                        strokeWidth={appearance.strokeWidth}
                      />
                      <text
                        x={sx}
                        y={cy + 3}
                        textAnchor="middle"
                        className="text-[8.5px] font-mono font-black pointer-events-none"
                        fill={appearance.textColor}
                      >
                        {label}
                      </text>
                    </g>
                  );
                }

                return null;
              })}
            </svg>
          </div>

          <button
            type="button"
            disabled={patternCount <= 1}
            onClick={() => onPatternIndexChange((activePatternIndex + 1) % patternCount)}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] active:scale-95 disabled:opacity-25 disabled:pointer-events-none border border-[#E5E4DE] flex items-center justify-center text-[#1C1917] cursor-pointer shadow-2xs shrink-0 transition"
            title="Pola Berikutnya"
          >
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* 5. Color Legend */}
        <div className="pt-2 border-t border-[#F0EFEA] flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-[10.5px] font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1C1917] inline-block" />
            <span className="font-bold text-[#1C1917]">
              {activeChordInfo ? `Root (${activeChordInfo.symbol})` : `Root (${displayRoot})`}
            </span>
          </div>
          {activeChordInfo && (
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D97706] inline-block" />
              <span className="font-bold text-[#D97706]">Triad Akor</span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FAF9F5] border border-[#A8A29E] inline-block" />
            <span className="font-semibold text-[#57534E]">Jalur Skala</span>
          </div>
        </div>
      </div>

      {/* FULLSCREEN ADAPTIVE FULL NECK MODAL OVERLAY (LIVE TRIAD PROGRESSION VIEW) */}
      {isFullscreenOpen && (
        <div className="fixed inset-0 z-50 bg-[#FAF9F5] text-[#1C1917] select-none overflow-hidden animate-fade-in">
          {/* A. MOBILE 90-DEG VERTICAL FULL NECK (< md) */}
          <div className="flex md:hidden w-full h-full flex-row items-center justify-between p-1 sm:p-2">
            {/* Left Sidebar Legend + Triad Notes */}
            <div className="w-11 sm:w-12 h-full flex flex-col items-center justify-evenly py-3 border-r border-[#E5E4DE] shrink-0 bg-[#FFFFFF] text-[10px] font-mono text-[#44403C]">
              <div className="h-24 w-full flex items-center justify-center shrink-0">
                <div className="rotate-90 whitespace-nowrap flex items-center gap-1.5 font-bold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1C1917] inline-block shadow-2xs" />
                  <span className="text-[#1C1917]">
                    {activeChordInfo ? `Root (${activeChordInfo.symbol})` : `Root (${displayRoot})`}
                  </span>
                </div>
              </div>

              <div className="h-24 w-full flex items-center justify-center shrink-0">
                <div className="rotate-90 whitespace-nowrap flex items-center gap-1.5 font-bold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D97706] inline-block shadow-2xs" />
                  <span className="text-[#D97706]">Triad Akor</span>
                </div>
              </div>

              <div className="h-20 w-full flex items-center justify-center shrink-0">
                <div className="rotate-90 whitespace-nowrap flex items-center gap-1.5 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FFFFFF] border border-[#D6D3D1] inline-block shadow-2xs" />
                  <span className="text-[#78716C]">Skala</span>
                </div>
              </div>

              <div className="h-44 w-full flex items-center justify-center shrink-0">
                <div className="rotate-90 whitespace-nowrap flex flex-col items-center gap-0.5 text-[8.5px] leading-tight font-mono">
                  <div className="flex items-center gap-1">
                    <span className="text-[#78716C] font-semibold">Bar {activeBarNumber}:</span>
                    <span className="font-black text-[#D97706]">
                      {activeChordInfo ? `${activeChordInfo.symbol} (${activeChordInfo.notes.join('-')})` : 'Rest'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[#78716C] font-semibold">Skala:</span>
                    <span className="font-bold text-[#1C1917]">{scaleNotes.join(' - ')}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Center Vertical Full Neck SVG */}
            <div className="flex-1 h-full min-w-0 flex items-center justify-center p-0 overflow-hidden my-auto">
              <svg
                viewBox="0 0 320 742"
                className="w-full h-full max-h-[99vh] drop-shadow-2xs overflow-visible"
                preserveAspectRatio="xMidYMid meet"
              >
                <rect x="35" y="28" width="230" height="6" fill="#1C1917" rx="1.5" />

                {[6, 5, 4, 3, 2, 1].map((strNum) => {
                  const sx = 35 + (6 - strNum) * 46;
                  const strokeW = strNum >= 5 ? 2.8 : strNum >= 3 ? 2.0 : 1.4;
                  return (
                    <g key={`prog-fn-v-str-${strNum}`}>
                      <line
                        x1={sx}
                        y1={FULL_NECK_TOP_Y}
                        x2={sx}
                        y2={FULL_NECK_TOP_Y + FULL_NECK_MAX_FRET * FULL_NECK_FRET_HEIGHT}
                        stroke="#78716C"
                        strokeWidth={strokeW}
                      />
                      <text
                        x={sx}
                        y="13"
                        transform={`rotate(90 ${sx} 13)`}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="text-[11px] font-mono font-black fill-[#78716C]"
                      >
                        {['E', 'A', 'D', 'G', 'B', 'E'][6 - strNum]}
                      </text>
                    </g>
                  );
                })}

                {Array.from({ length: FULL_NECK_MAX_FRET }).map((_, fIdx) => {
                  const fretNum = fIdx + 1;
                  const fy = FULL_NECK_TOP_Y + fretNum * FULL_NECK_FRET_HEIGHT;
                  const cy = FULL_NECK_TOP_Y + (fretNum - 0.5) * FULL_NECK_FRET_HEIGHT;
                  const isSingleMarker = [3, 5, 7, 9, 15, 17].includes(fretNum);
                  const isDoubleMarker = fretNum === 12;

                  return (
                    <g key={`prog-fn-v-fret-${fretNum}`}>
                      <line x1="35" y1={fy} x2="265" y2={fy} stroke="#D6D3D1" strokeWidth="1.5" />
                      <text
                        x="285"
                        y={cy}
                        transform={`rotate(90 285 ${cy})`}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="text-[11px] font-mono font-black fill-[#78716C]"
                      >
                        {fretNum}
                      </text>
                      {isSingleMarker && (
                        <circle cx="150" cy={cy} r="4" fill="#D6D3D1" opacity="0.7" />
                      )}
                      {isDoubleMarker && (
                        <>
                          <circle cx="104" cy={cy} r="4" fill="#D6D3D1" opacity="0.7" />
                          <circle cx="196" cy={cy} r="4" fill="#D6D3D1" opacity="0.7" />
                        </>
                      )}
                    </g>
                  );
                })}

                {fullBorrowedPositions.map((pos) => {
                  const sx = 35 + (6 - pos.stringNum) * 46;
                  const cy =
                    pos.fret === 0
                      ? 13
                      : FULL_NECK_TOP_Y + (pos.fret - 0.5) * FULL_NECK_FRET_HEIGHT;
                  const isPlucked = activePluckedNoteKey === `${pos.stringNum}-${pos.fret}`;

                  return (
                    <g
                      key={`prog-fn-v-borr-${pos.stringNum}-${pos.fret}`}
                      className="cursor-pointer active:scale-95 transition-all duration-150"
                      onClick={() => handlePluckNote(pos.stringNum, pos.fret, pos.note, pos.octave)}
                    >
                      <circle
                        cx={sx}
                        cy={cy}
                        r={10.5}
                        fill={isPlucked ? '#10B981' : pos.isRoot ? '#1C1917' : '#FFFBEB'}
                        stroke={isPlucked ? '#059669' : pos.isRoot ? '#1C1917' : '#D97706'}
                        strokeWidth="1.7"
                        strokeDasharray={isPlucked || pos.isRoot ? undefined : '3 1.5'}
                      />
                      <text
                        x={sx}
                        y={cy}
                        transform={`rotate(90 ${sx} ${cy})`}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="text-[9px] font-mono font-black pointer-events-none"
                        fill={isPlucked || pos.isRoot ? '#FAF9F5' : '#D97706'}
                      >
                        {pos.note}
                      </text>
                    </g>
                  );
                })}

                {fullPositions.map((pos) => {
                  const sx = 35 + (6 - pos.stringNum) * 46;
                  const cy =
                    pos.fret === 0
                      ? 13
                      : FULL_NECK_TOP_Y + (pos.fret - 0.5) * FULL_NECK_FRET_HEIGHT;
                  const posKey = `${pos.stringNum}-${pos.fret}`;
                  const isPlucked = activePluckedNoteKey === posKey;
                  const label = displayLabelMode === 'note' ? pos.note : pos.degree;
                  const appearance = getScaleDotAppearance(pos.note, isPlucked);

                  return (
                    <g
                      key={`prog-fn-v-note-${pos.stringNum}-${pos.fret}`}
                      className="cursor-pointer active:scale-95 transition-all duration-150"
                      style={{ opacity: appearance.opacity }}
                      onClick={() => handlePluckNote(pos.stringNum, pos.fret, pos.note, pos.octave)}
                    >
                      <circle
                        cx={sx}
                        cy={cy}
                        r={10.5}
                        fill={appearance.fill}
                        stroke={appearance.stroke}
                        strokeWidth={appearance.strokeWidth}
                      />
                      <text
                        x={sx}
                        y={cy}
                        transform={`rotate(90 ${sx} ${cy})`}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="text-[9px] font-mono font-black pointer-events-none"
                        fill={appearance.textColor}
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Right Controls Sidebar */}
            <div className="w-12 sm:w-14 h-full flex flex-col items-center justify-between py-2 border-l border-[#E5E4DE] shrink-0 bg-[#FFFFFF]">
              <div className="h-10 w-full flex items-center justify-center shrink-0">
                <button
                  type="button"
                  onClick={() => setIsFullscreenOpen(false)}
                  className="w-8 h-8 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] flex items-center justify-center text-[#1C1917] border border-[#E5E4DE] transition active:scale-95 cursor-pointer rotate-90 shadow-2xs"
                  title="Tutup Full Neck"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="h-28 w-full flex items-center justify-center shrink-0">
                <div className="rotate-90 whitespace-nowrap px-2.5 py-1 bg-[#D97706] text-[#FAF9F5] rounded-xl font-mono font-black text-[11px] shadow-xs">
                  {activeChordInfo
                    ? `B${activeBarNumber}: ${activeChordInfo.symbol}`
                    : `B${activeBarNumber}: Rest`}
                </div>
              </div>

              <div className="h-28 w-full flex items-center justify-center shrink-0">
                <div className="rotate-90 whitespace-nowrap px-2.5 py-1 bg-[#1C1917] text-[#FAF9F5] rounded-xl font-mono font-bold text-[10.5px] shadow-xs">
                  {displayRoot} {selectedScale.name}
                </div>
              </div>

              <div className="h-24 w-full flex items-center justify-center shrink-0">
                <div className="flex items-center bg-[#FAF9F5] border border-[#E5E4DE] p-0.5 rounded-xl text-[10px] font-mono font-bold rotate-90 shadow-2xs gap-0.5">
                  <button
                    type="button"
                    onClick={() => onDisplayLabelModeChange('note')}
                    className={`px-2 py-0.5 rounded-lg transition cursor-pointer ${
                      displayLabelMode === 'note'
                        ? 'bg-[#1C1917] text-[#FAF9F5]'
                        : 'text-[#78716C] hover:text-[#1C1917]'
                    }`}
                  >
                    Nada
                  </button>
                  <button
                    type="button"
                    onClick={() => onDisplayLabelModeChange('degree')}
                    className={`px-2 py-0.5 rounded-lg transition cursor-pointer ${
                      displayLabelMode === 'degree'
                        ? 'bg-[#1C1917] text-[#FAF9F5]'
                        : 'text-[#78716C] hover:text-[#1C1917]'
                    }`}
                  >
                    Rumus
                  </button>
                </div>
              </div>

              <div className="h-24 w-full flex items-center justify-center shrink-0">
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-2xs rotate-90 whitespace-nowrap ${
                    isPlaying
                      ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAF9F5]'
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
                      <span>Mainkan</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* B. DESKTOP HORIZONTAL FULL NECK (md+: Left-to-Right Upright) */}
          <div className="hidden md:flex w-full h-full flex-col justify-between p-4 lg:p-6 gap-3 lg:gap-4">
            {/* Desktop Top Bar */}
            <div className="flex items-center justify-between gap-4 px-4 py-2.5 bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl shadow-2xs shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-3 py-1 bg-[#1C1917] text-[#FAF9F5] rounded-xl font-mono font-black text-sm shadow-xs shrink-0 whitespace-nowrap">
                  {displayRoot} {selectedScale.name}
                </span>
                <span className="text-xs font-mono text-[#78716C] shrink-0">
                  {activeSectionName ? `${activeSectionName} · ` : ''}Bar {activeBarNumber}
                  {activeSlotLabel ? ` (${activeSlotLabel})` : ''}:
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-[#D97706] text-[#FAF9F5] font-mono font-black text-xs shadow-2xs shrink-0">
                  {activeChordInfo ? activeChordInfo.symbol : 'Istirahat'}
                </span>
                {nextChordSymbol && (
                  <span className="hidden lg:inline-flex items-center gap-1 text-xs font-mono text-[#78716C] pl-1">
                    <span>Next:</span>
                    <strong className="text-[#1C1917]">{nextChordSymbol}</strong>
                  </span>
                )}
                <span className="hidden xl:inline text-xs font-mono text-[#78716C] tabular-nums pl-1">
                  · {bpm} BPM
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center bg-[#FAF9F5] border border-[#E5E4DE] p-0.5 rounded-xl text-xs font-mono font-bold shadow-2xs">
                  <button
                    type="button"
                    onClick={() => onDisplayLabelModeChange('note')}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      displayLabelMode === 'note'
                        ? 'bg-[#1C1917] text-[#FAF9F5]'
                        : 'text-[#78716C] hover:text-[#1C1917]'
                    }`}
                  >
                    Nada
                  </button>
                  <button
                    type="button"
                    onClick={() => onDisplayLabelModeChange('degree')}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      displayLabelMode === 'degree'
                        ? 'bg-[#1C1917] text-[#FAF9F5]'
                        : 'text-[#78716C] hover:text-[#1C1917]'
                    }`}
                  >
                    Rumus
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onTogglePlay}
                  className={`px-4 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-2xs whitespace-nowrap ${
                    isPlaying
                      ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-[#FAF9F5]'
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
                      <span>Mainkan</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsFullscreenOpen(false)}
                  className="w-8 h-8 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] flex items-center justify-center text-[#1C1917] border border-[#E5E4DE] transition active:scale-95 cursor-pointer shadow-2xs"
                  title="Tutup Full Neck (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Desktop Center Horizontal Fretboard */}
            <div className="flex-1 min-h-0 flex items-center justify-center bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl p-3 lg:p-6 shadow-2xs overflow-hidden">
              {(() => {
                const H_TOP_Y = 44;
                const H_STR_SPACING = 34;
                const H_BOT_Y = H_TOP_Y + 5 * H_STR_SPACING;
                const H_NUT_X = 58;
                const H_NUT_W = 7;
                const H_NUT_RIGHT = H_NUT_X + H_NUT_W;
                const H_FRET_W = 63;
                const H_RIGHT_X = H_NUT_RIGHT + FULL_NECK_MAX_FRET * H_FRET_W;

                return (
                  <svg
                    viewBox="0 0 1160 258"
                    className="w-full h-full max-h-[70vh]"
                    preserveAspectRatio="xMidYMid meet"
                  >
                    <rect
                      x={H_NUT_X}
                      y={H_TOP_Y}
                      width={H_NUT_W}
                      height={H_BOT_Y - H_TOP_Y}
                      fill="#1C1917"
                      rx="2"
                    />

                    {[1, 2, 3, 4, 5, 6].map((strNum) => {
                      const sy = H_TOP_Y + (strNum - 1) * H_STR_SPACING;
                      const strokeW = strNum >= 5 ? 2.8 : strNum >= 3 ? 2.0 : 1.4;
                      const tuningLabel = ['E', 'B', 'G', 'D', 'A', 'E'][strNum - 1];

                      return (
                        <g key={`prog-fn-h-str-${strNum}`}>
                          <line
                            x1={H_NUT_RIGHT}
                            y1={sy}
                            x2={H_RIGHT_X}
                            y2={sy}
                            stroke="#78716C"
                            strokeWidth={strokeW}
                          />
                          <text
                            x="13"
                            y={sy}
                            textAnchor="middle"
                            dominantBaseline="central"
                            className="text-[12px] font-mono font-black fill-[#78716C]"
                          >
                            {tuningLabel}
                          </text>
                        </g>
                      );
                    })}

                    {Array.from({ length: FULL_NECK_MAX_FRET }).map((_, fIdx) => {
                      const fretNum = fIdx + 1;
                      const fx = H_NUT_RIGHT + fretNum * H_FRET_W;
                      const cx = H_NUT_RIGHT + (fretNum - 0.5) * H_FRET_W;
                      const isSingleMarker = [3, 5, 7, 9, 15, 17].includes(fretNum);
                      const isDoubleMarker = fretNum === 12;

                      return (
                        <g key={`prog-fn-h-fret-${fretNum}`}>
                          <line
                            x1={fx}
                            y1={H_TOP_Y}
                            x2={fx}
                            y2={H_BOT_Y}
                            stroke="#D6D3D1"
                            strokeWidth="1.6"
                          />
                          <text
                            x={cx}
                            y="242"
                            textAnchor="middle"
                            dominantBaseline="central"
                            className="text-[11.5px] font-mono font-black fill-[#78716C]"
                          >
                            {fretNum}
                          </text>
                          {isSingleMarker && (
                            <circle
                              cx={cx}
                              cy={(H_TOP_Y + H_BOT_Y) / 2}
                              r="5"
                              fill="#D6D3D1"
                              opacity="0.7"
                            />
                          )}
                          {isDoubleMarker && (
                            <>
                              <circle
                                cx={cx}
                                cy={H_TOP_Y + 1.5 * H_STR_SPACING}
                                r="5"
                                fill="#D6D3D1"
                                opacity="0.7"
                              />
                              <circle
                                cx={cx}
                                cy={H_TOP_Y + 3.5 * H_STR_SPACING}
                                r="5"
                                fill="#D6D3D1"
                                opacity="0.7"
                              />
                            </>
                          )}
                        </g>
                      );
                    })}

                    {fullBorrowedPositions.map((pos) => {
                      const sy = H_TOP_Y + (pos.stringNum - 1) * H_STR_SPACING;
                      const cx =
                        pos.fret === 0
                          ? 37
                          : H_NUT_RIGHT + (pos.fret - 0.5) * H_FRET_W;
                      const isPlucked = activePluckedNoteKey === `${pos.stringNum}-${pos.fret}`;

                      return (
                        <g
                          key={`prog-fn-h-borr-${pos.stringNum}-${pos.fret}`}
                          className="cursor-pointer active:scale-95 transition-all duration-150"
                          onClick={() => handlePluckNote(pos.stringNum, pos.fret, pos.note, pos.octave)}
                        >
                          <circle
                            cx={cx}
                            cy={sy}
                            r={12.5}
                            fill={isPlucked ? '#10B981' : pos.isRoot ? '#1C1917' : '#FFFBEB'}
                            stroke={isPlucked ? '#059669' : pos.isRoot ? '#1C1917' : '#D97706'}
                            strokeWidth="1.8"
                            strokeDasharray={isPlucked || pos.isRoot ? undefined : '3 2'}
                          />
                          <text
                            x={cx}
                            y={sy}
                            textAnchor="middle"
                            dominantBaseline="central"
                            className="text-[10.5px] font-mono font-black pointer-events-none"
                            fill={isPlucked || pos.isRoot ? '#FAF9F5' : '#D97706'}
                          >
                            {pos.note}
                          </text>
                        </g>
                      );
                    })}

                    {fullPositions.map((pos) => {
                      const sy = H_TOP_Y + (pos.stringNum - 1) * H_STR_SPACING;
                      const cx =
                        pos.fret === 0
                          ? 37
                          : H_NUT_RIGHT + (pos.fret - 0.5) * H_FRET_W;
                      const posKey = `${pos.stringNum}-${pos.fret}`;
                      const isPlucked = activePluckedNoteKey === posKey;
                      const label = displayLabelMode === 'note' ? pos.note : pos.degree;
                      const appearance = getScaleDotAppearance(pos.note, isPlucked);

                      return (
                        <g
                          key={`prog-fn-h-note-${pos.stringNum}-${pos.fret}`}
                          className="cursor-pointer active:scale-95 transition-all duration-150"
                          style={{ opacity: appearance.opacity }}
                          onClick={() => handlePluckNote(pos.stringNum, pos.fret, pos.note, pos.octave)}
                        >
                          <circle
                            cx={cx}
                            cy={sy}
                            r={12.5}
                            fill={appearance.fill}
                            stroke={appearance.stroke}
                            strokeWidth={appearance.strokeWidth}
                          />
                          <text
                            x={cx}
                            y={sy}
                            textAnchor="middle"
                            dominantBaseline="central"
                            className="text-[10.5px] font-mono font-black pointer-events-none"
                            fill={appearance.textColor}
                          >
                            {label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                );
              })()}
            </div>

            {/* Desktop Footer Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2.5 bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl shadow-2xs shrink-0 text-xs font-mono">
              <div className="flex items-center gap-4 text-[#78716C]">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#1C1917] inline-block shadow-2xs" />
                  <span className="font-extrabold text-[#1C1917]">
                    {activeChordInfo ? `Root Akor (${activeChordInfo.symbol})` : `Root (${displayRoot})`}
                  </span>
                </div>
                {activeChordInfo && (
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-[#D97706] inline-block shadow-2xs" />
                    <span className="font-extrabold text-[#D97706]">Triad Akor</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#FAF9F5] border border-[#D6D3D1] inline-block shadow-2xs" />
                  <span className="font-medium text-[#78716C]">Jalur Skala</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                {activeChordInfo && (
                  <div>
                    <span className="text-[#78716C]">Triad Aktif:</span>{' '}
                    <span className="font-black text-[#D97706]">
                      {activeChordInfo.notes.join(' - ')}
                    </span>
                  </div>
                )}
                <div>
                  <span className="text-[#78716C]">Skala:</span>{' '}
                  <span className="font-bold text-[#1C1917]">{scaleNotes.join(' - ')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
