import { CHROMATIC_NOTES, GUITAR_STRINGS } from '../data/constants';
import { CHORD_FORMULAS } from '../data/chordFormulas';
import { getGuitarFretNote, normalizeNoteName } from './musicCalculations';

export type VoicingStyle = 'standard' | 'open-ambient' | 'shell-drop2' | 'slash';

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
  voicingStyle?: VoicingStyle;
  description?: string;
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
  if (semitones === 1) return intervals.includes(13) ? 'b9' : 'b2';
  if (semitones === 2) return intervals.includes(14) ? '9' : '2';
  if (semitones === 3) return intervals.includes(15) ? '#9' : 'b3';
  if (semitones === 4) return '3';
  if (semitones === 5) return intervals.includes(17) ? '11' : '4';
  if (semitones === 6) return intervals.includes(18) ? '#11' : 'b5';
  if (semitones === 7) return '5';
  if (semitones === 8) return intervals.includes(20) ? 'b13' : '#5';
  if (semitones === 9) {
    if (intervals.includes(6) && intervals.includes(9)) return 'bb7';
    return intervals.includes(21) ? '13' : '6';
  }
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
  madd9: [0, 3, 2],
  maj6: [0, 4, 9],
  m6: [0, 3, 9],
  maj69: [0, 4, 9, 2],
  dom9: [0, 4, 10, 2],
  maj9: [0, 4, 11, 2],
  m9: [0, 3, 10, 2],
  dom11: [0, 10, 2, 5],
  m11: [0, 3, 10, 5],
  dom13: [0, 4, 10, 9],
  m13: [0, 3, 10, 9],
  maj7sharp11: [0, 4, 11, 6],
  '7#9': [0, 4, 10, 3],
  '7b9': [0, 4, 10, 1],
  '7b13': [0, 4, 10, 8],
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
  madd9: 'madd9',
  maj6: '6',
  m6: 'm6',
  maj69: '6/9',
  dom9: '9',
  maj9: 'maj9',
  m9: 'm9',
  dom11: '11',
  m11: 'm11',
  dom13: '13',
  m13: 'm13',
  maj7sharp11: 'maj7#11',
  '7#9': '7#9',
  '7b9': '7b9',
  '7b13': '7b13',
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
  // offsets from root fret on strings [6, 5, 4, 3, 2, 1], 'x' means muted
  offsets: (number | 'x')[];
  description?: string;
}

// Verified standard movable templates across CAGED / full-neck systems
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
    { idPrefix: 'gadd9', labelPrefix: 'Gadd9-Shape', rootString: 6, offsets: [0, -1, -3, -1, 'x', 'x'] },
  ],
  madd9: [
    { idPrefix: 'cmadd9', labelPrefix: 'Cm(add9)-Shape', rootString: 5, offsets: ['x', 0, -2, -3, 0, 'x'] },
    { idPrefix: 'gmadd9', labelPrefix: 'Gm(add9)-Shape', rootString: 6, offsets: [0, -2, -3, -1, 'x', 'x'] },
  ],
  maj6: [
    { idPrefix: 'a6', labelPrefix: 'A6-Shape', rootString: 5, offsets: ['x', 0, 2, 2, 2, 2] },
    { idPrefix: 'd6', labelPrefix: 'D6-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 0, 2] },
    { idPrefix: 'c6', labelPrefix: 'C6-Shape', rootString: 5, offsets: ['x', 0, -1, -1, -2, -3] },
  ],
  m6: [
    { idPrefix: 'gm6', labelPrefix: 'Gm6-Shape', rootString: 6, offsets: [0, -2, -1, -3, 'x', 'x'] },
    { idPrefix: 'dm6', labelPrefix: 'Dm6-Shape', rootString: 4, offsets: ['x', 'x', 0, 2, 0, 1] },
  ],
  maj69: [
    { idPrefix: 'c69', labelPrefix: 'C6/9-Shape', rootString: 5, offsets: ['x', 0, -1, -1, 0, 0] },
    { idPrefix: 'g69', labelPrefix: 'G6/9-Shape', rootString: 6, offsets: [0, -1, -1, -1, 0, 0] },
  ],
  dom9: [
    { idPrefix: 'c9', labelPrefix: 'C9-Shape', rootString: 5, offsets: ['x', 0, -1, 0, 0, 0] },
    { idPrefix: 'e9', labelPrefix: 'E9-Shape', rootString: 6, offsets: [0, 2, 0, 1, 0, 2] },
  ],
  maj9: [
    { idPrefix: 'gmaj9', labelPrefix: 'Gmaj9-Shape', rootString: 6, offsets: [0, -1, 1, -1, 0, 'x'] },
  ],
  m9: [
    { idPrefix: 'cm9', labelPrefix: 'Cm9-Shape', rootString: 5, offsets: ['x', 0, -2, 0, 0, 0] },
    { idPrefix: 'em9', labelPrefix: 'Em9-Shape', rootString: 6, offsets: [0, 2, 0, 0, 0, 2] },
  ],
  dom11: [
    { idPrefix: 'a11', labelPrefix: 'A11-Shape', rootString: 5, offsets: ['x', 0, 0, 0, 0, 0] },
    { idPrefix: 'e11b', labelPrefix: 'E11-Shape', rootString: 6, offsets: [0, -3, 0, -3, -2, 'x'] },
  ],
  m11: [
    { idPrefix: 'am11', labelPrefix: 'Am11-Shape', rootString: 5, offsets: ['x', 0, 0, 0, 1, 0] },
    { idPrefix: 'em11f', labelPrefix: 'Em11-Full', rootString: 6, offsets: [0, -2, 0, 0, -2, -2] },
  ],
  dom13: [
    { idPrefix: 'e13', labelPrefix: 'E13-Shape', rootString: 6, offsets: [0, 2, 0, 1, 2, 0] },
    { idPrefix: 'a13', labelPrefix: 'A13-Shape', rootString: 5, offsets: ['x', 0, 2, 0, 2, 2] },
  ],
  m13: [
    { idPrefix: 'em13', labelPrefix: 'Em13-Shape', rootString: 6, offsets: [0, 2, 0, 0, 2, 0] },
    { idPrefix: 'am13', labelPrefix: 'Am13-Shape', rootString: 5, offsets: ['x', 0, 2, 0, 1, 2] },
  ],
  maj7sharp11: [
    { idPrefix: 'amaj7s11', labelPrefix: 'Amaj7#11-Shape', rootString: 5, offsets: ['x', 0, 1, 1, 2, 0] },
    { idPrefix: 'gmaj7s11f', labelPrefix: 'Gmaj7#11-Full', rootString: 6, offsets: [0, -1, 1, 1, -1, 'x'] },
  ],
  '7#9': [
    { idPrefix: 'e7s9', labelPrefix: 'E7#9-Hendrix', rootString: 5, offsets: ['x', 0, -1, 0, 1, 'x'] },
  ],
  '7b9': [
    { idPrefix: 'e7b9', labelPrefix: 'E7b9-Shape', rootString: 5, offsets: ['x', 0, -1, 0, -1, 'x'] },
    { idPrefix: 'g7b9f', labelPrefix: 'G7b9-Full', rootString: 6, offsets: [0, 2, 0, 1, 0, 1] },
  ],
  '7b13': [
    { idPrefix: 'a7b13', labelPrefix: 'A7b13-Full', rootString: 5, offsets: ['x', 0, 2, 0, 2, 1] },
    { idPrefix: 'e7b13f', labelPrefix: 'E7b13-Full', rootString: 6, offsets: [0, 2, 0, 1, 1, 0] },
  ],
  dim: [
    { idPrefix: 'edim', labelPrefix: 'Edim-Shape', rootString: 6, offsets: [0, 1, 2, 0, 'x', 'x'] },
    { idPrefix: 'adim', labelPrefix: 'Adim-Shape', rootString: 5, offsets: ['x', 0, 1, 2, 1, 'x'] },
    { idPrefix: 'ddim', labelPrefix: 'Ddim-Shape', rootString: 4, offsets: ['x', 'x', 0, 1, 3, 1] },
  ],
  dim7: [
    { idPrefix: 'edim7', labelPrefix: 'Edim7-Shape', rootString: 6, offsets: [0, 1, 2, 0, 2, 0] },
    { idPrefix: 'adim7', labelPrefix: 'Adim7-Shape', rootString: 5, offsets: ['x', 0, 1, -1, 1, 'x'] },
    { idPrefix: 'ddim7', labelPrefix: 'Ddim7-Shape', rootString: 4, offsets: ['x', 'x', 0, 1, 0, 1] },
  ],
  m7b5: [
    { idPrefix: 'em7b5f', labelPrefix: 'Em7b5-Full', rootString: 6, offsets: [0, 1, 0, 0, 'x', 'x'] },
    { idPrefix: 'am7b5', labelPrefix: 'Am7b5-Shape', rootString: 5, offsets: ['x', 0, 1, 0, 1, 'x'] },
    { idPrefix: 'dm7b5', labelPrefix: 'Dm7b5-Shape', rootString: 4, offsets: ['x', 'x', 0, 1, 1, 1] },
  ],
  aug: [
    { idPrefix: 'eaug', labelPrefix: 'Eaug-Shape', rootString: 6, offsets: [0, 'x', 2, 1, 1, 'x'] },
    { idPrefix: 'caug', labelPrefix: 'Caug-Shape', rootString: 5, offsets: ['x', 0, -1, -2, -2, 'x'] },
    { idPrefix: 'daug', labelPrefix: 'Daug-Shape', rootString: 4, offsets: ['x', 'x', 0, 3, 3, 2] },
  ],
  aug7: [
    { idPrefix: 'daug7', labelPrefix: 'Daug7-Shape', rootString: 4, offsets: ['x', 'x', 0, 3, 1, 2] },
    { idPrefix: 'aaug7f', labelPrefix: 'Caug7-Shape', rootString: 5, offsets: ['x', 0, 3, 0, 2, 1] },
  ],
};

