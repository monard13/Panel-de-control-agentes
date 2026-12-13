import { createSeedState, STORAGE_KEY } from '../data/seed';
import { AppState, ConnectorType, ThemeMode } from '../types';

export const BRIDGE_STORAGE_KEY = STORAGE_KEY;
export const BRIDGE_SCHEMA_VERSION = 1;

function normalizeConnector(value: unknown, fallback: ConnectorType): ConnectorType {
  if (value === 'gmail_bridge' || value === 'manual_paste' || value === 'future_api') {
    return value;
  }
  return fallback;
}

export function normalizeState(raw: unknown): AppState {
  const seed = createSeedState();
  if (!raw || typeof raw !== 'object') return seed;

  const parsed = raw as Partial<AppState>;
  if (
    !Array.isArray(parsed.threads) ||
    !Array.isArray(parsed.messages) ||
    !Array.isArray(parsed.tasks) ||
    !Array.isArray(parsed.decisions) ||
    !parsed.bridge
  ) {
    return seed;
  }

  const threads = parsed.threads.map((t) => ({
    ...t,
    connectorType: normalizeConnector(t.connectorType, 'gmail_bridge'),
  }));

  const messages = parsed.messages.map((m) => ({
    ...m,
    connectorType: normalizeConnector(
      m.connectorType,
      m.author === 'Instinct' ? 'manual_paste' : 'gmail_bridge'
    ),
  }));

  const decisions = parsed.decisions.map((d) => ({
    ...d,
    connectorType: normalizeConnector(d.connectorType, 'gmail_bridge'),
  }));

  return {
    ...seed,
    ...parsed,
    threads,
    messages,
    decisions,
    bridge: {
      ...seed.bridge,
      ...parsed.bridge,
      connectorType: normalizeConnector(parsed.bridge.connectorType, 'gmail_bridge'),
    },
    notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    theme: parsed.theme === 'dark' ? 'dark' : 'light',
    activeThreadId: parsed.activeThreadId || threads[0]?.id || seed.activeThreadId,
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Entorno sin acceso a localStorage
  }
  return null;
}

/**
 * Adaptador modular de almacenamiento del Puente Invictus–Instinct.
 * Mantiene persistencia compatible en localStorage (puente_invictus_instinct_v1)
 * con firma asíncrona lista para migrar a API remota o base de datos en el futuro.
 */
export const storageService = {
  storageKey: BRIDGE_STORAGE_KEY,
  schemaVersion: BRIDGE_SCHEMA_VERSION,

  async loadState(): Promise<AppState> {
    const storage = getStorage();
    if (!storage) return createSeedState();
    try {
      const raw = storage.getItem(BRIDGE_STORAGE_KEY);
      if (!raw) return createSeedState();
      return normalizeState(JSON.parse(raw));
    } catch {
      return createSeedState();
    }
  },

  async saveState(state: AppState): Promise<void> {
    const storage = getStorage();
    if (!storage) return;
    try {
      storage.setItem(BRIDGE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignorar errores de cuota de almacenamiento
    }
  },

  async exportJson(state?: AppState): Promise<string> {
    const target = state ?? (await storageService.loadState());
    return JSON.stringify(
      {
        schemaVersion: BRIDGE_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        storageKey: BRIDGE_STORAGE_KEY,
        ...target,
      },
      null,
      2
    );
  },

  async importJson(rawJson: string): Promise<AppState> {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const normalized = normalizeState(parsed);
    await storageService.saveState(normalized);
    return normalized;
  },

  async resetToSeed(preserveTheme?: ThemeMode): Promise<AppState> {
    const fresh = createSeedState();
    const next: AppState = preserveTheme ? { ...fresh, theme: preserveTheme } : fresh;
    await storageService.saveState(next);
    return next;
  },
};

export function loadStateSync(): AppState {
  const storage = getStorage();
  if (!storage) return createSeedState();
  try {
    const raw = storage.getItem(BRIDGE_STORAGE_KEY);
    if (!raw) return createSeedState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return createSeedState();
  }
}
