import { CHROMATIC_NOTES, GUITAR_STRINGS } from '../data/constants';
import { getGuitarFretNote, normalizeNoteName } from './musicCalculations';

export interface ScaleNotePosition {
  stringNum: number;
  fret: number;
  note: string;
  degree: string;
  octave: number;
  role: 'root' | 'characteristic' | 'normal';
  isTriadTone: boolean;
}

const DIATONIC_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const DIATONIC_LETTER_SEMITONES: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const SHARP_TO_FLAT_ROOT: Record<string, string> = {
  'C#': 'Db',
  'D#': 'Eb',
  'F#': 'Gb',
  'G#': 'Ab',
  'A#': 'Bb',
};
const PRACTICAL_FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

export function getChromaticIndex(note: string): number {
  const normalized = normalizeNoteName(note);
  if (!normalized) return -1;
  return CHROMATIC_NOTES.indexOf(normalized);
}

export function isSharpFourScale(intervals: number[]): boolean {
  return intervals.includes(6) && !intervals.includes(5);
}

export function getDegreeLabel(semitones: number, useSharpFour: boolean = false): string {
  switch (semitones) {
    case 0: return 'R';
    case 1: return 'b2';
    case 2: return '2';
    case 3: return 'b3';
    case 4: return '3';
    case 5: return '4';
    case 6: return useSharpFour ? '#4' : 'b5';
    case 7: return '5';
    case 8: return 'b6';
    case 9: return '6';
    case 10: return 'b7';
    case 11: return '7';
    default: return `${semitones}`;
  }
}

export function getScaleTriadInfo(intervals: number[]): {
  semitones: number[];
  label: string;
} {
  const third = intervals.includes(4) ? 4 : intervals.includes(3) ? 3 : null;
  const fifth = intervals.includes(7) ? 7 : intervals.includes(6) ? 6 : null;

  const semitones = [0];
  const parts = ['1'];

  if (third !== null) {
    semitones.push(third);
    parts.push(third === 4 ? '3' : 'b3');
  }
  if (fifth !== null) {
    semitones.push(fifth);
    parts.push(fifth === 7 ? '5' : 'b5');
  }

  return {
    semitones,
    label: parts.join(' - '),
  };
}

function spell7NoteDiatonic(rootCandidate: string, rootIdx: number, intervals: number[]): string[] {
  const rootLetter = rootCandidate[0];
  const rootLetterIdx = DIATONIC_LETTERS.indexOf(rootLetter);
  return intervals.map((interval, idx) => {
    const targetSemi = (rootIdx + interval) % 12;
    const letter = DIATONIC_LETTERS[(rootLetterIdx + idx) % 7];
    let diff = (targetSemi - DIATONIC_LETTER_SEMITONES[letter] + 12) % 12;
    if (diff > 6) diff -= 12;
    if (diff === 0) return letter;
    if (diff === 1) return `${letter}#`;
    if (diff === -1) return `${letter}b`;
    if (diff === 2) return `${letter}##`;
    if (diff === -2) return `${letter}bb`;
    return CHROMATIC_NOTES[targetSemi];
  });
}

function getBest7NoteSpelling(normalizedRoot: string, rootIdx: number, intervals: number[]): string[] {
  const candidates = SHARP_TO_FLAT_ROOT[normalizedRoot]
    ? [normalizedRoot, SHARP_TO_FLAT_ROOT[normalizedRoot]]
    : [normalizedRoot];

  const scored = candidates.map((cand) => {
    const spelled = spell7NoteDiatonic(cand, rootIdx, intervals);
    const doubleAccidentalCount = spelled.filter((n) => n.includes('##') || n.includes('bb')).length;
    const rareEnharmonicCount = spelled.filter((n) => ['E#', 'B#', 'Cb', 'Fb'].includes(n)).length;
    // Prefer standard flat keys (Db, Eb, Ab, Bb) over C#/D#/G#/A# on ties, and F# over Gb
    const tieBreak = cand === 'Gb' ? 0.2 : cand.includes('b') ? 0 : 0.1;
    return {
      spelled,
      score: doubleAccidentalCount * 100 + rareEnharmonicCount * 10 + tieBreak,
    };
  });

  scored.sort((a, b) => a.score - b.score);
  return scored[0].spelled;
}

/**
 * Returns properly spelled enharmonic notes for a scale (e.g., F Major -> Bb instead of A#).
 */
