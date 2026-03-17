// All internal values stored in millimeters

export const MM_PER_INCH = 25.4;
export const MM_PER_FOOT = 304.8;
export const MM_PER_METER = 1000;
export const MM_PER_CM = 10;

// Length conversions TO mm
export const inToMm = (inches: number): number => inches * MM_PER_INCH;
export const ftToMm = (feet: number): number => feet * MM_PER_FOOT;
export const mToMm = (meters: number): number => meters * MM_PER_METER;
export const cmToMm = (cm: number): number => cm * MM_PER_CM;

// Length conversions FROM mm
export const mmToIn = (mm: number): number => mm / MM_PER_INCH;
export const mmToFt = (mm: number): number => mm / MM_PER_FOOT;
export const mmToM = (mm: number): number => mm / MM_PER_METER;
export const mmToCm = (mm: number): number => mm / MM_PER_CM;

// Area conversions (mm² → display unit)
export const MM2_PER_FT2 = MM_PER_FOOT * MM_PER_FOOT;
export const MM2_PER_M2 = MM_PER_METER * MM_PER_METER;

export const mm2ToFt2 = (mm2: number): number => mm2 / MM2_PER_FT2;
export const mm2ToM2 = (mm2: number): number => mm2 / MM2_PER_M2;
export const ft2ToMm2 = (ft2: number): number => ft2 * MM2_PER_FT2;
export const m2ToMm2 = (m2: number): number => m2 * MM2_PER_M2;

// Parse a decimal feet value (e.g. 10.5 = 10'6") from user input
export const parseFeetDecimal = (val: string): number => {
  const n = parseFloat(val);
  return isNaN(n) ? 0 : ftToMm(n);
};

// Parse feet-inches string like "10'6" or "10 6" or "10.5"
export const parseFeetInches = (val: string): number => {
  const trimmed = val.trim();
  // Try "10'6\"" or "10'6" format
  const feetInchMatch = trimmed.match(/^(\d+(?:\.\d+)?)'?\s*(\d+(?:\.\d+)?)"?$/);
  if (feetInchMatch) {
    const feet = parseFloat(feetInchMatch[1]);
    const inches = parseFloat(feetInchMatch[2]);
    return ftToMm(feet) + inToMm(inches);
  }
  // Plain decimal
  const plain = parseFloat(trimmed);
  return isNaN(plain) ? 0 : ftToMm(plain);
};

// Parse metric string (meters or cm)
export const parseMeters = (val: string): number => {
  const n = parseFloat(val);
  return isNaN(n) ? 0 : mToMm(n);
};