// Dedicated Shell (3-4 senar tanpa 5th) & Drop-2 (senar 5-2 / 4-1) Voicings
const SHELL_DROP2_TEMPLATES: Record<string, MovableTemplate[]> = {
  major: [
    {
      idPrefix: 'spread-5',
      labelPrefix: 'Spread Triad (Senar 5-4-2)',
      rootString: 5,
      offsets: ['x', 0, 2, 'x', 2, 'x'],
      description: 'Spread triad terbuka 1-5-3, bersih untuk petikan/ambient',
    },
    {
      idPrefix: 'drop2-4',
      labelPrefix: 'Drop-2 (Senar 4-1)',
      rootString: 4,
      offsets: ['x', 'x', 0, -1, -2, -2],
      description: 'Voicing rapat di senar tipis (4-1) ala neo-soul & funk',
    },
  ],
  minor: [
    {
      idPrefix: 'm-spread-5',
      labelPrefix: 'Spread Triad Minor (Senar 5-4-2)',
      rootString: 5,
      offsets: ['x', 0, 2, 'x', 1, 'x'],
      description: 'Spread triad 1-5-b3 terbuka yang lebar & emosional',
    },
    {
      idPrefix: 'm-drop2-4',
      labelPrefix: 'Drop-2 Minor (Senar 4-1)',
      rootString: 4,
      offsets: ['x', 'x', 0, -2, -2, -2],
      description: 'Triad minor compact di senar atas (4-1)',
    },
  ],
  maj7: [
    {
      idPrefix: 'sh6-maj7',
      labelPrefix: 'Shell Voicing (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', 1, 1, 'x', 'x'],
      description: 'Shell R-7-3 super ringan untuk Jazz, R&B & City Pop',
    },
    {
      idPrefix: 'sh5-maj7',
      labelPrefix: 'Shell Voicing (Senar 5)',
      rootString: 5,
      offsets: ['x', 0, -1, 1, 'x', 'x'],
      description: 'Shell R-3-7 bersih tanpa nada berlebih',
    },
    {
      idPrefix: 'd2-52-maj7',
      labelPrefix: 'Drop-2 (Senar 5-2)',
      rootString: 5,
      offsets: ['x', 0, 2, 1, 2, 'x'],
      description: 'Drop-2 posisi root (1-5-7-3) di senar tengah',
    },
    {
      idPrefix: 'd3-62-maj7',
      labelPrefix: 'Drop-3 (Senar 6-4-3-2)',
      rootString: 6,
      offsets: [0, 'x', 1, 1, 0, 'x'],
      description: 'Drop-3 posisi root (1-7-3-5), senar 5 di-mute jari telunjuk/tengah',
    },
  ],
  dom7: [
    {
      idPrefix: 'sh6-dom7',
      labelPrefix: 'Shell Voicing (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', 0, 1, 'x', 'x'],
      description: 'Shell R-b7-3 klasik buat walking bass & comping jazz',
    },
    {
      idPrefix: 'sh5-dom7',
      labelPrefix: 'Shell Voicing (Senar 5)',
      rootString: 5,
      offsets: ['x', 0, -1, 0, 'x', 'x'],
      description: 'Shell R-3-b7 ringkas & punchy',
    },
    {
      idPrefix: 'd2-52-dom7',
      labelPrefix: 'Drop-2 (Senar 5-2)',
      rootString: 5,
      offsets: ['x', 0, 2, 0, 2, 'x'],
      description: 'Drop-2 posisi root (1-5-b7-3) di senar 5-2',
    },
  ],
  m7: [
    {
      idPrefix: 'sh6-m7',
      labelPrefix: 'Shell Voicing (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', 0, 0, 'x', 'x'],
      description: 'Shell R-b7-b3 empuk khas Neo-Soul & R&B',
    },
    {
      idPrefix: 'sh5-m7',
      labelPrefix: 'Shell Voicing (Senar 5)',
      rootString: 5,
      offsets: ['x', 0, -2, 0, 'x', 'x'],
      description: 'Shell R-b3-b7 rapi dan mudah digeser',
    },
    {
      idPrefix: 'd2-52-m7',
      labelPrefix: 'Drop-2 (Senar 5-2)',
      rootString: 5,
      offsets: ['x', 0, 2, 0, 1, 'x'],
      description: 'Drop-2 posisi root (1-5-b7-b3) di senar tengah',
    },
  ],
  mmaj7: [
    {
      idPrefix: 'sh6-mmaj7',
      labelPrefix: 'Shell Voicing (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', 1, 0, 'x', 'x'],
      description: 'Shell R-7-b3 bernuansa noir & dramatis',
    },
    {
      idPrefix: 'sh5-mmaj7',
      labelPrefix: 'Shell Voicing (Senar 5)',
      rootString: 5,
      offsets: ['x', 0, -2, 1, 'x', 'x'],
      description: 'Shell R-b3-7 ringkas di senar tengah',
    },
    {
      idPrefix: 'd2-52-mmaj7',
      labelPrefix: 'Drop-2 (Senar 5-2)',
      rootString: 5,
      offsets: ['x', 0, 2, 1, 1, 'x'],
      description: 'Drop-2 posisi root (1-5-7-b3)',
    },
  ],
  add9: [
    {
      idPrefix: 'sh5-add9',
      labelPrefix: 'Compact Color (Senar 5-2)',
      rootString: 5,
      offsets: ['x', 0, -1, -3, 0, 'x'],
      description: 'Voicing R-3-5-9 ringan tanpa senar 1',
    },
    {
      idPrefix: 'd2-41-add9',
      labelPrefix: 'Drop-2 (Senar 4-1)',
      rootString: 4,
      offsets: ['x', 'x', 0, -1, -2, 0],
      description: 'Spread add9 (1-3-5-9) di 4 senar atas yang berkilau',
    },
  ],
  madd9: [
    {
      idPrefix: 'd2-41-madd9',
      labelPrefix: 'Drop-2 (Senar 4-1)',
      rootString: 4,
      offsets: ['x', 'x', 0, -2, -2, 0],
      description: 'Voicing ballad di senar 4-1 (1-b3-5-9)',
    },
    {
      idPrefix: 'sh6-madd9',
      labelPrefix: 'Compact Color (Senar 6-4-3-2)',
      rootString: 6,
      offsets: [0, -2, -3, 0, 'x', 'x'],
      description: 'Voicing rendah R-b3-5-9 di senar 6-3 (tidak ada di atasnya)',
    },
  ],
  maj6: [
    {
      idPrefix: 'sh6-maj6',
      labelPrefix: 'Shell Voicing (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', -1, 1, 'x', 'x'],
      description: 'Shell R-6-3 ringan untuk swing & bossa nova',
    },
    {
      idPrefix: 'd3-62-maj6',
      labelPrefix: 'Drop-3 Maj6 (Senar 6-4-3-2)',
      rootString: 6,
      offsets: [0, 'x', -1, 1, 0, 'x'],
      description: 'Drop-3 hangat (1-6-3-5) tanpa memetik senar 5',
    },
    {
      idPrefix: 'sh5-maj6',
      labelPrefix: 'Shell Voicing (Senar 5)',
      rootString: 5,
      offsets: ['x', 0, -1, -1, 'x', 'x'],
      description: 'Shell R-3-6 rapi di senar tengah',
    },
  ],
  m6: [
    {
      idPrefix: 'sh6-m6',
      labelPrefix: 'Shell Voicing (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', -1, 0, 'x', 'x'],
      description: 'Shell R-6-b3 khas jazz minor & bossa',
    },
    {
      idPrefix: 'd3-62-m6',
      labelPrefix: 'Drop-3 Min6 (Senar 6-4-3-2)',
      rootString: 6,
      offsets: [0, 'x', -1, 0, 0, 'x'],
      description: 'Drop-3 minor 6 (1-6-b3-5) dengan senar 5 di-mute',
    },
    {
      idPrefix: 'sh5-m6',
      labelPrefix: 'Shell Voicing (Senar 5)',
      rootString: 5,
      offsets: ['x', 0, -2, -1, 'x', 'x'],
      description: 'Shell R-b3-6 ringkas',
    },
  ],
  maj69: [
    {
      idPrefix: 'sh5-69',
      labelPrefix: 'Shell 6/9 (Senar 5-2)',
      rootString: 5,
      offsets: ['x', 0, -1, -1, 0, 'x'],
      description: 'Voicing R-3-6-9 hangat tanpa bar penuh',
    },
    {
      idPrefix: 'd2-41-69',
      labelPrefix: 'Drop-2 6/9 (Senar 4-1)',
      rootString: 4,
      offsets: ['x', 'x', 0, -1, 0, 0],
      description: 'Drop-2 di senar 4-1 untuk ending jazz yang manis',
    },
  ],
  dom9: [
    {
      idPrefix: 'sh5-9',
      labelPrefix: 'Shell 9 (Senar 5-2)',
      rootString: 5,
      offsets: ['x', 0, -1, 0, 0, 'x'],
      description: 'Shell R-3-b7-9 standar funk & soul',
    },
    {
      idPrefix: 'd2-41-9',
      labelPrefix: 'Drop-2 9 (Senar 4-1)',
      rootString: 4,
      offsets: ['x', 'x', 0, -1, 1, 0],
      description: 'Drop-2 (1-3-b7-9) di senar 4-1 yang renyah',
    },
  ],
  maj9: [
    {
      idPrefix: 'sh5-maj9',
      labelPrefix: 'Shell Maj9 (Senar 5-2)',
      rootString: 5,
      offsets: ['x', 0, -1, 1, 0, 'x'],
      description: 'Shell R-3-7-9 dreamy untuk R&B & city pop',
    },
    {
      idPrefix: 'd2-41-maj9',
      labelPrefix: 'Drop-2 Maj9 (Senar 4-1)',
      rootString: 4,
      offsets: ['x', 'x', 0, -1, 2, 0],
      description: 'Drop-2 (1-3-7-9) di senar tipis yang lapang',
    },
  ],
  m9: [
    {
      idPrefix: 'sh5-m9',
      labelPrefix: 'Shell Min9 (Senar 5-2)',
      rootString: 5,
      offsets: ['x', 0, -2, 0, 0, 'x'],
      description: 'Shell R-b3-b7-9 favorit lagu Neo-Soul',
    },
    {
      idPrefix: 'd2-41-m9',
      labelPrefix: 'Drop-2 Min9 (Senar 4-1)',
      rootString: 4,
      offsets: ['x', 'x', 0, -2, 1, 0],
      description: 'Drop-2 (1-b3-b7-9) di senar 4-1',
    },
  ],
  m11: [
    {
      idPrefix: 'sh6-m11',
      labelPrefix: 'Shell Min11 (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', 0, 0, -2, 'x'],
      description: 'Shell m11 paling nyaman (1-b7-b3-11), hanya beda 2 fret',
    },
    {
      idPrefix: 'sh5-m11',
      labelPrefix: 'Compact Min11 (Senar 5-2)',
      rootString: 5,
      offsets: ['x', 0, 0, 0, 1, 'x'],
      description: 'Voicing 1-11-b7-b3 yang rapi di senar tengah',
    },
  ],
  dom11: [
    {
      idPrefix: 'sh5-11',
      labelPrefix: 'Compact 11 (Senar 5-2)',
      rootString: 5,
      offsets: ['x', 0, 0, 0, 0, 'x'],
      description: 'Voicing 1-11-b7-9 super gampang (1 jari rata)',
    },
    {
      idPrefix: 'sh6-11',
      labelPrefix: 'Drop-3 11 (Senar 6-4-3-2)',
      rootString: 6,
      offsets: [0, 'x', 0, -1, -2, 'x'],
      description: 'Voicing R-b7-9-11 ringan di 4 senar tanpa senar 5',
    },
  ],
  dom13: [
    {
      idPrefix: 'sh6-13',
      labelPrefix: 'Shell 13 (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', 0, 1, 2, 'x'],
      description: 'Shell R-b7-3-13 klasik jazz comping',
    },
    {
      idPrefix: 'sh5-13',
      labelPrefix: 'Shell 13 (Senar 5)',
      rootString: 5,
      offsets: ['x', 0, 'x', 0, 2, 2],
      description: 'Voicing R-b7-3-13 di senar atas yang terang',
    },
  ],
  m13: [
    {
      idPrefix: 'sh6-m13',
      labelPrefix: 'Shell Min13 (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', 0, 0, 2, 'x'],
      description: 'Shell R-b7-b3-13 bernuansa Dorian modern',
    },
    {
      idPrefix: 'sh5-m13',
      labelPrefix: 'Shell Min13 (Senar 5-1)',
      rootString: 5,
      offsets: ['x', 0, 'x', 0, 1, 2],
      description: 'Voicing R-b7-b3-13 bersih tanpa senar 4',
    },
  ],
  maj7sharp11: [
    {
      idPrefix: 'sh6-maj7s11',
      labelPrefix: 'Shell Lydian (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', 1, 1, -1, 'x'],
      description: 'Shell R-7-3-#11 melayang khas suara Lydian',
    },
    {
      idPrefix: 'sh5-maj7s11',
      labelPrefix: 'Shell Lydian (Senar 5)',
      rootString: 5,
      offsets: ['x', 0, 1, 1, 2, 'x'],
      description: 'Shell R-#11-7-3 ringan & modern',
    },
  ],
  '7#9': [
    {
      idPrefix: 'sh6-7s9',
      labelPrefix: 'Shell 7#9 (Senar 6)',
      rootString: 6,
      offsets: [0, -1, 0, 0, 'x', 'x'],
      description: 'Shell tight R-3-b7-#9 beda 1 fret saja',
    },
    {
      idPrefix: 'd2-41-7s9',
      labelPrefix: 'Drop-2 7#9 (Senar 4-1)',
      rootString: 4,
      offsets: ['x', 'x', 0, -1, 1, 1],
      description: 'Drop-2 7#9 (1-3-b7-#9) tajam di senar atas',
    },
  ],
  '7b9': [
    {
      idPrefix: 'sh6-7b9',
      labelPrefix: 'Shell 7b9 (Senar 6)',
      rootString: 6,
      offsets: [0, -1, 0, -2, 'x', 'x'],
      description: 'Shell R-3-b7-b9 di senar bass-tengah',
    },
    {
      idPrefix: 'sh4-7b9',
      labelPrefix: 'Drop-2 7b9 (Senar 4-1)',
      rootString: 4,
      offsets: ['x', 'x', 0, -1, 1, -2],
      description: 'Drop-2 7b9 (1-3-b7-b9) ringkas di 4 senar atas',
    },
  ],
  '7b13': [
    {
      idPrefix: 'sh6-7b13',
      labelPrefix: 'Shell 7b13 (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', 0, 1, 1, 'x'],
      description: 'Shell R-b7-3-b13 favorit turnaround Neo-Soul',
    },
    {
      idPrefix: 'sh5-7b13',
      labelPrefix: 'Shell 7b13 (Senar 5)',
      rootString: 5,
      offsets: ['x', 0, 'x', 0, 2, 1],
      description: 'Shell R-b7-3-b13 jernih di senar 5-1',
    },
  ],
  m7b5: [
    {
      idPrefix: 'sh6-m7b5',
      labelPrefix: 'Shell ø7 (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', 0, 0, -1, 'x'],
      description: 'Voicing half-diminished standar ii-V minor',
    },
    {
      idPrefix: 'd2-52-m7b5',
      labelPrefix: 'Shell ø7 (Senar 5-1)',
      rootString: 5,
      offsets: ['x', 0, 'x', 0, 1, -1],
      description: 'Shell R-b7-b3-b5 bening di senar atas',
    },
  ],
  dim7: [
    {
      idPrefix: 'sh6-dim7',
      labelPrefix: 'Shell Dim7 (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', -1, 0, -1, 'x'],
      description: 'Voicing dim7 simetris (geser tiap 3 fret)',
    },
    {
      idPrefix: 'sh5-dim7',
      labelPrefix: 'Shell Dim7 (Senar 5-1)',
      rootString: 5,
      offsets: ['x', 0, 'x', -1, 1, -1],
      description: 'Shell dim7 R-bb7-b3-b5 di senar atas',
    },
  ],
  sus2: [
    {
      idPrefix: 'sh5-sus2',
      labelPrefix: 'Spread Sus2 (Senar 5-4-2)',
      rootString: 5,
      offsets: ['x', 0, 2, 'x', 0, 'x'],
      description: 'Spread 1-5-2 ringkas 3 senar yang lapang',
    },
  ],
  sus4: [
    {
      idPrefix: 'sh5-sus4',
      labelPrefix: 'Spread Sus4 (Senar 5-4-2)',
      rootString: 5,
      offsets: ['x', 0, 2, 'x', 3, 'x'],
      description: 'Spread 1-5-4 ringan sebelum resolusi ke mayor',
    },
  ],
  '7sus4': [
    {
      idPrefix: 'sh6-7sus4',
      labelPrefix: 'Shell 7sus4 (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', 0, 2, 'x', 'x'],
      description: 'Shell R-b7-4 modern untuk soul & gospel',
    },
    {
      idPrefix: 'sh5-7sus4',
      labelPrefix: 'Shell 7sus4 (Senar 5)',
      rootString: 5,
      offsets: ['x', 0, 0, 0, 'x', 'x'],
      description: 'Shell R-4-b7 1 jari super praktis (senar 5-3)',
    },
  ],
  dim: [
    {
      idPrefix: 'sh5-dim',
      labelPrefix: 'Spread Dim (Senar 5-4-2)',
      rootString: 5,
      offsets: ['x', 0, 1, 'x', 1, 'x'],
      description: 'Triad dim terbuka 1-b5-b3 hanya beda 1 fret',
    },
  ],
  aug: [
    {
      idPrefix: 'sh5-aug',
      labelPrefix: 'Triad Aug (Senar 5-3)',
      rootString: 5,
      offsets: ['x', 0, -1, -2, 'x', 'x'],
      description: 'Triad aug rapi di senar 5-3 (1-3-#5)',
    },
    {
      idPrefix: 'sh4-aug',
      labelPrefix: 'Triad Aug (Senar 4-2)',
      rootString: 4,
      offsets: ['x', 'x', 0, -1, -1, 'x'],
      description: 'Triad aug rapat di senar 4-2',
    },
  ],
  aug7: [
    {
      idPrefix: 'sh6-aug7',
      labelPrefix: 'Shell Aug7 (Senar 6)',
      rootString: 6,
      offsets: [0, 'x', 0, 1, 1, 'x'],
      description: 'Shell R-b7-3-#5 standar jazz (senar 5 di-mute)',
    },
    {
      idPrefix: 'sh5-aug7',
      labelPrefix: 'Compact Aug7 (Senar 5-1)',
      rootString: 5,
      offsets: ['x', 0, 'x', 0, 2, 1],
      description: 'Voicing 4-senar R-b7-3-#5 tanpa senar 4',
    },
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
  'Fmaj7': ['x', 'x', 3, 2, 1, 0],

  // Minor Major 7 Open
  'Ammaj7': ['x', 0, 2, 1, 1, 0],
  'Emmaj7': [0, 2, 1, 0, 0, 0],
  'Dmmaj7': ['x', 'x', 0, 2, 2, 1],

  // Add9 / MinorAdd9 / 6th / 6/9 Open
  'Cadd9': ['x', 3, 2, 0, 3, 0],
  'Gadd9': [3, 2, 0, 2, 0, 3],
  'Eadd9': [0, 2, 4, 1, 0, 0],
  'Aadd9': ['x', 0, 2, 4, 2, 0],
  'Emadd9': [0, 2, 4, 0, 0, 0],
  'Amadd9': ['x', 0, 2, 4, 1, 0],
  'C6': ['x', 3, 2, 2, 1, 0],
  'G6': [3, 2, 0, 0, 0, 0],
  'D6': ['x', 'x', 0, 2, 0, 2],
  'A6': ['x', 0, 2, 2, 2, 2],
  'E6': [0, 2, 2, 1, 2, 0],
  'Am6': ['x', 0, 2, 2, 1, 2],
  'Em6': [0, 2, 2, 0, 2, 0],
  'Dm6': ['x', 'x', 0, 2, 0, 1],
  'C6/9': ['x', 3, 2, 2, 3, 0],
  'G6/9': [3, 2, 0, 2, 0, 0],
  'A6/9': ['x', 0, 4, 4, 2, 2],
  'E6/9': [0, 'x', 2, 1, 2, 2],

  // Extended 9 / 11 / 13 / Lydian Open
  'C9': ['x', 3, 2, 3, 3, 'x'],
  'G9': [3, 'x', 0, 2, 0, 1],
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
  'Em11': [0, 0, 0, 0, 0, 0],
  'Am11': ['x', 0, 0, 0, 1, 0],
  'F#m11': [2, 4, 4, 2, 0, 0],
  'E13': [0, 2, 0, 1, 2, 0],
  'A13': ['x', 0, 2, 0, 2, 2],
  'G13': [3, 'x', 3, 4, 5, 0],
  'Em13': [0, 2, 0, 0, 2, 0],
  'Am13': ['x', 0, 2, 0, 1, 2],
  'Cmaj7#11': ['x', 3, 2, 0, 0, 2],
  'Fmaj7#11': [1, 3, 3, 2, 0, 0],
  'Gmaj7#11': [3, 2, 0, 0, 2, 2],
  'E7#9': [0, 2, 0, 1, 3, 3],
  'E7b9': [0, 2, 0, 1, 0, 1],
  'A7b9': ['x', 0, 2, 3, 2, 3],
  'E7b13': [0, 2, 0, 1, 1, 0],
  'A7b13': ['x', 0, 3, 0, 2, 1],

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

  // Curated Popular Slash Chords & Bass Inversions
  'C/G': [3, 3, 2, 0, 1, 0],
  'C/E': [0, 3, 2, 0, 1, 0],
  'C/B': ['x', 2, 2, 0, 1, 0],
  'C/A#': ['x', 1, 2, 0, 1, 0],
  'Cadd9/E': [0, 3, 2, 0, 3, 0],
  'Cadd9/G': [3, 3, 2, 0, 3, 0],
  'Cmaj7/G': [3, 3, 2, 0, 0, 0],
  'Cmaj7/E': [0, 3, 2, 0, 0, 0],
  'D/F#': [2, 'x', 0, 2, 3, 2],
  'D/A': ['x', 0, 0, 2, 3, 2],
  'D/C': ['x', 3, 0, 2, 3, 2],
  'D/B': ['x', 2, 0, 2, 3, 2],
  'Dadd9/F#': [2, 0, 0, 2, 3, 0],
  'G/B': ['x', 2, 0, 0, 0, 3],
  'G/D': ['x', 'x', 0, 0, 0, 3],
  'G/F#': [2, 2, 0, 0, 0, 3],
  'G/F': [1, 2, 0, 0, 0, 3],
  'G6/B': ['x', 2, 0, 0, 0, 0],
  'Am/G': [3, 0, 2, 2, 1, 0],
  'Am/F#': [2, 0, 2, 2, 1, 0],
  'Am/E': [0, 0, 2, 2, 1, 0],
  'Am/G#': [4, 0, 2, 2, 1, 0],
  'Am/C': ['x', 3, 2, 2, 1, 0],
  'Am7/G': [3, 0, 2, 0, 1, 0],
  'Am7/C': ['x', 3, 2, 0, 1, 0],
  'F/C': ['x', 3, 3, 2, 1, 1],
  'F/A': ['x', 0, 3, 2, 1, 1],
  'F/G': [3, 'x', 3, 2, 1, 1],
  'Fmaj7/C': ['x', 3, 3, 2, 1, 0],
  'Fmaj7/G': [3, 'x', 3, 2, 1, 0],
  'A/C#': ['x', 4, 2, 2, 2, 0],
  'A/E': [0, 0, 2, 2, 2, 0],
  'A/G': [3, 0, 2, 2, 2, 0],
  'A/G#': [4, 0, 2, 2, 2, 0],
  'E/G#': [4, 2, 2, 1, 0, 0],
  'E/B': ['x', 2, 2, 1, 0, 0],
  'Em/B': ['x', 2, 2, 0, 0, 0],
  'Em/D': ['x', 'x', 0, 0, 0, 0],
  'Em/G': [3, 2, 2, 0, 0, 0],
  'Em7/D': ['x', 'x', 0, 0, 0, 0],
  'Dm/C': ['x', 3, 0, 2, 3, 1],
  'Dm/A': ['x', 0, 0, 2, 3, 1],
  'Dm/F': [1, 'x', 0, 2, 3, 1],
  'Dm7/G': [3, 'x', 0, 2, 1, 1],
  'C7/A#': ['x', 1, 2, 0, 1, 0],
  'G7/F': [1, 2, 0, 0, 0, 1],
  'A7/G': [3, 0, 2, 0, 2, 0],
};