export function getScaleNotes(root: string, intervals: number[]): string[] {
  const normalizedRoot = normalizeNoteName(root);
  if (!normalizedRoot || intervals.length === 0) return [];
  const rootIdx = CHROMATIC_NOTES.indexOf(normalizedRoot);
  if (rootIdx === -1) return [];

  if (intervals.length === 7) {
    return getBest7NoteSpelling(normalizedRoot, rootIdx, intervals);
  }

  // Major Pentatonic [0, 2, 4, 7, 9] -> degrees 1, 2, 3, 5, 6 of Ionian
  if (intervals.length === 5 && intervals[1] === 2) {
    const majorSpelling = getBest7NoteSpelling(normalizedRoot, rootIdx, [0, 2, 4, 5, 7, 9, 11]);
    return [majorSpelling[0], majorSpelling[1], majorSpelling[2], majorSpelling[4], majorSpelling[5]];
  }

  // Minor Pentatonic [0, 3, 5, 7, 10] -> degrees 1, b3, 4, 5, b7 of Aeolian
  if (intervals.length === 5 && intervals[1] === 3) {
    const minorSpelling = getBest7NoteSpelling(normalizedRoot, rootIdx, [0, 2, 3, 5, 7, 8, 10]);
    return [minorSpelling[0], minorSpelling[2], minorSpelling[3], minorSpelling[4], minorSpelling[6]];
  }

  // Blues Scale [0, 3, 5, 6, 7, 10] -> Minor Pentatonic + practical b5
  if (intervals.length === 6 && intervals.includes(6)) {
    const minorSpelling = getBest7NoteSpelling(normalizedRoot, rootIdx, [0, 2, 3, 5, 7, 8, 10]);
    const fifth = minorSpelling[4];
    let b5Note: string;
    if (fifth.endsWith('#')) {
      b5Note = fifth[0];
    } else if (!fifth.endsWith('b')) {
      const lowered = `${fifth}b`;
      b5Note = lowered === 'Cb' ? 'B' : lowered === 'Fb' ? 'E' : lowered;
    } else {
      b5Note = PRACTICAL_FLAT_NAMES[(rootIdx + 6) % 12];
    }
    return [
      minorSpelling[0],
      minorSpelling[2],
      minorSpelling[3],
      b5Note,
      minorSpelling[4],
      minorSpelling[6],
    ];
  }

  return intervals.map((i) => CHROMATIC_NOTES[(rootIdx + i) % 12]);
}

function getScalePitchToNoteMap(root: string, intervals: number[]): Map<number, string> {
  const rootIdx = getChromaticIndex(root);
  const map = new Map<number, string>();
  if (rootIdx === -1) return map;

  const spelledNotes = getScaleNotes(root, intervals);
  intervals.forEach((interval, idx) => {
    const pitchClass = (rootIdx + interval) % 12;
    map.set(pitchClass, spelledNotes[idx] || CHROMATIC_NOTES[pitchClass]);
  });
  return map;
}

/**
 * Returns number of patterns for the scale: 7 for 7-note modal/diatonic, 5 for pentatonic/blues
 */
export function getScalePatternCount(intervals: number[]): number {
  return intervals.length === 7 ? 7 : 5;
}

/**
 * Calculates accurate non-doubled scale positions for a pattern.
 * Uses 3NPS (3 Notes Per String) for 7-note scales (7 patterns).
 * Uses 2NPS (2 Notes Per String) for 5-note pentatonic / 6-note blues scales (5 patterns).
 */
