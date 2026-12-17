import { ChordFormula } from '../types';

export const CHORD_FORMULAS: Record<string, ChordFormula> = {
  major: {
    name: 'Mayor (Major)',
    symbol: '',
    intervals: [0, 4, 7],
    formulaNames: '1 - 3 - 5',
    feeling: 'Terang, optimis, bahagia, stabil',
    example: 'C = C - E - G'
  },
  minor: {
    name: 'Minor',
    symbol: 'm',
    intervals: [0, 3, 7],
    formulaNames: '1 - b3 - 5',
    feeling: 'Melankolis, syahdu, sedih, misterius',
    example: 'Am = A - C - E'
  },
  sus2: {
    name: 'Suspended 2',
    symbol: 'sus2',
    intervals: [0, 2, 7],
    formulaNames: '1 - 2 - 5',
    feeling: 'Mengambang, airy, dreamy, modern pop',
    example: 'Csus2 = C - D - G'
  },
  sus4: {
    name: 'Suspended 4',
    symbol: 'sus4',
    intervals: [0, 5, 7],
    formulaNames: '1 - 4 - 5',
    feeling: 'Tegang yang ingin segera balik ke Mayor (resolusi)',
    example: 'Csus4 = C - F - G'
  },
  dom7: {
    name: 'Dominant 7',
    symbol: '7',
    intervals: [0, 4, 7, 10],
    formulaNames: '1 - 3 - 5 - b7',
    feeling: 'Bluesy, funk, tegang menuju chord berikutnya (V7 -> I)',
    example: 'G7 = G - B - D - F'
  },
  maj7: {
    name: 'Major 7',
    symbol: 'maj7',
    intervals: [0, 4, 7, 11],
    formulaNames: '1 - 3 - 5 - 7',
    feeling: 'Indie, jazzy, mewah, santai sore, city pop',
    example: 'Cmaj7 = C - E - G - B'
  },
  m7: {
    name: 'Minor 7',
    symbol: 'm7',
    intervals: [0, 3, 7, 10],
    formulaNames: '1 - b3 - 5 - b7',
    feeling: 'RnB, mellow hangat, santai tapi elegan',
    example: 'Dm7 = D - F - A - C'
  },
  mmaj7: {
    name: 'Minor Major 7',
    symbol: 'mmaj7',
    intervals: [0, 3, 7, 11],
    formulaNames: '1 - b3 - 5 - 7',
    feeling: 'Misterius, noir, James Bond vibe, neo-noir jazz',
    example: 'Cmmaj7 = C - Eb - G - B'
  },
  dom9: {
    name: 'Dominant 9',
    symbol: '9',
    intervals: [0, 4, 7, 10, 14],
    formulaNames: '1 - 3 - 5 - b7 - 9',
    feeling: 'Funk, soul, bluesy elegan, James Brown groove',
    example: 'C9 = C - E - G - Bb - D'
  },
  dom11: {
    name: 'Dominant 11',
    symbol: '11',
    intervals: [0, 4, 7, 10, 14, 17],
    formulaNames: '1 - 3 - 5 - b7 - 9 - 11',
    feeling: 'Jazzy, luas, gospel modern, melayang',
    example: 'C11 = C - E - G - Bb - D - F'
  },
  m9: {
    name: 'Minor 9',
    symbol: 'm9',
    intervals: [0, 3, 7, 10, 14],
    formulaNames: '1 - b3 - 5 - b7 - 9',
    feeling: 'Jazzy, sophisticated, modern soul',
    example: 'Am9 = A - C - E - G - B'
  },
  maj9: {
    name: 'Major 9',
    symbol: 'maj9',
    intervals: [0, 4, 7, 11, 14],
    formulaNames: '1 - 3 - 5 - 7 - 9',
    feeling: 'Mewah, lapang, R&B modern, dreamy',
    example: 'Cmaj9 = C - E - G - B - D'
  },
  '7sus4': {
    name: '7 Suspended 4',
    symbol: '7sus4',
    intervals: [0, 5, 7, 10],
    formulaNames: '1 - 4 - 5 - b7',
    feeling: 'Mengambang kuat, tension khas funk/soul, gospel',
    example: 'C7sus4 = C - F - G - Bb'
  },
  add9: {
    name: 'Add 9',
    symbol: 'add9',
    intervals: [0, 4, 7, 14],
    formulaNames: '1 - 3 - 5 - 9',
    feeling: 'Akor khas akustik pop mahal (Ed Sheeran/John Mayer tone)',
    example: 'Cadd9 = C - E - G - D'
  },
  maj6: {
    name: 'Major 6',
    symbol: '6',
    intervals: [0, 4, 7, 9],
    formulaNames: '1 - 3 - 5 - 6',
    feeling: 'Hangat, retro pop, 50s jazz vibe',
    example: 'C6 = C - E - G - A'
  },
  m6: {
    name: 'Minor 6',
    symbol: 'm6',
    intervals: [0, 3, 7, 9],
    formulaNames: '1 - b3 - 5 - 6',
    feeling: 'Bossa nova, jazz klasik, misterius manis',
    example: 'Am6 = A - C - E - F#'
  },
  madd9: {
    name: 'Minor Add 9',
    symbol: 'madd9',
    intervals: [0, 3, 7, 14],
    formulaNames: '1 - b3 - 5 - 9',
    feeling: 'Emosional dalam, melankolis manis, khas ballad/midwest emo',
    example: 'Amadd9 = A - C - E - B'
  },
  m11: {
    name: 'Minor 11',
    symbol: 'm11',
    intervals: [0, 3, 7, 10, 14, 17],
    formulaNames: '1 - b3 - 5 - b7 - 9 - 11',
    feeling: 'Airy, R&B modern, neo-soul, lapang tanpa kesan berat',
    example: 'Am11 = A - C - E - G - B - D'
  },
  maj69: {
    name: 'Major 6/9',
    symbol: '6/9',
    intervals: [0, 4, 7, 9, 14],
    formulaNames: '1 - 3 - 5 - 6 - 9',
    feeling: 'Hangat berkelas, bossa nova, jazz manis, ending akor cantik',
    example: 'C6/9 = C - E - G - A - D'
  },
  maj7sharp11: {
    name: 'Major 7 #11 (Lydian)',
    symbol: 'maj7#11',
    intervals: [0, 4, 7, 11, 18],
    formulaNames: '1 - 3 - 5 - 7 - #11',
    feeling: 'Dreamy Lydian, sinematik, melayang cerah (city pop/film)',
    example: 'Fmaj7#11 = F - A - C - E - B'
  },
  dom13: {
    name: 'Dominant 13',
    symbol: '13',
    intervals: [0, 4, 7, 10, 14, 21],
    formulaNames: '1 - 3 - 5 - b7 - 9 - 13',
    feeling: 'Groove funk/soul tebal, jazz turnaround yang kaya',
    example: 'G13 = G - B - D - F - A - E'
  },
  m13: {
    name: 'Minor 13',
    symbol: 'm13',
    intervals: [0, 3, 7, 10, 14, 21],
    formulaNames: '1 - b3 - 5 - b7 - 9 - 13',
    feeling: 'Dorian neo-soul, smooth jazz elegan, groove halus',
    example: 'Am13 = A - C - E - G - B - F#'
  },
  '7#9': {
    name: 'Dominant 7 #9 (Hendrix)',
    symbol: '7#9',
    intervals: [0, 4, 7, 10, 15],
    formulaNames: '1 - 3 - 5 - b7 - #9',
    feeling: 'Hendrix chord! Blues-rock garang, funk gritty, psychedelic',
    example: 'E7#9 = E - G# - B - D - G'
  },
  '7b9': {
    name: 'Dominant 7 b9',
    symbol: '7b9',
    intervals: [0, 4, 7, 10, 13],
    formulaNames: '1 - 3 - 5 - b7 - b9',
    feeling: 'Tegangan jazz & flamenco tajam yang narik kuat ke akor minor',
    example: 'E7b9 = E - G# - B - D - F'
  },
  '7b13': {
    name: 'Dominant 7 b13',
    symbol: '7b13',
    intervals: [0, 4, 7, 10, 20],
    formulaNames: '1 - 3 - 5 - b7 - b13',
    feeling: 'Altered soul/R&B turnaround manis yang penuh ketegangan',
    example: 'G7b13 = G - B - D - F - Eb'
  },
  dim: {
    name: 'Diminished',
    symbol: 'dim',
    intervals: [0, 3, 6],
    formulaNames: '1 - b3 - b5',
    feeling: 'Horor, dramatis, passing chord jembatan',
    example: 'Bdim = B - D - F'
  },
  dim7: {
    name: 'Diminished 7',
    symbol: 'dim7',
    intervals: [0, 3, 6, 9],
    formulaNames: '1 - b3 - b5 - bb7',
    feeling: 'Ketegangan penuh, klasik drama, transisi kental',
    example: 'Bdim7 = B - D - F - Ab'
  },
  m7b5: {
    name: 'Half-Diminished (m7b5)',
    symbol: 'm7b5',
    intervals: [0, 3, 6, 10],
    formulaNames: '1 - b3 - b5 - b7',
    feeling: 'Melankolis jazz, akor ii dalam minor ii-V-i',
    example: 'Bm7b5 = B - D - F - A'
  },
  aug: {
    name: 'Augmented',
    symbol: 'aug',
    intervals: [0, 4, 8],
    formulaNames: '1 - 3 - #5',
    feeling: 'Tegang, melayang, suspenseful transition',
    example: 'Caug = C - E - G#'
  },
  aug7: {
    name: 'Augmented 7',
    symbol: 'aug7',
    intervals: [0, 4, 8, 10],
    formulaNames: '1 - 3 - #5 - b7',
    feeling: 'Disonan manis, transisi dramatis blues & bebop',
    example: 'Caug7 = C - E - G# - Bb'
  },
  power5: {
    name: 'Power Chord',
    symbol: '5',
    intervals: [0, 7],
    formulaNames: '1 - 5',
    feeling: 'Gahar, distorsi rock, netral',
    example: 'C5 = C - G'
  }
};