/**
 * Checks whether a fret pattern is genuinely playable by a human left hand (max 4 fingers, valid barre physics).
 * Returns the detected physically valid barre (if any) so diagram rendering matches real hand mechanics.
 */
function analyzeGuitarPlayability(
  fretList: (number | 'x')[]
): { playable: boolean; barre?: BarreInfo } {
  if (fretList.length !== 6) return { playable: false };

  const fretted = fretList
    .map((f, idx) => ({ idx, strNum: 6 - idx, fret: f }))
    .filter((e): e is { idx: number; strNum: number; fret: number } => typeof e.fret === 'number' && e.fret > 0);

  if (fretted.length === 0) return { playable: true };

  const minF = Math.min(...fretted.map((e) => e.fret));
  const maxF = Math.max(...fretted.map((e) => e.fret));
  // Strict 4-fret hand window (max 3 frets between lowest and highest fretted finger)
  if (maxF - minF > 3) return { playable: false };

  // Helper to check if barring fret `B` is physically valid
  const getValidBarreForFret = (B: number): { barre: BarreInfo; coveredCount: number } | null => {
    const onB = fretted.filter((e) => e.fret === B);
    if (onB.length < 2) return null;

    if (B > minF) {
      // Upper-finger treble mini-barre (e.g., ring/pinky barring strings 3-2-1 in C9 / Cm9 / A6)
      // Must be a contiguous suffix block ending at string 1 (idx 5) of length >= 2
      if (fretList[5] !== B) return null;
      let startIdx = 5;
      while (startIdx > 0 && fretList[startIdx - 1] === B) {
        startIdx--;
      }
      const len = 6 - startIdx;
      if (len < 2) return null;
      return {
        barre: {
          fret: B,
          fromString: 6 - startIdx,
          toString: 1,
        },
        coveredCount: len,
      };
    }

    // Standard index barre at minF
    const firstIdx = onB[0].idx;
    const lastIdx = onB[onB.length - 1].idx;

    // 1. Cannot barre across an open string (0), a lower fret (< B), or a dead gap ('x')
    for (let k = firstIdx; k <= lastIdx; k++) {
      const f = fretList[k];
      if (f === 'x' || f < B) return null;
    }

    // 2. If 5+ fretted strings are held, an open string on treble side (k > lastIdx) blocks laying a flat barre finger
    if (fretted.length >= 5) {
      for (let k = lastIdx + 1; k < 6; k++) {
        if (fretList[k] === 0) return null;
      }
    }

    return {
      barre: {
        fret: B,
        fromString: 6 - firstIdx,
        toString: 6 - lastIdx,
      },
      coveredCount: onB.length,
    };
  };

  // <= 4 fretted strings: achievable with 1 finger per note; detect clean barre on minF (when no open string) or treble mini-barre
  if (fretted.length <= 4) {
    const hasOpen = fretList.includes(0);
    const minBarre = !hasOpen ? getValidBarreForFret(minF) : null;
    if (minBarre) return { playable: true, barre: minBarre.barre };
    const candidateFrets = Array.from(new Set(fretted.map((e) => e.fret))).filter((f) => f > minF).sort((a, b) => a - b);
    for (const bf of candidateFrets) {
      const mini = getValidBarreForFret(bf);
      if (mini) return { playable: true, barre: mini.barre };
    }
    return { playable: true };
  }

  // 5 or 6 fretted strings -> MUST have a valid barre reducing required fingers to <= 4
  const candidateFrets = Array.from(new Set(fretted.map((e) => e.fret))).sort((a, b) => a - b);
  for (const bFret of candidateFrets) {
    const candidate = getValidBarreForFret(bFret);
    if (!candidate) continue;
    const totalFingers = 1 + (fretted.length - candidate.coveredCount);
    if (totalFingers <= 4) {
      return { playable: true, barre: candidate.barre };
    }
  }

  return { playable: false };
}

