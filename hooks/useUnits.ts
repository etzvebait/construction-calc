import { useSettingsStore } from '../store/useSettingsStore';
import { formatLength, formatArea, parseInput, formatInputValue } from '../lib/units/formatters';
import type { UnitSystem } from '../types/units';

export function useUnits() {
  const { unitSystem, toggleUnitSystem, setUnitSystem } = useSettingsStore();

  return {
    system: unitSystem,
    isImperial: unitSystem === 'imperial',
    isMetric: unitSystem === 'metric',
    lengthLabel: unitSystem === 'imperial' ? 'ft' : 'm',
    areaLabel: unitSystem === 'imperial' ? 'ft²' : 'm²',
    toggleUnitSystem,
    setUnitSystem,

    /** Format mm value for display */
    fmtLength: (mm: number) => formatLength(mm, unitSystem),
    fmtArea: (mm2: number) => formatArea(mm2, unitSystem),

    /** Parse user input string to mm */
    parseLength: (val: string) => parseInput(val, unitSystem),

    /** Convert mm to display string for input fields (no unit suffix) */
    toInputStr: (mm: number) => formatInputValue(mm, unitSystem),
  };
}
