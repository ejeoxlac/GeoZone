import { useEffect, useRef, useState } from 'react'
import {
  AttributionControl,
  Map as MapLibreMap,
  Popup,
  setWorkerUrl,
  type MapMouseEvent,
} from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import type { FeatureCollection, Polygon, Position } from 'geojson'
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
import {
  DEFAULT_ZONE_COLOR,
  getCustomProperties,
  getZoneDisplayLabel,
  getZoneColor,
  getZoneProperties,
  isJsonValue,
  normalizeZoneName,
  type JsonValue,
} from '../lib/geo/zoneProperties'
import type { ActiveTool } from '../store/types'

setWorkerUrl(maplibreWorkerUrl)

const ZONE_LABEL_SOURCE_ID = 'geozone-zone-labels'
const ZONE_LABEL_LAYER_ID = 'geozone-zone-labels'

type MapViewProps = {
  basemapId: BasemapId
  features: FeatureCollection
  activeTool: ActiveTool
  selectedFeatureId: string | number | null
  onFeaturesChange: (features: FeatureCollection) => void
  onSelectFeature: (featureId: string | number | null) => void
  onToolChange: (activeTool: ActiveTool) => void
}

type DrawMode = 'select' | 'polygon' | 'rectangle'
type DrawEventHandlers = {
  change: () => void
  select: (featureId: string | number) => void
  deselect: (featureId: string | number) => void
  history: () => void
}
type TouchVertexDrag = {
  pointerId: number
  featureId: string | number
  ringIndex: number
  coordinateIndex: number
  geometry: Polygon
  startX: number
  startY: number
}

function getDrawMode(activeTool: ActiveTool): DrawMode {
  if (activeTool === 'polygon' || activeTool === 'rectangle') return activeTool
  return 'select'
}

function toDrawFeatures(features: FeatureCollection): GeoJSONStoreFeatures[] {
  return features.features.flatMap((feature) => {
    if (!feature.geometry || feature.geometry.type !== 'Polygon') return []

    const properties: Record<string, JsonValue> = {}
    for (const [key, value] of Object.entries(feature.properties ?? {})) {
      if (isJsonValue(value)) properties[key] = value
    }

    properties.mode = properties.mode === 'rectangle' ? 'rectangle' : 'polygon'
    properties.name = normalizeZoneName(properties.name)
    properties.color =
      typeof properties.color === 'string' ? getZoneColor(properties) : DEFAULT_ZONE_COLOR
    const customProperties = getCustomProperties(properties.customProperties)
    if (Object.keys(customProperties).length > 0) {
      properties.customProperties = customProperties
    } else {
      delete properties.customProperties
    }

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
    features: features
      .filter((feature) => feature.geometry.type === 'Polygon')
      .map((feature) => ({
        ...feature,
        properties: {
          ...feature.properties,
          name: normalizeZoneName(feature.properties.name),
          color: getZoneColor(feature.properties),
          ...(Object.keys(getCustomProperties(feature.properties.customProperties))
            .length > 0
            ? {
                customProperties: getCustomProperties(
                  feature.properties.customProperties,
                ),
              }
            : {}),
        },
      })),
  }
}

function toZoneLabelCollection(features: FeatureCollection): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: features.features.flatMap((feature) => {
      if (!feature.geometry || feature.geometry.type !== 'Polygon') return []

      const fullName = normalizeZoneName(getZoneProperties(feature.properties).name)
      if (!fullName.trim()) return []

      return [
        {
          type: 'Feature',
          ...(feature.id === undefined ? {} : { id: feature.id }),
          geometry: feature.geometry,
          properties: {
            label: getZoneDisplayLabel(fullName.trim()),
            fullName,
            color: getZoneColor(feature.properties),
          },
        },
      ]
    }),
  }
}

