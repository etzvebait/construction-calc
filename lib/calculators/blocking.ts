// All measurements in mm

export interface BlockingInput {
  wallLength: number;        // mm
  wallHeight: number;        // mm
  studThickness: number;     // mm (actual, e.g. 38.1)
  studDepth: number;         // mm (actual, e.g. 88.9 for 2x4)
  ocSpacing: number;         // mm
  topPlateCount: number;     // 1 or 2
  bottomPlateCount: number;  // 1 or 2
  blockingRows: number;      // how many rows of blocking mid-wall
}

export interface BlockingResult {
  studCount: number;
  blockingPieces: number;
  topPlateLF: number;       // mm
  bottomPlateLF: number;    // mm
  totalLumberLF: number;    // mm
  studHeight: number;        // mm — net stud length
}

export function calculateBlocking(input: BlockingInput): BlockingResult {
  const {
    wallLength, wallHeight, studThickness, studDepth,
    ocSpacing, topPlateCount, bottomPlateCount, blockingRows
  } = input;

  if (wallLength <= 0 || wallHeight <= 0 || ocSpacing <= 0) {
    return {
      studCount: 0, blockingPieces: 0,
      topPlateLF: 0, bottomPlateLF: 0,
      totalLumberLF: 0, studHeight: 0,
    };
  }

  const studCount = Math.max(2, Math.floor((wallLength - studThickness) / ocSpacing) + 1);
  const bays = studCount - 1;
  const blockingPieces = bays * blockingRows;

  const topPlateLF = topPlateCount * wallLength;
  const bottomPlateLF = bottomPlateCount * wallLength;

  const plateThickness = 38.1; // mm per plate layer
  const studHeight = wallHeight - (topPlateCount + bottomPlateCount) * plateThickness;

  const totalLumberLF =
    studCount * studHeight +
    blockingPieces * (ocSpacing - studThickness) +
    topPlateLF + bottomPlateLF;

  return {
    studCount,
    blockingPieces,
    topPlateLF,
    bottomPlateLF,
    totalLumberLF,
    studHeight,
  };
}
