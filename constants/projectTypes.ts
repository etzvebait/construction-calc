export const PROJECT_TYPES = [
  { key: 'deck',    label: 'Deck',    icon: '🪵' },
  { key: 'fence',   label: 'Fence',   icon: '🪜' },
  { key: 'pergola', label: 'Pergola', icon: '☀️' },
  { key: 'roof',    label: 'Roof',    icon: '🏚' },
  { key: 'house',   label: 'House',   icon: '🏠' },
] as const;

export type ProjectTypeKey = typeof PROJECT_TYPES[number]['key'];

export function getProjectType(key: string) {
  return PROJECT_TYPES.find(t => t.key === key) ?? PROJECT_TYPES[4]; // default: house
}
