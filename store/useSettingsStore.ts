import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { UnitSystem } from '../types/units';

interface SettingsState {
  unitSystem: UnitSystem;
  setUnitSystem: (system: UnitSystem) => void;
  toggleUnitSystem: () => void;
  defaultShowGrid: boolean;
  setDefaultShowGrid: (v: boolean) => void;
  hapticFeedback: boolean;
  setHapticFeedback: (v: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      unitSystem: 'imperial',
      setUnitSystem: (system) => set({ unitSystem: system }),
      toggleUnitSystem: () =>
        set({ unitSystem: get().unitSystem === 'imperial' ? 'metric' : 'imperial' }),
      defaultShowGrid: true,
      setDefaultShowGrid: (v) => set({ defaultShowGrid: v }),
      hapticFeedback: true,
      setHapticFeedback: (v) => set({ hapticFeedback: v }),
    }),
    {
      name: 'construction-calc-settings',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
