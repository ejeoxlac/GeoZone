import { useEffect, useRef, useState } from 'react'
import { AttributionControl, Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import type { FeatureCollection } from 'geojson'
import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawRectangleMode,
  TerraDrawSelectMode,
  TerraDrawSessionUndoRedo,
  TerraDrawUndoRedoKeyboardShortcuts,
  type GeoJSONStoreFeatures,
} from 'terra-draw'
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter'
import { getBasemap, type BasemapId } from '../config/basemaps'
import { useI18n } from '../i18n'
import type { ActiveTool } from '../store/types'

setWorkerUrl(maplibreWorkerUrl)

type MapViewProps = {
  basemapId: BasemapId
  features: FeatureCollection
  activeTool: ActiveTool
  selectedFeatureId: string | number | null
  onFeaturesChange: (features: FeatureCollection) => void
  onSelectFeature: (featureId: string | number | null) => void
  onToolChange: (activeTool: ActiveTool) => void
}

type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }
type DrawMode = 'select' | 'polygon' | 'rectangle'
type DrawEventHandlers = {
  change: () => void
  select: (featureId: string | number) => void
  deselect: (featureId: string | number) => void
  history: () => void
}

function getDrawMode(activeTool: ActiveTool): DrawMode {
  if (activeTool === 'polygon' || activeTool === 'rectangle') return activeTool
  return 'select'
}

function isJsonValue(value: unknown): value is JsonValue {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return true
  }

  if (Array.isArray(value)) return value.every(isJsonValue)
  if (typeof value !== 'object') return false
  return Object.values(value).every(isJsonValue)
}

function toDrawFeatures(features: FeatureCollection): GeoJSONStoreFeatures[] {
  return features.features.flatMap((feature) => {
    if (!feature.geometry || feature.geometry.type !== 'Polygon') return []

    const properties: Record<string, JsonValue> = {}
    for (const [key, value] of Object.entries(feature.properties ?? {})) {
      if (isJsonValue(value)) properties[key] = value
    }

    properties.mode = properties.mode === 'rectangle' ? 'rectangle' : 'polygon'

    return [
      {
        type: 'Feature',
        ...(feature.id === undefined ? {} : { id: feature.id }),
        geometry: feature.geometry,
        properties,
      },
    ]
  })
}

function toFeatureCollection(features: GeoJSONStoreFeatures[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: features.filter((feature) => feature.geometry.type === 'Polygon'),
  }
}

function updateHistoryState(
  draw: TerraDraw,
  setHistoryState: (state: { canUndo: boolean; canRedo: boolean }) => void,
): void {
  setHistoryState({ canUndo: draw.canUndo(), canRedo: draw.canRedo() })
}

const TOOL_OPTIONS: ReadonlyArray<{
  id: DrawMode
  nameKey: 'drawing.select' | 'drawing.polygon' | 'drawing.rectangle'
}> = [
  { id: 'select', nameKey: 'drawing.select' },
  { id: 'polygon', nameKey: 'drawing.polygon' },
  { id: 'rectangle', nameKey: 'drawing.rectangle' },
]

