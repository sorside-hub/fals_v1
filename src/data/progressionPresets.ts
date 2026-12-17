import { CHROMATIC_NOTES } from './constants';
import { getScaleNotes } from '../utils/scaleCalculations';
import { normalizeNoteName } from '../utils/musicCalculations';

export type TimeSignatureId = '4/4' | '3/4' | '6/8' | '2/4' | '5/4' | '7/8';

export interface TimeSignatureMeta {
  id: TimeSignatureId;
  label: string;
  beatsPerBar: number;
  beatUnit: 4 | 8;
  hint: string;
}

export const TIME_SIGNATURE_OPTIONS: TimeSignatureMeta[] = [
  { id: '4/4', label: '4/4', beatsPerBar: 4, beatUnit: 4, hint: 'Standar Pop / Rock' },
  { id: '3/4', label: '3/4', beatsPerBar: 3, beatUnit: 4, hint: 'Waltz / Balad' },
  { id: '6/8', label: '6/8', beatsPerBar: 6, beatUnit: 8, hint: 'Slow Rock / Akustik' },
  { id: '2/4', label: '2/4', beatsPerBar: 2, beatUnit: 4, hint: 'Cepat / Mars' },
  { id: '5/4', label: '5/4', beatsPerBar: 5, beatUnit: 4, hint: 'Ganjil / Progresif' },
  { id: '7/8', label: '7/8', beatsPerBar: 7, beatUnit: 8, hint: 'Ganjil / Eksperimental' },
];

export function getTimeSignatureMeta(id?: string): TimeSignatureMeta {
  return TIME_SIGNATURE_OPTIONS.find((t) => t.id === id) || TIME_SIGNATURE_OPTIONS[0];
}

export const SECTION_NAME_SUGGESTIONS = [
  'Intro',
  'Verse',
  'Pre-Chorus',
  'Chorus',
  'Bridge',
  'Solo',
  'Interlude',
  'Outro',
] as const;

export interface ProgressionBeatCell {
  action: 'chord' | 'sustain' | 'rest';
  chord?: string;
}

export interface ProgressionBar {
  id: string;
  isSubdivided?: boolean;
  cells: ProgressionBeatCell[];
}

export interface ProgressionSection {
  id: string;
  name: string;
  timeSignature: TimeSignatureId;
  repeat: number;
  bars: ProgressionBar[];
}

export interface SavedProgression {
  id: string;
  title: string;
  rootNote: string;
  scaleId: string;
  bpm: number;
  instrument: 'guitar';
  sections: ProgressionSection[];
  createdAt: number;
  updatedAt: number;
}

export interface PresetBeatPlacement {
  semitoneOffset: number;
  quality: string;
  roman: string;
  /** 0-indexed beat position (e.g. 0 = ketuk 1, 2 = ketuk 3, 3 = ketuk 4) */
  beat: number;
  /** true = masuk di setengah ketuk (&) sesudah beat tsb */
  half?: boolean;
}

export interface PresetBarTemplate {
  subdivided?: boolean;
  placements?: PresetBeatPlacement[];
  /** optional 0-indexed beat rest/mute */
  restAtBeat?: number;
  restHalf?: boolean;
}

export interface PresetSectionTemplate {
  name: string;
  timeSignature: TimeSignatureId;
  repeat: number;
  bars: PresetBarTemplate[];
}

export interface ProgressionPreset {
  id: string;
  title: string;
  category: 'Pop & Indie' | 'Galau & Ballad' | 'Jazz & Lo-Fi' | 'Rock & Blues' | 'Modal';
  recommendedScaleId: string;
  compatibleScaleIds: string[];
  defaultBpm: number;
  romanSummary: string;
  feeling: string;
  sections: PresetSectionTemplate[];
}

export interface DiatonicChordOption {
  symbol: string;
  roman: string;
  role: string;
  isExtension?: boolean;
}

// Flat-preferring keys for natural enharmonic chord names
const FLAT_PREFERRED_ROOTS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb']);
const FLAT_CHROMATIC = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const SHARP_CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function getTransposedChordSymbol(
  keyRoot: string,
  semitoneOffset: number,
  quality: string
): string {
  const normRoot = normalizeNoteName(keyRoot) || 'C';
  const rootIdx = CHROMATIC_NOTES.indexOf(normRoot);
  if (rootIdx === -1) return `C${quality}`;
  const targetIdx = (rootIdx + semitoneOffset + 12) % 12;
  const preferFlats = FLAT_PREFERRED_ROOTS.has(keyRoot.trim()) || keyRoot.includes('b');
  const noteName = preferFlats ? FLAT_CHROMATIC[targetIdx] : SHARP_CHROMATIC[targetIdx];
  return `${noteName}${quality}`;
}

