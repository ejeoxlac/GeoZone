import { useEffect, useRef, useState } from 'react'
import { AttributionControl, Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { getBasemap, type BasemapId } from '../config/basemaps'
import { useI18n } from '../i18n'

setWorkerUrl(maplibreWorkerUrl)

type MapViewProps = {
  basemapId: BasemapId
}

export function MapView({ basemapId }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const activeBasemapIdRef = useRef(basemapId)
  const [isLoading, setIsLoading] = useState(true)
  const { t } = useI18n()

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const map = new MapLibreMap({
      container,
      style: getBasemap(activeBasemapIdRef.current).style,
      center: [0, 20],
      zoom: 2,
      attributionControl: false,
    })

    map.addControl(new AttributionControl({ compact: false }), 'bottom-right')
    map.once('load', () => setIsLoading(false))
    mapRef.current = map

    return () => {
      map.remove()
      if (mapRef.current === map) mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || activeBasemapIdRef.current === basemapId) return

    activeBasemapIdRef.current = basemapId
    map.setStyle(getBasemap(basemapId).style)
  }, [basemapId])

  return (
    <div className="map-viewport" role="region" aria-label={t('map.canvasLabel')}>
      <div ref={containerRef} className="map-canvas" />
      {isLoading && (
        <div className="map-loading" role="status">
          <span className="loading-indicator" aria-hidden="true" />
          <span>{t('map.loading')}</span>
        </div>
      )}
    </div>
  )
}
