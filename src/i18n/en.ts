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
  'drawing.label': 'Zone drawing tools',
  'drawing.select': 'Select and edit',
  'drawing.polygon': 'Draw polygon',
  'drawing.rectangle': 'Draw rectangle',
  'drawing.undo': 'Undo',
  'drawing.redo': 'Redo',
  'drawing.deleteSelected': 'Delete selected zone',
  'drawing.help.select':
    'Select a zone to drag it or edit its vertices. Drag a midpoint to add a vertex.',
  'drawing.help.polygon':
    'Click to add vertices, then click the first point or press Enter to finish. Press Escape to cancel.',
  'drawing.help.rectangle': 'Click two opposite corners, or drag, to draw a rectangle.',
} as const

export type TranslationKey = keyof typeof en