/**
 * Strictly validates a fret pattern against music theory, acoustic bass pitch, & guitar playability.
 * Zero silent fallbacks: any wrong note, missing required degree, >4-finger grip, unplayable stretch, or wrong bass note is rejected.
 */
function isValidGuitarShape(
  fretList: (number | 'x')[],
  rootPitch: number,
  chordType: string,
  intervals: number[],
  bassPitch: number | null
): boolean {
  if (fretList.length !== 6) return false;

  const soundingEntries: { stringNum: number; fret: number; pitch: number; midi: number; relInterval: number }[] = [];

  for (let idx = 0; idx < 6; idx++) {
    const fret = fretList[idx];
    if (fret === 'x') continue;
    if (typeof fret !== 'number' || fret < 0 || fret > 18) return false;

    const stringNum = 6 - idx;
    const gString = GUITAR_STRINGS.find((s) => s.stringNumber === stringNum);
    if (!gString) return false;

    const openPitch = getChromaticIndex(gString.openNote);
    const pitch = (openPitch + fret) % 12;
    const midi = (gString.openOctave + 1) * 12 + openPitch + fret;
    const relInterval = (pitch - rootPitch + 12) % 12;

    soundingEntries.push({ stringNum, fret, pitch, midi, relInterval });
  }

  // Need at least 2 notes for power chord, 3+ for standard chords
  const minSounding = chordType === 'power5' ? 2 : 3;
  if (soundingEntries.length < minSounding) return false;

  // Verify 4-finger / valid barre playability & stretch (<= 3 frets)
  if (!analyzeGuitarPlayability(fretList).playable) {
    return false;
  }

  // Enforce acoustic bass correctness:
  // 1) Lowest sounding string must match requested bass (or root if non-slash)
  // 2) No thinner/upper string (e.g. an open string 5 or 4) may ring LOWER in MIDI pitch than the bass note!
  const lowestNote = soundingEntries[0];
  const expectedBassPitch = bassPitch !== null ? bassPitch : rootPitch;
  if (lowestNote.pitch !== expectedBassPitch) return false;
  for (let i = 1; i < soundingEntries.length; i++) {
    if (soundingEntries[i].midi < lowestNote.midi) return false;
  }

  // Allowed chord pitch intervals (mod 12)
  const allowedIntervals = new Set(intervals.map((i) => ((i % 12) + 12) % 12));

  if (bassPitch !== null) {
    // Upper strings (above lowest bass) MUST belong strictly to the chord formula tones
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
  fretList: (number | 'x')[],
  voicingStyle: VoicingStyle = 'standard',
  description?: string
): ChordShapeVoicing {
  const numericFrets = fretList.filter((f): f is number => typeof f === 'number' && f > 0);
  const minF = numericFrets.length > 0 ? Math.min(...numericFrets) : 0;
  const maxF = numericFrets.length > 0 ? Math.max(...numericFrets) : 3;

  const hasOpenString = fretList.includes(0);
  const baseFret = hasOpenString && maxF <= 4 ? 1 : (minF <= 2 && maxF <= 4 ? 1 : minF);
  const endFret = Math.max(baseFret + 3, maxF);

  const { barre: barreInfo } = analyzeGuitarPlayability(fretList);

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
    voicingStyle,
    description,
    frets: fretList,
    fretRange: [baseFret, endFret],
    baseFret,
    barreInfo,
    positions,
    notesSequence: notesSeq,
  };
}

