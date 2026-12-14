import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { FeatureCollection } from 'geojson'
import {
  formatCustomPropertyValue,
  getCustomPropertyKeyError,
  getCustomProperties,
  getZoneColor,
  getZoneProperties,
  isZoneColor,
  MAX_CUSTOM_PROPERTY_KEY_LENGTH,
  MAX_ZONE_NAME_LENGTH,
  normalizeZoneName,
  type CustomPropertyValues,
  type CustomPropertyKeyError,
  type JsonValue,
  type ZoneColor,
} from '../lib/geo/zoneProperties'
import { useI18n } from '../i18n'

type ZoneFeature = FeatureCollection['features'][number]
export type ZonePropertiesPatch = {
  name?: string
  color?: ZoneColor
  customProperties?: CustomPropertyValues
}

type PropertyRow = {
  id: string
  key: string
  storedKey: string | null
  value: string
}

type ZonePropertiesPanelProps = {
  feature: ZoneFeature | null
  selectedFeatureId: string | number | null
  isOpen: boolean
  onToggle: () => void
  onChange: (patch: ZonePropertiesPatch) => void
}

const PANEL_ID = 'zone-properties-panel'

function createRows(properties: CustomPropertyValues): PropertyRow[] {
  return Object.entries(properties).map(([key, value]) => ({
    id: `property:${key}`,
    key,
    storedKey: key,
    value: formatCustomPropertyValue(value),
  }))
}

function makePropertyValue(value: string): JsonValue {
  return value
}

function getRowKeyError(
  rows: PropertyRow[],
  rowId: string,
  key: string,
): CustomPropertyKeyError | null {
  const validationError = getCustomPropertyKeyError(key)
  if (validationError) return validationError

  const normalizedKey = key.trim()
  const storedOwner = rows.find((row) => row.storedKey === normalizedKey)
  if (storedOwner) return storedOwner.id === rowId ? null : 'duplicate'

  const firstMatchingRow = rows.find((row) => row.key.trim() === normalizedKey)
  if (firstMatchingRow && firstMatchingRow.id !== rowId) return 'duplicate'
  return null
}

function getKeyErrorMessageKey(error: CustomPropertyKeyError) {
  switch (error) {
    case 'empty':
      return 'properties.keyError.empty'
    case 'duplicate':
      return 'properties.keyError.duplicate'
    case 'reserved':
      return 'properties.keyError.reserved'
    case 'tooLong':
      return 'properties.keyError.tooLong'
  }
}

