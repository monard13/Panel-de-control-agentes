import { isBackendConfigured, putStateRow, readStateRow } from './_db.js';

interface ApiRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string | string[]) => ApiResponse;
  json: (payload: Record<string, unknown>) => void;
}

function getHeader(
  headers: ApiRequest['headers'],
  name: string
): string | undefined {
  if (!headers) return undefined;
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0];
  return val;
}

/**
 * Estado compartido de la Puente.
 * - Sin DATABASE_URL o sin PUENTE_ACCESS_CODE configurados: 503
 *   (el cliente sigue en modo local, nada se rompe).
 * - Código de acceso incorrecto o ausente: 401.
 * - PUT exige la versión esperada: si otro dispositivo escribió antes,
 *   responde 409 con la versión actual y el cliente recarga.
 */
export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (!isBackendConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'backend_not_configured',
      detail:
        'Falta configurar DATABASE_URL (Neon) y PUENTE_ACCESS_CODE en Vercel. La Puente sigue en modo local.',
    });
  }

  const expectedCode = process.env.PUENTE_ACCESS_CODE?.trim() ?? '';
  const providedCode = getHeader(req.headers, 'x-puente-code')?.trim() ?? '';
  if (!providedCode || providedCode !== expectedCode) {
    return res.status(401).json({
      ok: false,
      error: 'invalid_access_code',
      detail: 'Código de acceso de la Puente requerido o incorrecto.',
    });
  }

  try {
    if (req.method === 'GET') {
      const row = await readStateRow();
      return res.status(200).json({
        ok: true,
        state: row?.state ?? null,
        version: row?.version ?? 0,
      });
    }

    if (req.method === 'PUT') {
      const body = (req.body ?? {}) as {
        state?: unknown;
        expectedVersion?: unknown;
      };
      if (!body.state || typeof body.state !== 'object') {
        return res.status(400).json({ ok: false, error: 'state_required' });
      }
      const expectedVersion =
        typeof body.expectedVersion === 'number' && body.expectedVersion >= 0
          ? Math.floor(body.expectedVersion)
          : null;
      if (expectedVersion === null) {
        return res
          .status(400)
          .json({ ok: false, error: 'expected_version_required' });
      }

      const result = await putStateRow(body.state, expectedVersion);
      if (!result.ok) {
        return res.status(409).json({
          ok: false,
          error: 'version_conflict',
          currentVersion: result.currentVersion,
          detail:
            'Otro dispositivo guardó antes. Recarga el estado más reciente antes de volver a guardar.',
        });
      }
      return res.status(200).json({ ok: true, version: result.version });
    }

    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      error: 'state_endpoint_failed',
      detail: error instanceof Error ? error.message : 'Error desconocido',
    });
  }
}