export interface ChordTypeCategory {
  category: string;
  shortLabel: string;
  types: {
    symbol: string;
    label: string;
    formula: string;
  }[];
}

export const CHORD_TYPE_CATEGORIES: ChordTypeCategory[] = [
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
    category: 'Sus & Warna (Add/6)',
    shortLabel: 'Warna',
    types: [
      { symbol: 'sus2', label: 'Sus 2', formula: '1 - 2 - 5' },
      { symbol: 'sus4', label: 'Sus 4', formula: '1 - 4 - 5' },
      { symbol: '7sus4', label: '7sus4', formula: '1 - 4 - 5 - b7' },
      { symbol: 'add9', label: 'Add 9', formula: '1 - 3 - 5 - 9' },
      { symbol: 'madd9', label: 'Min Add9', formula: '1 - b3 - 5 - 9' },
      { symbol: '6', label: 'Maj 6', formula: '1 - 3 - 5 - 6' },
      { symbol: 'm6', label: 'Min 6', formula: '1 - b3 - 5 - 6' },
      { symbol: '6/9', label: '6/9', formula: '1 - 3 - 5 - 6 - 9' },
    ],
  },
  {
    category: 'Extended (9/11/13)',
    shortLabel: 'Ext',
    types: [
      { symbol: '9', label: 'Dom 9', formula: '1 - 3 - 5 - b7 - 9' },
      { symbol: 'maj9', label: 'Maj 9', formula: '1 - 3 - 5 - 7 - 9' },
      { symbol: 'm9', label: 'Min 9', formula: '1 - b3 - 5 - b7 - 9' },
      { symbol: '11', label: 'Dom 11', formula: '1 - 3 - 5 - b7 - 9 - 11' },
      { symbol: 'm11', label: 'Min 11', formula: '1 - b3 - 5 - b7 - 9 - 11' },
      { symbol: '13', label: 'Dom 13', formula: '1 - 3 - 5 - b7 - 9 - 13' },
      { symbol: 'm13', label: 'Min 13', formula: '1 - b3 - 5 - b7 - 9 - 13' },
      { symbol: 'maj7#11', label: 'Maj7 #11', formula: '1 - 3 - 5 - 7 - #11' },
    ],
  },
  {
    category: 'Altered & Dim/Aug',
    shortLabel: 'Alt/Dim',
    types: [
      { symbol: '7#9', label: '7#9 (Hendrix)', formula: '1 - 3 - 5 - b7 - #9' },
      { symbol: '7b9', label: '7b9', formula: '1 - 3 - 5 - b7 - b9' },
      { symbol: '7b13', label: '7b13', formula: '1 - 3 - 5 - b7 - b13' },
      { symbol: 'dim', label: 'Dim', formula: '1 - b3 - b5' },
      { symbol: 'dim7', label: 'Dim 7', formula: '1 - b3 - b5 - bb7' },
      { symbol: 'm7b5', label: 'Half-Dim (ø)', formula: '1 - b3 - b5 - b7' },
      { symbol: 'aug', label: 'Aug (+)', formula: '1 - 3 - #5' },
      { symbol: 'aug7', label: 'Aug 7', formula: '1 - 3 - #5 - b7' },
    ],
  },
];
