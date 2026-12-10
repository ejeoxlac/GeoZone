import type { TranslationKey } from '../i18n/en'

type BasemapConfig = {
  id: string
  nameKey: TranslationKey
  style: string
}

export const BASEMAPS = [
  {
    id: 'positron',
    nameKey: 'basemap.light',
    style: 'https://tiles.openfreemap.org/styles/positron',
  },
  {
    id: 'liberty',
    nameKey: 'basemap.detailed',
    style: 'https://tiles.openfreemap.org/styles/liberty',
  },
  {
    id: 'bright',
    nameKey: 'basemap.bright',
    style: 'https://tiles.openfreemap.org/styles/bright',
  },
  {
    id: 'dark',
    nameKey: 'basemap.dark',
    style: 'https://tiles.openfreemap.org/styles/dark',
  },
] as const satisfies readonly BasemapConfig[]

export type BasemapId = (typeof BASEMAPS)[number]['id']
export const DEFAULT_BASEMAP_ID: BasemapId = 'positron'

export function getBasemap(id: BasemapId) {
  return (
    BASEMAPS.find((basemap) => basemap.id === id) ??
    BASEMAPS.find((basemap) => basemap.id === DEFAULT_BASEMAP_ID)!
  )
}

export function isBasemapId(value: string): value is BasemapId {
  return BASEMAPS.some((basemap) => basemap.id === value)
}
