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
  'drawing.label': 'Herramientas para dibujar zonas',
  'drawing.select': 'Seleccionar y editar',
  'drawing.polygon': 'Dibujar polígono',
  'drawing.rectangle': 'Dibujar rectángulo',
  'drawing.undo': 'Deshacer',
  'drawing.redo': 'Rehacer',
  'drawing.deleteSelected': 'Eliminar zona seleccionada',
  'drawing.help.select':
    'Selecciona una zona para arrastrarla o editar sus vértices. Arrastra un punto medio para añadir un vértice.',
  'drawing.help.polygon':
    'Haz clic para añadir vértices; luego, haz clic en el primer punto o pulsa Intro para terminar. Pulsa Escape para cancelar.',
  'drawing.help.rectangle':
    'Haz clic en dos esquinas opuestas o arrastra para dibujar un rectángulo.',
} satisfies { [Key in keyof typeof en]: string }
