export const DEFAULT_ZONE_COLOR = '#F97316' as const
export const MAX_ZONE_NAME_LENGTH = 120
export const MAX_ZONE_LABEL_LENGTH = 24
export const MAX_CUSTOM_PROPERTY_KEY_LENGTH = 80

const RESERVED_CUSTOM_PROPERTY_KEYS = new Set([
  'mode',
  'selected',
  'edited',
  'currentlydrawing',
  'closingpoint',
  'snappingpoint',
  'coordinatepoint',
  'coordinatepointfeatureid',
  'coordinatepointids',
  'provisionalcoordinatecount',
  'committedcoordinatecount',
  'selectionpointfeatureid',
  'selectionpoint',
  'midpoint',
  'marker',
  'geometry',
  'type',
  'id',
  'name',
  'color',
  'customproperties',
  '__proto__',
  'prototype',
  'constructor',
])

const zoneLabelSegmenter =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export type ZoneColor = `#${string}`
export type CustomPropertyValues = Record<string, JsonValue>
export type CustomPropertyKeyError = 'empty' | 'duplicate' | 'reserved' | 'tooLong'

export function isJsonValue(value: unknown): value is JsonValue {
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

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function getZoneProperties(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {}
}

export function normalizeZoneName(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, MAX_ZONE_NAME_LENGTH) : ''
}

export function getZoneDisplayLabel(value: string): string {
  const characters = zoneLabelSegmenter
    ? Array.from(zoneLabelSegmenter.segment(value), ({ segment }) => segment)
    : Array.from(value)

  if (characters.length <= MAX_ZONE_LABEL_LENGTH) return value
  return `${characters.slice(0, MAX_ZONE_LABEL_LENGTH - 1).join('')}…`
}

export function isZoneColor(value: unknown): value is ZoneColor {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
}

export function getZoneColor(value: unknown): ZoneColor {
  const color = getZoneProperties(value).color
  return isZoneColor(color) ? color : DEFAULT_ZONE_COLOR
}

export function getCustomPropertyKeyError(
  value: string,
  existingKeys: Iterable<string> = [],
): CustomPropertyKeyError | null {
  const key = value.trim()
  if (!key) return 'empty'
  if (key.length > MAX_CUSTOM_PROPERTY_KEY_LENGTH) return 'tooLong'
  if (RESERVED_CUSTOM_PROPERTY_KEYS.has(key.toLowerCase())) return 'reserved'

  for (const existingKey of existingKeys) {
    if (existingKey.trim() === key) return 'duplicate'
  }

  return null
}

export function isValidCustomPropertyKey(value: string): boolean {
  return getCustomPropertyKeyError(value) === null
}

export function getCustomProperties(value: unknown): CustomPropertyValues {
  if (!isRecord(value)) return {}

  const properties: CustomPropertyValues = {}
  const seenKeys = new Set<string>()

  for (const [rawKey, propertyValue] of Object.entries(value)) {
    const key = rawKey.trim()
    if (
      getCustomPropertyKeyError(key, seenKeys) !== null ||
      !isJsonValue(propertyValue)
    ) {
      continue
    }

    properties[key] = propertyValue
    seenKeys.add(key)
  }

  return properties
}

export function formatCustomPropertyValue(value: JsonValue): string {
  if (typeof value === 'string') return value

  try {
    return JSON.stringify(value) ?? ''
  } catch {
    return ''
  }
}