export function createBar(
  timeSignature: TimeSignatureId = '4/4',
  initialChord?: string,
  isSubdivided: boolean = false
): ProgressionBar {
  const { beatsPerBar } = getTimeSignatureMeta(timeSignature);
  const totalCells = isSubdivided ? beatsPerBar * 2 : beatsPerBar;
  const cells: ProgressionBeatCell[] = Array.from({ length: totalCells }, (_, idx) => {
    if (idx === 0 && initialChord) {
      return { action: 'chord', chord: initialChord };
    }
    return { action: 'sustain' };
  });

  return {
    id: `bar-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    isSubdivided,
    cells,
  };
}

export function resizeBarCells(
  bar: ProgressionBar,
  targetTimeSignature: TimeSignatureId,
  targetSubdivided?: boolean
): ProgressionBar {
  const { beatsPerBar } = getTimeSignatureMeta(targetTimeSignature);
  const currentlySub = Boolean(bar.isSubdivided);
  const nextSub = targetSubdivided !== undefined ? targetSubdivided : currentlySub;
  const nextLen = nextSub ? beatsPerBar * 2 : beatsPerBar;

  // First normalize current cells onto a beat-slot map (if sub <-> normal changed)
  let workingCells: ProgressionBeatCell[] = [...bar.cells];
  if (currentlySub !== nextSub) {
    if (nextSub) {
      // Expand: each cell becomes [cell, sustain]
      const expanded: ProgressionBeatCell[] = [];
      for (const c of workingCells) {
        expanded.push({ ...c }, { action: 'sustain' });
      }
      workingCells = expanded;
    } else {
      // Collapse pairs: prefer main beat unless main is sustain & '&' has action
      const collapsed: ProgressionBeatCell[] = [];
      for (let i = 0; i < workingCells.length; i += 2) {
        const main = workingCells[i] || { action: 'sustain' as const };
        const half = workingCells[i + 1];
        if (main.action !== 'sustain') {
          collapsed.push({ ...main });
        } else if (half && half.action !== 'sustain') {
          collapsed.push({ ...half });
        } else {
          collapsed.push({ action: 'sustain' });
        }
      }
      workingCells = collapsed;
    }
  }

  // Pad or slice to target length
  const finalCells: ProgressionBeatCell[] = Array.from({ length: nextLen }, (_, idx) => {
    if (idx < workingCells.length && workingCells[idx]) {
      return { ...workingCells[idx] };
    }
    return { action: 'sustain' };
  });

  return {
    ...bar,
    isSubdivided: nextSub,
    cells: finalCells,
  };
}

export function buildPresetSections(
  preset: ProgressionPreset,
  keyRoot: string
): ProgressionSection[] {
  return preset.sections.map((secTpl, sIdx) => {
    const { beatsPerBar } = getTimeSignatureMeta(secTpl.timeSignature);
    const bars: ProgressionBar[] = secTpl.bars.map((barTpl, bIdx) => {
      const isSub = Boolean(barTpl.subdivided);
      const cellCount = isSub ? beatsPerBar * 2 : beatsPerBar;
      const cells: ProgressionBeatCell[] = Array.from({ length: cellCount }, () => ({
        action: 'sustain' as const,
      }));

      (barTpl.placements || []).forEach((pl) => {
        if (pl.beat < 0 || pl.beat >= beatsPerBar) return;
        const idx = isSub ? pl.beat * 2 + (pl.half ? 1 : 0) : pl.beat;
        if (idx >= 0 && idx < cells.length) {
          cells[idx] = {
            action: 'chord',
            chord: getTransposedChordSymbol(keyRoot, pl.semitoneOffset, pl.quality),
          };
        }
      });

      if (barTpl.restAtBeat !== undefined && barTpl.restAtBeat >= 0 && barTpl.restAtBeat < beatsPerBar) {
        const rIdx = isSub
          ? barTpl.restAtBeat * 2 + (barTpl.restHalf ? 1 : 0)
          : barTpl.restAtBeat;
        if (rIdx >= 0 && rIdx < cells.length) {
          cells[rIdx] = { action: 'rest' };
        }
      }

      return {
        id: `pbar-${sIdx}-${bIdx}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        isSubdivided: isSub,
        cells,
      };
    });

    return {
      id: `psec-${sIdx}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: secTpl.name,
      timeSignature: secTpl.timeSignature,
      repeat: secTpl.repeat || 1,
      bars,
    };
  });
}

export function getPresetMainChordsSummary(
  preset: ProgressionPreset,
  keyRoot: string
): string {
  const seen: string[] = [];
  for (const sec of preset.sections) {
    for (const bar of sec.bars) {
      for (const pl of bar.placements || []) {
        const sym = getTransposedChordSymbol(keyRoot, pl.semitoneOffset, pl.quality);
        if (!seen.includes(sym)) seen.push(sym);
        if (seen.length >= 6) break;
      }
      if (seen.length >= 6) break;
    }
    if (seen.length >= 6) break;
  }
  return seen.join(' · ');
}

export function getSectionChordsLine(section: ProgressionSection): string {
  return section.bars
    .map((bar) => {
      const chords = bar.cells
        .filter((c) => c.action === 'chord' && c.chord)
        .map((c) => c.chord);
      if (chords.length > 0) return chords.join(' ');
      const hasRest = bar.cells.every((c) => c.action === 'rest');
      return hasRest ? '×' : '—';
    })
    .join(' | ');
}

/**
 * Normalizes stored `bars` JSON column (could be v2 `{ format: 'v2', sections }`,
 * direct `ProgressionSection[]`, or legacy v1 `ProgressionBar[]` with `slots`)
 */
export function normalizeStoredSections(rawPayload: unknown): ProgressionSection[] {
  if (!rawPayload) {
    return [
      {
        id: 'sec-default-1',
        name: 'Verse',
        timeSignature: '4/4',
        repeat: 1,
        bars: [createBar('4/4', 'C'), createBar('4/4', 'G'), createBar('4/4', 'Am'), createBar('4/4', 'F')],
      },
    ];
  }

  // Case 1: Wrapped v2 payload `{ format: 'v2', sections: [...] }`
  if (
    typeof rawPayload === 'object' &&
    !Array.isArray(rawPayload) &&
    Array.isArray((rawPayload as any).sections)
  ) {
    return normalizeStoredSections((rawPayload as any).sections);
  }

  if (Array.isArray(rawPayload) && rawPayload.length > 0) {
    const first = rawPayload[0] as any;
    // Case 2: Already ProgressionSection[]
    if (first && Array.isArray(first.bars)) {
      return rawPayload.map((sec: any, sIdx: number) => {
        const ts: TimeSignatureId = TIME_SIGNATURE_OPTIONS.some((t) => t.id === sec.timeSignature)
          ? sec.timeSignature
          : '4/4';
        const { beatsPerBar } = getTimeSignatureMeta(ts);
        return {
          id: sec.id || `sec-mig-${sIdx}`,
          name: sec.name || `Bagian ${sIdx + 1}`,
          timeSignature: ts,
          repeat: Math.max(1, Number(sec.repeat) || 1),
          bars: (sec.bars || []).map((b: any, bIdx: number) => {
            if (Array.isArray(b.cells) && b.cells.length > 0) {
              return resizeBarCells(
                {
                  id: b.id || `bar-mig-${sIdx}-${bIdx}`,
                  isSubdivided: Boolean(b.isSubdivided),
                  cells: b.cells,
                },
                ts,
                Boolean(b.isSubdivided)
              );
            }
            return createBar(ts);
          }),
        };
      });
    }

    // Case 3: Legacy v1 bar[] with `slots`
    const legacyBars: ProgressionBar[] = rawPayload.map((b: any, bIdx: number) => {
      const cells: ProgressionBeatCell[] = [
        { action: 'sustain' },
        { action: 'sustain' },
        { action: 'sustain' },
        { action: 'sustain' },
      ];
      if (Array.isArray(b?.slots)) {
        if (b.slots[0]?.chord) {
          cells[0] = { action: 'chord', chord: b.slots[0].chord };
        }
        if (b.slots.length === 2 && b.slots[1]?.chord) {
          cells[2] = { action: 'chord', chord: b.slots[1].chord };
        }
      }
      return {
        id: b?.id || `legacy-bar-${bIdx}`,
        isSubdivided: false,
        cells,
      };
    });

    return [
      {
        id: 'sec-legacy-main',
        name: 'Utama',
        timeSignature: '4/4',
        repeat: 1,
        bars: legacyBars,
      },
    ];
  }

  return [
    {
      id: 'sec-default-1',
      name: 'Verse',
      timeSignature: '4/4',
      repeat: 1,
      bars: [createBar('4/4', 'C'), createBar('4/4', 'G'), createBar('4/4', 'Am'), createBar('4/4', 'F')],
    },
  ];
}

export interface FlattenedBeatStep {
  sectionIndex: number;
  sectionId: string;
  sectionName: string;
  repeatIteration: number;
  totalRepeats: number;
  barIndex: number;
  barId: string;
  timeSignature: TimeSignatureId;
  beatsPerBar: number;
  isSubdivided: boolean;
  cellIndex: number;
  beatNumber: number; // 0-based beat index (0..beatsPerBar-1)
  isHalfBeat: boolean;
  cell: ProgressionBeatCell;
  activeChordSymbol: string;
  triggerChord: boolean;
  triggerRest: boolean;
  durationMs: number;
}

/**
 * Flattens either all sections (Full Song Intro -> Outro) or a single section
 * into exact playable beat/half-beat steps with resolved sustaining chord symbols.
 */
export function buildPlaybackSteps(
  sections: ProgressionSection[],
  scope: 'full' | 'section',
  activeSectionIndex: number,
  bpm: number
): FlattenedBeatStep[] {
  const safeBpm = Math.max(40, Math.min(220, bpm || 80));
  const beatMs = (60 / safeBpm) * 1000;

  const targetSections =
    scope === 'section'
      ? sections[activeSectionIndex]
        ? [{ sec: sections[activeSectionIndex], origIdx: activeSectionIndex }]
        : []
      : sections.map((sec, origIdx) => ({ sec, origIdx }));

  const steps: FlattenedBeatStep[] = [];
  let carryingChord = '';

  for (const { sec, origIdx } of targetSections) {
    const { beatsPerBar } = getTimeSignatureMeta(sec.timeSignature);
    const repeats = scope === 'section' ? 1 : Math.max(1, sec.repeat || 1);

    for (let rep = 1; rep <= repeats; rep++) {
      sec.bars.forEach((bar, bIdx) => {
        const isSub = Boolean(bar.isSubdivided);
        const normalizedBar = resizeBarCells(bar, sec.timeSignature, isSub);
        const stepDuration = Math.round(isSub ? beatMs / 2 : beatMs);

        normalizedBar.cells.forEach((cell, cIdx) => {
          const beatNumber = isSub ? Math.floor(cIdx / 2) : cIdx;
          const isHalfBeat = isSub ? cIdx % 2 === 1 : false;

          let triggerChord = false;
          let triggerRest = false;

          if (cell.action === 'chord' && cell.chord) {
            carryingChord = cell.chord;
            triggerChord = true;
          } else if (cell.action === 'rest') {
            carryingChord = '';
            triggerRest = true;
          }

          steps.push({
            sectionIndex: origIdx,
            sectionId: sec.id,
            sectionName: sec.name,
            repeatIteration: rep,
            totalRepeats: repeats,
            barIndex: bIdx,
            barId: bar.id,
            timeSignature: sec.timeSignature,
            beatsPerBar,
            isSubdivided: isSub,
            cellIndex: cIdx,
            beatNumber,
            isHalfBeat,
            cell,
            activeChordSymbol: carryingChord,
            triggerChord,
            triggerRest,
            durationMs: stepDuration,
          });
        });
      });
    }
  }

  return steps;
}

export function resolveChordAtPosition(
  sections: ProgressionSection[],
  sectionIndex: number,
  barIndex: number,
  cellIndex: number
): string {
  const flat = buildPlaybackSteps(sections, 'full', sectionIndex, 80);
  const found = flat.find(
    (st) =>
      st.sectionIndex === sectionIndex &&
      st.barIndex === barIndex &&
      st.cellIndex === cellIndex
  );
  if (found) return found.activeChordSymbol;

  const sec = sections[sectionIndex];
  if (!sec) return '';
  let last = '';
  for (let b = 0; b <= barIndex; b++) {
    const bar = sec.bars[b];
    if (!bar) continue;
    const limit = b === barIndex ? cellIndex : bar.cells.length - 1;
    for (let c = 0; c <= limit; c++) {
      const cell = bar.cells[c];
      if (!cell) continue;
      if (cell.action === 'chord' && cell.chord) last = cell.chord;
      else if (cell.action === 'rest') last = '';
    }
  }
  return last;
}

export function getNextChordAfterStep(
  steps: FlattenedBeatStep[],
  currentStepIdx: number
): string {
  if (steps.length === 0) return '';
  for (let offset = 1; offset <= steps.length; offset++) {
    const idx = (currentStepIdx + offset) % steps.length;
    const st = steps[idx];
    if (st.triggerChord && st.cell.chord) {
      return st.cell.chord;
    }
  }
  return '';
}

export function getPresetsForScale(scaleId: string): ProgressionPreset[] {
  const matched = PROGRESSION_PRESETS.filter((p) =>
    p.compatibleScaleIds.includes(scaleId)
  );
  return matched.length > 0
    ? matched
    : PROGRESSION_PRESETS.filter((p) => p.compatibleScaleIds.includes('diatonic-major'));
}

export function getDiatonicChordPalette(
  rootNote: string,
  scaleId: string
): DiatonicChordOption[] {
  const isMinorFamily = [
    'diatonic-minor',
    'pentatonic-minor',
    'blues',
    'harmonic-minor',
    'melodic-minor',
    'dorian',
    'phrygian',
    'locrian',
  ].includes(scaleId);

  let baseIntervals = [0, 2, 4, 5, 7, 9, 11];
  let qualities: string[] = ['', 'm', 'm', '', '', 'm', 'dim'];
  let romans: string[] = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
  let roles: string[] = ['Tonik', 'Supertonik', 'Median', 'Subdominan', 'Dominan', 'Relatif', 'Leading'];

  if (scaleId === 'harmonic-minor') {
    baseIntervals = [0, 2, 3, 5, 7, 8, 11];
    qualities = ['m', 'dim', 'aug', 'm', '', '', 'dim'];
    romans = ['i', 'ii°', 'III+', 'iv', 'V', 'VI', 'vii°'];
    roles = ['Tonik', 'Supertonik', 'Median Aug', 'Subdominan', 'Dominan V', 'Submedian', 'Leading'];
  } else if (scaleId === 'melodic-minor') {
    baseIntervals = [0, 2, 3, 5, 7, 9, 11];
    qualities = ['m', 'm', 'aug', '', '', 'dim', 'dim'];
    romans = ['i', 'ii', 'III+', 'IV', 'V', 'vi°', 'vii°'];
    roles = ['Tonik', 'Supertonik', 'Median Aug', 'Subdominan', 'Dominan', 'Submedian', 'Leading'];
  } else if (scaleId === 'dorian') {
    baseIntervals = [0, 2, 3, 5, 7, 9, 10];
    qualities = ['m', 'm', '', '', 'm', 'dim', ''];
    romans = ['i', 'ii', 'III', 'IV', 'v', 'vi°', 'VII'];
    roles = ['Tonik Dorian', 'Supertonik', 'Relatif III', 'Khas IV', 'Dominan v', 'Half-Dim', 'Subtonik'];
  } else if (scaleId === 'mixolydian') {
    baseIntervals = [0, 2, 4, 5, 7, 9, 10];
    qualities = ['', 'm', 'dim', '', 'm', 'm', ''];
    romans = ['I', 'ii', 'iii°', 'IV', 'v', 'vi', 'bVII'];
    roles = ['Tonik Mixo', 'Supertonik', 'Leading', 'Subdominan', 'Minor v', 'Relatif', 'Khas bVII'];
  } else if (scaleId === 'phrygian') {
    baseIntervals = [0, 1, 3, 5, 7, 8, 10];
    qualities = ['m', '', '', 'm', 'dim', '', 'm'];
    romans = ['i', 'bII', 'III', 'iv', 'v°', 'bVI', 'bvii'];
    roles = ['Tonik Phryg', 'Khas bII', 'Relatif III', 'Subdominan', 'Tritone', 'Submedian', 'Subtonik'];
  } else if (scaleId === 'lydian') {
    baseIntervals = [0, 2, 4, 6, 7, 9, 11];
    qualities = ['', '', 'm', 'dim', '', 'm', 'm'];
    romans = ['I', 'II', 'iii', '#iv°', 'V', 'vi', 'vii'];
    roles = ['Tonik Lydian', 'Khas II', 'Median', 'Tritone #4', 'Dominan', 'Relatif', 'Leading'];
  } else if (scaleId === 'locrian') {
    baseIntervals = [0, 1, 3, 5, 6, 8, 10];
    qualities = ['dim', '', 'm', 'm', '', '', 'm'];
    romans = ['i°', 'bII', 'biii', 'iv', 'bV', 'bVI', 'bvii'];
    roles = ['Tonik Loc', 'Subtonik bII', 'Median', 'Subdominan', 'Khas bV', 'Submedian', 'Subtonik'];
  } else if (isMinorFamily) {
    baseIntervals = [0, 2, 3, 5, 7, 8, 10];
    qualities = ['m', 'dim', '', 'm', 'm', '', ''];
    romans = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'];
    roles = ['Tonik Minor', 'Supertonik', 'Relatif III', 'Subdominan', 'Dominan m', 'Submedian', 'Subtonik'];
  }

  const notes = getScaleNotes(rootNote, baseIntervals);
  const diatonics: DiatonicChordOption[] = notes.map((note, idx) => ({
    symbol: `${note}${qualities[idx]}`,
    roman: romans[idx],
    role: roles[idx],
  }));

  let extensions: DiatonicChordOption[] = [];
  if (scaleId === 'blues') {
    extensions = [
      { symbol: `${notes[0]}7`, roman: 'I7', role: 'Blues Tonik', isExtension: true },
      { symbol: `${notes[3]}7`, roman: 'IV7', role: 'Blues Sub', isExtension: true },
      { symbol: `${notes[4]}7`, roman: 'V7', role: 'Blues Dom', isExtension: true },
      { symbol: `${notes[0]}m7`, roman: 'i7', role: 'Minor Blues', isExtension: true },
      { symbol: `${notes[3]}m7`, roman: 'iv7', role: 'Minor Sub', isExtension: true },
      { symbol: `${notes[2]}maj7`, roman: 'bIIImaj7', role: 'Mewah bIII', isExtension: true },
      { symbol: `${notes[6]}7`, roman: 'bVII7', role: 'Subtonik 7', isExtension: true },
    ];
  } else if (scaleId === 'harmonic-minor') {
    extensions = [
      { symbol: `${notes[0]}mmaj7`, roman: 'i(maj7)', role: 'Tonik Min/Maj7', isExtension: true },
      { symbol: `${notes[1]}m7b5`, roman: 'iiø', role: 'Half-Dim ii', isExtension: true },
      { symbol: `${notes[3]}m7`, roman: 'iv7', role: 'Subdominan', isExtension: true },
      { symbol: `${notes[4]}7`, roman: 'V7', role: 'Dominan V7', isExtension: true },
      { symbol: `${notes[5]}maj7`, roman: 'VImaj7', role: 'Mewah VI', isExtension: true },
      { symbol: `${notes[6]}dim7`, roman: 'vii°7', role: 'Dim 7th', isExtension: true },
      { symbol: `${notes[0]}m7`, roman: 'i7', role: 'Minor 7', isExtension: true },
    ];
  } else if (scaleId === 'melodic-minor') {
    extensions = [
      { symbol: `${notes[0]}mmaj7`, roman: 'i(maj7)', role: 'Jazz Minor', isExtension: true },
      { symbol: `${notes[1]}m7`, roman: 'ii7', role: 'Supertonik', isExtension: true },
      { symbol: `${notes[3]}7`, roman: 'IV7', role: 'Lydian Dom IV7', isExtension: true },
      { symbol: `${notes[4]}7`, roman: 'V7', role: 'Dominan V7', isExtension: true },
      { symbol: `${notes[5]}m7b5`, roman: 'viø', role: 'Half-Dim vi', isExtension: true },
      { symbol: `${notes[6]}m7b5`, roman: 'viiø', role: 'Altered viiø', isExtension: true },
      { symbol: `${notes[0]}m7`, roman: 'i7', role: 'Minor 7', isExtension: true },
    ];
  } else if (scaleId === 'dorian') {
    extensions = [
      { symbol: `${notes[0]}m7`, roman: 'i7', role: 'Tonik Dorian', isExtension: true },
      { symbol: `${notes[1]}m7`, roman: 'ii7', role: 'Supertonik', isExtension: true },
      { symbol: `${notes[2]}maj7`, roman: 'IIImaj7', role: 'Mewah III', isExtension: true },
      { symbol: `${notes[3]}7`, roman: 'IV7', role: 'Khas IV7', isExtension: true },
      { symbol: `${notes[4]}m7`, roman: 'v7', role: 'Dominan m7', isExtension: true },
      { symbol: `${notes[5]}m7b5`, roman: 'viø', role: 'Half-Dim vi', isExtension: true },
      { symbol: `${notes[6]}maj7`, roman: 'VIImaj7', role: 'Subtonik maj7', isExtension: true },
    ];
  } else if (scaleId === 'mixolydian') {
    extensions = [
      { symbol: `${notes[0]}7`, roman: 'I7', role: 'Khas Dom I7', isExtension: true },
      { symbol: `${notes[1]}m7`, roman: 'ii7', role: 'Supertonik', isExtension: true },
      { symbol: `${notes[2]}m7b5`, roman: 'iiiø', role: 'Half-Dim iii', isExtension: true },
      { symbol: `${notes[3]}maj7`, roman: 'IVmaj7', role: 'Subdominan', isExtension: true },
      { symbol: `${notes[4]}m7`, roman: 'v7', role: 'Minor v7', isExtension: true },
      { symbol: `${notes[5]}m7`, roman: 'vi7', role: 'Relatif vi7', isExtension: true },
      { symbol: `${notes[6]}maj7`, roman: 'bVIImaj7', role: 'Khas bVII', isExtension: true },
    ];
  } else if (scaleId === 'phrygian') {
    extensions = [
      { symbol: `${notes[0]}m7`, roman: 'i7', role: 'Tonik Phryg', isExtension: true },
      { symbol: `${notes[1]}maj7`, roman: 'bIImaj7', role: 'Khas bII', isExtension: true },
      { symbol: `${notes[2]}7`, roman: 'III7', role: 'Dominan III7', isExtension: true },
      { symbol: `${notes[3]}m7`, roman: 'iv7', role: 'Subdominan', isExtension: true },
      { symbol: `${notes[4]}m7b5`, roman: 'vø', role: 'Half-Dim v', isExtension: true },
      { symbol: `${notes[5]}maj7`, roman: 'bVImaj7', role: 'Submedian', isExtension: true },
      { symbol: `${notes[6]}m7`, roman: 'bvii7', role: 'Subtonik m7', isExtension: true },
    ];
  } else if (scaleId === 'lydian') {
    extensions = [
      { symbol: `${notes[0]}maj7`, roman: 'Imaj7', role: 'Tonik Lydian', isExtension: true },
      { symbol: `${notes[1]}7`, roman: 'II7', role: 'Khas II7', isExtension: true },
      { symbol: `${notes[2]}m7`, roman: 'iii7', role: 'Median iii7', isExtension: true },
      { symbol: `${notes[3]}m7b5`, roman: '#ivø', role: 'Tritone #ivø', isExtension: true },
      { symbol: `${notes[4]}maj7`, roman: 'Vmaj7', role: 'Dominan maj7', isExtension: true },
      { symbol: `${notes[5]}m7`, roman: 'vi7', role: 'Relatif vi7', isExtension: true },
      { symbol: `${notes[6]}m7`, roman: 'vii7', role: 'Leading vii7', isExtension: true },
    ];
  } else if (scaleId === 'locrian') {
    extensions = [
      { symbol: `${notes[0]}m7b5`, roman: 'iø', role: 'Tonik Half-Dim', isExtension: true },
      { symbol: `${notes[1]}maj7`, roman: 'bIImaj7', role: 'Subtonik bII', isExtension: true },
      { symbol: `${notes[2]}m7`, roman: 'biii7', role: 'Median m7', isExtension: true },
      { symbol: `${notes[3]}m7`, roman: 'iv7', role: 'Subdominan', isExtension: true },
      { symbol: `${notes[4]}maj7`, roman: 'bVmaj7', role: 'Khas bV', isExtension: true },
      { symbol: `${notes[5]}7`, roman: 'bVI7', role: 'Submedian 7', isExtension: true },
      { symbol: `${notes[6]}m7`, roman: 'bvii7', role: 'Subtonik m7', isExtension: true },
    ];
  } else if (isMinorFamily) {
    extensions = [
      { symbol: `${notes[0]}m7`, roman: 'i7', role: 'Tonik m7', isExtension: true },
      { symbol: `${notes[1]}m7b5`, roman: 'iiø', role: 'Half-Dim ii', isExtension: true },
      { symbol: `${notes[2]}maj7`, roman: 'IIImaj7', role: 'Mewah III', isExtension: true },
      { symbol: `${notes[3]}m7`, roman: 'iv7', role: 'Subdominan m7', isExtension: true },
      { symbol: `${notes[4]}m7`, roman: 'v7', role: 'Minor v7', isExtension: true },
      { symbol: `${notes[5]}maj7`, roman: 'VImaj7', role: 'Mewah VI', isExtension: true },
      { symbol: `${notes[6]}7`, roman: 'VII7', role: 'Subtonik VII7', isExtension: true },
      { symbol: `${notes[4]}7`, roman: 'V7', role: 'Dom Harmonik', isExtension: true },
    ];
  } else {
    extensions = [
      { symbol: `${notes[0]}maj7`, roman: 'Imaj7', role: 'Jazzy I', isExtension: true },
      { symbol: `${notes[1]}m7`, roman: 'ii7', role: 'Jazzy ii', isExtension: true },
      { symbol: `${notes[2]}m7`, roman: 'iii7', role: 'Halus iii7', isExtension: true },
      { symbol: `${notes[3]}maj7`, roman: 'IVmaj7', role: 'Indie IV', isExtension: true },
      { symbol: `${notes[4]}7`, roman: 'V7', role: 'Tegang V7', isExtension: true },
      { symbol: `${notes[5]}m7`, roman: 'vi7', role: 'Chill vi7', isExtension: true },
      { symbol: `${notes[6]}m7b5`, roman: 'viiø', role: 'Half-Dim vii', isExtension: true },
    ];
  }

  return [...diatonics, ...extensions];
}

// Shortcut helpers for building song preset bars cleanly
const bar1 = (semitoneOffset: number, quality: string, roman: string): PresetBarTemplate => ({
  placements: [{ semitoneOffset, quality, roman, beat: 0 }],
});

const barSplit = (
  a: [number, string, string],
  b: [number, string, string],
  beatB: number = 2
): PresetBarTemplate => ({
  placements: [
    { semitoneOffset: a[0], quality: a[1], roman: a[2], beat: 0 },
    { semitoneOffset: b[0], quality: b[1], roman: b[2], beat: beatB },
  ],
});

export const PROGRESSION_PRESETS: ProgressionPreset[] = [
  // === MAYOR (IONIAN) & PENTATONIK MAYOR ===
  {
    id: 'pop-song-full',
    title: 'Pop Anthem Utuh (Intro–Outro)',
    category: 'Pop & Indie',
    recommendedScaleId: 'diatonic-major',
    compatibleScaleIds: ['diatonic-major', 'pentatonic-major'],
    defaultBpm: 92,
    romanSummary: 'Intro · Verse · Chorus · Outro',
    feeling: 'Struktur lagu pop lengkap: verse hangat, push ketuk 4 sebelum Chorus, lalu outro tenang.',
    sections: [
      {
        name: 'Intro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, '', 'I'), bar1(5, '', 'IV')],
      },
      {
        name: 'Verse',
        timeSignature: '4/4',
        repeat: 1,
        bars: [
          bar1(0, '', 'I'),
          bar1(9, 'm', 'vi'),
          bar1(5, '', 'IV'),
          { placements: [{ semitoneOffset: 7, quality: '', roman: 'V', beat: 0 }], restAtBeat: 3 },
        ],
      },
      {
        name: 'Chorus',
        timeSignature: '4/4',
        repeat: 1,
        bars: [
          bar1(0, '', 'I'),
          bar1(7, '', 'V'),
          bar1(9, 'm', 'vi'),
          barSplit([5, '', 'IV'], [7, '', 'V'], 3),
        ],
      },
      {
        name: 'Outro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(5, 'maj7', 'IVmaj7'), bar1(0, '', 'I')],
      },
    ],
  },
  {
    id: 'indie-emosional-song',
    title: 'Indie / Senja (Verse–Chorus–Bridge)',
    category: 'Galau & Ballad',
    recommendedScaleId: 'diatonic-major',
    compatibleScaleIds: ['diatonic-major', 'pentatonic-major'],
    defaultBpm: 78,
    romanSummary: 'Intro · Verse · Pre · Chorus',
    feeling: 'Mulai dari minor relatif, naik lewat Pre-Chorus dengan syncopation ½ ketuk di akhir bar.',
    sections: [
      {
        name: 'Intro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(9, 'm7', 'vi7'), bar1(5, 'maj7', 'IVmaj7')],
      },
      {
        name: 'Verse',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(9, 'm', 'vi'), bar1(5, '', 'IV'), bar1(0, '', 'I'), bar1(7, '', 'V')],
      },
      {
        name: 'Pre-Chorus',
        timeSignature: '4/4',
        repeat: 1,
        bars: [
          bar1(2, 'm7', 'ii7'),
          {
            subdivided: true,
            placements: [
              { semitoneOffset: 5, quality: '', roman: 'IV', beat: 0 },
              { semitoneOffset: 7, quality: '', roman: 'V', beat: 3, half: true },
            ],
          },
        ],
      },
      {
        name: 'Chorus',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, '', 'I'), bar1(7, '', 'V'), bar1(9, 'm', 'vi'), bar1(5, '', 'IV')],
      },
    ],
  },
  {
    id: 'ballad-waltz-34',
    title: 'Ballad Klasik 3/4 (Waltz–4/4)',
    category: 'Galau & Ballad',
    recommendedScaleId: 'diatonic-major',
    compatibleScaleIds: ['diatonic-major', 'pentatonic-major'],
    defaultBpm: 74,
    romanSummary: 'Verse 3/4 · Chorus 3/4 · Outro',
    feeling: 'Nuansa waltz 3 ketuk romantis penuh vibrato, lembut untuk balad akustik.',
    sections: [
      {
        name: 'Intro',
        timeSignature: '3/4',
        repeat: 1,
        bars: [bar1(0, '', 'I'), bar1(5, '', 'IV')],
      },
      {
        name: 'Verse',
        timeSignature: '3/4',
        repeat: 1,
        bars: [bar1(0, '', 'I'), bar1(9, 'm', 'vi'), bar1(5, '', 'IV'), bar1(7, '', 'V')],
      },
      {
        name: 'Chorus',
        timeSignature: '3/4',
        repeat: 1,
        bars: [bar1(5, '', 'IV'), bar1(7, '', 'V'), bar1(4, 'm', 'iii'), bar1(9, 'm', 'vi')],
      },
      {
        name: 'Outro',
        timeSignature: '3/4',
        repeat: 1,
        bars: [bar1(2, 'm', 'ii'), bar1(7, '7', 'V7'), bar1(0, '', 'I')],
      },
    ],
  },
  {
    id: 'jazz-lofi-song',
    title: 'City Pop / Lo-Fi II-V-I',
    category: 'Jazz & Lo-Fi',
    recommendedScaleId: 'diatonic-major',
    compatibleScaleIds: ['diatonic-major'],
    defaultBpm: 84,
    romanSummary: 'Intro · A (II-V-I) · B (Bridge)',
    feeling: 'Groove jazz lembut dengan warna maj7/m7, cocok untuk jamming arpeggio nada ke-3 & ke-7.',
    sections: [
      {
        name: 'Intro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(5, 'maj7', 'IVmaj7'), bar1(7, '7', 'V7')],
      },
      {
        name: 'Verse',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(2, 'm7', 'ii7'), bar1(7, '7', 'V7'), bar1(0, 'maj7', 'Imaj7'), bar1(9, 'm7', 'vi7')],
      },
      {
        name: 'Chorus',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(5, 'maj7', 'IVmaj7'), bar1(7, '7', 'V7'), bar1(4, 'm7', 'iii7'), bar1(9, 'm7', 'vi7')],
      },
      {
        name: 'Outro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [barSplit([2, 'm7', 'ii7'], [7, '7', 'V7'], 2), bar1(0, 'maj7', 'Imaj7')],
      },
    ],
  },

  // === MINOR (AEOLIAN) & PENTATONIK MINOR ===
  {
    id: 'minor-pop-full',
    title: 'Minor Melankolis Utuh (6/8 & 4/4)',
    category: 'Galau & Ballad',
    recommendedScaleId: 'diatonic-minor',
    compatibleScaleIds: ['diatonic-minor', 'pentatonic-minor'],
    defaultBpm: 82,
    romanSummary: 'Intro · Verse · Chorus · Outro',
    feeling: 'Verse melankolis 4/4 lalu masuk Chorus yang dalam dan megah.',
    sections: [
      {
        name: 'Intro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, 'm', 'i'), bar1(8, '', 'VI')],
      },
      {
        name: 'Verse',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, 'm', 'i'), bar1(8, '', 'VI'), bar1(3, '', 'III'), bar1(10, '', 'VII')],
      },
      {
        name: 'Chorus',
        timeSignature: '4/4',
        repeat: 1,
        bars: [
          bar1(5, 'm', 'iv'),
          bar1(10, '', 'VII'),
          bar1(3, '', 'III'),
          barSplit([7, '', 'V'], [0, 'm', 'i'], 2),
        ],
      },
      {
        name: 'Outro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(8, 'maj7', 'VImaj7'), bar1(0, 'm', 'i')],
      },
    ],
  },
  {
    id: 'minor-rock-68',
    title: 'Slow Rock Minor 6/8',
    category: 'Rock & Blues',
    recommendedScaleId: 'pentatonic-minor',
    compatibleScaleIds: ['pentatonic-minor', 'diatonic-minor', 'harmonic-minor'],
    defaultBpm: 108,
    romanSummary: 'Intro 6/8 · Verse · Solo',
    feeling: 'Ayunan 6/8 khas lagu rock balad emosional ala 90an, pas banget buat solo Pentatonik Minor.',
    sections: [
      {
        name: 'Intro',
        timeSignature: '6/8',
        repeat: 1,
        bars: [bar1(0, 'm', 'i'), bar1(10, '', 'bVII')],
      },
      {
        name: 'Verse',
        timeSignature: '6/8',
        repeat: 1,
        bars: [bar1(0, 'm', 'i'), bar1(10, '', 'bVII'), bar1(8, '', 'bVI'), bar1(7, '', 'V')],
      },
      {
        name: 'Solo',
        timeSignature: '6/8',
        repeat: 1,
        bars: [bar1(5, 'm', 'iv'), bar1(0, 'm', 'i'), bar1(8, '', 'bVI'), bar1(7, '7', 'V7')],
      },
    ],
  },

  // === BLUES ===
  {
    id: 'blues-full-session',
    title: 'Blues Session (Intro–Head–Turnaround)',
    category: 'Rock & Blues',
    recommendedScaleId: 'blues',
    compatibleScaleIds: ['blues', 'pentatonic-minor'],
    defaultBpm: 90,
    romanSummary: 'Intro · 8-Bar Blues · Outro',
    feeling: 'Struktur blues lengkap siap jamming pentatonik + Blue Note dengan turnaround V7-IV7.',
    sections: [
      {
        name: 'Intro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(7, '7', 'V7'), { placements: [{ semitoneOffset: 5, quality: '7', roman: 'IV7', beat: 0 }], restAtBeat: 3 }],
      },
      {
        name: 'Verse',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, '7', 'I7'), bar1(5, '7', 'IV7'), bar1(0, '7', 'I7'), bar1(0, '7', 'I7')],
      },
      {
        name: 'Solo',
        timeSignature: '4/4',
        repeat: 1,
        bars: [
          bar1(5, '7', 'IV7'),
          bar1(5, '7', 'IV7'),
          bar1(0, '7', 'I7'),
          barSplit([7, '7', 'V7'], [5, '7', 'IV7'], 2),
        ],
      },
      {
        name: 'Outro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(7, '7', 'V7'), bar1(0, '7', 'I7')],
      },
    ],
  },

  // === MODAL ===
  {
    id: 'dorian-funk-full',
    title: 'Dorian Funk Jam (Verse–Bridge)',
    category: 'Modal',
    recommendedScaleId: 'dorian',
    compatibleScaleIds: ['dorian'],
    defaultBpm: 96,
    romanSummary: 'Groove i7–IV7 · Bridge',
    feeling: 'Groove hangat ala Santana/R&B dengan perpindahan akor di ketuk 4.',
    sections: [
      {
        name: 'Intro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, 'm7', 'i7'), bar1(5, '7', 'IV7')],
      },
      {
        name: 'Verse',
        timeSignature: '4/4',
        repeat: 1,
        bars: [
          bar1(0, 'm7', 'i7'),
          barSplit([5, '7', 'IV7'], [0, 'm7', 'i7'], 3),
          bar1(0, 'm7', 'i7'),
          bar1(5, '7', 'IV7'),
        ],
      },
      {
        name: 'Solo',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, 'm7', 'i7'), bar1(2, 'm7', 'ii7'), bar1(0, 'm7', 'i7'), bar1(5, '7', 'IV7')],
      },
    ],
  },
  {
    id: 'mixolydian-rock-full',
    title: 'Classic Rock Mixolydian (Intro–Chorus)',
    category: 'Rock & Blues',
    recommendedScaleId: 'mixolydian',
    compatibleScaleIds: ['mixolydian'],
    defaultBpm: 102,
    romanSummary: 'Intro · Riff I–bVII–IV · Outro',
    feeling: 'Riff rock klasik penuh energi dengan pergerakan khas bVII ke IV.',
    sections: [
      {
        name: 'Intro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [barSplit([0, '5', 'I5'], [10, '5', 'bVII5'], 3), bar1(5, '5', 'IV5')],
      },
      {
        name: 'Chorus',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, '', 'I'), bar1(10, '', 'bVII'), bar1(5, '', 'IV'), bar1(0, '', 'I')],
      },
      {
        name: 'Outro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [barSplit([10, '', 'bVII'], [5, '', 'IV'], 2), bar1(0, '', 'I')],
      },
    ],
  },
  {
    id: 'phrygian-full',
    title: 'Phrygian Flamenco / Eksotis',
    category: 'Modal',
    recommendedScaleId: 'phrygian',
    compatibleScaleIds: ['phrygian'],
    defaultBpm: 92,
    romanSummary: 'Intro · Tema i–bII–bVII · Outro',
    feeling: 'Tensi dramatis ala Spanyol/Timur Tengah dengan akor bII mayor.',
    sections: [
      {
        name: 'Intro',
        timeSignature: '3/4',
        repeat: 1,
        bars: [bar1(0, 'm', 'i'), bar1(1, '', 'bII')],
      },
      {
        name: 'Verse',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, 'm', 'i'), bar1(1, '', 'bII'), bar1(10, '', 'bVII'), bar1(0, 'm', 'i')],
      },
      {
        name: 'Outro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(1, '', 'bII'), bar1(0, 'm', 'i')],
      },
    ],
  },
  {
    id: 'lydian-full',
    title: 'Lydian Dream Pop (Intro–Chorus)',
    category: 'Modal',
    recommendedScaleId: 'lydian',
    compatibleScaleIds: ['lydian'],
    defaultBpm: 84,
    romanSummary: 'Intro · Verse Imaj7–II · Chorus',
    feeling: 'Atmosfer melayang khas soundtrack & dream pop modern.',
    sections: [
      {
        name: 'Intro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, 'maj7', 'Imaj7'), bar1(2, '', 'II')],
      },
      {
        name: 'Chorus',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, 'maj7', 'Imaj7'), bar1(2, '', 'II'), bar1(9, 'm', 'vi'), bar1(7, '', 'V')],
      },
    ],
  },
  {
    id: 'locrian-full',
    title: 'Locrian Eksperimental',
    category: 'Modal',
    recommendedScaleId: 'locrian',
    compatibleScaleIds: ['locrian'],
    defaultBpm: 86,
    romanSummary: 'Tema iø · bII · biii',
    feeling: 'Karakter gelap & ganjil berbasis akor half-diminished.',
    sections: [
      {
        name: 'Verse',
        timeSignature: '5/4',
        repeat: 1,
        bars: [bar1(0, 'm7b5', 'iø'), bar1(1, '', 'bII'), bar1(3, 'm', 'biii'), bar1(1, '', 'bII')],
      },
    ],
  },
  {
    id: 'harmonic-full',
    title: 'Neo-Classical Harmonic (Intro–Solo)',
    category: 'Modal',
    recommendedScaleId: 'harmonic-minor',
    compatibleScaleIds: ['harmonic-minor'],
    defaultBpm: 95,
    romanSummary: 'Intro · Tema i–iv–V7 · Solo',
    feeling: 'Klasik dramatis dengan tarikan kuat dominan V7 menuju tonik minor.',
    sections: [
      {
        name: 'Intro',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, 'm', 'i'), bar1(7, '7', 'V7')],
      },
      {
        name: 'Verse',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, 'm', 'i'), bar1(5, 'm', 'iv'), bar1(7, '7', 'V7'), bar1(0, 'm', 'i')],
      },
      {
        name: 'Solo',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(8, '', 'bVI'), bar1(2, 'dim', 'ii°'), bar1(7, '7', 'V7'), bar1(0, 'm', 'i')],
      },
    ],
  },
  {
    id: 'melodic-full',
    title: 'Modern Jazz Minor (Head–Solo)',
    category: 'Jazz & Lo-Fi',
    recommendedScaleId: 'melodic-minor',
    compatibleScaleIds: ['melodic-minor'],
    defaultBpm: 86,
    romanSummary: 'Head · Solo Im7–IV7',
    feeling: 'Progresi minor kontemporer yang luas untuk eksplorasi jazz modern.',
    sections: [
      {
        name: 'Verse',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, 'm7', 'im7'), bar1(5, '7', 'IV7'), bar1(2, 'm7', 'ii7'), bar1(7, '7', 'V7')],
      },
      {
        name: 'Solo',
        timeSignature: '4/4',
        repeat: 1,
        bars: [bar1(0, 'mmaj7', 'imMaj7'), bar1(5, '7', 'IV7'), bar1(0, 'm7', 'im7'), bar1(7, '7', 'V7')],
      },
    ],
  },
];
