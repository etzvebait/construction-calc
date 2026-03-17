import { mmToFt, mmToIn, mmToM, mm2ToFt2, mm2ToM2 } from './conversions';
import type { UnitSystem } from '../../types/units';

const FRACTIONS: Array<[number, string]> = [
  [7 / 8, '⅞'],
  [3 / 4, '¾'],
  [5 / 8, '⅝'],
  [1 / 2, '½'],
  [3 / 8, '⅜'],
  [1 / 4, '¼'],
  [1 / 8, '⅛'],
];

function toNearestEighth(decimal: number): string {
  const whole = Math.floor(decimal);
  const frac = decimal - whole;
  if (frac < 0.03) return whole > 0 ? `${whole}` : '';
  for (const [val, sym] of FRACTIONS) {
    if (Math.abs(frac - val) < 0.06) {
      return whole > 0 ? `${whole}${sym}` : sym;
    }
  }
  return `${whole + Math.round(frac * 8) / 8}`;
}

// Format mm as feet-inches string: 12' 3½"
export function formatImperial(mm: number, decimals = 2): string {
  const totalInches = mmToIn(Math.abs(mm));
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  const sign = mm < 0 ? '-' : '';

  if (feet === 0) {
    return `${sign}${toNearestEighth(inches)}"`;
  }
  if (inches < 0.03) {
    return `${sign}${feet}'`;
  }
  return `${sign}${feet}' ${toNearestEighth(inches)}"`;
}

// Format mm as meters with 3 decimals
export function formatMetric(mm: number): string {
  return `${mmToM(mm).toFixed(3)} m`;
}

// Format length based on unit system
export function formatLength(mm: number, system: UnitSystem): string {
  return system === 'imperial' ? formatImperial(mm) : formatMetric(mm);
}

// Format area
export function formatArea(mm2: number, system: UnitSystem): string {
  if (system === 'imperial') {
    return `${mm2ToFt2(mm2).toFixed(2)} ft²`;
  }
  return `${mm2ToM2(mm2).toFixed(3)} m²`;
}

// Format angle in degrees
export function formatAngle(degrees: number): string {
  return `${degrees.toFixed(2)}°`;
}

// Format a plain number with unit label
export function formatCount(n: number, label = ''): string {
  return label ? `${n} ${label}` : `${n}`;
}

// Parse user input string → mm value based on unit system
export function parseInput(val: string, system: UnitSystem): number {
  if (!val || val.trim() === '') return 0;
  const n = parseFloat(val.replace(/['"]/g, '').trim());
  if (isNaN(n)) return 0;
  if (system === 'imperial') {
    // Interpret as decimal feet
    return n * 304.8;
  } else {
    // Interpret as meters
    return n * 1000;
  }
}

// Format mm value to display string for input fields (no unit suffix)
export function formatInputValue(mm: number, system: UnitSystem): string {
  if (mm === 0) return '';
  if (system === 'imperial') {
    return mmToFt(mm).toFixed(4).replace(/\.?0+$/, '');
  }
  return mmToM(mm).toFixed(4).replace(/\.?0+$/, '');
}
