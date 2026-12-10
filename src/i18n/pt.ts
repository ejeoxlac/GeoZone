import type { en } from './en'

export const pt = {
  'app.title': 'GeoZone — Editor global de zonas de trabalho',
  'app.eyebrow': 'EDITOR DE MAPAS PARA TODO O MUNDO',
  'app.description': 'Crie e gerencie zonas de trabalho em qualquer lugar do mundo.',
  'controls.label': 'Configurações do mapa',
  'basemap.label': 'Mapa-base',
  'basemap.light': 'Claro',
  'basemap.detailed': 'Detalhado',
  'basemap.bright': 'Vibrante',
  'basemap.dark': 'Escuro',
  'language.label': 'Idioma',
  'language.english': 'Inglês',
  'language.spanish': 'Espanhol',
  'language.portuguese': 'Português',
  'map.canvasLabel': 'Mapa-múndi interativo',
  'map.loading': 'Carregando o mapa-múndi…',
} satisfies { [Key in keyof typeof en]: string }
