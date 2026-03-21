import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface LumberPreset {
  id: string;
  label: string;
  widthMm: number;  // stud thickness (the narrow face, e.g. 38.1 or 50)
  depthMm: number;  // stud depth (the wide face, e.g. 88.9 or 100)
}

export interface OCPreset {
  id: string;
  label: string;
  spacingMm: number;
}

export const DEFAULT_IMPERIAL_LUMBER: LumberPreset[] = [
  { id: 'imp-2x4',  label: '2×4',  widthMm: 38.1, depthMm: 88.9  },
  { id: 'imp-2x6',  label: '2×6',  widthMm: 38.1, depthMm: 139.7 },
  { id: 'imp-2x8',  label: '2×8',  widthMm: 38.1, depthMm: 184.2 },
  { id: 'imp-2x10', label: '2×10', widthMm: 38.1, depthMm: 235   },
  { id: 'imp-2x12', label: '2×12', widthMm: 38.1, depthMm: 286   },
];

export const DEFAULT_METRIC_LUMBER: LumberPreset[] = [
  { id: 'met-50x100', label: '50×100', widthMm: 50, depthMm: 100 },
  { id: 'met-50x150', label: '50×150', widthMm: 50, depthMm: 150 },
  { id: 'met-50x200', label: '50×200', widthMm: 50, depthMm: 200 },
  { id: 'met-50x250', label: '50×250', widthMm: 50, depthMm: 250 },
  { id: 'met-50x300', label: '50×300', widthMm: 50, depthMm: 300 },
];

export const DEFAULT_IMPERIAL_OC: OCPreset[] = [
  { id: 'imp-oc12',   label: '12"',   spacingMm: 304.8 },
  { id: 'imp-oc16',   label: '16"',   spacingMm: 406.4 },
  { id: 'imp-oc19',   label: '19.2"', spacingMm: 488   },
  { id: 'imp-oc24',   label: '24"',   spacingMm: 609.6 },
];

export const DEFAULT_METRIC_OC: OCPreset[] = [
  { id: 'met-oc300', label: '300mm', spacingMm: 300 },
  { id: 'met-oc400', label: '400mm', spacingMm: 400 },
  { id: 'met-oc450', label: '450mm', spacingMm: 450 },
  { id: 'met-oc600', label: '600mm', spacingMm: 600 },
];

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

interface PresetsStore {
  imperialLumber: LumberPreset[];
  metricLumber:   LumberPreset[];
  imperialOC:     OCPreset[];
  metricOC:       OCPreset[];

  addLumber:    (system: 'imperial' | 'metric', p: Omit<LumberPreset, 'id'>) => void;
  updateLumber: (system: 'imperial' | 'metric', id: string, p: Partial<Omit<LumberPreset, 'id'>>) => void;
  deleteLumber: (system: 'imperial' | 'metric', id: string) => void;

  addOC:    (system: 'imperial' | 'metric', p: Omit<OCPreset, 'id'>) => void;
  updateOC: (system: 'imperial' | 'metric', id: string, p: Partial<Omit<OCPreset, 'id'>>) => void;
  deleteOC: (system: 'imperial' | 'metric', id: string) => void;

  resetToDefaults: () => void;
}

const lumberKey = (s: 'imperial' | 'metric') =>
  s === 'imperial' ? 'imperialLumber' : 'metricLumber';
const ocKey = (s: 'imperial' | 'metric') =>
  s === 'imperial' ? 'imperialOC' : 'metricOC';

export const usePresetsStore = create<PresetsStore>()(
  persist(
    (set) => ({
      imperialLumber: DEFAULT_IMPERIAL_LUMBER,
      metricLumber:   DEFAULT_METRIC_LUMBER,
      imperialOC:     DEFAULT_IMPERIAL_OC,
      metricOC:       DEFAULT_METRIC_OC,

      addLumber: (system, p) =>
        set(s => ({ [lumberKey(system)]: [...s[lumberKey(system)], { ...p, id: uid() }] })),
      updateLumber: (system, id, p) =>
        set(s => ({ [lumberKey(system)]: s[lumberKey(system)].map(x => x.id === id ? { ...x, ...p } : x) })),
      deleteLumber: (system, id) =>
        set(s => ({ [lumberKey(system)]: s[lumberKey(system)].filter(x => x.id !== id) })),

      addOC: (system, p) =>
        set(s => ({ [ocKey(system)]: [...s[ocKey(system)], { ...p, id: uid() }] })),
      updateOC: (system, id, p) =>
        set(s => ({ [ocKey(system)]: s[ocKey(system)].map(x => x.id === id ? { ...x, ...p } : x) })),
      deleteOC: (system, id) =>
        set(s => ({ [ocKey(system)]: s[ocKey(system)].filter(x => x.id !== id) })),

      resetToDefaults: () => set({
        imperialLumber: DEFAULT_IMPERIAL_LUMBER,
        metricLumber:   DEFAULT_METRIC_LUMBER,
        imperialOC:     DEFAULT_IMPERIAL_OC,
        metricOC:       DEFAULT_METRIC_OC,
      }),
    }),
    {
      name: 'presets-store',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
