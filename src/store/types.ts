import type { FeatureCollection } from 'geojson'
import type { BasemapId } from '../config/basemaps'
import type { Language } from '../i18n/types'

export type Project = {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  basemapId: BasemapId
  view: {
    center: [longitude: number, latitude: number]
    zoom: number
  }
  features: FeatureCollection
}

export type ActiveTool = 'select' | 'polygon' | 'rectangle' | 'split'
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export type AppState = {
  currentProject: Project | null
  features: FeatureCollection
  selectedFeatureId: string | number | null
  activeTool: ActiveTool
  basemapId: BasemapId
  language: Language
  saveStatus: SaveStatus
}

export type AppAction =
  | { type: 'set-basemap'; basemapId: BasemapId }
  | { type: 'set-language'; language: Language }
  | { type: 'set-project'; project: Project | null }
  | { type: 'set-features'; features: FeatureCollection }
  | { type: 'select-feature'; featureId: string | number | null }
  | { type: 'set-tool'; activeTool: ActiveTool }
  | { type: 'set-save-status'; saveStatus: SaveStatus }
