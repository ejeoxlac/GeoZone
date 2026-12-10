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
  'drawing.label': 'Ferramentas para desenhar zonas',
  'drawing.select': 'Selecionar e editar',
  'drawing.polygon': 'Desenhar polígono',
  'drawing.rectangle': 'Desenhar retângulo',
  'drawing.undo': 'Desfazer',
  'drawing.redo': 'Refazer',
  'drawing.deleteSelected': 'Excluir zona selecionada',
  'drawing.help.select':
    'Selecione uma zona para arrastá-la ou editar seus vértices. Arraste um ponto médio para adicionar um vértice.',
  'drawing.help.polygon':
    'Clique para adicionar vértices; depois, clique no primeiro ponto ou pressione Enter para finalizar. Pressione Escape para cancelar.',
  'drawing.help.rectangle':
    'Clique em dois cantos opostos ou arraste para desenhar um retângulo.',
} satisfies { [Key in keyof typeof en]: string }
