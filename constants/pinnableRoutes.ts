// Maps expo-router pathname → display metadata + nav route
// usePathname() strips (groups) and trailing /index from paths
export interface PinnableRoute {
  label: string;
  icon: string;
  navRoute: string;
}

export const PINNABLE_ROUTES: Record<string, PinnableRoute> = {
  '/area':              { label: 'Polygon Area',  icon: '📐', navRoute: '/(tabs)/area' },
  '/area/canvas':       { label: 'Sketch',        icon: '✏️', navRoute: '/(tabs)/area/canvas' },
  '/framing':           { label: 'Framing',       icon: '🔨', navRoute: '/(tabs)/framing' },
  '/framing/studs':     { label: 'Stud Spacing',  icon: '🔩', navRoute: '/(tabs)/framing/studs' },
  '/framing/blocking':  { label: 'Blocking',      icon: '🧱', navRoute: '/(tabs)/framing/blocking' },
  '/framing/rake-wall': { label: 'Rake Wall',     icon: '📐', navRoute: '/(tabs)/framing/rake-wall' },
  '/stairs':            { label: 'Stairs',        icon: '🪜', navRoute: '/(tabs)/stairs' },
  '/roofing':           { label: 'Roofing',       icon: '🏚', navRoute: '/(tabs)/roofing' },
  '/roofing/rafter':    { label: 'Rafter Cuts',   icon: '📏', navRoute: '/(tabs)/roofing/rafter' },
  '/roofing/pitch':     { label: 'Roof Pitch',    icon: '📐', navRoute: '/(tabs)/roofing/pitch' },
  '/roofing/area':      { label: 'Roof Area',     icon: '🏚', navRoute: '/(tabs)/roofing/area' },
  '/roofing/hip-ridge': { label: 'Hip & Ridge',   icon: '🔺', navRoute: '/(tabs)/roofing/hip-ridge' },
  '/projects':          { label: 'Projects',      icon: '📁', navRoute: '/(tabs)/projects' },
  '/projects/draw':     { label: 'Project Sketch', icon: '✏️', navRoute: '/(tabs)/projects/draw' },
  '/settings':          { label: 'Settings',      icon: '⚙️', navRoute: '/(tabs)/settings' },
};