function getStringOpenPitch(stringNum: 6 | 5 | 4 | 3 | 2 | 1): number {
  const openMap = { 6: 'E', 5: 'A', 4: 'D', 3: 'G', 2: 'B', 1: 'E' } as const;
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
 * Discovers playable Open-String / Ambient voicings up the neck (where treble strings ring open `0`).
 * Strictly validated so only genuine, ergonomic grips are returned.
 */
function discoverOpenAmbientVoicings(
  rootPitch: number,
  chordType: string,
  intervals: number[]
): { frets: (number | 'x')[]; name: string; description: string; score: number }[] {
  if (chordType === 'power5' || chordType === '5') return [];

  const allowedIntervals = new Set(intervals.map((i) => ((i % 12) + 12) % 12));
  const openTrebleValid: Record<number, boolean> = {
    3: allowedIntervals.has((getStringOpenPitch(3) - rootPitch + 12) % 12), // G
    2: allowedIntervals.has((getStringOpenPitch(2) - rootPitch + 12) % 12), // B
    1: allowedIntervals.has((getStringOpenPitch(1) - rootPitch + 12) % 12), // E
  };

  // Need at least one open treble string (1, 2, or 3) to belong to this chord
  if (!openTrebleValid[1] && !openTrebleValid[2] && !openTrebleValid[3]) {
    return [];
  }

  const stringOpenPitches = [6, 5, 4, 3, 2, 1].map((s) =>
    getStringOpenPitch(s as 6 | 5 | 4 | 3 | 2 | 1)
  );

  const candidates: { frets: (number | 'x')[]; name: string; description: string; score: number }[] = [];

  // Search Root anchored on String 6 or String 5
  const anchorConfigs: { bassIdx: number; rootFrets: number[] }[] = [
    {
      bassIdx: 0, // String 6
      rootFrets: [
        (rootPitch - stringOpenPitches[0] + 12) % 12,
        ((rootPitch - stringOpenPitches[0] + 12) % 12) + 12,
      ].filter((f) => f <= 11),
    },
    {
      bassIdx: 1, // String 5
      rootFrets: [
        (rootPitch - stringOpenPitches[1] + 12) % 12,
        ((rootPitch - stringOpenPitches[1] + 12) % 12) + 12,
      ].filter((f) => f <= 11),
    },
  ];

  for (const cfg of anchorConfigs) {
    for (const rf of cfg.rootFrets) {
      const windowMin = Math.max(1, rf === 0 ? 1 : rf - 1);
      const windowMax = Math.min(12, rf === 0 ? 4 : rf + 3);

      // Build allowed fret options for strings above the bass
      const optionsPerIdx: (number | 'x')[][] = [];

      for (let idx = 0; idx < 6; idx++) {
        if (idx < cfg.bassIdx) {
          optionsPerIdx.push(['x']);
          continue;
        }
        if (idx === cfg.bassIdx) {
          optionsPerIdx.push([rf]);
          continue;
        }

        const strNum = 6 - idx;
        const openP = stringOpenPitches[idx];
        const opts: (number | 'x')[] = [];

        // Open string option if musically inside chord
        if (allowedIntervals.has((openP - rootPitch + 12) % 12)) {
          opts.push(0);
        }

        // Fretted options inside comfortable window
        for (let f = windowMin; f <= windowMax; f++) {
          const pitch = (openP + f) % 12;
          if (allowedIntervals.has((pitch - rootPitch + 12) % 12)) {
            opts.push(f);
          }
        }

        // Allow muting string 5 when bass is string 6, or muting str 1 optionally
        if (idx === 1 || idx === 5) {
          opts.push('x');
        }

        optionsPerIdx.push(opts.slice(0, 4));
      }

      // Enumerate compact combinations
      const recurse = (idx: number, acc: (number | 'x')[]) => {
        if (idx === 6) {
          // Must have at least 1 open treble string (str 3, 2, or 1 -> idx 3, 4, 5)
          const openTrebles: number[] = [];
          if (acc[3] === 0) openTrebles.push(3);
          if (acc[4] === 0) openTrebles.push(2);
          if (acc[5] === 0) openTrebles.push(1);
          if (openTrebles.length === 0) return;

          // Ensure comfortable finger stretch (<= 3 frets), at most 4 fretted fingers, and at least 4 sounding strings
          const fretted = acc.filter((f): f is number => typeof f === 'number' && f > 0);
          const soundingCount = acc.filter((f) => f !== 'x').length;
          if (soundingCount < 4) return;
          if (fretted.length === 0 || fretted.length > 4) return;

          const minF = Math.min(...fretted);
          const maxF = Math.max(...fretted);
          if (maxF - minF > 3) return;

          // Require up-the-neck or rich open-ambient feel (maxF >= 3 or 2+ open treble strings)
          if (maxF < 3 && openTrebles.length < 2) return;

          // Avoid awkward muted string 1 when open treble strings ring below it
          if (acc[5] === 'x' && openTrebles.length === 1) return;

          // Reject split/awkward grips where middle open strings (4 or 3) sit between 2 fretted bass strings and 2 fretted treble strings
          if ((acc[2] === 0 || acc[3] === 0) && typeof acc[4] === 'number' && acc[4] > 0 && typeof acc[5] === 'number' && acc[5] > 0) {
            return;
          }
          // Reject backwards finger crossing around an open G string when spanning >= 2 frets (e.g. x-10-11-0-11-9)
          const bassFret = acc[cfg.bassIdx];
          if (acc[3] === 0 && typeof acc[5] === 'number' && acc[5] > 0 && typeof bassFret === 'number' && acc[5] < bassFret && maxF - minF >= 2) {
            return;
          }

          if (!isValidGuitarShape(acc, rootPitch, chordType, intervals, null)) return;

          const stretch = maxF - minF;
          const openStrText = openTrebles.sort((a, b) => a - b).join(' & ');
          const topOpenBonus = (acc[5] === 0 ? 15 : 0) + (acc[4] === 0 ? 12 : 0);
          const score =
            openTrebles.length * 30 +
            topOpenBonus +
            soundingCount * 10 -
            stretch * 8 -
            (acc[1] === 'x' && cfg.bassIdx === 0 ? 6 : 0) -
            (maxF >= 9 ? 6 : 0);

          candidates.push({
            frets: [...acc],
            name: `Open-String (Fret ${minF}${maxF > minF ? `–${maxF}` : ''})`,
            description: `Senar ${openStrText} dibiarkan open untuk resonansi ambient & lebar`,
            score,
          });
          return;
        }

        for (const opt of optionsPerIdx[idx]) {
          acc.push(opt);
          recurse(idx + 1, acc);
          acc.pop();
        }
      };

      recurse(0, []);
    }
  }

  // Sort by score desc and keep distinct fret patterns
  candidates.sort((a, b) => b.score - a.score);
  const picked: typeof candidates = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    const key = c.frets.join(',');
    if (!seen.has(key)) {
      seen.add(key);
      picked.push(c);
      if (picked.length >= 3) break;
    }
  }
  return picked;
}

