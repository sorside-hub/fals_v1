import { LabFeature } from '../components/lab/LabDrawerSidebar';

export interface LabSessionState {
  activeFeature: LabFeature;
  chordRootNote: string;
  chordType: string;
  chordBassNote: string;
  chordShapeIndex: number;
  chordDisplayLabelMode: 'note' | 'degree';
  scaleRootNote: string;
  selectedScaleId: string;
  scalePatternIndex: number;
  scaleDisplayLabelMode: 'note' | 'degree';
  scaleBpm: number;
  scaleIsLoop: boolean;
  scalePlayDirection: 'up-down' | 'up' | 'down';
  scaleFullNeckMode: 'snake' | 'sequential' | 'single';
  scaleFullNeckStartPoint: 'pattern1' | 'nut';
}

// In-memory session store: persists across tab/view navigation while app is open,
// and naturally resets to defaults ('C' Major) whenever the app is closed or freshly opened.
const labSessionState: LabSessionState = {
  activeFeature: 'chords',
  chordRootNote: 'C',
  chordType: '',
  chordBassNote: '',
  chordShapeIndex: 0,
  chordDisplayLabelMode: 'note',
  scaleRootNote: 'C',
  selectedScaleId: 'diatonic-major',
  scalePatternIndex: 0,
  scaleDisplayLabelMode: 'note',
  scaleBpm: 90,
  scaleIsLoop: true,
  scalePlayDirection: 'up-down',
  scaleFullNeckMode: 'snake',
  scaleFullNeckStartPoint: 'nut',
};

export function getLabSessionState(): LabSessionState {
  return labSessionState;
}

export function updateLabSessionState(patch: Partial<LabSessionState>): void {
  Object.assign(labSessionState, patch);
}