export function getScalePatternPositions(
  root: string,
  intervals: number[],
  characteristicSemitones: number[] = [],
  patternIndex: number = 0
): { positions: ScaleNotePosition[]; minFret: number; maxFret: number } {
  const rootIdx = getChromaticIndex(root);
  if (rootIdx === -1 || intervals.length === 0) {
    return { positions: [], minFret: 1, maxFret: 5 };
  }

  const is7NoteScale = intervals.length === 7;
  const useSharpFour = isSharpFourScale(intervals);
  const pitchToNote = getScalePitchToNoteMap(root, intervals);
  const triadSemitones = getScaleTriadInfo(intervals).semitones;
  const characteristicPitches = characteristicSemitones.map((i) => (rootIdx + i) % 12);
  const openStringMidis = [40, 45, 50, 55, 59, 64]; // strings 6, 5, 4, 3, 2, 1

  if (is7NoteScale) {
    // 3NPS: 7 Patterns, each string has strictly 3 ascending notes
    const pIdx = ((patternIndex % 7) + 7) % 7;
    const degOffset = intervals[pIdx];
    const pitchClassOnString6 = (rootIdx + degOffset) % 12;

    // Base fret on string 6
    let startFret = (pitchClassOnString6 - 4 + 12) % 12;

    const build3NpsFrets = (sFret: number) => {
      const items: { strNum: number; fret: number; pitch: number; degIdx: number }[] = [];
      let currentPitch = 40 + sFret;

      for (let s = 0; s < 6; s++) {
        const strNum = 6 - s;
        const openMidi = openStringMidis[s];

        for (let n = 0; n < 3; n++) {
          const globalNoteIdx = s * 3 + n;
          const currentDegIdx = (pIdx + globalNoteIdx) % 7;
          const nextDegIdx = (pIdx + globalNoteIdx + 1) % 7;

          const fret = currentPitch - openMidi;
          items.push({ strNum, fret, pitch: currentPitch, degIdx: currentDegIdx });

          // Semitones to next degree in scale
          const semitonesToNext =
            (intervals[nextDegIdx] - intervals[currentDegIdx] + 12) % 12 || 12;
          currentPitch += semitonesToNext;
        }
      }
      return items;
    };

    let items = build3NpsFrets(startFret);
    let maxF = Math.max(...items.map((i) => i.fret));

    // If pattern goes above fret 15 and we can shift down 12 frets cleanly, shift down
    if (maxF > 15 && startFret >= 12) {
      startFret -= 12;
      items = build3NpsFrets(startFret);
      maxF = Math.max(...items.map((i) => i.fret));
    }
    let minF = Math.min(...items.map((i) => i.fret));
    if (minF < 0) {
      startFret += 12;
      items = build3NpsFrets(startFret);
      minF = Math.min(...items.map((i) => i.fret));
      maxF = Math.max(...items.map((i) => i.fret));
    }

    const positions: ScaleNotePosition[] = items.map((item) => {
      const noteIdx = item.pitch % 12;
      const note = pitchToNote.get(noteIdx) || CHROMATIC_NOTES[noteIdx];
      const octave = Math.floor(item.pitch / 12) - 1;
      const semitones = (noteIdx - rootIdx + 12) % 12;
      const degree = getDegreeLabel(semitones, useSharpFour);

      let role: ScaleNotePosition['role'] = 'normal';
      if (semitones === 0) {
        role = 'root';
      } else if (characteristicPitches.includes(noteIdx)) {
        role = 'characteristic';
      }

      return {
        stringNum: item.strNum,
        fret: item.fret,
        note,
        degree,
        octave,
        role,
        isTriadTone: triadSemitones.includes(semitones),
      };
    });

    return {
      positions,
      minFret: minF,
      maxFret: maxF,
    };
  }

  // 2NPS Pentatonic / Blues: 5 Patterns
  // If scale has an added characteristic passing tone (e.g. Blues = Minor Pentatonic + b5),
  // build the 5 CAGED boxes from the 5-note pentatonic skeleton first, then overlay the characteristic tone.
  const baseIntervals =
    intervals.length > 5 && characteristicSemitones.length > 0
      ? intervals.filter((i) => !characteristicSemitones.includes(i))
      : intervals;
  const skeletonIntervals = baseIntervals.length >= 5 ? baseIntervals.slice(0, 5) : intervals;

  const pIdx = ((patternIndex % 5) + 5) % 5;
  const numDeg = skeletonIntervals.length;
  const degOffset = skeletonIntervals[pIdx % numDeg];
  const pitchClassOnString6 = (rootIdx + degOffset) % 12;

  let startFret = (pitchClassOnString6 - 4 + 12) % 12;

  // Degrees per string mapping for standard 5 CAGED pentatonic boxes
  const stringDegOffsets = [
    [0, 1], // str 6
    [2, 3], // str 5
    [4, 0], // str 4
    [1, 2], // str 3
    [3, 4], // str 2
    [0, 1], // str 1
  ];

  const buildPentatonicFrets = (sFret: number) => {
    const items: { strNum: number; fret: number; pitch: number; degIdx: number }[] = [];
    let currentPitch = 40 + sFret;

    for (let s = 0; s < 6; s++) {
      const strNum = 6 - s;
      const openMidi = openStringMidis[s];
      const [d1Offset, d2Offset] = stringDegOffsets[s];

      const deg1 = (pIdx + d1Offset) % numDeg;
      const deg2 = (pIdx + d2Offset) % numDeg;

      // Ensure current pitch class matches deg1
      const targetPitchClass1 = (rootIdx + skeletonIntervals[deg1]) % 12;
      while (currentPitch % 12 !== targetPitchClass1) {
        currentPitch++;
      }

      const fret1 = currentPitch - openMidi;
      items.push({ strNum, fret: fret1, pitch: currentPitch, degIdx: deg1 });

      const semitonesToDeg2 =
        (skeletonIntervals[deg2] - skeletonIntervals[deg1] + 12) % 12 || 12;
      currentPitch += semitonesToDeg2;
      const fret2 = currentPitch - openMidi;
      items.push({ strNum, fret: fret2, pitch: currentPitch, degIdx: deg2 });
    }
    return items;
  };

  let items = buildPentatonicFrets(startFret);
  let maxF = Math.max(...items.map((i) => i.fret));
  let minF = Math.min(...items.map((i) => i.fret));

  if (maxF > 15 && startFret >= 12) {
    startFret -= 12;
    items = buildPentatonicFrets(startFret);
    minF = Math.min(...items.map((i) => i.fret));
    maxF = Math.max(...items.map((i) => i.fret));
  } else if (minF < 0) {
    startFret += 12;
    items = buildPentatonicFrets(startFret);
    minF = Math.min(...items.map((i) => i.fret));
    maxF = Math.max(...items.map((i) => i.fret));
  }

  const positions: ScaleNotePosition[] = items.map((item) => {
    const noteIdx = item.pitch % 12;
    const note = pitchToNote.get(noteIdx) || CHROMATIC_NOTES[noteIdx];
    const octave = Math.floor(item.pitch / 12) - 1;
    const semitones = (noteIdx - rootIdx + 12) % 12;
    const degree = getDegreeLabel(semitones, useSharpFour);

    let role: ScaleNotePosition['role'] = 'normal';
    if (semitones === 0) {
      role = 'root';
    } else if (characteristicPitches.includes(noteIdx)) {
      role = 'characteristic';
    }

    return {
      stringNum: item.strNum,
      fret: item.fret,
      note,
      degree,
      octave,
      role,
      isTriadTone: triadSemitones.includes(semitones),
    };
  });

  // Overlay added characteristic tones (such as Blues b5) that fall cleanly inside this box window
  if (characteristicSemitones.length > 0 && intervals.length > skeletonIntervals.length) {
    characteristicSemitones.forEach((charSemitone) => {
      const charPitchClass = (rootIdx + charSemitone) % 12;
      const charDegree = getDegreeLabel(charSemitone, useSharpFour);
      const charNote = pitchToNote.get(charPitchClass) || CHROMATIC_NOTES[charPitchClass];

      [6, 5, 4, 3, 2, 1].forEach((strNum) => {
        const gString = GUITAR_STRINGS.find((s) => s.stringNumber === strNum)!;
        for (let f = minF; f <= maxF; f++) {
          const { note, octaveDiff } = getGuitarFretNote(gString.openNote, f);
          if (getChromaticIndex(note) === charPitchClass) {
            if (!positions.some((p) => p.stringNum === strNum && p.fret === f)) {
              positions.push({
                stringNum: strNum,
                fret: f,
                note: charNote,
                degree: charDegree,
                octave: gString.openOctave + octaveDiff,
                role: 'characteristic',
                isTriadTone: triadSemitones.includes(charSemitone),
              });
            }
          }
        }
      });
    });
  }

  return {
    positions,
    minFret: minF,
    maxFret: maxF,
  };
}