export function MapView({
  basemapId,
  features,
  activeTool,
  selectedFeatureId,
  onFeaturesChange,
  onSelectFeature,
  onToolChange,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const drawRef = useRef<TerraDraw | null>(null)
  const drawHandlersRef = useRef<DrawEventHandlers | null>(null)
  const stopDrawRef = useRef<(() => void) | null>(null)
  const attachDrawRef = useRef<((map: MapLibreMap) => void) | null>(null)
  const pendingStyleLoadRef = useRef<(() => void) | null>(null)
  const styleRevisionRef = useRef(0)
  const activeBasemapIdRef = useRef(basemapId)
  const featuresRef = useRef(features)
  const activeToolRef = useRef(activeTool)
  const selectedFeatureIdRef = useRef(selectedFeatureId)
  const lastAppliedFeaturesRef = useRef<FeatureCollection | null>(null)
  const selectedDrawFeatureIdRef = useRef<string | number | null>(null)
  const isApplyingStateRef = useRef(false)
  const [isLoading, setIsLoading] = useState(true)
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false })
  const { t } = useI18n()
  const onFeaturesChangeRef = useRef(onFeaturesChange)
  const onSelectFeatureRef = useRef(onSelectFeature)
  const onToolChangeRef = useRef(onToolChange)

  useEffect(() => {
    featuresRef.current = features
    activeToolRef.current = activeTool
    selectedFeatureIdRef.current = selectedFeatureId
    onFeaturesChangeRef.current = onFeaturesChange
    onSelectFeatureRef.current = onSelectFeature
    onToolChangeRef.current = onToolChange
  }, [
    activeTool,
    features,
    onFeaturesChange,
    onSelectFeature,
    onToolChange,
    selectedFeatureId,
  ])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const map = new MapLibreMap({
      container,
      style: getBasemap(activeBasemapIdRef.current).style,
      center: [0, 20],
      zoom: 2,
      attributionControl: false,
    } satisfies ConstructorParameters<typeof MapLibreMap>[0])

    map.addControl(new AttributionControl({ compact: false }), 'bottom-right')
    mapRef.current = map

    const stopDraw = () => {
      const draw = drawRef.current
      const handlers = drawHandlersRef.current
      if (!draw) return

      if (handlers) {
        draw.off('change', handlers.change)
        draw.off('select', handlers.select)
        draw.off('deselect', handlers.deselect)
        draw.off('history', handlers.history)
      }

      draw.stop()
      drawRef.current = null
      drawHandlersRef.current = null
      selectedDrawFeatureIdRef.current = null
      setHistoryState({ canUndo: false, canRedo: false })
    }

    const attachDraw = (targetMap: MapLibreMap) => {
      if (mapRef.current !== targetMap || drawRef.current) return

      const draw = new TerraDraw({
        adapter: new TerraDrawMapLibreGLAdapter({ map: targetMap }),
        modes: [
          new TerraDrawSelectMode({
            modeName: 'select',
            flags: {
              polygon: {
                feature: {
                  draggable: true,
                  coordinates: {
                    draggable: true,
                    deletable: true,
                    midpoints: { draggable: true },
                    snappable: { toCoordinate: true, toLine: true },
                  },
                },
              },
              rectangle: {
                feature: {
                  draggable: true,
                  coordinates: {
                    draggable: true,
                    deletable: true,
                    midpoints: { draggable: true },
                    snappable: { toCoordinate: true, toLine: true },
                  },
                },
              },
            },
            keyEvents: {
              delete: 'Delete',
              deselect: 'Escape',
              rotate: null,
              scale: null,
            },
            styles: {
              selectedPolygonColor: '#0f766e',
              selectedPolygonFillOpacity: 0.34,
              selectedPolygonOutlineColor: '#0b5149',
              selectedPolygonOutlineWidth: 3,
            },
          }),
          new TerraDrawPolygonMode({
            modeName: 'polygon',
            keyEvents: { cancel: 'Escape', finish: 'Enter' },
            snapping: { toCoordinate: true, toLine: true, showSnappingPoint: true },
            styles: {
              fillColor: '#2b8a68',
              fillOpacity: 0.25,
              outlineColor: '#176449',
              outlineOpacity: 1,
              outlineWidth: 2,
            },
          }),
          new TerraDrawRectangleMode({
            modeName: 'rectangle',
            drawInteraction: 'click-move-or-drag',
            styles: {
              fillColor: '#2b8a68',
              fillOpacity: 0.25,
              outlineColor: '#176449',
              outlineOpacity: 1,
              outlineWidth: 2,
            },
          }),
        ],
        undoRedo: {
          sessionLevel: new TerraDrawSessionUndoRedo(),
          keyboardShortcuts: new TerraDrawUndoRedoKeyboardShortcuts(),
        },
      })

      const handleChange = () => {
        if (isApplyingStateRef.current) return

        const nextFeatures = toFeatureCollection(draw.getSnapshot())
        lastAppliedFeaturesRef.current = nextFeatures
        featuresRef.current = nextFeatures
        onFeaturesChangeRef.current(nextFeatures)
        updateHistoryState(draw, setHistoryState)
      }

      const handleSelect = (featureId: string | number) => {
        selectedDrawFeatureIdRef.current = featureId
        onSelectFeatureRef.current(featureId)
      }

      const handleDeselect = (featureId: string | number) => {
        if (selectedDrawFeatureIdRef.current !== featureId) return
        selectedDrawFeatureIdRef.current = null
        onSelectFeatureRef.current(null)
      }

      const handleHistory = () => updateHistoryState(draw, setHistoryState)
      const handlers: DrawEventHandlers = {
        change: handleChange,
        select: handleSelect,
        deselect: handleDeselect,
        history: handleHistory,
      }

      draw.on('change', handlers.change)
      draw.on('select', handlers.select)
      draw.on('deselect', handlers.deselect)
      draw.on('history', handlers.history)

      drawRef.current = draw
      drawHandlersRef.current = handlers
      draw.start()

      const appFeatures = featuresRef.current
      isApplyingStateRef.current = true
      draw.addFeatures(toDrawFeatures(appFeatures))
      isApplyingStateRef.current = false
      lastAppliedFeaturesRef.current = appFeatures
      draw.clearUndoRedoHistory()
      draw.setMode(getDrawMode(activeToolRef.current))

      const selectedFeatureId = selectedFeatureIdRef.current
      if (
        activeToolRef.current === 'select' &&
        selectedFeatureId !== null &&
        draw.hasFeature(selectedFeatureId)
      ) {
        draw.selectFeature(selectedFeatureId)
      }

      updateHistoryState(draw, setHistoryState)
    }

    attachDrawRef.current = attachDraw
    stopDrawRef.current = stopDraw

    const handleMapLoad = () => {
      if (mapRef.current !== map) return
      setIsLoading(false)
      attachDraw(map)
    }

    map.once('load', handleMapLoad)

    return () => {
      map.off('load', handleMapLoad)
      const pendingStyleLoad = pendingStyleLoadRef.current
      if (pendingStyleLoad) map.off('style.load', pendingStyleLoad)
      pendingStyleLoadRef.current = null
      styleRevisionRef.current += 1
      stopDraw()
      stopDrawRef.current = null
      attachDrawRef.current = null
      map.remove()
      if (mapRef.current === map) mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || activeBasemapIdRef.current === basemapId) return

    activeBasemapIdRef.current = basemapId
    const revision = ++styleRevisionRef.current

    stopDrawRef.current?.()

    const pendingStyleLoad = pendingStyleLoadRef.current
    if (pendingStyleLoad) map.off('style.load', pendingStyleLoad)

    const handleStyleLoad = () => {
      if (pendingStyleLoadRef.current === handleStyleLoad) {
        pendingStyleLoadRef.current = null
      }
      if (mapRef.current !== map || styleRevisionRef.current !== revision) return
      attachDrawRef.current?.(map)
    }

    pendingStyleLoadRef.current = handleStyleLoad
    map.once('style.load', handleStyleLoad)
    map.setStyle(getBasemap(basemapId).style)
  }, [basemapId])

  useEffect(() => {
    const draw = drawRef.current
    if (!draw) return

    const mode = getDrawMode(activeTool)
    if (draw.getMode() !== mode) draw.setMode(mode)
  }, [activeTool])

  useEffect(() => {
    const draw = drawRef.current
    if (!draw || activeTool !== 'select') return
    if (selectedDrawFeatureIdRef.current === selectedFeatureId) return

    const previousFeatureId = selectedDrawFeatureIdRef.current
    if (previousFeatureId !== null && draw.hasFeature(previousFeatureId)) {
      draw.deselectFeature(previousFeatureId)
    }

    if (selectedFeatureId !== null && draw.hasFeature(selectedFeatureId)) {
      draw.selectFeature(selectedFeatureId)
    } else {
      selectedDrawFeatureIdRef.current = null
    }
  }, [activeTool, selectedFeatureId])

  useEffect(() => {
    const draw = drawRef.current
    if (!draw || features === lastAppliedFeaturesRef.current) return

    isApplyingStateRef.current = true
    try {
      draw.clear()
      draw.addFeatures(toDrawFeatures(features))
      draw.clearUndoRedoHistory()
      lastAppliedFeaturesRef.current = features
    } finally {
      isApplyingStateRef.current = false
    }
    updateHistoryState(draw, setHistoryState)
  }, [features])

  const deleteSelectedFeature = () => {
    const draw = drawRef.current
    const featureId = selectedFeatureIdRef.current
    if (!draw || featureId === null || !draw.hasFeature(featureId)) return

    draw.removeFeatures([featureId])
    selectedDrawFeatureIdRef.current = null
    onSelectFeatureRef.current(null)
  }

  const undo = () => {
    drawRef.current?.undo()
  }

  const redo = () => {
    drawRef.current?.redo()
  }

  const helpKey =
    activeTool === 'polygon'
      ? 'drawing.help.polygon'
      : activeTool === 'rectangle'
        ? 'drawing.help.rectangle'
        : 'drawing.help.select'

  return (
    <div className="map-viewport" role="region" aria-label={t('map.canvasLabel')}>
      <div ref={containerRef} className="map-canvas" />
      {isLoading && (
        <div className="map-loading" role="status">
          <span className="loading-indicator" aria-hidden="true" />
          <span>{t('map.loading')}</span>
        </div>
      )}
      <section className="drawing-toolbar" aria-label={t('drawing.label')}>
        <div
          className="drawing-tool-buttons"
          role="group"
          aria-label={t('drawing.label')}
        >
          {TOOL_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={getDrawMode(activeTool) === option.id}
              onClick={() => onToolChangeRef.current(option.id)}
            >
              {t(option.nameKey)}
            </button>
          ))}
        </div>
        <div
          className="drawing-action-buttons"
          role="group"
          aria-label={t('drawing.label')}
        >
          <button type="button" onClick={undo} disabled={!historyState.canUndo}>
            {t('drawing.undo')}
          </button>
          <button type="button" onClick={redo} disabled={!historyState.canRedo}>
            {t('drawing.redo')}
          </button>
          <button
            type="button"
            onClick={deleteSelectedFeature}
            disabled={activeTool !== 'select' || selectedFeatureId === null}
          >
            {t('drawing.deleteSelected')}
          </button>
        </div>
        <p className="drawing-toolbar-help">{t(helpKey)}</p>
      </section>
    </div>
  )
}
