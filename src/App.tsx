import './App.css'
import { MapControls } from './components/MapControls'
import { MapView } from './components/MapView'
import { useI18n } from './i18n'
import { useAppStore } from './store'

function App() {
  const { state, dispatch } = useAppStore()
  const { t } = useI18n()

  return (
    <main className="app-shell">
      <MapView basemapId={state.basemapId} />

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