/**
 * Generates validated full guitar chord voicings across Standar, Open-String, Shell/Drop-2, and Slash styles.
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
  const tryPushShape = (
    id: string,
    name: string,
    frets: (number | 'x')[],
    voicingStyle: VoicingStyle = 'standard',
    description?: string
  ) => {
    if (isValidGuitarShape(frets, rootPitch, chordType, canonicalIntervals, bassPitch)) {
      shapes.push(
        buildVoicing(id, name, normalizedRoot, canonicalIntervals, frets, voicingStyle, description)
      );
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
        ['x', aFret, aFret + 2, 'x', 'x', 'x'],
        'standard'
      );
      tryPushShape(
        'p5-s5-3s',
        aFret === 0 ? 'A5 Open (3-Senar)' : `Root Senar 5 (Fret ${aFret}) - 3 Senar`,
        ['x', aFret, aFret + 2, aFret + 2, 'x', 'x'],
        'standard'
      );
      tryPushShape(
        'p5-s6-2s',
        eFret === 0 ? 'E5 Open (2-Senar)' : `Root Senar 6 (Fret ${eFret}) - 2 Senar`,
        [eFret, eFret + 2, 'x', 'x', 'x', 'x'],
        'standard'
      );
      tryPushShape(
        'p5-s6-3s',
        eFret === 0 ? 'E5 Open (3-Senar)' : `Root Senar 6 (Fret ${eFret}) - 3 Senar`,
        [eFret, eFret + 2, eFret + 2, 'x', 'x', 'x'],
        'standard'
      );
      if (dFret <= 9) {
        tryPushShape(
          'p5-s4-2s',
          dFret === 0 ? 'D5 Open (2-Senar)' : `Root Senar 4 (Fret ${dFret}) - 2 Senar`,
          ['x', 'x', dFret, dFret + 2, 'x', 'x'],
          'standard'
        );
      }
    } else {
      if ((rootPitch + 7) % 12 === bassPitch) {
        tryPushShape(
          'p5-slash-6',
          `5th Bass (${normalizedRoot}5/${normalizedBass})`,
          [aFret, aFret, aFret + 2, 'x', 'x', 'x'],
          'slash',
          'Power chord dengan nada ke-5 di bass (suara tebal/heavy)'
        );
        tryPushShape(
          'p5-slash-5',
          `5th Bass Senar 5 (${normalizedRoot}5/${normalizedBass})`,
          ['x', dFret, dFret, dFret + 2, 'x', 'x'],
          'slash'
        );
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
  const shellTemplates = SHELL_DROP2_TEMPLATES[chordType] || [];

  // 1. Collect candidate base-chord patterns (strictly matching chordType!)
  const basePatterns: {
    id: string;
    name: string;
    frets: (number | 'x')[];
    style: VoicingStyle;
    description?: string;
  }[] = [];

  if (baseKey && OPEN_CHORDS[baseKey]) {
    basePatterns.push({
      id: 'open',
      name: 'Posisi Open',
      frets: OPEN_CHORDS[baseKey],
      style: 'standard',
      description: 'Bentuk open standar yang nyaman buat rhythm & genjrengan',
    });
  }

  templates.forEach((tpl) => {
    const { frets, rootFret } = instantiateMovableTemplate(tpl, rootPitch);
    const label = rootFret === 0 ? `${tpl.labelPrefix} (Open)` : `${tpl.labelPrefix} (Fret ${rootFret})`;
    basePatterns.push({
      id: `tpl-${tpl.idPrefix}`,
      name: label,
      frets,
      style: 'standard',
      description: tpl.description,
    });
  });

  if (bassPitch === null) {
    // A. Standard CAGED / Open voicings
    basePatterns.forEach((p) => tryPushShape(p.id, p.name, p.frets, p.style, p.description));

    // B. Algorithmic Open-String / Ambient voicings
    const openAmbients = discoverOpenAmbientVoicings(rootPitch, chordType, canonicalIntervals);
    openAmbients.forEach((oa, idx) => {
      tryPushShape(
        `oa-${idx}`,
        oa.name,
        oa.frets,
        'open-ambient',
        oa.description
      );
    });

    // C. Shell & Drop-2 voicings
    shellTemplates.forEach((tpl) => {
      const { frets, rootFret } = instantiateMovableTemplate(tpl, rootPitch);
      const label =
        rootFret === 0 ? `${tpl.labelPrefix} · Open` : `${tpl.labelPrefix} · Fret ${rootFret}`;
      tryPushShape(`sd-${tpl.idPrefix}`, label, frets, 'shell-drop2', tpl.description);
    });
  } else {
    // Slash Chord handling (STRICT: lowest sounding string MUST equal bassPitch!)
    const exactSlashKey = `${baseKey}/${normalizedBass}`;
    if (baseKey && OPEN_CHORDS[exactSlashKey]) {
      tryPushShape(
        'slash-open',
        `Posisi Open (${exactSlashKey})`,
        OPEN_CHORDS[exactSlashKey],
        'slash',
        `Inversi / bass ${normalizedBass} paling umum & nyaman`
      );
    }

    // Playable Drop-2 / Barre slash inversions for chord-tone basses (3rd/5th/7th in bass across all 12 keys)
    const bassIntervalFromRoot = (bassPitch - rootPitch + 12) % 12;
    if (chordType === 'maj7' && bassIntervalFromRoot === 11) {
      // 3rd inversion Drop-2 on strings 4-1 (7 - 3 - 5 - R), e.g. Cmaj7/B = x-x-9-9-8-8
      let bassFret4 = (bassPitch - getStringOpenPitch(4) + 12) % 12;
      if (bassFret4 === 0) bassFret4 = 12;
      if (bassFret4 >= 1 && bassFret4 <= 13) {
        tryPushShape(
          'slash-maj7-inv7-41',
          `Drop-2 Inversi 3 (${normalizedRoot}maj7/${normalizedBass})`,
          ['x', 'x', bassFret4, bassFret4, bassFret4 - 1, bassFret4 - 1],
          'slash',
          `Inversi ke-3 (nada ke-7 di bass senar 4) dengan mini-barre nyaman`
        );
      }
      // Open-friendly inversion on strings 5-1 when Cmaj7/B-like open treble applies
      const bassFret5 = (bassPitch - getStringOpenPitch(5) + 12) % 12;
      tryPushShape(
        'slash-maj7-inv7-51',
        `Inversi Bass Senar 5 (${normalizedRoot}maj7/${normalizedBass})`,
        ['x', bassFret5, bassFret5, bassFret5 - 2, bassFret5 - 1, bassFret5 - 2],
        'slash',
        `Bass nada ke-7 di senar 5`
      );
    }
    if (chordType === 'add9' && bassIntervalFromRoot === 7) {
      // 2nd inversion voicings with 5th in bass across all 12 keys (e.g. Fadd9/C = x-3-3-2-x-3 or x-x-10-12-10-13)
      let bassFret5 = (bassPitch - getStringOpenPitch(5) + 12) % 12;
      if (bassFret5 === 0) bassFret5 = 12;
      if (bassFret5 >= 1) {
        tryPushShape(
          'slash-add9-inv5-51',
          `Inversi 5th Bass (${normalizedRoot}add9/${normalizedBass})`,
          ['x', bassFret5, bassFret5, bassFret5 - 1, 'x', bassFret5],
          'slash',
          `Bass nada ke-5 (${normalizedBass}) di senar 5 dengan warna 9 di senar 1`
        );
      }
      let bassFret4 = (bassPitch - getStringOpenPitch(4) + 12) % 12;
      if (bassFret4 <= 11) {
        tryPushShape(
          'slash-add9-inv5-41',
          `Spread Inversi 5th Bass (Senar 4-1)`,
          ['x', 'x', bassFret4, bassFret4 + 2, bassFret4, bassFret4 + 3],
          'slash',
          `Voicing spread 4 senar atas (5 - 9 - 3 - R)`
        );
      }
    }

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

    const allSlashSources = [
      ...basePatterns,
      ...shellTemplates.map((tpl) => {
        const { frets, rootFret } = instantiateMovableTemplate(tpl, rootPitch);
        return {
          id: `sd-${tpl.idPrefix}`,
          name: `${tpl.labelPrefix} (Fret ${rootFret})`,
          frets,
          style: 'slash' as VoicingStyle,
          description: tpl.description,
        };
      }),
    ];

    allSlashSources.forEach((p) => {
      // A. Already has the requested bass as its lowest sounding string?
      tryPushShape(
        `${p.id}-nat`,
        `${p.name} (/${normalizedBass})`,
        p.frets,
        'slash',
        `Bass ${normalizedBass} di senar terendah`
      );

      // B. Muting lower strings if the remaining lowest string hits bassPitch
      for (let muteUpTo = 1; muteUpTo <= 3; muteUpTo++) {
        const sliced = p.frets.map((f, idx) => (idx < muteUpTo ? 'x' : f));
        tryPushShape(
          `${p.id}-inv${muteUpTo}`,
          `Inversi /${normalizedBass}`,
          sliced,
          'slash',
          `Inversi ringkas dengan bass ${normalizedBass} di senar ${6 - muteUpTo}`
        );
      }

      // C. Adding/replacing bass on String 6
      const upperFretsFrom5 = p.frets.slice(1).filter((f): f is number => typeof f === 'number' && f > 0);
      const s6Frets = findMatchingFretsForString(str6OpenPitch, bassPitch!, upperFretsFrom5);
      s6Frets.forEach((f6) => {
        const modified: (number | 'x')[] = [f6, ...p.frets.slice(1)];
        const fullStr6Valid = isValidGuitarShape(modified, rootPitch, chordType, canonicalIntervals, bassPitch);
        if (fullStr6Valid) {
          tryPushShape(
            `${p.id}-s6-${f6}`,
            `${p.name} (Bass ${normalizedBass} Senar 6)`,
            modified,
            'slash',
            `Bass ${normalizedBass} di senar 6 untuk perpindahan bass mulus`
          );
        } else if (p.frets[1] !== 'x') {
          const withMuted5: (number | 'x')[] = [f6, 'x', ...p.frets.slice(2)];
          tryPushShape(
            `${p.id}-s6m5-${f6}`,
            `${p.name} (Bass ${normalizedBass} Senar 6)`,
            withMuted5,
            'slash',
            `Bass ${normalizedBass} di senar 6 (senar 5 di-mute)`
          );
        }
      });

      // D. Adding/replacing bass on String 5 (muting String 6)
      const upperFretsFrom4 = p.frets.slice(2).filter((f): f is number => typeof f === 'number' && f > 0);
      const s5Frets = findMatchingFretsForString(str5OpenPitch, bassPitch!, upperFretsFrom4);
      s5Frets.forEach((f5) => {
        const modified: (number | 'x')[] = ['x', f5, ...p.frets.slice(2)];
        tryPushShape(
          `${p.id}-s5-${f5}`,
          `${p.name} (Bass ${normalizedBass} Senar 5)`,
          modified,
          'slash',
          `Bass ${normalizedBass} di senar 5`
        );
      });

      // E. Replacing bass on String 4 (muting String 6 & 5)
      const upperFretsFrom3 = p.frets.slice(3).filter((f): f is number => typeof f === 'number' && f > 0);
      const s4Frets = findMatchingFretsForString(str4OpenPitch, bassPitch!, upperFretsFrom3);
      s4Frets.forEach((f4) => {
        const modified: (number | 'x')[] = ['x', 'x', f4, ...p.frets.slice(3)];
        tryPushShape(
          `${p.id}-s4-${f4}`,
          `${p.name} (Bass ${normalizedBass} Senar 4)`,
          modified,
          'slash',
          `Inversi rapat dengan bass ${normalizedBass} di senar 4`
        );
      });
    });
  }

  // Deduplicate exact fret arrays (preferring curated standard/open-ambient labels over redundant variants)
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

    // Group Standard & Open-Ambient cleanly ahead of Shell/Drop-2 in 'all' order, sorted by baseFret
    const stylePriority: Record<VoicingStyle, number> = {
      slash: 0,
      standard: 1,
      'open-ambient': 2,
      'shell-drop2': 3,
    };
    const aPri = stylePriority[a.voicingStyle || 'standard'];
    const bPri = stylePriority[b.voicingStyle || 'standard'];
    if (aPri !== bPri) return aPri - bPri;

    if (a.baseFret !== b.baseFret) {
      return a.baseFret - b.baseFret;
    }

    const aCount = a.frets.filter((f) => f !== 'x').length;
    const bCount = b.frets.filter((f) => f !== 'x').length;
    return bCount - aCount;
  });

  return bassPitch !== null ? sorted.slice(0, 7) : sorted;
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
            voicingStyle: 'shell-drop2',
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
