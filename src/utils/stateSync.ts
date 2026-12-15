/**
 * Reglas puras de sincronización del estado de la Puente.
 * Las usa el cliente para decidir cuándo subir, cuándo recargar y
 * cuándo un evento de Gmail es duplicado. Sin efectos secundarios:
 * todo es testeable sin base de datos.
 */

export type PutDecision =
  | { action: 'accept'; nextVersion: number }
  | { action: 'conflict'; currentVersion: number };

/**
 * Decide si una escritura con `expectedVersion` puede aplicarse sobre
 * un estado guardado con `currentVersion` (0 = aún no hay estado).
 */
export function resolveStatePut(
  currentVersion: number,
  expectedVersion: number
): PutDecision {
  if (currentVersion === expectedVersion) {
    return { action: 'accept', nextVersion: currentVersion + 1 };
  }
  return { action: 'conflict', currentVersion };
}

/**
 * Un evento de Gmail es duplicado si su ID ya fue registrado.
 * Sin ID no se puede deduplicar: se acepta (el contrato prefiere
 * registrar de más a perder un mensaje, y la UI exige ID para enviar).
 */
export function isDuplicateGmailEvent(
  existingGmailIds: Iterable<string>,
  gmailMessageId: string | null | undefined
): boolean {
  const id = gmailMessageId?.trim();
  if (!id) return false;
  for (const existing of existingGmailIds) {
    if (existing === id) return true;
  }
  return false;
}

export type SyncMode = 'local' | 'remote' | 'needs_code' | 'offline';

/**
 * Interpreta la respuesta del sondeo inicial a /api/state:
 * - 503: el backend no está configurado todavía → modo local.
 * - 401: el backend existe pero falta el código de acceso.
 * - 200: backend listo → modo remoto.
 * - cualquier otra cosa / error de red: seguir en local por ahora.
 */
export function syncModeFromProbe(status: number | null): SyncMode {
  if (status === 200) return 'remote';
  if (status === 401) return 'needs_code';
  return 'local';
}

/** Replays browser edits on the latest server snapshot without replacing unrelated data. */
export function rebaseState<T>(base: T, local: T, remote: T) {
  const conflicts: string[] = [];
  const isRecord = (v: unknown): v is Record<string, unknown> =>
    v !== null && typeof v === 'object' && !Array.isArray(v);
  const equal = (a: unknown, b: unknown): boolean => {
    if (Object.is(a, b)) return true;
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => equal(x, b[i]));
    if (isRecord(a) && isRecord(b)) {
      const keys = Object.keys(a);
      return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]));
    }
    return false;
  };
  const keyed = (v: unknown): v is Array<Record<string, unknown> & { id: string }> =>
    Array.isArray(v) && v.every(x => isRecord(x) && typeof x.id === 'string') &&
    new Set(v.map(x => x.id)).size === v.length;

  function merge(b: unknown, l: unknown, r: unknown, path: string, preferLocal: boolean): unknown {
    if (equal(b, l) || equal(l, r)) return r;
    if (equal(b, r)) return l;
    if (isRecord(b) && isRecord(l) && isRecord(r)) {
      const out = Object.create(null) as Record<string, unknown>;
      for (const k of new Set([...Object.keys(r), ...Object.keys(l), ...Object.keys(b)])) {
        const next = merge(Object.hasOwn(b, k) ? b[k] : undefined, Object.hasOwn(l, k) ? l[k] : undefined, Object.hasOwn(r, k) ? r[k] : undefined, path ? path + '.' + k : k, preferLocal);
        if (next !== undefined) out[k] = next;
      }
      return out;
    }
    if (keyed(b) && keyed(l) && keyed(r)) {
      const maps = [b, l, r].map(list => new Map(list.map(item => [item.id, item])));
      return [...new Set([...r, ...l].map(item => item.id))]
        .map(id => merge(maps[0].get(id), maps[1].get(id), maps[2].get(id), path + '[' + id + ']', preferLocal))
        .filter(item => item !== undefined);
    }
    if (path.endsWith('.updatedAt') && typeof l === 'string' && typeof r === 'string') return l > r ? l : r;
    if (path === 'activeThreadId' || path === 'theme') return l;
    if (preferLocal) conflicts.push(path);
    return preferLocal ? l : r;
  }
  const state = merge(base, local, remote, '', true) as T;
  const remoteChoice = conflicts.length ? merge(base, local, remote, '', false) as T : state;
  return { state, remoteChoice, conflicts };
}
