import { LabFeature } from '../components/lab/LabDrawerSidebar';
import { ProgressionSection, createBar } from '../data/progressionPresets';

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
  progRootNote: string;
  progScaleId: string;
  progBpm: number;
  progMetronome: boolean;
  progPatternIndex: number;
  progDisplayLabelMode: 'note' | 'degree';
  progSections: ProgressionSection[];
  progActiveSectionIndex: number;
  progSubView: 'list' | 'editor';
  progLoadedId: string | null;
  progLoadedTitle: string;
}

const DEFAULT_PROG_SECTIONS: ProgressionSection[] = [
  {
    id: 'init-sec-intro',
    name: 'Intro',
    timeSignature: '4/4',
    repeat: 1,
    bars: [createBar('4/4', 'C'), createBar('4/4', 'F')],
  },
  {
    id: 'init-sec-verse',
    name: 'Verse',
    timeSignature: '4/4',
    repeat: 1,
    bars: [
      createBar('4/4', 'C'),
      createBar('4/4', 'G'),
      createBar('4/4', 'Am'),
      createBar('4/4', 'F'),
    ],
  },
  {
    id: 'init-sec-chorus',
    name: 'Chorus',
    timeSignature: '4/4',
    repeat: 1,
    bars: [
      createBar('4/4', 'F'),
      createBar('4/4', 'G'),
      createBar('4/4', 'Em'),
      createBar('4/4', 'Am'),
    ],
  },
];

// In-memory session store: persists across tab/view navigation while app is open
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
  progRootNote: 'C',
  progScaleId: 'diatonic-major',
  progBpm: 88,
  progMetronome: true,
  progPatternIndex: 0,
  progDisplayLabelMode: 'note',
  progSections: DEFAULT_PROG_SECTIONS,
  progActiveSectionIndex: 0,
  progSubView: 'list',
  progLoadedId: null,
  progLoadedTitle: '',
};

export function getLabSessionState(): LabSessionState {
  return labSessionState;
}

export function updateLabSessionState(patch: Partial<LabSessionState>): void {
  Object.assign(labSessionState, patch);
}
