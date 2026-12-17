import React, { useMemo, useEffect } from 'react';
import { X } from 'lucide-react';
import { parseChordSymbol } from '../../utils/chordParser';
import { getFullChordShapes } from '../../utils/guitarChordVoicings';
import { GuitarFretboardDiagram } from '../lab/GuitarFretboardDiagram';

interface ChordInspectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  chordSymbol: string | null;
}

export const ChordInspectionModal: React.FC<ChordInspectionModalProps> = ({
  isOpen,
  onClose,
  chordSymbol,
}) => {
  // Close modal on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const parsed = useMemo(() => {
    return parseChordSymbol(chordSymbol || '');
  }, [chordSymbol]);

  const fullShapes = useMemo(() => {
    if (!parsed.isValid) return [];
    return getFullChordShapes(parsed.root, parsed.type, parsed.notes, parsed.intervals, parsed.bass);
  }, [parsed]);

  if (!isOpen || !chordSymbol) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-xs animate-fade-in select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm sm:max-w-md animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {!parsed.isValid ? (
          <div className="w-full bg-[#FFFFFF] border border-[#E5E4DE] rounded-2xl p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2.5 py-1 bg-[#1C1917] text-[#FAF9F5] rounded-xl font-mono font-black text-sm shadow-xs shrink-0">
                  {parsed.rawSymbol}
                </span>
                <div className="text-xs sm:text-sm font-bold text-[#1C1917] truncate">
                  {parsed.displayName}
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl bg-[#FAF9F5] hover:bg-[#F5F4EE] active:scale-95 border border-[#E5E4DE] text-[#1C1917] flex items-center justify-center transition cursor-pointer shadow-2xs shrink-0"
                title="Tutup (Esc)"
              >
                <X className="w-4 h-4 text-[#78716C]" />
              </button>
            </div>
            <div className="py-4 text-center text-[#78716C] text-xs font-mono border-t border-[#F0EFEA]">
              {parsed.error || `Simbol akor "${chordSymbol}" tidak valid.`}
            </div>
          </div>
        ) : (
          <GuitarFretboardDiagram
            chordName={parsed.rawSymbol}
            displayName={parsed.displayName}
            formulaNames={parsed.formulaNames}
            feeling={parsed.feeling}
            notes={parsed.notes}
            shapes={fullShapes}
            onClose={onClose}
          />
        )}
      </div>
    </div>
  );
};
