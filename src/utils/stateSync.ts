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
