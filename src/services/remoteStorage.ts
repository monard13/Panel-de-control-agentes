import { AppState } from '../types';

/**
 * Cliente del backend compartido de la Puente (/api/state).
 * El código de acceso vive solo en este navegador (localStorage);
 * nunca viaja en el código ni se guarda en el estado compartido.
 */

export const ACCESS_CODE_KEY = 'puente_access_code_v1';

export interface RemoteStateResult {
  status: number;
  state: AppState | null;
  version: number;
}

export interface RemotePutResult {
  status: number;
  version: number | null;
  currentVersion: number | null;
}

function getLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Sin acceso a localStorage
  }
  return null;
}

export function loadAccessCode(): string {
  return getLocalStorage()?.getItem(ACCESS_CODE_KEY)?.trim() ?? '';
}

export function saveAccessCode(code: string): void {
  getLocalStorage()?.setItem(ACCESS_CODE_KEY, code.trim());
}

export function clearAccessCode(): void {
  getLocalStorage()?.removeItem(ACCESS_CODE_KEY);
}

export async function fetchRemoteState(code: string): Promise<RemoteStateResult> {
  const response = await fetch('/api/state', {
    method: 'GET',
    headers: code ? { 'x-puente-code': code } : {},
    cache: 'no-store',
  });
  let payload: { state?: AppState | null; version?: number } = {};
  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    // Respuesta sin JSON: se trata como no disponible
  }
  return {
    status: response.status,
    state: payload.state ?? null,
    version: typeof payload.version === 'number' ? payload.version : 0,
  };
}

export async function pushRemoteState(
  code: string,
  state: AppState,
  expectedVersion: number
): Promise<RemotePutResult> {
  const response = await fetch('/api/state', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-puente-code': code,
    },
    body: JSON.stringify({ state, expectedVersion }),
  });
  let payload: { version?: number; currentVersion?: number } = {};
  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    // Respuesta sin JSON
  }
  return {
    status: response.status,
    version: typeof payload.version === 'number' ? payload.version : null,
    currentVersion:
      typeof payload.currentVersion === 'number' ? payload.currentVersion : null,
  };
}
