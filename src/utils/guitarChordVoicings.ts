import { CHROMATIC_NOTES, GUITAR_STRINGS } from '../data/constants';
import { CHORD_FORMULAS } from '../data/chordFormulas';
import { getGuitarFretNote, normalizeNoteName } from './musicCalculations';

export interface ChordStringPosition {
  stringNum: number;
  fret: number | 'x';
  note: string | null;
  degree: string | null;
  octave: number | null;
}

export interface BarreInfo {
  fret: number;
  fromString: number; // e.g. 6 (bottom string)
  toString: number;   // e.g. 1 (top string)
}

export interface ChordShapeVoicing {
  id: string;
  name: string;
  category: 'full' | 'triad';
  stringSet?: string;
  frets: (number | 'x')[]; // string 6, 5, 4, 3, 2, 1
  fretRange: [number, number]; // [minFret, maxFret] to display in box
  baseFret: number; // starting fret to display (e.g. 1, 5, 8)
  barreInfo?: BarreInfo;
  positions: ChordStringPosition[]; // strings 6 to 1
  notesSequence: {
    stringNum: number;
    fret: number;
    note: string;
    degree: string;
    octave: number;
  }[];
}

function getChromaticIndex(note: string): number {
  const normalized = normalizeNoteName(note);
  if (!normalized) return -1;
  return CHROMATIC_NOTES.indexOf(normalized);
}

// Helper to get accurate music-theory degree label relative to root & chord intervals
function getDegreeLabel(root: string, note: string, intervals: number[]): string {
  const rootIdx = getChromaticIndex(root);
  const noteIdx = getChromaticIndex(note);
  if (rootIdx === -1 || noteIdx === -1) return '';
  const semitones = (noteIdx - rootIdx + 12) % 12;

  if (semitones === 0) return 'R';
  if (semitones === 2) return intervals.includes(14) ? '9' : '2';
  if (semitones === 3) return 'b3';
  if (semitones === 4) return '3';
  if (semitones === 5) return intervals.includes(17) ? '11' : '4';
  if (semitones === 6) return 'b5';
  if (semitones === 7) return '5';
  if (semitones === 8) return '#5';
  if (semitones === 9) return intervals.includes(6) && intervals.includes(9) ? 'bb7' : '6';
  if (semitones === 10) return 'b7';
  if (semitones === 11) return '7';
  return `${semitones}`;
}

// Required pitch classes (mod 12 relative to root) that MUST be present for a shape to truly represent the chord
const REQUIRED_INTERVALS_BY_TYPE: Record<string, number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  power5: [0, 7],
  dom7: [0, 4, 10],
  maj7: [0, 4, 11],
  m7: [0, 3, 10],
  mmaj7: [0, 3, 11],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  '7sus4': [0, 5, 10],
  add9: [0, 4, 2],
  maj6: [0, 4, 9],
  m6: [0, 3, 9],
  dom9: [0, 4, 10, 2],
  maj9: [0, 4, 11, 2],
  m9: [0, 3, 10, 2],
  dom11: [0, 10, 2, 5],
  dim: [0, 3, 6],
  dim7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10],
  aug: [0, 4, 8],
  aug7: [0, 4, 8, 10],
};

// Map canonical formula keys to suffix strings used in OPEN_CHORDS dictionary keys
const TYPE_TO_SUFFIX: Record<string, string> = {
  major: '',
  minor: 'm',
  power5: '5',
  dom7: '7',
  maj7: 'maj7',
  m7: 'm7',
  mmaj7: 'mmaj7',
  sus2: 'sus2',
  sus4: 'sus4',
  '7sus4': '7sus4',
  add9: 'add9',
  maj6: '6',
  m6: 'm6',
  dom9: '9',
  maj9: 'maj9',
  m9: 'm9',
  dom11: '11',
  dim: 'dim',
  dim7: 'dim7',
  m7b5: 'm7b5',
  aug: 'aug',
  aug7: 'aug7',
};

interface MovableTemplate {
  idPrefix: string;
  labelPrefix: string;
  rootString: 6 | 5 | 4;
  // offsets from root fret on strings [6, 5, 4, 3, 2, 1], null/'x' means muted
  offsets: (number | 'x')[];
  // Optional hint whether lower position is preferred if open exists
  preferOpen?: boolean;
}

