export type UnitSystem = 'imperial' | 'metric';

export interface UnitConfig {
  system: UnitSystem;
  lengthLabel: string;
  areaLabel: string;
  shortLabel: string;
}
