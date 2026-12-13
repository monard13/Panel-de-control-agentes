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

/**
 * Endpoint Serverless de Vercel para recibir notificaciones POST de prueba
 * o futuras integraciones webhook / Google Pub-Sub del hilo «Coordinación Invictus».
 */
export default function handler(req: ApiRequest, res: ApiResponse): void {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      ok: false,
      error: 'Método no permitido. Utiliza POST para enviar eventos al puente.',
    });
    return;
  }

  const configuredToken = process.env.BRIDGE_SECRET_TOKEN?.trim();
  if (configuredToken) {
    const incomingToken =
      getHeader(req.headers, 'x-bridge-token') ??
      getHeader(req.headers, 'authorization')?.replace(/^Bearer\s+/i, '');
    if (incomingToken !== configuredToken) {
      res.status(401).json({
        ok: false,
        error: 'Token de autenticación del puente inválido o ausente.',
      });
      return;
    }
  }

  let body: WebhookBody = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as WebhookBody;
    } catch {
      res.status(400).json({
        ok: false,
        error: 'El cuerpo JSON no es válido.',
      });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body as WebhookBody;
  }

  const gmailSubject =
    body.subject?.trim() ||
    process.env.GMAIL_THREAD_SUBJECT ||
    'Coordinación Invictus';

  const connectorType =
    body.connectorType === 'manual_paste' || body.connectorType === 'future_api'
      ? body.connectorType
      : 'gmail_bridge';

  res.status(200).json({
    ok: true,
    receivedAt: new Date().toISOString(),
    connectorType,
    event: {
      gmailMessageId: body.gmailMessageId?.trim() || null,
      threadId: body.threadId?.trim() || 'thread-coordinacion',
      subject: gmailSubject,
      author: 'Instinct',
      from: body.from?.trim() || 'instinct-gmail-bridge',
      message: body.message?.trim() || '',
      requiresApproval: Boolean(body.requiresApproval),
      riskCategory: body.riskCategory || 'Compromiso',
    },
    note: 'Webhook recibido correctamente. Listo para enrutar hacia la base de datos o cola del puente.',
  });
}
