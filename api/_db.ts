import { neon } from '@neondatabase/serverless';

/**
 * Acceso a la base de datos de la Puente (Neon Postgres vía Vercel).
 * - `puente_state`: una sola fila con el estado completo y su versión.
 * - `puente_events`: registro auditable de eventos del puente de Gmail,
 *   con `gmail_message_id` único para idempotencia.
 */

export interface StateRow {
  state: unknown;
  version: number;
}

export function getDatabaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim();
  return url ? url : null;
}

export function isBackendConfigured(): boolean {
  return Boolean(getDatabaseUrl() && process.env.PUENTE_ACCESS_CODE?.trim());
}

function sql() {
  const url = getDatabaseUrl();
  if (!url) throw new Error('DATABASE_URL no configurada');
  return neon(url);
}

let tablesReady: Promise<void> | null = null;

export async function ensureTables(): Promise<void> {
  if (!tablesReady) {
    const db = sql();
    tablesReady = (async () => {
      await db`
        CREATE TABLE IF NOT EXISTS puente_state (
          id INT PRIMARY KEY,
          state JSONB NOT NULL,
          version INT NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS puente_events (
          id BIGSERIAL PRIMARY KEY,
          gmail_message_id TEXT UNIQUE,
          payload JSONB NOT NULL,
          received_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
    })();
  }
  await tablesReady;
}

export async function readStateRow(): Promise<StateRow | null> {
  await ensureTables();
  const db = sql();
  const rows = await db`SELECT state, version FROM puente_state WHERE id = 1`;
  if (!rows || rows.length === 0) return null;
  const row = rows[0] as { state: unknown; version: number };
  return { state: row.state, version: Number(row.version) };
}

export type PutResult =
  | { ok: true; version: number }
  | { ok: false; conflict: true; currentVersion: number };

/**
 * Guarda el estado solo si la versión esperada coincide con la guardada.
 * Si otro dispositivo escribió antes, devuelve conflicto (nada se pisa).
 */
export async function putStateRow(
  state: unknown,
  expectedVersion: number
): Promise<PutResult> {
  await ensureTables();
  const db = sql();
  const payload = JSON.stringify(state);

  if (expectedVersion === 0) {
    const inserted = await db`
      INSERT INTO puente_state (id, state, version)
      VALUES (1, ${payload}::jsonb, 1)
      ON CONFLICT (id) DO NOTHING
      RETURNING version
    `;
    if (inserted && inserted.length > 0) return { ok: true, version: 1 };
    const current = await readStateRow();
    return { ok: false, conflict: true, currentVersion: current?.version ?? 0 };
  }

  const updated = await db`
    UPDATE puente_state
    SET state = ${payload}::jsonb, version = version + 1, updated_at = now()
    WHERE id = 1 AND version = ${expectedVersion}
    RETURNING version
  `;
  if (updated && updated.length > 0) {
    return { ok: true, version: Number((updated[0] as { version: number }).version) };
  }
  const current = await readStateRow();
  return { ok: false, conflict: true, currentVersion: current?.version ?? 0 };
}

/**
 * Registra un evento del puente. Devuelve false si el gmailMessageId ya
 * existía (duplicado: no se crea nada nuevo).
 */
export async function insertEvent(
  gmailMessageId: string | null,
  payload: unknown
): Promise<boolean> {
  await ensureTables();
  const db = sql();
  const rows = await db`
    INSERT INTO puente_events (gmail_message_id, payload)
    VALUES (${gmailMessageId}, ${JSON.stringify(payload)}::jsonb)
    ON CONFLICT (gmail_message_id) DO NOTHING
    RETURNING id
  `;
  return Boolean(rows && rows.length > 0);
}
