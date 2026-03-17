// Nominal vs actual lumber dimensions in mm
export const LUMBER_SIZES: Record<string, { width: number; depth: number; label: string }> = {
  '2x4':  { width: 38.1, depth: 88.9,  label: '2×4'  },
  '2x6':  { width: 38.1, depth: 139.7, label: '2×6'  },
  '2x8':  { width: 38.1, depth: 184.2, label: '2×8'  },
  '2x10': { width: 38.1, depth: 235,   label: '2×10' },
  '2x12': { width: 38.1, depth: 286,   label: '2×12' },
};

export const LUMBER_SIZE_KEYS = Object.keys(LUMBER_SIZES) as Array<keyof typeof LUMBER_SIZES>;

// Standard OC spacings in mm
export const OC_SPACINGS_MM = {
  '12"':   304.8,
  '16"':   406.4,
  '19.2"': 488,
  '24"':   609.6,
};

export const OC_SPACING_LABELS = Object.keys(OC_SPACINGS_MM);
