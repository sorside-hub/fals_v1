import { CHROMATIC_NOTES } from '../data/constants';
import { CHORD_FORMULAS } from '../data/chordFormulas';
import { normalizeNoteName } from './musicCalculations';

export interface ParsedChord {
  isValid: boolean;
  error?: string;
  rawSymbol: string;
  root: string;
  type: string;
  bass?: string;
  intervals: number[];
  notes: string[];
  displayName: string;
  feeling: string;
  formulaNames: string;
}

const SECTION_KEYWORDS = /^(verse|chorus|bridge|intro|outro|pre-chorus|post-chorus|solo|hook|interlude|tag|refrain|ending|break|part|section|structure|drop|instrumental|coda|prechorus|postchorus|final-chorus|re-intro)/i;

/**
 * Resolves a chord suffix string to a canonical key in CHORD_FORMULAS.
 * Preserves case sensitivity where needed (e.g. 'M' = Major vs 'm' = Minor, 'M7' = Major 7 vs 'm7' = Minor 7).
 * Returns null if the suffix is unrecognized (NO silent fallback).
 */
function resolveFormulaKey(rawSuffix: string): string | null {
  const s = rawSuffix.trim();

  // Case-sensitive checks first
  if (s === '' || s === 'M' || s === 'Maj' || s === 'maj') return 'major';
  if (s === 'M7' || s === 'Maj7') return 'maj7';
  if (s === 'M7#11' || s === 'Maj7#11') return 'maj7sharp11';
  if (s === 'M9' || s === 'Maj9') return 'maj9';
  if (s === 'M6' || s === 'Maj6') return 'maj6';
  if (s === 'M6/9' || s === 'Maj6/9') return 'maj69';
  if (s === 'mM7' || s === 'm(M7)' || s === 'm(maj7)') return 'mmaj7';

  const lower = s.toLowerCase();

  switch (lower) {
    case 'major':
      return 'major';
    case 'm':
    case 'min':
    case '-':
      return 'minor';
    case 'mmaj7':
    case 'minmaj7':
    case 'm/maj7':
    case 'min(maj7)':
      return 'mmaj7';
    case 'maj7#11':
    case 'maj7(#11)':
    case 'maj9#11':
    case 'maj7b5':
      return 'maj7sharp11';
    case 'maj7':
    case 'major7':
      return 'maj7';
    case 'm7':
    case 'min7':
    case '-7':
      return 'm7';
    case 'm9':
    case 'min9':
    case '-9':
      return 'm9';
    case 'm11':
    case 'min11':
    case '-11':
      return 'm11';
    case 'm13':
    case 'min13':
    case '-13':
      return 'm13';
    case 'maj9':
    case 'major9':
      return 'maj9';
    case '9':
    case 'dom9':
      return 'dom9';
    case '11':
    case 'dom11':
      return 'dom11';
    case '13':
    case 'dom13':
      return 'dom13';
    case '7#9':
    case '7(#9)':
    case '7+9':
      return '7#9';
    case '7b9':
    case '7(b9)':
    case '7-9':
      return '7b9';
    case '7b13':
    case '7(b13)':
    case '7-13':
    case '7#5':
      return '7b13';
    case '7sus4':
    case '7sus':
      return '7sus4';
    case '7':
    case 'dom7':
      return 'dom7';
    case 'sus2':
      return 'sus2';
    case 'sus4':
    case 'sus':
      return 'sus4';
    case 'madd9':
    case 'm(add9)':
    case 'minadd9':
    case 'min(add9)':
    case 'madd2':
      return 'madd9';
    case 'add9':
    case 'add2':
    case '2':
      return 'add9';
    case '6/9':
    case '69':
    case 'maj6/9':
    case 'maj69':
      return 'maj69';
    case '6':
    case 'maj6':
      return 'maj6';
    case 'm6':
    case 'min6':
      return 'm6';
    case 'dim7':
    case 'o7':
    case '°7':
      return 'dim7';
    case 'm7b5':
    case 'min7b5':
    case 'halfdim':
    case 'ø':
    case 'ø7':
      return 'm7b5';
    case 'dim':
    case 'o':
    case '°':
      return 'dim';
    case 'aug7':
    case '+7':
      return 'aug7';
    case 'aug':
    case '+':
      return 'aug';
    case '5':
    case 'power5':
      return 'power5';
    default:
      return null;
  }
}