/**
 * Gets all scale note positions on the guitar fretboard within a specified fret range
 */
export function getScaleFretboardPositions(
  root: string,
  intervals: number[],
  characteristicSemitones: number[] = [],
  minFret: number = 0,
  maxFret: number = 17
): ScaleNotePosition[] {
  const rootIdx = getChromaticIndex(root);
  if (rootIdx === -1) return [];

  const useSharpFour = isSharpFourScale(intervals);
  const pitchToNote = getScalePitchToNoteMap(root, intervals);
  const triadSemitones = getScaleTriadInfo(intervals).semitones;
  const scalePitches = intervals.map((i) => (rootIdx + i) % 12);
  const characteristicPitches = characteristicSemitones.map((i) => (rootIdx + i) % 12);

  const positions: ScaleNotePosition[] = [];

  [6, 5, 4, 3, 2, 1].forEach((strNum) => {
    const gString = GUITAR_STRINGS.find((s) => s.stringNumber === strNum)!;

    for (let fret = minFret; fret <= maxFret; fret++) {
      const { note: chromaticNote, octaveDiff } = getGuitarFretNote(gString.openNote, fret);
      const noteIdx = getChromaticIndex(chromaticNote);

      if (scalePitches.includes(noteIdx)) {
        const octave = gString.openOctave + octaveDiff;
        const semitones = (noteIdx - rootIdx + 12) % 12;
        const degree = getDegreeLabel(semitones, useSharpFour);
        const spelledNote = pitchToNote.get(noteIdx) || chromaticNote;

        let role: ScaleNotePosition['role'] = 'normal';
        if (semitones === 0) {
          role = 'root';
        } else if (characteristicPitches.includes(noteIdx)) {
          role = 'characteristic';
        }

        positions.push({
          stringNum: strNum,
          fret,
          note: spelledNote,
          degree,
          octave,
          role,
          isTriadTone: triadSemitones.includes(semitones),
        });
      }
    }
  });

  return positions;
}
