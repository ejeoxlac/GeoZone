import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  type Dispatch,
  type PropsWithChildren,
} from 'react'
import { DEFAULT_BASEMAP_ID } from '../config/basemaps'
import type { Language } from '../i18n/types'
import type { AppAction, AppState } from './types'

const LANGUAGE_STORAGE_KEY = 'geozone.language'
const EMPTY_FEATURE_COLLECTION = {
  type: 'FeatureCollection',
  features: [],
} satisfies AppState['features']

type AppStoreContextValue = {
  state: AppState
  dispatch: Dispatch<AppAction>
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null)

function isLanguage(value: string | null): value is Language {
  return value === 'en' || value === 'es' || value === 'pt'
}

function getInitialLanguage(): Language {
  if (typeof window !== 'undefined') {
    try {
      const savedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
      if (isLanguage(savedLanguage)) return savedLanguage
    } catch {
      // The app remains usable when browser storage is unavailable.
    }
  }

  if (typeof navigator !== 'undefined') {
    const browserLanguage = navigator.language.toLowerCase()
    if (browserLanguage.startsWith('es')) return 'es'
    if (browserLanguage.startsWith('pt')) return 'pt'
  }

  return 'en'
}

function createInitialState(): AppState {
  return {
    currentProject: null,
    features: EMPTY_FEATURE_COLLECTION,
    selectedFeatureId: null,
    activeTool: 'select',
    basemapId: DEFAULT_BASEMAP_ID,
    language: getInitialLanguage(),
    saveStatus: 'idle',
  }
}

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'set-basemap':
      return { ...state, basemapId: action.basemapId }
    case 'set-language':
      return { ...state, language: action.language }
    case 'set-project':
      return {
        ...state,
        currentProject: action.project,
        features: action.project?.features ?? EMPTY_FEATURE_COLLECTION,
        basemapId: action.project?.basemapId ?? state.basemapId,
        selectedFeatureId: null,
        saveStatus: action.project ? 'saved' : 'idle',
      }
    case 'set-features':
      return { ...state, features: action.features }
    case 'select-feature':
      return { ...state, selectedFeatureId: action.featureId }
    case 'set-tool':
      return { ...state, activeTool: action.activeTool }
    case 'set-save-status':
      return { ...state, saveStatus: action.saveStatus }
  }
}

function persistLanguage(language: Language): void {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // The current selection still applies for this session.
  }
}

export function AppStoreProvider({ children }: PropsWithChildren) {
  const [state, dispatchReducer] = useReducer(appReducer, undefined, createInitialState)

  const dispatch = useCallback<Dispatch<AppAction>>((action) => {
    dispatchReducer(action)
    if (action.type === 'set-language') persistLanguage(action.language)
  }, [])

  const value = useMemo(() => ({ state, dispatch }), [state, dispatch])

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>
}

export function useAppStore(): AppStoreContextValue {
  const context = useContext(AppStoreContext)
  if (!context) {
    throw new Error('useAppStore must be used within an AppStoreProvider')
  }
  return context
}
