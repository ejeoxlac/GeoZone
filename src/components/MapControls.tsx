import { useState } from 'react'
import { BASEMAPS, isBasemapId, type BasemapId } from '../config/basemaps'
import { useI18n, type Language } from '../i18n'
import type { TranslationKey } from '../i18n/en'

type MapControlsProps = {
  basemapId: BasemapId
  onBasemapChange: (basemapId: BasemapId) => void
  theme: UiTheme
  onThemeChange: (theme: UiTheme) => void
}

export type UiTheme = 'system' | 'light' | 'dark'

const LANGUAGE_OPTIONS: ReadonlyArray<{
  id: Language
  nameKey: TranslationKey
}> = [
  { id: 'en', nameKey: 'language.english' },
  { id: 'es', nameKey: 'language.spanish' },
  { id: 'pt', nameKey: 'language.portuguese' },
]

function BasemapSelector({
  basemapId,
  onBasemapChange,
}: Pick<MapControlsProps, 'basemapId' | 'onBasemapChange'>) {
  const { t } = useI18n()

  return (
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
  )
}

function LanguageSelector() {
  const { language, setLanguage, t } = useI18n()

  return (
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
  )
}

function isUiTheme(value: string): value is UiTheme {
  return value === 'system' || value === 'light' || value === 'dark'
}

function ThemeSelector({
  theme,
  onThemeChange,
}: Pick<MapControlsProps, 'theme' | 'onThemeChange'>) {
  const { t } = useI18n()

  return (
    <label className="control-field">
      <span className="control-label">{t('theme.label')}</span>
      <select
        value={theme}
        onChange={(event) => {
          if (isUiTheme(event.currentTarget.value)) {
            onThemeChange(event.currentTarget.value)
          }
        }}
      >
        <option value="system">{t('theme.system')}</option>
        <option value="light">{t('theme.light')}</option>
        <option value="dark">{t('theme.dark')}</option>
      </select>
    </label>
  )
}

export function MapControls({
  basemapId,
  onBasemapChange,
  theme,
  onThemeChange,
}: MapControlsProps) {
  const { language, setLanguage, t } = useI18n()
  const [isSettingsOpen, setSettingsOpen] = useState(false)

  return (
    <>
      <div
        className="map-controls map-controls-desktop"
        role="group"
        aria-label={t('controls.label')}
      >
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
      <div className="mobile-settings">
        <button
          type="button"
          className="mobile-settings-trigger"
          aria-expanded={isSettingsOpen}
          aria-controls="mobile-settings-popover"
          aria-label={t(
            isSettingsOpen ? 'controls.closeSettings' : 'controls.openSettings',
          )}
          title={t(isSettingsOpen ? 'controls.closeSettings' : 'controls.openSettings')}
          onClick={() => setSettingsOpen((open) => !open)}
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
            <path d="m19.4 15 .1.1a1.8 1.8 0 0 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .9v.2a1.8 1.8 0 0 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.9l-.1.1a1.8 1.8 0 1 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-.9-3h-.2a1.8 1.8 0 0 1 0-3.6h.2a1.8 1.8 0 0 0 .9-3l-.1-.1a1.8 1.8 0 1 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3-.9v-.2a1.8 1.8 0 0 1 3.6 0v.2a1.8 1.8 0 0 0 3 .9l.1-.1a1.8 1.8 0 1 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .9 3h.2a1.8 1.8 0 0 1 0 3.6h-.2a1.8 1.8 0 0 0-.9 3Z" />
          </svg>
          <span>{t('controls.settings')}</span>
        </button>
        <div
          id="mobile-settings-popover"
          className="mobile-settings-popover"
          role="group"
          aria-label={t('controls.label')}
          hidden={!isSettingsOpen}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setSettingsOpen(false)
          }}
        >
          <div className="mobile-settings-heading">
            <h2>{t('controls.label')}</h2>
            <button
              type="button"
              className="mobile-settings-close"
              aria-label={t('controls.closeSettings')}
              title={t('controls.closeSettings')}
              onClick={() => setSettingsOpen(false)}
            >
              ×
            </button>
          </div>
          <BasemapSelector basemapId={basemapId} onBasemapChange={onBasemapChange} />
          <LanguageSelector />
          <ThemeSelector theme={theme} onThemeChange={onThemeChange} />
        </div>
      </div>
    </>
  )
}
