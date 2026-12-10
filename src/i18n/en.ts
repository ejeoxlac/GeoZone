export const en = {
  'app.title': 'GeoZone — Global work zone map editor',
  'app.eyebrow': 'WORLDWIDE · OPEN MAP EDITOR',
  'app.description': 'Create and manage work zones anywhere in the world.',
  'controls.label': 'Map settings',
  'basemap.label': 'Basemap',
  'basemap.light': 'Light',
  'basemap.detailed': 'Detailed',
  'basemap.bright': 'Bright',
  'basemap.dark': 'Dark',
  'language.label': 'Language',
  'language.english': 'English',
  'language.spanish': 'Spanish',
  'language.portuguese': 'Portuguese',
  'map.canvasLabel': 'Interactive world map',
  'map.loading': 'Loading world map…',
} as const

export type TranslationKey = keyof typeof en
