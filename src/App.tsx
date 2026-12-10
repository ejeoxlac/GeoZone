import './App.css'
import { MapControls } from './components/MapControls'
import { MapView } from './components/MapView'
import { useI18n } from './i18n'
import { useAppStore } from './store'
import type { ActiveTool } from './store/types'

function App() {
  const { state, dispatch } = useAppStore()
  const { t } = useI18n()

  const handleToolChange = (activeTool: ActiveTool) => {
    dispatch({ type: 'set-tool', activeTool })
    if (activeTool !== 'select') {
      dispatch({ type: 'select-feature', featureId: null })
    }
  }

  return (
    <main className="app-shell">
      <MapView
        basemapId={state.basemapId}
        features={state.features}
        activeTool={state.activeTool}
        selectedFeatureId={state.selectedFeatureId}
        onFeaturesChange={(features) => dispatch({ type: 'set-features', features })}
        onSelectFeature={(featureId) => dispatch({ type: 'select-feature', featureId })}
        onToolChange={handleToolChange}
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
        />
      </header>
    </main>
  )
}

export default App
