// All measurements in mm. Pitch is rise/run (e.g. 6 for 6:12)

export interface RafterResult {
  unitLength: number;     // mm per 304.8mm of run
  rafterLength: number;   // mm — from ridge to bird's mouth
  totalLength: number;    // mm — including overhang
  plumbCutAngle: number;  // degrees
  seatCutAngle: number;   // degrees
  birdsMouthDepth: number; // mm
}

export interface RoofPitchResult {
  pitch: number;          // rise per 12" run
  angle: number;          // degrees
  multiplier: number;     // roof slope multiplier for area
}

export interface RoofAreaResult {
  footprint: number;      // mm²
  totalArea: number;      // mm²
  sheetCount: number;
  sheetsWithWaste: number;
}

export interface HipRidgeResult {
  ridgeLength: number;    // mm
  hipRafterLength: number; // mm
  hipUnitLength: number;  // mm per 304.8mm of run
}

// Rafter unit length formula: √(rise² + 12²) per 12" of run, scaled to mm
// rise is in inches (e.g. 6 for 6:12)
export function calcRafterUnitLength(pitchRise: number): number {
  // Returns mm per 304.8mm (12") of run
  const inPerInchRun = Math.sqrt(pitchRise * pitchRise + 144);
  return inPerInchRun * 25.4; // convert inches to mm
}

// Hip unit length: √(rise² + 12² + 12²) = √(rise² + 288) per 12" of run
export function calcHipUnitLength(pitchRise: number): number {
  const inPerInchRun = Math.sqrt(pitchRise * pitchRise + 288);
  return inPerInchRun * 25.4;
}

export function calculateRafter(
  span: number,        // mm — building width
  pitchRise: number,   // rise in inches per 12" run (e.g. 6 for 6:12)
  overhang: number = 0 // mm
): RafterResult {
  const run = span / 2; // mm — half span
  const runIn12 = run / 304.8; // number of 12" units of run

  const unitLength = calcRafterUnitLength(pitchRise);
  const rafterLength = unitLength * runIn12;
  const totalLength = rafterLength + (overhang > 0 ? calcRafterUnitLength(pitchRise) * (overhang / 304.8) : 0);

  const plumbCutAngle = Math.atan(pitchRise / 12) * (180 / Math.PI);
  const seatCutAngle = 90 - plumbCutAngle;

  // Bird's mouth depth: typically 1/3 of rafter depth (use 38mm as default reference)
  const birdsMouthDepth = 88.9 / 3; // ~29.6mm (1/3 of 2x4 depth)

  return {
    unitLength,
    rafterLength,
    totalLength,
    plumbCutAngle,
    seatCutAngle,
    birdsMouthDepth,
  };
}

export function calculateRoofPitch(pitchRise: number): RoofPitchResult {
  const angle = Math.atan(pitchRise / 12) * (180 / Math.PI);
  const multiplier = Math.sqrt(pitchRise * pitchRise + 144) / 12;
  return {
    pitch: pitchRise,
    angle,
    multiplier,
  };
}

export function calculateRoofArea(
  buildingWidth: number,  // mm
  buildingLength: number, // mm
  pitchRise: number,
  wasteFactor: number = 0.1  // 10% default
): RoofAreaResult {
  const footprint = buildingWidth * buildingLength;
  const multiplier = calculateRoofPitch(pitchRise).multiplier;
  const totalArea = footprint * multiplier;

  // Standard sheet: 4'x8' = 1219.2mm x 2438.4mm = 2,973,226 mm²
  const sheetArea = 1219.2 * 2438.4;
  const sheetCount = Math.ceil(totalArea / sheetArea);
  const sheetsWithWaste = Math.ceil(sheetCount * (1 + wasteFactor));

  return { footprint, totalArea, sheetCount, sheetsWithWaste };
}

export function calculateHipRidge(
  buildingWidth: number,  // mm — shorter dimension
  buildingLength: number, // mm — longer dimension
  pitchRise: number
): HipRidgeResult {
  // Ridge length = buildingLength - buildingWidth (for equal-pitch hip roof)
  const ridgeLength = Math.max(0, buildingLength - buildingWidth);
  const run = buildingWidth / 2;
  const hipUnitLength = calcHipUnitLength(pitchRise);
  // Hip rafter run is diagonal of the plan: √(run² + run²) = run√2
  const hipPlanRun = run * Math.SQRT2;
  const hipRafterLength = hipUnitLength * (hipPlanRun / 304.8);

  return { ridgeLength, hipRafterLength, hipUnitLength };
}