/**
 * Strictly parses a chord symbol (e.g. "C", "Am", "F#m7", "Cmaj7", "C6/9", "C/G", "D/F#").
 * Returns null if the symbol is not a valid chord (NO silent fallback).
 */
export function tryParseChordSymbol(symbol: string): ParsedChord | null {
  if (!symbol) return null;
  const clean = symbol.trim().replace(/[\[\]]/g, '').replace('♭', 'b').replace('♯', '#');
  if (!clean) return null;

  // Never treat song section tags as chords
  if (SECTION_KEYWORDS.test(clean)) return null;

  // Protect '6/9' token before splitting optional slash bass (e.g., C6/9 or C6/9/G)
  const PROTECTED_69 = '__6_9__';
  const masked = clean.replace(/6\/9/gi, PROTECTED_69);

  // Handle slash chords strictly (must have at most one '/')
  const parts = masked.split('/');
  if (parts.length > 2) return null;

  const mainPart = parts[0].replace(PROTECTED_69, '6/9').trim();
  const hasSlash = parts.length === 2;
  const rawBass = hasSlash ? parts[1].trim() : null;

  if (hasSlash && !rawBass) return null;

  // Extract root note [A-G] followed optionally by '#' or 'b'
  const match = mainPart.match(/^([A-Ga-g][b#]?)(.*)$/);
  if (!match) return null;

  const chromaticRoot = normalizeNoteName(match[1]);
  if (!chromaticRoot) return null;

  let chromaticBass: string | undefined = undefined;
  if (rawBass) {
    const normalizedBass = normalizeNoteName(rawBass);
    if (!normalizedBass) return null;
    chromaticBass = normalizedBass;
  }

  const formulaKey = resolveFormulaKey(match[2]);
  if (!formulaKey) return null;

  const formula = CHORD_FORMULAS[formulaKey];
  if (!formula) return null;

  const rootIdx = CHROMATIC_NOTES.indexOf(chromaticRoot);
  if (rootIdx === -1) return null;

  const baseNotes = formula.intervals.map(
    (semitones) => CHROMATIC_NOTES[(rootIdx + semitones) % 12]
  );

  // Deduplicate display notes while preserving order, prepend non-chord slash bass if needed
  const notes = [...baseNotes];
  if (chromaticBass && !notes.includes(chromaticBass)) {
    notes.unshift(chromaticBass);
  }

  const bassLabel = chromaticBass ? ` (Bass ${chromaticBass})` : '';

  return {
    isValid: true,
    rawSymbol: clean,
    root: chromaticRoot,
    type: formulaKey,
    bass: chromaticBass,
    intervals: formula.intervals,
    notes,
    displayName: `${formula.name}${bassLabel}`,
    feeling: formula.feeling || 'Harmonis',
    formulaNames: formula.formulaNames || '1 - 3 - 5',
  };
}

/**
 * Parses a chord symbol and explicitly surfaces invalid state (`isValid: false`)
 * without silently substituting a fake chord like C Major.
 */
export function parseChordSymbol(symbol: string): ParsedChord {
  const parsed = tryParseChordSymbol(symbol);
  if (parsed) return parsed;

  const clean = (symbol || '').trim().replace(/[\[\]]/g, '');
  return {
    isValid: false,
    error: clean ? `Akor "${clean}" tidak dikenali` : 'Simbol akor kosong',
    rawSymbol: clean || '?',
    root: '',
    type: '',
    intervals: [],
    notes: [],
    displayName: 'Akor Tidak Valid',
    feeling: '',
    formulaNames: '-',
  };
}

/**
 * Checks whether a given string inside [brackets] is a genuine musical chord symbol
 * and NOT a song section heading (e.g. [Chorus], [Bridge], [Verse 1]).
 */
export function isValidChordSymbol(symbol: string): boolean {
  return tryParseChordSymbol(symbol) !== null;
}
