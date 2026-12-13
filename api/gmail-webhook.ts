import { createSeedState } from '../src/data/seed.js';
import type { AppState, RiskCategory } from '../src/types.js';
import { simulateGmailWebhookState } from '../src/utils/bridgeLogic.js';
import { insertEvent, isBackendConfigured, putStateRow, readStateRow } from './_db.js';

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

interface WebhookBody {
  gmailMessageId?: string;
  threadId?: string;
  subject?: string;
  from?: string;
  message?: string;
  content?: string;
  requiresApproval?: boolean;
  riskCategory?: string;
  connectorType?: 'gmail_bridge' | 'manual_paste' | 'future_api';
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

const RISK_CATEGORIES: RiskCategory[] = [
  'Gasto/Reserva',
  'Compromiso',
  'Envío de datos',
  'Inicio de plan',
];

/**
 * Webhook del puente de Gmail: registra mensajes entrantes de Instinct
 * en la base de datos de la Puente.
 * - Fail-closed: sin BRIDGE_SECRET_TOKEN configurado, rechaza todo (503).
 * - Idempotente: si el gmailMessageId ya fue registrado, responde
 *   «duplicate» sin crear nada nuevo.
 * - Aplica el mensaje al estado compartido con la misma lógica que usa
 *   la interfaz (simulateGmailWebhookState), incluyendo la decisión
 *   pendiente cuando el evento requiere aprobación de Aarón.
 */
export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }

  const expectedToken = process.env.BRIDGE_SECRET_TOKEN?.trim();
  if (!expectedToken) {
    return res.status(503).json({
      ok: false,
      error: 'bridge_token_not_configured',
      detail:
        'BRIDGE_SECRET_TOKEN no está configurado en Vercel: el webhook rechaza todo hasta configurarlo.',
    });
  }

  const providedToken =
    getHeader(req.headers, 'x-bridge-token')?.trim() ||
    (getHeader(req.headers, 'authorization') ?? '')
      .replace(/^Bearer\s+/i, '')
      .trim();
  if (!providedToken || providedToken !== expectedToken) {
    return res.status(401).json({ ok: false, error: 'invalid_bridge_token' });
  }

  if (!isBackendConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'backend_not_configured',
      detail:
        'Falta DATABASE_URL o PUENTE_ACCESS_CODE en Vercel: el evento no se puede persistir todavía.',
    });
  }

  let body: WebhookBody = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as WebhookBody;
    } catch {
      return res.status(400).json({ ok: false, error: 'invalid_json' });
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body as WebhookBody;
  }

  const content = (body.content ?? body.message ?? '').trim();
  if (!content) {
    return res.status(400).json({ ok: false, error: 'content_required' });
  }
  const gmailMessageId = body.gmailMessageId?.trim() || null;
  const riskCategory = RISK_CATEGORIES.includes(body.riskCategory as RiskCategory)
    ? (body.riskCategory as RiskCategory)
    : undefined;
  const threadId = body.threadId?.trim() || 'thread-coordinacion';

  try {
    const inserted = await insertEvent(gmailMessageId, {
      ...body,
      content,
      receivedAt: new Date().toISOString(),
    });
    if (!inserted) {
      return res.status(200).json({
        ok: true,
        duplicate: true,
        gmailMessageId,
        detail: 'Este mensaje de Gmail ya estaba registrado: no se creó nada nuevo.',
      });
    }

    const applyTo = (base: AppState) =>
      simulateGmailWebhookState(base, {
        threadId,
        content,
        requiresApproval: Boolean(body.requiresApproval),
        riskCategory,
        gmailMessageId: gmailMessageId ?? undefined,
      });

    const row = await readStateRow();
    const baseState = (row?.state as AppState | undefined) ?? createSeedState();
    const put = await putStateRow(applyTo(baseState), row?.version ?? 0);
    if (put.ok) {
      return res.status(200).json({
        ok: true,
        duplicate: false,
        gmailMessageId,
        version: put.version,
      });
    }

    // Otro dispositivo escribió en el mismo instante: reintentar una vez
    // sobre el estado más reciente para no perder el mensaje.
    const fresh = await readStateRow();
    const retry = await putStateRow(
      applyTo((fresh?.state as AppState | undefined) ?? baseState),
      fresh?.version ?? 0
    );
    if (!retry.ok) {
      return res.status(409).json({
        ok: false,
        error: 'version_conflict',
        detail:
          'El evento quedó en el historial, pero el estado cambió dos veces seguidas. Reintenta el webhook.',
      });
    }
    return res.status(200).json({
      ok: true,
      duplicate: false,
      gmailMessageId,
      version: retry.version,
    });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      error: 'webhook_failed',
      detail: error instanceof Error ? error.message : 'Error desconocido',
    });
  }
}