export function ZonePropertiesPanel({
  feature,
  selectedFeatureId,
  isOpen,
  onToggle,
  onChange,
}: ZonePropertiesPanelProps) {
  const { t } = useI18n()
  const [rows, setRows] = useState<PropertyRow[]>(() =>
    createRows(
      getCustomProperties(getZoneProperties(feature?.properties).customProperties),
    ),
  )
  const [isMobileExpanded, setMobileExpanded] = useState(false)
  const previousFeatureIdRef = useRef<string | number | null>(selectedFeatureId)
  const featureProperties = getZoneProperties(feature?.properties)
  const name = normalizeZoneName(featureProperties.name)
  const color = getZoneColor(featureProperties)
  const customProperties = getCustomProperties(featureProperties.customProperties)

  useEffect(() => {
    if (previousFeatureIdRef.current === selectedFeatureId) return
    previousFeatureIdRef.current = selectedFeatureId
    setRows(createRows(customProperties))
    setMobileExpanded(false)
  }, [customProperties, selectedFeatureId])

  const stopMapKeyboardShortcuts = (event: KeyboardEvent<HTMLElement>) => {
    const target = event.target
    if (
      target instanceof HTMLElement &&
      target.matches('input, textarea, select, [contenteditable="true"]')
    ) {
      event.stopPropagation()
    }
  }

  const updateRowKey = (rowId: string, key: string) => {
    setRows(rows.map((row) => (row.id === rowId ? { ...row, key } : row)))
  }

  const updateRowValue = (rowId: string, value: string) => {
    const row = rows.find((item) => item.id === rowId)
    if (!row) return

    const nextRows = rows.map((item) => (item.id === rowId ? { ...item, value } : item))
    setRows(nextRows)
    if (getRowKeyError(nextRows, rowId, row.key) !== null) return

    const validKey = row.key.trim()
    const nextProperties = { ...customProperties }
    if (row.storedKey && row.storedKey !== validKey) {
      delete nextProperties[row.storedKey]
    }
    nextProperties[validKey] = makePropertyValue(value)
    setRows(
      nextRows.map((item) =>
        item.id === rowId ? { ...item, key: validKey, storedKey: validKey } : item,
      ),
    )
    onChange({ customProperties: nextProperties })
  }

  const validateRowKeyOnBlur = (rowId: string) => {
    const row = rows.find((item) => item.id === rowId)
    if (!row || getRowKeyError(rows, rowId, row.key) !== null) return

    const validKey = row.key.trim()
    const nextRows = rows.map((item) =>
      item.id === rowId ? { ...item, key: validKey } : item,
    )
    setRows(nextRows)
    if (row.storedKey === validKey) return

    const nextProperties = { ...customProperties }
    if (row.storedKey) delete nextProperties[row.storedKey]
    nextProperties[validKey] = makePropertyValue(row.value)
    setRows(
      nextRows.map((item) =>
        item.id === rowId ? { ...item, storedKey: validKey } : item,
      ),
    )
    onChange({ customProperties: nextProperties })
  }

  const removeRow = (rowId: string) => {
    const row = rows.find((item) => item.id === rowId)
    const nextRows = rows.filter((item) => item.id !== rowId)
    setRows(nextRows)

    if (!row?.storedKey) return
    const nextProperties = { ...customProperties }
    delete nextProperties[row.storedKey]
    onChange({ customProperties: nextProperties })
  }

  const addRow = () => {
    setRows([
      ...rows,
      {
        id: `new-property:${crypto.randomUUID()}`,
        key: '',
        storedKey: null,
        value: '',
      },
    ])
  }

  const hasSelection = feature !== null && selectedFeatureId !== null

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          className="zone-properties-open-button"
          data-has-selection={feature !== null && selectedFeatureId !== null}
          aria-expanded={false}
          aria-controls={PANEL_ID}
          title={t('properties.openPanel')}
          onClick={onToggle}
        >
          {t('properties.openPanel')}
        </button>
      )}
      <aside
        id={PANEL_ID}
        className="zone-properties-panel"
        data-has-selection={hasSelection}
        data-mobile-expanded={isMobileExpanded}
        aria-labelledby="zone-properties-title"
        hidden={!isOpen}
        onKeyDown={stopMapKeyboardShortcuts}
      >
        <header className="zone-properties-header">
          <div>
            <p className="zone-properties-eyebrow">{t('properties.eyebrow')}</p>
            <h2 id="zone-properties-title">{t('properties.title')}</h2>
          </div>
          <button
            type="button"
            className="zone-properties-collapse-button"
            aria-expanded={isOpen}
            aria-controls={PANEL_ID}
            onClick={onToggle}
          >
            {t('properties.collapse')}
          </button>
        </header>

        {hasSelection && (
          <div className="mobile-zone-sheet-header">
            <button
              type="button"
              className="mobile-sheet-toggle"
              aria-expanded={isMobileExpanded}
              aria-controls="zone-properties-content"
              aria-label={t(
                isMobileExpanded
                  ? 'properties.collapseMobile'
                  : 'properties.expandMobile',
              )}
              title={t(
                isMobileExpanded
                  ? 'properties.collapseMobile'
                  : 'properties.expandMobile',
              )}
              onClick={() => setMobileExpanded((expanded) => !expanded)}
            >
              <span className="mobile-sheet-handle" aria-hidden="true" />
              <span className="mobile-sheet-title">
                {name.trim() || t('properties.unnamedZone')}
              </span>
              <span className="mobile-sheet-chevron" aria-hidden="true">
                {isMobileExpanded ? '⌄' : '⌃'}
              </span>
            </button>
            <button
              type="button"
              className="mobile-sheet-close"
              aria-label={t('properties.closeMobile')}
              title={t('properties.closeMobile')}
              onClick={onToggle}
            >
              ×
            </button>
          </div>
        )}

        {!hasSelection ? (
          <div className="zone-properties-empty" role="status">
            <span className="zone-properties-empty-mark" aria-hidden="true">
              ◇
            </span>
            <h3>{t('properties.emptyTitle')}</h3>
            <p>{t('properties.emptyDescription')}</p>
          </div>
        ) : (
          <div id="zone-properties-content" className="zone-properties-content">
            <section
              className="zone-properties-section"
              aria-labelledby="zone-details-title"
            >
              <h3 id="zone-details-title">{t('properties.detailsTitle')}</h3>
              <label className="zone-properties-field" htmlFor="zone-name">
                <span>{t('properties.name')}</span>
                <input
                  id="zone-name"
                  type="text"
                  value={name}
                  title={name}
                  maxLength={MAX_ZONE_NAME_LENGTH}
                  placeholder={t('properties.namePlaceholder')}
                  aria-describedby="zone-name-hint"
                  onChange={(event) =>
                    onChange({ name: normalizeZoneName(event.currentTarget.value) })
                  }
                />
              </label>
              <div id="zone-name-hint" className="zone-properties-hint">
                <span>{t('properties.nameHint')}</span>
                <span aria-live="polite">
                  {name.length}/{MAX_ZONE_NAME_LENGTH}
                </span>
              </div>

              <label className="zone-properties-field" htmlFor="zone-color">
                <span>{t('properties.color')}</span>
                <span className="zone-color-field">
                  <input
                    id="zone-color"
                    type="color"
                    value={color}
                    onChange={(event) => {
                      const nextColor = event.currentTarget.value
                      if (isZoneColor(nextColor)) onChange({ color: nextColor })
                    }}
                  />
                  <code>{color}</code>
                </span>
              </label>
              <p className="zone-properties-hint">{t('properties.colorHint')}</p>
            </section>

            <section
              className="zone-properties-section custom-properties-section"
              aria-labelledby="custom-properties-title"
            >
              <div className="zone-properties-section-heading">
                <div>
                  <h3 id="custom-properties-title">{t('properties.customTitle')}</h3>
                  <p>{t('properties.customDescription')}</p>
                </div>
                <button type="button" className="add-property-button" onClick={addRow}>
                  {t('properties.addProperty')}
                </button>
              </div>

              {rows.length === 0 ? (
                <p className="zone-properties-no-custom">
                  {t('properties.noCustomProperties')}
                </p>
              ) : (
                <div className="custom-property-rows">
                  {rows.map((row, index) => {
                    const rowId = `zone-property-${index}`
                    const errorId = `${rowId}-error`
                    const rowLabel = row.key || t('properties.newProperty')
                    const keyError = getRowKeyError(rows, row.id, row.key)

                    return (
                      <div className="custom-property-row" key={row.id}>
                        <div className="custom-property-fields">
                          <label
                            className="zone-properties-field"
                            htmlFor={`${rowId}-key`}
                          >
                            <span>{t('properties.key')}</span>
                            <input
                              id={`${rowId}-key`}
                              type="text"
                              value={row.key}
                              maxLength={MAX_CUSTOM_PROPERTY_KEY_LENGTH + 1}
                              placeholder={t('properties.keyPlaceholder')}
                              aria-invalid={keyError !== null}
                              aria-describedby={keyError ? errorId : undefined}
                              onBlur={() => validateRowKeyOnBlur(row.id)}
                              onChange={(event) =>
                                updateRowKey(row.id, event.currentTarget.value)
                              }
                            />
                          </label>
                          {keyError && (
                            <p
                              id={errorId}
                              className="custom-property-error"
                              role="alert"
                            >
                              {t(getKeyErrorMessageKey(keyError))}
                            </p>
                          )}
                          <label
                            className="zone-properties-field"
                            htmlFor={`${rowId}-value`}
                          >
                            <span>{t('properties.value')}</span>
                            <input
                              id={`${rowId}-value`}
                              type="text"
                              value={row.value}
                              placeholder={t('properties.valuePlaceholder')}
                              onChange={(event) =>
                                updateRowValue(row.id, event.currentTarget.value)
                              }
                            />
                          </label>
                        </div>
                        <button
                          type="button"
                          className="remove-property-button"
                          aria-label={`${t('properties.removeProperty')} ${rowLabel}`}
                          onClick={() => removeRow(row.id)}
                        >
                          <span aria-hidden="true">×</span>
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </aside>
    </>
  )
}
