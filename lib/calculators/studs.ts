// All measurements in mm

export type StudMode = 'center' | 'inside' | 'outside' | 'inside_outside';

export interface StudResult {
  studCount: number;
  bays: number;
  firstBay: number;       // mm — first bay gap
  typicalBay: number;     // mm
  lastBay: number;        // mm — last bay gap
  allBayGaps: number[];   // mm, all bay widths
  centerToCenterSpacings: number[];
  totalLumberLF: number;  // mm
}

/**
 * Calculate stud layout.
 * @param wallLength  Wall plate length in mm
 * @param studThickness  Actual stud thickness in mm (e.g. 38.1 for 2x)
 * @param ocSpacing  On-center spacing in mm (e.g. 406.4 for 16" OC)
 * @param wallHeight  Stud length in mm (for LF calc)
 */
export function calculateStuds(
  wallLength: number,
  studThickness: number,
  ocSpacing: number,
  wallHeight: number = 2438.4  // 8 ft default
): StudResult {
  if (wallLength <= 0 || ocSpacing <= 0 || studThickness <= 0) {
    return {
      studCount: 0, bays: 0, firstBay: 0, typicalBay: 0,
      lastBay: 0, allBayGaps: [], centerToCenterSpacings: [], totalLumberLF: 0,
    };
  }

  // Number of studs = floor((wallLength - studThickness) / ocSpacing) + 1
  // Always a stud at start and end
  const studCount = Math.max(2, Math.floor((wallLength - studThickness) / ocSpacing) + 1);
  const bays = studCount - 1;

  // Place studs: first at 0, then at ocSpacing intervals
  const positions: number[] = [0];
  for (let i = 1; i < studCount - 1; i++) {
    positions.push(i * ocSpacing);
  }
  // Last stud flush with end
  positions.push(wallLength - studThickness);

  // Bay gaps (inside face to inside face of next stud)
  const allBayGaps: number[] = [];
  for (let i = 0; i < positions.length - 1; i++) {
    const gap = positions[i + 1] - positions[i] - studThickness;
    allBayGaps.push(Math.max(0, gap));
  }

  const firstBay = allBayGaps[0] ?? 0;
  const lastBay = allBayGaps[allBayGaps.length - 1] ?? 0;
  // Typical bay is the interior bays (index 1 to n-2)
  const typicalBay = allBayGaps.length > 2 ? allBayGaps[1] : firstBay;

  const centerToCenterSpacings: number[] = [];
  for (let i = 0; i < positions.length - 1; i++) {
    centerToCenterSpacings.push(
      positions[i + 1] + studThickness / 2 - (positions[i] + studThickness / 2)
    );
  }

  // Total lumber: studs + 2 plates
  const totalLumberLF = studCount * wallHeight + 2 * wallLength;

  return {
    studCount,
    bays,
    firstBay,
    typicalBay,
    lastBay,
    allBayGaps,
    centerToCenterSpacings,
    totalLumberLF,
  };
}
