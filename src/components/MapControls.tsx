import { BASEMAPS, isBasemapId, type BasemapId } from '../config/basemaps'
import { useI18n, type Language } from '../i18n'
import type { TranslationKey } from '../i18n/en'

type MapControlsProps = {
  basemapId: BasemapId
  onBasemapChange: (basemapId: BasemapId) => void
}

const LANGUAGE_OPTIONS: ReadonlyArray<{
  id: Language
  nameKey: TranslationKey
}> = [
  { id: 'en', nameKey: 'language.english' },
  { id: 'es', nameKey: 'language.spanish' },
  { id: 'pt', nameKey: 'language.portuguese' },
]

export function MapControls({ basemapId, onBasemapChange }: MapControlsProps) {
  const { language, setLanguage, t } = useI18n()

  return (
    <div className="map-controls" role="group" aria-label={t('controls.label')}>
      <label className="control-field">
        <span className="control-label">{t('basemap.label')}</span>
        <select
          value={basemapId}
          onChange={(event) => {
            const nextBasemapId = event.currentTarget.value
            if (isBasemapId(nextBasemapId)) onBasemapChange(nextBasemapId)
          }}
        >
          {BASEMAPS.map((basemap) => (
            <option key={basemap.id} value={basemap.id}>
              {t(basemap.nameKey)}
            </option>
          ))}
        </select>
      </label>

      <label className="control-field">
        <span className="control-label">{t('language.label')}</span>
        <select
          value={language}
          onChange={(event) => {
            const nextLanguage = LANGUAGE_OPTIONS.find(
              (option) => option.id === event.currentTarget.value,
            )?.id
            if (nextLanguage) setLanguage(nextLanguage)
          }}
        >
          {LANGUAGE_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {t(option.nameKey)}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