function syncZoneLabels(map: MapLibreMap, features: FeatureCollection): void {
  if (!map.isStyleLoaded()) {
    const waitForStyleReady = () => {
      requestAnimationFrame(() => syncZoneLabels(map, features))
    }

    map.once('idle', waitForStyleReady)
    return
  }

  const labelFeatures = toZoneLabelCollection(features)
  const source = map.getSource(ZONE_LABEL_SOURCE_ID)
  if (source && 'setData' in source && typeof source.setData === 'function') {
    source.setData(labelFeatures)
  } else if (!source) {
    map.addSource(ZONE_LABEL_SOURCE_ID, {
      type: 'geojson',
      data: labelFeatures,
    })
  }

  if (!map.getLayer(ZONE_LABEL_LAYER_ID)) {
    map.addLayer({
      id: ZONE_LABEL_LAYER_ID,
      type: 'symbol',
      source: ZONE_LABEL_SOURCE_ID,
      layout: {
        'symbol-placement': 'point',
        'text-field': ['get', 'label'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 0, 9, 4, 11, 8, 13, 12, 16],
        'text-max-width': 9,
        'text-anchor': 'center',
        'text-padding': 2,
        'text-allow-overlap': false,
        'text-optional': true,
      },
      paint: {
        'text-color': ['get', 'color'],
        'text-halo-color': 'rgba(255, 255, 255, 0.96)',
        'text-halo-width': 2.5,
        'text-halo-blur': 0.5,
      },
    })
  }
}

function getFeatureKey(feature: FeatureCollection['features'][number]): string | null {
  if (typeof feature.id === 'number') return `number:${feature.id}`
  if (typeof feature.id === 'string') return `string:${feature.id}`
  return null
}

function hasSameFeatureGeometries(
  previous: FeatureCollection,
  next: FeatureCollection,
): boolean {
  if (previous.features.length !== next.features.length) return false

  const previousById = new Map(
    previous.features.map((feature) => [getFeatureKey(feature), feature]),
  )

  return next.features.every((feature) => {
    const key = getFeatureKey(feature)
    if (!key) return false
    const previousFeature = previousById.get(key)
    return previousFeature !== undefined && previousFeature.geometry === feature.geometry
  })
}

function getFeaturePropertyUpdates(
  previous: FeatureCollection['features'][number],
  next: FeatureCollection['features'][number],
): Record<string, JsonValue | undefined> {
  const previousProperties = getZoneProperties(previous.properties)
  const nextProperties = getZoneProperties(next.properties)
  const updates: Record<string, JsonValue | undefined> = {}
  const keys = new Set([
    ...Object.keys(previousProperties),
    ...Object.keys(nextProperties),
  ])

  for (const key of keys) {
    const previousValue = previousProperties[key]
    const nextValue = nextProperties[key]
    if (Object.is(previousValue, nextValue)) continue
    updates[key] = isJsonValue(nextValue) ? nextValue : undefined
  }

  return updates
}

