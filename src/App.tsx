import { useState } from 'react'
import type { FeatureCollection } from 'geojson'
import './App.css'
import { MapControls, type UiTheme } from './components/MapControls'
import { MapView } from './components/MapView'
import {
  ZonePropertiesPanel,
  type ZonePropertiesPatch,
} from './components/ZonePropertiesPanel'
import { useI18n } from './i18n'
import { getZoneProperties } from './lib/geo/zoneProperties'
import { useAppStore } from './store'
import type { ActiveTool } from './store/types'

function getDefaultPropertiesPanelState(): boolean {
  if (typeof window === 'undefined') return true
  if (typeof window.matchMedia !== 'function') return true
  return !window.matchMedia('(max-width: 639px), (max-height: 480px)').matches
}

function App() {
  const { state, dispatch } = useAppStore()
  const { t } = useI18n()
  const [theme, setTheme] = useState<UiTheme>('system')
  const [isPropertiesPanelOpen, setPropertiesPanelOpen] = useState(
    getDefaultPropertiesPanelState,
  )

  const selectedFeature =
    state.selectedFeatureId === null
      ? null
      : (state.features.features.find(
          (feature) => feature.id === state.selectedFeatureId,
        ) ?? null)

  const handleToolChange = (activeTool: ActiveTool) => {
    dispatch({ type: 'set-tool', activeTool })
    if (activeTool !== 'select') {
      dispatch({ type: 'select-feature', featureId: null })
    }
  }

  const handleZonePropertiesChange = (patch: ZonePropertiesPatch) => {
    const featureId = state.selectedFeatureId
    if (featureId === null) return

    const features: FeatureCollection = {
      ...state.features,
      features: state.features.features.map((feature) =>
        feature.id === featureId
          ? {
              ...feature,
              properties: {
                ...getZoneProperties(feature.properties),
                ...patch,
              },
            }
          : feature,
      ),
    }

    dispatch({ type: 'set-features', features })
  }

  const handleSelectFeature = (featureId: string | number | null) => {
    dispatch({ type: 'select-feature', featureId })
    if (featureId !== null) setPropertiesPanelOpen(true)
  }

  return (
    <main className="app-shell" data-theme={theme}>
      <MapView
        basemapId={state.basemapId}
        features={state.features}
        activeTool={state.activeTool}
        selectedFeatureId={state.selectedFeatureId}
        onFeaturesChange={(features) => dispatch({ type: 'set-features', features })}
        onSelectFeature={handleSelectFeature}
        onToolChange={handleToolChange}
      />
      <ZonePropertiesPanel
        feature={selectedFeature}
        selectedFeatureId={state.selectedFeatureId}
        isOpen={isPropertiesPanelOpen}
        onToggle={() => setPropertiesPanelOpen((isOpen) => !isOpen)}
        onChange={handleZonePropertiesChange}
      />

      <header className="app-header">
        <div className="brand-panel">
          <div className="brand-mark" aria-hidden="true">
            G
          </div>
          <div className="brand-copy">
            <span className="brand-eyebrow">{t('app.eyebrow')}</span>
            <h1 className="brand-name">GeoZone</h1>
            <p className="brand-description">{t('app.description')}</p>
          </div>
        </div>
        <MapControls
          basemapId={state.basemapId}
          onBasemapChange={(basemapId) => dispatch({ type: 'set-basemap', basemapId })}
          theme={theme}
          onThemeChange={setTheme}
        />
      </header>
    </main>
  )
}

export default App
