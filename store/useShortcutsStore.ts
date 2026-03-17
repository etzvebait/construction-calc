import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Shortcut {
  id: string;     // pathname key, e.g. '/area/canvas'
  label: string;
  icon: string;
  route: string;  // for router.push, e.g. '/(tabs)/area/canvas'
}

interface ShortcutsState {
  shortcuts: Shortcut[];
  addShortcut: (s: Shortcut) => void;
  removeShortcut: (id: string) => void;
  hasShortcut: (id: string) => boolean;
}

export const useShortcutsStore = create<ShortcutsState>()(
  persist(
    (set, get) => ({
      shortcuts: [],
      addShortcut: (s) =>
        set(state => ({
          shortcuts: state.shortcuts.some(x => x.id === s.id)
            ? state.shortcuts
            : [...state.shortcuts, s],
        })),
      removeShortcut: (id) =>
        set(state => ({ shortcuts: state.shortcuts.filter(s => s.id !== id) })),
      hasShortcut: (id) => get().shortcuts.some(s => s.id === id),
    }),
    {
      name: 'construction-calc-shortcuts',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