function syncFeatureProperties(
  draw: TerraDraw,
  previous: FeatureCollection,
  next: FeatureCollection,
): boolean {
  if (!hasSameFeatureGeometries(previous, next)) return false

  const previousById = new Map(
    previous.features.map((feature) => [getFeatureKey(feature), feature]),
  )

  for (const feature of next.features) {
    const key = getFeatureKey(feature)
    if (!key || feature.id === undefined) return false
    const previousFeature = previousById.get(key)
    if (!previousFeature) return false
    const updates = getFeaturePropertyUpdates(previousFeature, feature)
    if (Object.keys(updates).length > 0) {
      draw.updateFeatureProperties(feature.id, updates)
    }
  }

  return true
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

type DrawingIconName = 'select' | 'polygon' | 'rectangle' | 'undo' | 'redo' | 'delete'

function DrawingIcon({ name }: { name: DrawingIconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'select' && <path d="M5 3v17l5-5 3 6 3-1-3-6 7-.5L5 3Z" />}
      {name === 'polygon' && (
        <>
          <path d="m5 5 14 2-3 12-12-5 1-9Z" />
          <circle cx="5" cy="5" r="1.25" fill="currentColor" />
          <circle cx="19" cy="7" r="1.25" fill="currentColor" />
          <circle cx="16" cy="19" r="1.25" fill="currentColor" />
          <circle cx="4" cy="14" r="1.25" fill="currentColor" />
        </>
      )}
      {name === 'rectangle' && <rect x="4" y="5" width="16" height="14" rx="1.5" />}
      {name === 'undo' && (
        <>
          <path d="M9 8 5 12l4 4" />
          <path d="M5 12h8a6 6 0 0 1 6 6" />
        </>
      )}
      {name === 'redo' && (
        <>
          <path d="m15 8 4 4-4 4" />
          <path d="M19 12h-8a6 6 0 0 0-6 6" />
        </>
      )}
      {name === 'delete' && (
        <>
          <path d="M4 7h16" />
          <path d="m6 7 1 13h10l1-13" />
          <path d="M9 7V4h6v3m-5 4v5m4-5v5" />
        </>
      )}
    </svg>
  )
}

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
  const touchVertexDragRef = useRef<TouchVertexDrag | null>(null)
  const suppressMapTouchRef = useRef(false)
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
    let touchPreviewMarker: HTMLElement | null = null

    const zoneNamePopup = new Popup({
      closeButton: false,
      closeOnClick: false,
      className: 'zone-name-tooltip',
      offset: 10,
    })
    let hoveredFullName: string | null = null
    const clearZoneNamePopup = () => {
      hoveredFullName = null
      zoneNamePopup.remove()
      map.getCanvas().style.cursor = ''
    }
    const handleTouchPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') return

      suppressMapTouchRef.current = false
      if (activeToolRef.current !== 'select') return

      const selectedId = selectedFeatureIdRef.current
      const draw = drawRef.current
      if (selectedId === null || !draw?.hasFeature(selectedId)) return

      const eventTarget = event.target
      if (!(eventTarget instanceof Node) || !map.getCanvas().contains(eventTarget)) {
        return
      }

      const selectedFeature = featuresRef.current.features.find(
        (feature) => feature.id === selectedId,
      )
      if (!selectedFeature || selectedFeature.geometry?.type !== 'Polygon') return

      let closestVertex:
        | {
            ringIndex: number
            coordinateIndex: number
            distance: number
            coordinate: Position
          }
        | undefined

      selectedFeature.geometry.coordinates.forEach((ring, ringIndex) => {
        ring.forEach((coordinate, coordinateIndex) => {
          const longitude = coordinate[0]
          const latitude = coordinate[1]
          if (typeof longitude !== 'number' || typeof latitude !== 'number') return
          const point = map.project([longitude, latitude])
          const distance = Math.hypot(point.x - event.clientX, point.y - event.clientY)
          if (!closestVertex || distance < closestVertex.distance) {
            closestVertex = {
              ringIndex,
              coordinateIndex,
              distance,
              coordinate,
            }
          }
        })
      })

      if (!closestVertex || closestVertex.distance > 30) return

      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
      suppressMapTouchRef.current = true
      touchVertexDragRef.current = {
        pointerId: event.pointerId,
        featureId: selectedId,
        ringIndex: closestVertex.ringIndex,
        coordinateIndex: closestVertex.coordinateIndex,
        geometry: selectedFeature.geometry,
        startX: event.clientX,
        startY: event.clientY,
      }
      map.getCanvas().style.cursor = 'grabbing'
    }

    const handleTouchPointerMove = (event: PointerEvent) => {
      const drag = touchVertexDragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return

      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()

      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 3) {
        if (!touchPreviewMarker) {
          const markerElement = document.createElement('div')
          markerElement.className = 'touch-vertex-preview'
          markerElement.setAttribute('aria-hidden', 'true')
          touchPreviewMarker = markerElement
          map.getContainer().appendChild(markerElement)
        }
        const mapBounds = map.getContainer().getBoundingClientRect()
        touchPreviewMarker.style.left = `${event.clientX - mapBounds.left}px`
        touchPreviewMarker.style.top = `${event.clientY - mapBounds.top}px`
      }
    }

    const finishTouchVertexDrag = (event: PointerEvent, shouldCommit: boolean) => {
      const drag = touchVertexDragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return

      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
      const lngLat = map.unproject([event.clientX, event.clientY])
      const distance = Math.hypot(
        event.clientX - drag.startX,
        event.clientY - drag.startY,
      )
      try {
        if (shouldCommit && distance > 3) {
          const coordinates = drag.geometry.coordinates.map((ring) =>
            ring.map((coordinate) => [...coordinate] as Position),
          )
          const ring = coordinates[drag.ringIndex]
          const originalCoordinate = ring?.[drag.coordinateIndex]
          if (ring && originalCoordinate) {
            const precision = 1_000_000_000
            const nextCoordinate: Position = [
              Math.round(lngLat.lng * precision) / precision,
              Math.round(lngLat.lat * precision) / precision,
              ...originalCoordinate.slice(2),
            ]
            ring[drag.coordinateIndex] = nextCoordinate
            if (drag.coordinateIndex === 0 && ring.length > 1) {
              ring[ring.length - 1] = [...nextCoordinate]
            } else if (drag.coordinateIndex === ring.length - 1 && ring.length > 1) {
              ring[0] = [...nextCoordinate]
            }
            drawRef.current?.updateFeatureGeometry(drag.featureId, {
              ...drag.geometry,
              coordinates,
            })
          }
        }
      } catch (error) {
        console.warn('Terra Draw rejected the touch vertex move.', error)
      } finally {
        touchPreviewMarker?.remove()
        touchPreviewMarker = null
        touchVertexDragRef.current = null
        map.getCanvas().style.cursor = ''
        window.setTimeout(() => {
          suppressMapTouchRef.current = false
        }, 0)
      }
    }

    const handleTouchPointerUp = (event: PointerEvent) => {
      finishTouchVertexDrag(event, true)
    }
    const handleTouchPointerCancel = (event: PointerEvent) => {
      finishTouchVertexDrag(event, false)
    }
    const suppressMapTouchGesture = (event: TouchEvent) => {
      if (!suppressMapTouchRef.current) return
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
      if (event.type === 'touchend' || event.type === 'touchcancel') {
        suppressMapTouchRef.current = false
      }
    }

    window.addEventListener('pointerdown', handleTouchPointerDown, true)
    window.addEventListener('pointermove', handleTouchPointerMove, true)
    window.addEventListener('pointerup', handleTouchPointerUp, true)
    window.addEventListener('pointercancel', handleTouchPointerCancel, true)
    window.addEventListener('touchstart', suppressMapTouchGesture, {
      capture: true,
      passive: false,
    })
    window.addEventListener('touchmove', suppressMapTouchGesture, {
      capture: true,
      passive: false,
    })
    window.addEventListener('touchend', suppressMapTouchGesture, {
      capture: true,
      passive: false,
    })
    window.addEventListener('touchcancel', suppressMapTouchGesture, {
      capture: true,
      passive: false,
    })
    const handleZoneLabelHover = (event: MapMouseEvent) => {
      if (!map.getLayer(ZONE_LABEL_LAYER_ID)) return

      const labelFeature = map.queryRenderedFeatures(event.point, {
        layers: [ZONE_LABEL_LAYER_ID],
      })[0]
      const fullName = labelFeature?.properties?.fullName
      if (typeof fullName !== 'string' || fullName.length === 0) {
        clearZoneNamePopup()
        return
      }

      map.getCanvas().style.cursor = 'help'
      if (hoveredFullName !== fullName) {
        hoveredFullName = fullName
        zoneNamePopup.setText(fullName)
      }
      zoneNamePopup.setLngLat(event.lngLat)
      if (!zoneNamePopup.isOpen()) zoneNamePopup.addTo(map)
    }
    map.on('mousemove', handleZoneLabelHover)
    map.on('mouseout', clearZoneNamePopup)
    map.on('style.load', clearZoneNamePopup)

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
              selectedPolygonColor: (feature) => getZoneColor(feature.properties),
              selectedPolygonFillOpacity: 0.34,
              selectedPolygonOutlineColor: (feature) => getZoneColor(feature.properties),
              selectedPolygonOutlineWidth: 3,
            },
          }),
          new TerraDrawPolygonMode({
            modeName: 'polygon',
            keyEvents: { cancel: 'Escape', finish: 'Enter' },
            snapping: { toCoordinate: true, toLine: true, showSnappingPoint: true },
            styles: {
              fillColor: (feature) => getZoneColor(feature.properties),
              fillOpacity: 0.3,
              outlineColor: (feature) => getZoneColor(feature.properties),
              outlineOpacity: 1,
              outlineWidth: 2,
            },
          }),
          new TerraDrawRectangleMode({
            modeName: 'rectangle',
            drawInteraction: 'click-move-or-drag',
            styles: {
              fillColor: (feature) => getZoneColor(feature.properties),
              fillOpacity: 0.3,
              outlineColor: (feature) => getZoneColor(feature.properties),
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
        syncZoneLabels(targetMap, nextFeatures)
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
      syncZoneLabels(targetMap, appFeatures)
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
      map.off('mousemove', handleZoneLabelHover)
      map.off('mouseout', clearZoneNamePopup)
      map.off('style.load', clearZoneNamePopup)
      window.removeEventListener('pointerdown', handleTouchPointerDown, true)
      window.removeEventListener('pointermove', handleTouchPointerMove, true)
      window.removeEventListener('pointerup', handleTouchPointerUp, true)
      window.removeEventListener('pointercancel', handleTouchPointerCancel, true)
      window.removeEventListener('touchstart', suppressMapTouchGesture, true)
      window.removeEventListener('touchmove', suppressMapTouchGesture, true)
      window.removeEventListener('touchend', suppressMapTouchGesture, true)
      window.removeEventListener('touchcancel', suppressMapTouchGesture, true)
      touchPreviewMarker?.remove()
      touchPreviewMarker = null
      touchVertexDragRef.current = null
      suppressMapTouchRef.current = false
      const pendingStyleLoad = pendingStyleLoadRef.current
      if (pendingStyleLoad) map.off('style.load', pendingStyleLoad)
      pendingStyleLoadRef.current = null
      styleRevisionRef.current += 1
      stopDraw()
      stopDrawRef.current = null
      attachDrawRef.current = null
      zoneNamePopup.remove()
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
    const previousFeatures = lastAppliedFeaturesRef.current
    if (!draw || features === previousFeatures) return

    isApplyingStateRef.current = true
    try {
      const propertiesOnly =
        previousFeatures !== null &&
        syncFeatureProperties(draw, previousFeatures, features)

      if (!propertiesOnly) {
        draw.clear()
        draw.addFeatures(toDrawFeatures(features))
        draw.clearUndoRedoHistory()
      }

      lastAppliedFeaturesRef.current = features
    } finally {
      isApplyingStateRef.current = false
    }

    featuresRef.current = features
    const map = mapRef.current
    if (map) syncZoneLabels(map, features)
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
              aria-label={t(option.nameKey)}
              title={t(option.nameKey)}
              aria-pressed={getDrawMode(activeTool) === option.id}
              onClick={() => onToolChangeRef.current(option.id)}
            >
              <span className="drawing-button-icon">
                <DrawingIcon name={option.id} />
              </span>
              <span className="drawing-button-label">{t(option.nameKey)}</span>
              {getDrawMode(activeTool) === option.id && (
                <span className="tool-active-indicator" aria-hidden="true">
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>
        <div
          className="drawing-action-buttons"
          role="group"
          aria-label={t('drawing.label')}
        >
          <button
            type="button"
            aria-label={t('drawing.undo')}
            title={t('drawing.undo')}
            onClick={undo}
            disabled={!historyState.canUndo}
          >
            <span className="drawing-button-icon">
              <DrawingIcon name="undo" />
            </span>
            <span className="drawing-button-label">{t('drawing.undo')}</span>
          </button>
          <button
            type="button"
            aria-label={t('drawing.redo')}
            title={t('drawing.redo')}
            onClick={redo}
            disabled={!historyState.canRedo}
          >
            <span className="drawing-button-icon">
              <DrawingIcon name="redo" />
            </span>
            <span className="drawing-button-label">{t('drawing.redo')}</span>
          </button>
          <button
            type="button"
            aria-label={t('drawing.deleteSelected')}
            title={t('drawing.deleteSelected')}
            onClick={deleteSelectedFeature}
            disabled={activeTool !== 'select' || selectedFeatureId === null}
          >
            <span className="drawing-button-icon">
              <DrawingIcon name="delete" />
            </span>
            <span className="drawing-button-label">{t('drawing.deleteSelected')}</span>
          </button>
        </div>
        <p className="drawing-toolbar-help">{t(helpKey)}</p>
      </section>
    </div>
  )
}
