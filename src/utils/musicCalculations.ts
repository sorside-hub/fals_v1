import { CHROMATIC_NOTES, ENHARMONIC_EQUIVALENTS } from '../data/constants';
import { CHORD_FORMULAS } from '../data/chordFormulas';

export function normalizeNoteName(note: string): string | null {
  if (!note) return null;
  const trimmed = note.trim().replace('♭', 'b').replace('♯', '#');
  const match = trimmed.match(/^([A-Ga-g])([b#]?)$/);
  if (!match) return null;
  const formatted = match[1].toUpperCase() + (match[2] ? match[2].toLowerCase() : '');
  const normalized = ENHARMONIC_EQUIVALENTS[formatted] || formatted;
  return CHROMATIC_NOTES.includes(normalized) ? normalized : null;
}

// Helper to calculate notes of a chord (returns [] if root or chordKey is invalid — no silent fallback)
export function getChordNotes(root: string, chordKey: string): string[] {
  const formula = CHORD_FORMULAS[chordKey];
  if (!formula) return [];
  const normalizedRoot = normalizeNoteName(root);
  if (!normalizedRoot) return [];
  const rootIdx = CHROMATIC_NOTES.indexOf(normalizedRoot);
  if (rootIdx === -1) return [];
  return formula.intervals.map(interval => {
    return CHROMATIC_NOTES[(rootIdx + interval) % 12];
  });
}

// Calculate note at guitar string & fret (0 to 12)
export function getGuitarFretNote(openNote: string, fret: number): { note: string; octaveDiff: number } {
  const rootIdx = CHROMATIC_NOTES.indexOf(openNote);
  const totalSemitones = rootIdx + fret;
  const note = CHROMATIC_NOTES[totalSemitones % 12];
  const octaveDiff = Math.floor(totalSemitones / 12);
  return { note, octaveDiff };
}
