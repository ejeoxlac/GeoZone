import type { en } from './en'

export const es = {
  'app.title': 'GeoZone — Editor global de zonas de trabajo',
  'app.eyebrow': 'EDITOR DE MAPAS PARA TODO EL MUNDO',
  'app.description': 'Crea y administra zonas de trabajo en cualquier lugar del mundo.',
  'controls.label': 'Configuración del mapa',
  'basemap.label': 'Mapa base',
  'basemap.light': 'Claro',
  'basemap.detailed': 'Detallado',
  'basemap.bright': 'Vivo',
  'basemap.dark': 'Oscuro',
  'language.label': 'Idioma',
  'language.english': 'Inglés',
  'language.spanish': 'Español',
  'language.portuguese': 'Portugués',
  'map.canvasLabel': 'Mapa mundial interactivo',
  'map.loading': 'Cargando el mapa mundial…',
} satisfies { [Key in keyof typeof en]: string }