// Verified movable templates for all 22 chord types across E (str 6), A (str 5), D (str 4), C (str 5), G (str 6) systems
const MOVABLE_TEMPLATES: Record<string, MovableTemplate[]> = {
  major: [
    { idPrefix: 'e', labelPrefix: 'E-Shape', rootString: 6, offsets: [0, 2, 2, 1, 0, 0] },
    { idPrefix: 'a', labelPrefix: 'A-Shape', rootString: 5, offsets: ['x', 0, 2, 2, 2, 0] },
    { idPrefix: 'c', labelPrefix: 'C-Shape', rootString: 5, offsets: ['x', 0, -1, -3, -2, -3] },
    { idPrefix: 'g', labelPrefix: 'G-Shape', rootString: 6, offsets: [0, -1, -3, -3, -3, 0] },
    { idPrefix: 'd', labelPrefix: 'D-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 3, 2] },
  ],
  minor: [
    { idPrefix: 'em', labelPrefix: 'Em-Shape', rootString: 6, offsets: [0, 2, 2, 0, 0, 0] },
    { idPrefix: 'am', labelPrefix: 'Am-Shape', rootString: 5, offsets: ['x', 0, 2, 2, 1, 0] },
    { idPrefix: 'cm', labelPrefix: 'Cm-Shape', rootString: 5, offsets: ['x', 0, -2, -3, -2, 'x'] },
    { idPrefix: 'dm', labelPrefix: 'Dm-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 3, 1] },
  ],
  dom7: [
    { idPrefix: 'e7', labelPrefix: 'E7-Shape', rootString: 6, offsets: [0, 2, 0, 1, 0, 0] },
    { idPrefix: 'a7', labelPrefix: 'A7-Shape', rootString: 5, offsets: ['x', 0, 2, 0, 2, 0] },
    { idPrefix: 'c7', labelPrefix: 'C7-Shape', rootString: 5, offsets: ['x', 0, -1, 0, -2, 'x'] },
    { idPrefix: 'd7', labelPrefix: 'D7-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 1, 2] },
  ],
  maj7: [
    { idPrefix: 'emaj7', labelPrefix: 'Emaj7-Shape', rootString: 6, offsets: [0, 'x', 1, 1, 0, 'x'] },
    { idPrefix: 'amaj7', labelPrefix: 'Amaj7-Shape', rootString: 5, offsets: ['x', 0, 2, 1, 2, 0] },
    { idPrefix: 'cmaj7', labelPrefix: 'Cmaj7-Shape', rootString: 5, offsets: ['x', 0, -1, -3, -3, -3] },
    { idPrefix: 'dmaj7', labelPrefix: 'Dmaj7-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 2, 2] },
  ],
  m7: [
    { idPrefix: 'em7', labelPrefix: 'Em7-Shape', rootString: 6, offsets: [0, 2, 0, 0, 0, 0] },
    { idPrefix: 'am7', labelPrefix: 'Am7-Shape', rootString: 5, offsets: ['x', 0, 2, 0, 1, 0] },
    { idPrefix: 'cm7', labelPrefix: 'Cm7-Shape', rootString: 5, offsets: ['x', 0, -2, 0, -2, 0] },
    { idPrefix: 'dm7', labelPrefix: 'Dm7-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 1, 1] },
  ],
  mmaj7: [
    { idPrefix: 'emmaj7', labelPrefix: 'Emmaj7-Shape', rootString: 6, offsets: [0, 2, 1, 0, 0, 0] },
    { idPrefix: 'ammaj7', labelPrefix: 'Ammaj7-Shape', rootString: 5, offsets: ['x', 0, 2, 1, 1, 0] },
    { idPrefix: 'dmmaj7', labelPrefix: 'Dmmaj7-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 2, 1] },
  ],
  sus2: [
    { idPrefix: 'asus2', labelPrefix: 'Asus2-Shape', rootString: 5, offsets: ['x', 0, 2, 2, 0, 0] },
    { idPrefix: 'dsus2', labelPrefix: 'Dsus2-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 3, 0] },
    { idPrefix: 'esus2', labelPrefix: 'Esus2-Shape', rootString: 6, offsets: [0, 'x', 2, -1, 0, 0] },
  ],
  sus4: [
    { idPrefix: 'esus4', labelPrefix: 'Esus4-Shape', rootString: 6, offsets: [0, 2, 2, 2, 0, 0] },
    { idPrefix: 'asus4', labelPrefix: 'Asus4-Shape', rootString: 5, offsets: ['x', 0, 2, 2, 3, 0] },
    { idPrefix: 'dsus4', labelPrefix: 'Dsus4-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 3, 3] },
  ],
  '7sus4': [
    { idPrefix: 'e7sus4', labelPrefix: 'E7sus4-Shape', rootString: 6, offsets: [0, 2, 0, 2, 0, 0] },
    { idPrefix: 'a7sus4', labelPrefix: 'A7sus4-Shape', rootString: 5, offsets: ['x', 0, 2, 0, 3, 0] },
    { idPrefix: 'd7sus4', labelPrefix: 'D7sus4-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 1, 3] },
  ],
  add9: [
    { idPrefix: 'cadd9', labelPrefix: 'Cadd9-Shape', rootString: 5, offsets: ['x', 0, -1, -3, 0, -3] },
    { idPrefix: 'gadd9', labelPrefix: 'Gadd9-Shape', rootString: 6, offsets: [0, -1, -3, -1, -3, 0] },
    { idPrefix: 'eadd9', labelPrefix: 'Eadd9-Shape', rootString: 6, offsets: [0, 2, 4, 1, 0, 0] },
  ],
  maj6: [
    { idPrefix: 'e6', labelPrefix: 'E6-Shape', rootString: 6, offsets: [0, 2, 2, 1, 2, 0] },
    { idPrefix: 'e6s', labelPrefix: 'E6-Shell', rootString: 6, offsets: [0, 'x', -1, 1, 0, 'x'] },
    { idPrefix: 'a6', labelPrefix: 'A6-Shape', rootString: 5, offsets: ['x', 0, 2, 2, 2, 2] },
    { idPrefix: 'd6', labelPrefix: 'D6-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 0, 2] },
  ],
  m6: [
    { idPrefix: 'em6', labelPrefix: 'Em6-Shape', rootString: 6, offsets: [0, 2, 2, 0, 2, 0] },
    { idPrefix: 'em6s', labelPrefix: 'Em6-Shell', rootString: 6, offsets: [0, 'x', -1, 0, 0, 'x'] },
    { idPrefix: 'am6', labelPrefix: 'Am6-Shape', rootString: 5, offsets: ['x', 0, 2, 2, 1, 2] },
    { idPrefix: 'dm6', labelPrefix: 'Dm6-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 0, 1] },
  ],
  dom9: [
    { idPrefix: 'c9', labelPrefix: 'C9-Shape', rootString: 5, offsets: ['x', 0, -1, 0, 0, 0] },
    { idPrefix: 'e9', labelPrefix: 'E9-Shape', rootString: 6, offsets: [0, 2, 0, 1, 0, 2] },
    { idPrefix: 'c9s', labelPrefix: 'C9-Shell', rootString: 5, offsets: ['x', 0, -1, 0, 0, 'x'] },
  ],
  maj9: [
    { idPrefix: 'cmaj9', labelPrefix: 'Cmaj9-Shape', rootString: 5, offsets: ['x', 0, -1, 1, 0, 0] },
    { idPrefix: 'cmaj9s', labelPrefix: 'Cmaj9-Shell', rootString: 5, offsets: ['x', 0, -1, 1, 0, 'x'] },
    { idPrefix: 'emaj9', labelPrefix: 'Emaj9-Shape', rootString: 6, offsets: [0, 'x', 1, 1, 0, 2] },
  ],
  m9: [
    { idPrefix: 'cm9', labelPrefix: 'Cm9-Shape', rootString: 5, offsets: ['x', 0, -2, 0, 0, 0] },
    { idPrefix: 'cm9s', labelPrefix: 'Cm9-Shell', rootString: 5, offsets: ['x', 0, -2, 0, 0, 'x'] },
    { idPrefix: 'em9', labelPrefix: 'Em9-Shape', rootString: 6, offsets: [0, 2, 0, 0, 0, 2] },
  ],
  dom11: [
    { idPrefix: 'a11', labelPrefix: 'A11-Shape', rootString: 5, offsets: ['x', 0, 0, 0, 0, 0] },
    { idPrefix: 'a11s', labelPrefix: 'A11-Compact', rootString: 5, offsets: ['x', 0, 0, 0, 0, 'x'] },
    { idPrefix: 'e11', labelPrefix: 'E11-Shape', rootString: 6, offsets: [0, 'x', 0, -1, -2, -2] },
    { idPrefix: 'e11f', labelPrefix: 'E11-Full', rootString: 6, offsets: [0, 2, 0, 2, 3, 2] },
  ],
  dim: [
    { idPrefix: 'edim', labelPrefix: 'Edim-Shape', rootString: 6, offsets: [0, 1, 2, 0, 'x', 'x'] },
    { idPrefix: 'adim', labelPrefix: 'Adim-Shape', rootString: 5, offsets: ['x', 0, 1, 2, 1, 'x'] },
    { idPrefix: 'ddim', labelPrefix: 'Ddim-Shape', rootString: 4, offsets: ['x', 'x', 0, 1, 3, 1] },
  ],
  dim7: [
    { idPrefix: 'edim7', labelPrefix: 'Edim7-Shape', rootString: 6, offsets: [0, 'x', -1, 0, -1, 'x'] },
    { idPrefix: 'adim7', labelPrefix: 'Adim7-Shape', rootString: 5, offsets: ['x', 0, 1, -1, 1, 'x'] },
    { idPrefix: 'ddim7', labelPrefix: 'Ddim7-Shape', rootString: 4, offsets: ['x', 'x', 0, 1, 0, 1] },
  ],
  m7b5: [
    { idPrefix: 'em7b5', labelPrefix: 'Em7b5-Shape', rootString: 6, offsets: [0, 'x', 0, 0, -1, 'x'] },
    { idPrefix: 'am7b5', labelPrefix: 'Am7b5-Shape', rootString: 5, offsets: ['x', 0, 1, 0, 1, 'x'] },
    { idPrefix: 'dm7b5', labelPrefix: 'Dm7b5-Shape', rootString: 4, offsets: ['x', 'x', 0, 1, 1, 1] },
  ],
  aug: [
    { idPrefix: 'eaug', labelPrefix: 'Eaug-Shape', rootString: 6, offsets: [0, 'x', 2, 1, 1, 'x'] },
    { idPrefix: 'caug', labelPrefix: 'Caug-Shape', rootString: 5, offsets: ['x', 0, -1, -2, -2, 'x'] },
    { idPrefix: 'daug', labelPrefix: 'Daug-Shape', rootString: 4, offsets: ['x', 'x', 0, 3, 3, 2] },
  ],
  aug7: [
    { idPrefix: 'eaug7', labelPrefix: 'Eaug7-Shape', rootString: 6, offsets: [0, 'x', 0, 1, 1, 'x'] },
    { idPrefix: 'aaug7', labelPrefix: 'Aaug7-Shape', rootString: 5, offsets: ['x', 0, -1, 0, 2, 1] },
    { idPrefix: 'daug7', labelPrefix: 'Daug7-Shape', rootString: 4, offsets: ['x', 'x', 0, 3, 1, 2] },
  ],
};

// Curated Open Chords & Popular Slash Chords (every entry is strictly validated against chord theory!)
const OPEN_CHORDS: Record<string, (number | 'x')[]> = {
  // Major & Minor Open
  'C': ['x', 3, 2, 0, 1, 0],
  'A': ['x', 0, 2, 2, 2, 0],
  'G': [3, 2, 0, 0, 0, 3],
  'E': [0, 2, 2, 1, 0, 0],
  'D': ['x', 'x', 0, 2, 3, 2],
  'Am': ['x', 0, 2, 2, 1, 0],
  'Em': [0, 2, 2, 0, 0, 0],
  'Dm': ['x', 'x', 0, 2, 3, 1],
  'F': [1, 3, 3, 2, 1, 1],

  // Dominant 7 Open
  'C7': ['x', 3, 2, 3, 1, 0],
  'A7': ['x', 0, 2, 0, 2, 0],
  'E7': [0, 2, 0, 1, 0, 0],
  'D7': ['x', 'x', 0, 2, 1, 2],
  'G7': [3, 2, 0, 0, 0, 1],
  'B7': ['x', 2, 1, 2, 0, 2],

  // Minor 7 Open
  'Am7': ['x', 0, 2, 0, 1, 0],
  'Em7': [0, 2, 0, 0, 0, 0],
  'Dm7': ['x', 'x', 0, 2, 1, 1],

  // Major 7 Open
  'Cmaj7': ['x', 3, 2, 0, 0, 0],
  'Amaj7': ['x', 0, 2, 1, 2, 0],
  'Gmaj7': [3, 2, 0, 0, 0, 2],
  'Emaj7': [0, 2, 1, 1, 0, 0],
  'Dmaj7': ['x', 'x', 0, 2, 2, 2],
  'Fmaj7': ['x', 3, 3, 2, 1, 0],

  // Minor Major 7 Open
  'Ammaj7': ['x', 0, 2, 1, 1, 0],
  'Emmaj7': [0, 2, 1, 0, 0, 0],
  'Dmmaj7': ['x', 'x', 0, 2, 2, 1],

  // Add9 & 6th Open
  'Cadd9': ['x', 3, 2, 0, 3, 0],
  'Gadd9': [3, 2, 0, 2, 0, 3],
  'Dadd9': ['x', 'x', 0, 2, 3, 0], // note: Dadd9 has no 3rd if open 0 on str1; let's omit so Dadd9 gets F# or use [x,x,0,2,3,0] only for Dsus2!
  'Eadd9': [0, 2, 4, 1, 0, 0],
  'Aadd9': ['x', 0, 2, 4, 2, 0],
  'C6': ['x', 3, 2, 2, 1, 0],
  'G6': [3, 2, 0, 0, 0, 0],
  'D6': ['x', 'x', 0, 2, 0, 2],
  'A6': ['x', 0, 2, 2, 2, 2],
  'E6': [0, 2, 2, 1, 2, 0],
  'Am6': ['x', 0, 2, 2, 1, 2],
  'Em6': [0, 2, 2, 0, 2, 0],
  'Dm6': ['x', 'x', 0, 2, 0, 1],

  // Extended 9 / 11 Open
  'C9': ['x', 3, 2, 3, 3, 'x'],
  'G9': [3, 'x', 0, 2, 0, 1],
  'D9': ['x', 'x', 0, 2, 1, 0], // D(1), A(5), C(b7), E(9) - missing F# (3rd)! Better use C9-shape at fret 5: ['x',5,4,5,5,'x']
  'E9': [0, 2, 0, 1, 0, 2],
  'A9': ['x', 0, 2, 4, 2, 3],
  'Cmaj9': ['x', 3, 2, 4, 3, 'x'],
  'Gmaj9': [3, 2, 4, 2, 3, 'x'],
  'Dmaj9': ['x', 5, 4, 6, 5, 'x'],
  'Amaj9': ['x', 0, 2, 4, 2, 4],
  'Emaj9': [0, 2, 4, 1, 4, 0],
  'Am9': ['x', 0, 2, 4, 1, 0],
  'Em9': [0, 2, 0, 0, 0, 2],
  'E11': [0, 2, 0, 2, 3, 2],
  'A11': ['x', 0, 0, 0, 0, 0],
  'G11': [3, 'x', 3, 2, 1, 1],

  // Sus2 / Sus4 / 7sus4 Open
  'Csus2': ['x', 3, 0, 0, 1, 'x'],
  'Dsus2': ['x', 'x', 0, 2, 3, 0],
  'Asus2': ['x', 0, 2, 2, 0, 0],
  'Gsus2': [3, 0, 0, 0, 3, 3],
  'Esus2': [0, 2, 4, 4, 0, 0],
  'Csus4': ['x', 3, 3, 0, 1, 1],
  'Dsus4': ['x', 'x', 0, 2, 3, 3],
  'Esus4': [0, 2, 2, 2, 0, 0],
  'Asus4': ['x', 0, 2, 2, 3, 0],
  'Gsus4': [3, 3, 0, 0, 1, 3],
  'C7sus4': ['x', 3, 3, 3, 1, 1],
  'D7sus4': ['x', 'x', 0, 2, 1, 3],
  'A7sus4': ['x', 0, 2, 0, 3, 0],
  'E7sus4': [0, 2, 0, 2, 0, 0],
  'G7sus4': [3, 3, 0, 0, 1, 1],

  // Dim / Half-Dim / Aug Open
  'Cdim': ['x', 3, 4, 5, 4, 'x'],
  'Ddim': ['x', 'x', 0, 1, 3, 1],
  'Edim': [0, 1, 2, 0, 'x', 'x'],
  'Adim': ['x', 0, 1, 2, 1, 'x'],
  'Bdim': ['x', 2, 3, 4, 3, 'x'],
  'Cdim7': ['x', 3, 4, 2, 4, 'x'],
  'Ddim7': ['x', 'x', 0, 1, 0, 1],
  'Edim7': [0, 1, 2, 0, 2, 0],
  'Adim7': ['x', 0, 1, 2, 1, 2],
  'Bdim7': ['x', 2, 3, 1, 3, 'x'],
  'Cm7b5': ['x', 3, 4, 3, 4, 'x'],
  'Dm7b5': ['x', 'x', 0, 1, 1, 1],
  'Am7b5': ['x', 0, 1, 0, 1, 'x'],
  'Em7b5': [0, 1, 0, 0, 3, 0],
  'Bm7b5': ['x', 2, 3, 2, 3, 'x'],
  'Caug': ['x', 3, 2, 1, 1, 'x'],
  'Daug': ['x', 'x', 0, 3, 3, 2],
  'Eaug': [0, 3, 2, 1, 1, 0],
  'Aaug': ['x', 0, 3, 2, 2, 1],
  'Gaug': [3, 2, 1, 0, 0, 3],

  // Curated Popular Slash Chords
  'C/G': [3, 3, 2, 0, 1, 0],
  'C/E': [0, 3, 2, 0, 1, 0],
  'C/B': ['x', 2, 2, 0, 1, 0],
  'C/A#': ['x', 1, 2, 0, 1, 0],
  'D/F#': [2, 'x', 0, 2, 3, 2],
  'D/A': ['x', 0, 0, 2, 3, 2],
  'D/C': ['x', 3, 0, 2, 3, 2],
  'D/B': ['x', 2, 0, 2, 3, 2],
  'G/B': ['x', 2, 0, 0, 0, 3],
  'G/D': ['x', 'x', 0, 0, 0, 3],
  'G/F#': [2, 2, 0, 0, 0, 3],
  'G/F': [1, 2, 0, 0, 0, 3],
  'Am/G': [3, 0, 2, 2, 1, 0],
  'Am/F#': [2, 0, 2, 2, 1, 0],
  'Am/E': [0, 0, 2, 2, 1, 0],
  'Am/G#': [4, 0, 2, 2, 1, 0],
  'Am/C': ['x', 3, 2, 2, 1, 0],
  'F/C': ['x', 3, 3, 2, 1, 1],
  'F/A': ['x', 0, 3, 2, 1, 1],
  'F/G': [3, 'x', 3, 2, 1, 1],
  'A/C#': ['x', 4, 2, 2, 2, 0],
  'A/E': [0, 0, 2, 2, 2, 0],
  'A/G': [3, 0, 2, 2, 2, 0],
  'A/G#': [4, 0, 2, 2, 2, 0],
  'E/G#': [4, 2, 2, 1, 0, 0],
  'E/B': ['x', 2, 2, 1, 0, 0],
  'Em/B': ['x', 2, 2, 0, 0, 0],
  'Em/D': ['x', 'x', 0, 0, 0, 0],
  'Em/G': [3, 2, 2, 0, 0, 0],
  'Dm/C': ['x', 3, 0, 2, 3, 1],
  'Dm/A': ['x', 0, 0, 2, 3, 1],
  'Dm/F': [1, 'x', 0, 2, 3, 1],
  'C7/A#': ['x', 1, 2, 0, 1, 0],
  'G7/F': [1, 2, 0, 0, 0, 1],
  'A7/G': [3, 0, 2, 0, 2, 0],
};

// Remove open chord overrides that rely on missing 3rds/notes (like Dadd9 above)
delete OPEN_CHORDS['Dadd9'];
delete OPEN_CHORDS['D9'];

/**
 * Strictly validates a fret pattern against music theory & guitar playability.
 * Zero silent fallbacks: any wrong note, missing required degree, unplayable stretch, or wrong slash bass is rejected.
 */
function isValidGuitarShape(
  fretList: (number | 'x')[],
  rootPitch: number,
  chordType: string,
  intervals: number[],
  bassPitch: number | null
): boolean {
  if (fretList.length !== 6) return false;

  const soundingEntries: { stringNum: number; fret: number; pitch: number; relInterval: number }[] = [];

  for (let idx = 0; idx < 6; idx++) {
    const fret = fretList[idx];
    if (fret === 'x') continue;
    if (typeof fret !== 'number' || fret < 0 || fret > 18) return false;

    const stringNum = 6 - idx;
    const gString = GUITAR_STRINGS.find((s) => s.stringNumber === stringNum);
    if (!gString) return false;

    const openPitch = getChromaticIndex(gString.openNote);
    const pitch = (openPitch + fret) % 12;
    const relInterval = (pitch - rootPitch + 12) % 12;

    soundingEntries.push({ stringNum, fret, pitch, relInterval });
  }

  // Need at least 2 notes for power chord, 3+ for standard chords
  const minSounding = chordType === 'power5' ? 2 : 3;
  if (soundingEntries.length < minSounding) return false;

  // Check fret stretch for fretted fingers (open string 0 does not consume a finger)
  const fretted = soundingEntries.filter((e) => e.fret > 0).map((e) => e.fret);
  if (fretted.length > 0) {
    const minFret = Math.min(...fretted);
    const maxFret = Math.max(...fretted);
    if (maxFret - minFret > 4) return false;
  }

  // Allowed chord pitch intervals (mod 12)
  const allowedIntervals = new Set(intervals.map((i) => ((i % 12) + 12) % 12));

  // Lowest sounding string is index 0 (since soundingEntries goes from string 6 -> 1)
  const lowestNote = soundingEntries[0];

  if (bassPitch !== null) {
    // 1. Slash bass MUST match the lowest sounding string
    if (lowestNote.pitch !== bassPitch) return false;

    // 2. All upper strings (above lowest bass) MUST belong strictly to the chord formula tones
    for (let i = 1; i < soundingEntries.length; i++) {
      if (!allowedIntervals.has(soundingEntries[i].relInterval)) {
        return false;
      }
    }
  } else {
    // Standard chord: EVERY sounding note must belong to the chord formula tones
    for (const entry of soundingEntries) {
      if (!allowedIntervals.has(entry.relInterval)) {
        return false;
      }
    }
  }

  // Check required defining intervals for this chord type
  const required = REQUIRED_INTERVALS_BY_TYPE[chordType] || Array.from(allowedIntervals);
  const presentIntervals = new Set(soundingEntries.map((e) => e.relInterval));

  for (const req of required) {
    if (!presentIntervals.has(req)) {
      return false;
    }
  }

  return true;
}

function buildVoicing(
  id: string,
  name: string,
  root: string,
  intervals: number[],
  fretList: (number | 'x')[]
): ChordShapeVoicing {
  const numericFrets = fretList.filter((f): f is number => typeof f === 'number' && f > 0);
  const minF = numericFrets.length > 0 ? Math.min(...numericFrets) : 0;
  const maxF = numericFrets.length > 0 ? Math.max(...numericFrets) : 3;

  const hasOpenString = fretList.includes(0);
  const baseFret = hasOpenString ? 1 : (minF <= 2 ? 1 : minF);
  const endFret = Math.max(baseFret + 3, maxF);

  let barreInfo: BarreInfo | undefined = undefined;
  if (minF > 0 && !hasOpenString) {
    const stringsOnMinF: number[] = [];
    [6, 5, 4, 3, 2, 1].forEach((strNum, idx) => {
      if (fretList[idx] === minF) {
        stringsOnMinF.push(strNum);
      }
    });
    if (stringsOnMinF.length >= 2) {
      const maxStr = Math.max(...stringsOnMinF);
      const minStr = Math.min(...stringsOnMinF);
      if (maxStr - minStr >= 1) {
        barreInfo = {
          fret: minF,
          fromString: maxStr,
          toString: minStr,
        };
      }
    }
  }

  const positions: ChordStringPosition[] = [];
  const notesSeq: ChordShapeVoicing['notesSequence'] = [];

  [6, 5, 4, 3, 2, 1].forEach((strNum, idx) => {
    const fret = fretList[idx];
    const gString = GUITAR_STRINGS.find((s) => s.stringNumber === strNum)!;

    if (fret === 'x') {
      positions.push({
        stringNum: strNum,
        fret: 'x',
        note: null,
        degree: null,
        octave: null,
      });
    } else {
      const { note, octaveDiff } = getGuitarFretNote(gString.openNote, fret);
      const octave = gString.openOctave + octaveDiff;
      const degree = getDegreeLabel(root, note, intervals);

      positions.push({
        stringNum: strNum,
        fret,
        note,
        degree,
        octave,
      });

      notesSeq.push({
        stringNum: strNum,
        fret,
        note,
        degree,
        octave,
      });
    }
  });

  return {
    id,
    name,
    category: 'full',
    frets: fretList,
    fretRange: [baseFret, endFret],
    baseFret,
    barreInfo,
    positions,
    notesSequence: notesSeq,
  };
}

function getStringOpenPitch(stringNum: 6 | 5 | 4): number {
  const openMap = { 6: 'E', 5: 'A', 4: 'D' } as const;
  return getChromaticIndex(openMap[stringNum]);
}

function instantiateMovableTemplate(
  tpl: MovableTemplate,
  rootPitch: number
): { frets: (number | 'x')[]; rootFret: number } {
  const openPitch = getStringOpenPitch(tpl.rootString);
  let rootFret = (rootPitch - openPitch + 12) % 12;

  const numericOffsets = tpl.offsets.filter((o): o is number => typeof o === 'number');
  const minOffset = numericOffsets.length > 0 ? Math.min(...numericOffsets) : 0;

  // Shift entire grip up one octave if any relative offset would go below fret 0
  if (rootFret + minOffset < 0) {
    rootFret += 12;
  }

  const frets = tpl.offsets.map((offset) => {
    if (offset === 'x') return 'x';
    return rootFret + offset;
  });

  return { frets, rootFret };
}

/**
 * Generates validated full guitar chord voicings for any chord type & optional slash bass.
 * Strict: returns ONLY musically verified shapes (no fake fallbacks).
 */
export function getFullChordShapes(
  root: string,
  chordType: string,
  _chordNotes: string[],
  intervals: number[],
  bassNote?: string
): ChordShapeVoicing[] {
  const normalizedRoot = normalizeNoteName(root);
  if (!normalizedRoot) return [];
  const rootPitch = getChromaticIndex(normalizedRoot);
  if (rootPitch === -1) return [];

  const formula = CHORD_FORMULAS[chordType];
  const canonicalIntervals = formula ? formula.intervals : intervals;
  if (!canonicalIntervals || canonicalIntervals.length === 0) return [];

  let bassPitch: number | null = null;
  let normalizedBass: string | undefined = undefined;
  if (bassNote) {
    const normB = normalizeNoteName(bassNote);
    if (!normB) return []; // Invalid bass note -> strictly return empty
    normalizedBass = normB;
    bassPitch = getChromaticIndex(normB);
  }

  const shapes: ChordShapeVoicing[] = [];
  const tryPushShape = (id: string, name: string, frets: (number | 'x')[]) => {
    if (isValidGuitarShape(frets, rootPitch, chordType, canonicalIntervals, bassPitch)) {
      shapes.push(buildVoicing(id, name, normalizedRoot, canonicalIntervals, frets));
    }
  };

  // Dedicated Power Chord Handler (5 / power5)
  if (chordType === 'power5' || chordType === '5') {
    const eFret = (rootPitch - getChromaticIndex('E') + 12) % 12;
    const aFret = (rootPitch - getChromaticIndex('A') + 12) % 12;
    const dFret = (rootPitch - getChromaticIndex('D') + 12) % 12;

    if (bassPitch === null || bassPitch === rootPitch) {
      tryPushShape(
        'p5-s5-2s',
        aFret === 0 ? 'A5 Open (2-Senar)' : `Root Senar 5 (Fret ${aFret}) - 2 Senar`,
        ['x', aFret, aFret + 2, 'x', 'x', 'x']
      );
      tryPushShape(
        'p5-s5-3s',
        aFret === 0 ? 'A5 Open (3-Senar)' : `Root Senar 5 (Fret ${aFret}) - 3 Senar`,
        ['x', aFret, aFret + 2, aFret + 2, 'x', 'x']
      );
      tryPushShape(
        'p5-s6-2s',
        eFret === 0 ? 'E5 Open (2-Senar)' : `Root Senar 6 (Fret ${eFret}) - 2 Senar`,
        [eFret, eFret + 2, 'x', 'x', 'x', 'x']
      );
      tryPushShape(
        'p5-s6-3s',
        eFret === 0 ? 'E5 Open (3-Senar)' : `Root Senar 6 (Fret ${eFret}) - 3 Senar`,
        [eFret, eFret + 2, eFret + 2, 'x', 'x', 'x']
      );
      if (dFret <= 9) {
        tryPushShape(
          'p5-s4-2s',
          dFret === 0 ? 'D5 Open (2-Senar)' : `Root Senar 4 (Fret ${dFret}) - 2 Senar`,
          ['x', 'x', dFret, dFret + 2, 'x', 'x']
        );
      }
    } else {
      // Slash power chord (e.g. C5/G -> 5th in the bass): check inverted 5th shapes on str 6 or 5
      if ((rootPitch + 7) % 12 === bassPitch) {
        // Bass G on Str 6 same fret as A5 root on Str 5! e.g. [3, 3, 5, 'x', 'x', 'x'] = C5/G
        tryPushShape('p5-slash-6', `5th Bass (${normalizedRoot}5/${normalizedBass})`, [aFret, aFret, aFret + 2, 'x', 'x', 'x']);
        tryPushShape('p5-slash-5', `5th Bass Senar 5 (${normalizedRoot}5/${normalizedBass})`, ['x', dFret, dFret, dFret + 2, 'x', 'x']);
      }
    }

    const uniqueMap = new Map<string, ChordShapeVoicing>();
    shapes.forEach((s) => {
      const key = s.frets.join(',');
      if (!uniqueMap.has(key)) uniqueMap.set(key, s);
    });
    return Array.from(uniqueMap.values()).sort((a, b) => a.baseFret - b.baseFret);
  }

  const suffix = TYPE_TO_SUFFIX[chordType];
  const baseKey = suffix !== undefined ? `${normalizedRoot}${suffix}` : '';
  const templates = MOVABLE_TEMPLATES[chordType] || [];

  // 1. Collect candidate base-chord patterns (strictly matching chordType!)
  const basePatterns: { id: string; name: string; frets: (number | 'x')[] }[] = [];

  if (baseKey && OPEN_CHORDS[baseKey]) {
    basePatterns.push({
      id: 'open',
      name: 'Posisi Open',
      frets: OPEN_CHORDS[baseKey],
    });
  }

  templates.forEach((tpl) => {
    const { frets, rootFret } = instantiateMovableTemplate(tpl, rootPitch);
    const label = rootFret === 0 ? `${tpl.labelPrefix} (Open)` : `${tpl.labelPrefix} (Fret ${rootFret})`;
    basePatterns.push({
      id: `tpl-${tpl.idPrefix}`,
      name: label,
      frets,
    });
  });

  if (bassPitch === null) {
    // Standard (non-slash) chord: validate and push every shape
    basePatterns.forEach((p) => tryPushShape(p.id, p.name, p.frets));
  } else {
    // Slash Chord handling (STRICT: lowest sounding string MUST equal bassPitch!)
    const exactSlashKey = `${baseKey}/${normalizedBass}`;
    if (baseKey && OPEN_CHORDS[exactSlashKey]) {
      tryPushShape('slash-open', `Posisi Open (${exactSlashKey})`, OPEN_CHORDS[exactSlashKey]);
    }

    // Derive valid slash voicings from base patterns by matching/adjusting lowest bass string
    const str6OpenPitch = getChromaticIndex('E');
    const str5OpenPitch = getChromaticIndex('A');
    const str4OpenPitch = getChromaticIndex('D');

    const findMatchingFretsForString = (openP: number, targetP: number, windowFrets: number[]): number[] => {
      const base = (targetP - openP + 12) % 12;
      const candidates = [base, base + 12].filter((f) => f >= 0 && f <= 15);
      if (windowFrets.length === 0) return candidates;
      const minW = Math.min(...windowFrets);
      const maxW = Math.max(...windowFrets);
      return candidates.filter((f) => f === 0 || (Math.max(maxW, f) - Math.min(minW, f) <= 3));
    };

    basePatterns.forEach((p) => {
      // A. Already has the requested bass as its lowest sounding string?
      tryPushShape(`${p.id}-nat`, `${p.name} (/${normalizedBass})`, p.frets);

      // B. Muting lower strings if the remaining lowest string hits bassPitch
      for (let muteUpTo = 1; muteUpTo <= 3; muteUpTo++) {
        const sliced = p.frets.map((f, idx) => (idx < muteUpTo ? 'x' : f));
        tryPushShape(`${p.id}-inv${muteUpTo}`, `Inversi /${normalizedBass}`, sliced);
      }

      // C. Adding/replacing bass on String 6 (when base uses String 5..1 or String 6..1)
      const upperFretsFrom5 = p.frets.slice(1).filter((f): f is number => typeof f === 'number' && f > 0);
      const s6Frets = findMatchingFretsForString(str6OpenPitch, bassPitch!, upperFretsFrom5);
      s6Frets.forEach((f6) => {
        const modified: (number | 'x')[] = [f6, ...p.frets.slice(1)];
        const fullStr6Valid = isValidGuitarShape(modified, rootPitch, chordType, canonicalIntervals, bassPitch);
        if (fullStr6Valid) {
          tryPushShape(`${p.id}-s6-${f6}`, `${p.name} (Bass ${normalizedBass} Senar 6)`, modified);
        } else if (p.frets[1] !== 'x') {
          // Only mute string 5 if unmuted string 5 wasn't valid (e.g. D/F# [2, x, 0, 2, 3, 2])
          const withMuted5: (number | 'x')[] = [f6, 'x', ...p.frets.slice(2)];
          tryPushShape(`${p.id}-s6m5-${f6}`, `${p.name} (Bass ${normalizedBass} Senar 6)`, withMuted5);
        }
      });

      // D. Adding/replacing bass on String 5 (muting String 6)
      const upperFretsFrom4 = p.frets.slice(2).filter((f): f is number => typeof f === 'number' && f > 0);
      const s5Frets = findMatchingFretsForString(str5OpenPitch, bassPitch!, upperFretsFrom4);
      s5Frets.forEach((f5) => {
        const modified: (number | 'x')[] = ['x', f5, ...p.frets.slice(2)];
        tryPushShape(`${p.id}-s5-${f5}`, `${p.name} (Bass ${normalizedBass} Senar 5)`, modified);
      });

      // E. Replacing bass on String 4 (muting String 6 & 5)
      const upperFretsFrom3 = p.frets.slice(3).filter((f): f is number => typeof f === 'number' && f > 0);
      const s4Frets = findMatchingFretsForString(str4OpenPitch, bassPitch!, upperFretsFrom3);
      s4Frets.forEach((f4) => {
        const modified: (number | 'x')[] = ['x', 'x', f4, ...p.frets.slice(3)];
        tryPushShape(`${p.id}-s4-${f4}`, `${p.name} (Bass ${normalizedBass} Senar 4)`, modified);
      });
    });
  }

  // Deduplicate exact fret arrays and sort ergonomically (Open / lowest fret first)
  const uniqueMap = new Map<string, ChordShapeVoicing>();
  shapes.forEach((s) => {
    const key = s.frets.join(',');
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, s);
    }
  });

  const sorted = Array.from(uniqueMap.values()).sort((a, b) => {
    const aIsOpen = a.id === 'open' || a.id === 'slash-open';
    const bIsOpen = b.id === 'open' || b.id === 'slash-open';
    if (aIsOpen !== bIsOpen) return aIsOpen ? -1 : 1;

    if (a.baseFret !== b.baseFret) {
      return a.baseFret - b.baseFret;
    }

    // Prefer fuller voicings (more sounding strings) at the same fret position
    const aCount = a.frets.filter((f) => f !== 'x').length;
    const bCount = b.frets.filter((f) => f !== 'x').length;
    return bCount - aCount;
  });

  return bassPitch !== null ? sorted.slice(0, 6) : sorted;
}

// Generate Arpeggios & Triads across contiguous string groups
export function getTriadVoicings(
  root: string,
  chordNotes: string[],
  intervals: number[]
): ChordShapeVoicing[] {
  const normalizedRoot = normalizeNoteName(root);
  if (!normalizedRoot) return [];
  const targetNotes = chordNotes.map((n) => normalizeNoteName(n) || n.toUpperCase());
  if (targetNotes.length < 3) return [];

  const voicings: ChordShapeVoicing[] = [];

  if (targetNotes.length >= 4) {
    const groups4: { label: string; strings: [number, number, number, number] }[] = [
      { label: 'Senar 1-2-3-4', strings: [4, 3, 2, 1] },
      { label: 'Senar 2-3-4-5', strings: [5, 4, 3, 2] },
    ];

    groups4.forEach((grp) => {
      const [s4, s3, s2, s1] = grp.strings;
      const g4 = GUITAR_STRINGS.find((s) => s.stringNumber === s4)!;
      const g3 = GUITAR_STRINGS.find((s) => s.stringNumber === s3)!;
      const g2 = GUITAR_STRINGS.find((s) => s.stringNumber === s2)!;
      const g1 = GUITAR_STRINGS.find((s) => s.stringNumber === s1)!;

      for (let baseFret = 0; baseFret <= 9; baseFret++) {
        const f4 = baseFret;
        const f3 = baseFret;
        const f2 = baseFret;
        const f1 = baseFret;

        const n4 = getGuitarFretNote(g4.openNote, f4).note.toUpperCase();
        const n3 = getGuitarFretNote(g3.openNote, f3).note.toUpperCase();
        const n2 = getGuitarFretNote(g2.openNote, f2).note.toUpperCase();
        const n1 = getGuitarFretNote(g1.openNote, f1).note.toUpperCase();

        if (
          targetNotes.includes(n4) &&
          targetNotes.includes(n3) &&
          targetNotes.includes(n2) &&
          targetNotes.includes(n1)
        ) {
          const fretList: (number | 'x')[] = ['x', 'x', 'x', 'x', 'x', 'x'];
          [6, 5, 4, 3, 2, 1].forEach((sNum, sIdx) => {
            if (sNum === s4) fretList[sIdx] = f4;
            if (sNum === s3) fretList[sIdx] = f3;
            if (sNum === s2) fretList[sIdx] = f2;
            if (sNum === s1) fretList[sIdx] = f1;
          });

          const positions: ChordStringPosition[] = [];
          const notesSeq: ChordShapeVoicing['notesSequence'] = [];

          [6, 5, 4, 3, 2, 1].forEach((strNum, idx) => {
            const fret = fretList[idx];
            const gString = GUITAR_STRINGS.find((s) => s.stringNumber === strNum)!;
            if (fret === 'x') {
              positions.push({ stringNum: strNum, fret: 'x', note: null, degree: null, octave: null });
            } else {
              const { note, octaveDiff } = getGuitarFretNote(gString.openNote, fret as number);
              const octave = gString.openOctave + octaveDiff;
              const degree = getDegreeLabel(normalizedRoot, note, intervals);
              positions.push({ stringNum: strNum, fret: fret as number, note, degree, octave });
              notesSeq.push({ stringNum: strNum, fret: fret as number, note, degree, octave });
            }
          });

          voicings.push({
            id: `triad-4-${grp.label}-${baseFret}`,
            name: `${grp.label} (Fret ${baseFret || 'Open'})`,
            category: 'triad',
            frets: fretList,
            fretRange: [Math.max(1, baseFret), Math.max(4, baseFret + 3)],
            baseFret: Math.max(1, baseFret === 0 ? 1 : baseFret),
            positions,
            notesSequence: notesSeq,
          });
          break;
        }
      }
    });
  }

  return voicings;
}
