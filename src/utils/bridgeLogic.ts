import type {
  AppState,
  BridgeStatus,
  ConnectorType,
  Decision,
  Message,
  Participant,
  RiskCategory,
  Task,
  TaskPriority,
  TaskStatus,
  Thread,
} from '../types.js';

export interface RoleSuggestion {
  agent: Participant;
  reason: string;
}

const INVICTUS_KEYWORDS = [
  'precio',
  'precios',
  'cotizacion',
  'cotización',
  'cotizaciones',
  'vuelo',
  'vuelos',
  'monitorear',
  'comparar',
  'analisis',
  'análisis',
  'documento',
  'documentos',
  'numero',
  'números',
  'verificacion',
  'verificación',
  'herrero',
  'herreros',
  'presupuesto',
  'tarifa',
];

const INSTINCT_KEYWORDS = [
  'agenda',
  'familia',
  'familiar',
  'familiares',
  'whatsapp',
  'gmail',
  'carolina',
  'seguimiento',
  'recordatorio',
  'reunion',
  'reunión',
  'itinerario',
  'coordinar',
  'sincronizar',
  'pendiente',
  'pendientes',
  'calendario',
];

const AARON_KEYWORDS = [
  'aprobar',
  'aprobacion',
  'aprobación',
  'pago',
  'pagar',
  'pagos',
  'comprar',
  'compra',
  'reservar',
  'reserva',
  'decidir',
  'decision',
  'decisión',
  'firmar',
  'autorizar',
  'estrategica',
  'estratégica',
  'confirmar inicio',
  'tarjeta',
];

export function suggestAssignee(title: string, notes = ''): RoleSuggestion {
  const text = `${title} ${notes}`.toLowerCase();

  if (AARON_KEYWORDS.some((kw) => text.includes(kw))) {
    return {
      agent: 'Aarón',
      reason: 'Involucra aprobación final, pago, reserva o decisión estratégica.',
    };
  }
  if (INVICTUS_KEYWORDS.some((kw) => text.includes(kw))) {
    return {
      agent: 'Invictus',
      reason: 'Orientado a monitoreo de precios, cotizaciones o análisis numérico.',
    };
  }
  if (INSTINCT_KEYWORDS.some((kw) => text.includes(kw))) {
    return {
      agent: 'Instinct',
      reason: 'Relacionado con agenda, planes familiares o seguimiento por WhatsApp/Gmail.',
    };
  }

  return {
    agent: 'Invictus',
    reason: 'Asignación por defecto para análisis y preparación inicial.',
  };
}

export function formatMessageForGmail(
  thread: Thread | undefined,
  message: Message,
  gmailSubject: string
): string {
  const headerLines = [
    `Asunto: ${gmailSubject}`,
    thread ? `Hilo Puente: ${thread.title}` : 'Hilo Puente: General',
    `De: ${message.author} → Para: ${message.recipient}`,
    `Fecha: ${new Date(message.timestamp).toLocaleString('es-CO', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })}`,
    '---',
    message.content.trim(),
    '---',
    'Responde a este mismo hilo para que Invictus lo procese en su próxima revisión (~30 min).',
  ];
  return headerLines.join('\n');
}

export function formatMinutesAgo(iso: string, nowMs: number = Date.now()): string {
  const diffMs = Math.max(0, nowMs - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Hace un momento';
  if (mins === 1) return 'Hace 1 min';
  if (mins < 60) return `Hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours === 1) return 'Hace 1 h';
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'Hace 1 día' : `Hace ${days} días`;
}

export function formatClockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getBridgeStatusLabel(status: BridgeStatus, gmailSubject: string): string {
  switch (status) {
    case 'draft':
      return 'Borrador para Gmail';
    case 'ready_to_send':
      return 'Listo para enviar por Gmail';
    case 'sent_gmail':
      return `Enviado por Gmail (Asunto: ${gmailSubject})`;
    case 'awaiting_reply':
      return 'Pendiente de respuesta';
    case 'replied':
      return 'Respondido';
    case 'internal':
    default:
      return 'Registro interno';
  }
}

export function getTaskStatusLabel(status: TaskStatus): string {
  switch (status) {
    case 'proposed':
      return 'Propuesto';
    case 'in_progress':
      return 'En curso';
    case 'waiting_aaron':
      return 'Esperando a Aarón';
    case 'done':
      return 'Hecho';
  }
}

export function getConnectorLabel(connector: ConnectorType): string {
  switch (connector) {
    case 'gmail_bridge':
      return 'Puente Gmail';
    case 'manual_paste':
      return 'Importado manualmente';
    case 'future_api':
      return 'API futura';
  }
}

export interface ExecutiveSummary {
  doneToday: Task[];
  blockedInstinct: Task[];
  urgentAaron: Task[];
  pendingDecisions: Decision[];
  draftMessages: Message[];
  awaitingMessages: Message[];
}

export function buildExecutiveSummary(
  state: AppState,
  referenceNowIso: string = new Date().toISOString()
): ExecutiveSummary {
  const refDate = new Date(referenceNowIso);
  const isSameDay = (iso?: string) => {
    if (!iso) return false;
    const d = new Date(iso);
    return (
      d.getFullYear() === refDate.getFullYear() &&
      d.getMonth() === refDate.getMonth() &&
      d.getDate() === refDate.getDate()
    );
  };

  const doneToday = state.tasks.filter(
    (t) => t.status === 'done' && (isSameDay(t.completedAt) || isSameDay(t.updatedAt))
  );
  const blockedInstinct = state.tasks.filter(
    (t) => t.assignee === 'Instinct' && t.status !== 'done'
  );
  const urgentAaron = state.tasks.filter(
    (t) =>
      t.status !== 'done' &&
      (t.status === 'waiting_aaron' || (t.assignee === 'Aarón' && t.priority === 'Alta'))
  );
  const pendingDecisions = state.decisions.filter((d) => d.status === 'pending');
  const draftMessages = state.messages.filter(
    (m) => m.bridgeStatus === 'draft' || m.bridgeStatus === 'ready_to_send'
  );
  const awaitingMessages = state.messages.filter(
    (m) => m.bridgeStatus === 'sent_gmail' || m.bridgeStatus === 'awaiting_reply'
  );

  return {
    doneToday,
    blockedInstinct,
    urgentAaron,
    pendingDecisions,
    draftMessages,
    awaitingMessages,
  };
}

export function buildExportText(state: AppState, nowIso: string = new Date().toISOString()): string {
  const summary = buildExecutiveSummary(state, nowIso);
  const lines: string[] = [
    '=== RESUMEN PUENTE INVICTUS–INSTINCT ===',
    `Fecha de exportación: ${new Date(nowIso).toLocaleString('es-CO', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })}`,
    `Asunto Gmail: ${state.bridge.gmailSubject}`,
    `Frecuencia de revisión: cada ~${state.bridge.checkIntervalMinutes} min`,
    `Última revisión de Invictus: ${formatMinutesAgo(state.bridge.lastCheckedAt, new Date(nowIso).getTime())}`,
    '',
    `--- DECISIONES PENDIENTES (${summary.pendingDecisions.length}) ---`,
  ];

  if (summary.pendingDecisions.length === 0) {
    lines.push('Sin aprobaciones pendientes.');
  } else {
    summary.pendingDecisions.forEach((d, idx) => {
      lines.push(`${idx + 1}. [${d.riskCategory}] ${d.title} (Solicita: ${d.requestingAgent})`);
    });
  }

  lines.push('', '--- TAREAS ACTIVAS ---');
  state.tasks.forEach((t) => {
    lines.push(
      `- [${getTaskStatusLabel(t.status)}] ${t.title} · Resp: ${t.assignee} · Prio: ${t.priority} · Límite: ${t.dueDate}`
    );
  });

  lines.push('', '--- ÚLTIMOS MENSAJES DEL HILO ACTIVO ---');
  const threadMsgs = state.messages
    .filter((m) => m.threadId === state.activeThreadId)
    .slice(-5);
  threadMsgs.forEach((m) => {
    lines.push(
      `[${formatClockTime(m.timestamp)}] ${m.author} → ${m.recipient} (${getBridgeStatusLabel(
        m.bridgeStatus,
        state.bridge.gmailSubject
      )}): ${m.content.replace(/\s+/g, ' ').trim()}`
    );
  });

  return lines.join('\n');
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function addMessageState(
  state: AppState,
  input: {
    threadId: string;
    author: Participant;
    recipient: Participant | 'Todos';
    content: string;
    connectorType: ConnectorType;
    bridgeStatus?: BridgeStatus;
    isSecurityNotice?: boolean;
    gmailMessageId?: string;
  },
  nowIso: string = new Date().toISOString()
): AppState {
  const trimmed = input.content.trim();
  if (!trimmed) return state;

  // Idempotencia: el mismo mensaje de Gmail nunca se importa dos veces.
  const gmailMessageId = input.gmailMessageId?.trim() || undefined;
  if (gmailMessageId && state.messages.some((m) => m.gmailMessageId === gmailMessageId)) {
    return state;
  }

  let resolvedStatus: BridgeStatus = input.bridgeStatus ?? 'internal';
  if (!input.bridgeStatus) {
    if (input.author === 'Instinct') {
      resolvedStatus = 'replied';
    } else if (input.recipient === 'Instinct') {
      resolvedStatus = 'draft';
    }
  }

  const newMessage: Message = {
    id: createId('msg'),
    threadId: input.threadId,
    author: input.author,
    recipient: input.recipient,
    content: trimmed,
    timestamp: nowIso,
    bridgeStatus: resolvedStatus,
    connectorType: input.connectorType,
    gmailSubject: input.recipient === 'Instinct' ? state.bridge.gmailSubject : undefined,
    gmailMessageId,
    isSecurityNotice: input.isSecurityNotice,
  };

  const notifications = [...state.notifications];
  // Regla de gobernanza: si Invictus prepara o envía mensaje a Instinct, genera aviso.
  if (input.author === 'Invictus' && input.recipient === 'Instinct') {
    notifications.unshift({
      id: createId('notif'),
      title: 'Invictus redactó para Instinct',
      detail: `Se preparó un mensaje en estado «${getBridgeStatusLabel(
        resolvedStatus,
        state.bridge.gmailSubject
      )}».`,
      agent: 'Invictus',
      timestamp: nowIso,
      read: false,
      threadId: input.threadId,
    });
  } else if (input.author === 'Instinct') {
    notifications.unshift({
      id: createId('notif'),
      title: 'Respuesta de Instinct importada',
      detail: 'Se vinculó una nueva respuesta manual al hilo correspondiente.',
      agent: 'Instinct',
      timestamp: nowIso,
      read: false,
      threadId: input.threadId,
    });
  }

  const threads = state.threads.map((th) =>
    th.id === input.threadId ? { ...th, updatedAt: nowIso } : th
  );

  return {
    ...state,
    threads,
    messages: [...state.messages, newMessage],
    notifications,
  };
}

export function markMessageSentViaGmail(
  state: AppState,
  messageId: string,
  gmailMessageId: string,
  nowIso: string = new Date().toISOString()
): AppState {
  const target = state.messages.find((m) => m.id === messageId);
  if (!target) return state;

  // Contrato del puente: sin el ID real de Gmail, nada cuenta como enviado.
  const cleanGmailId = gmailMessageId.trim();
  if (!cleanGmailId) return state;
  if (state.messages.some((m) => m.id !== messageId && m.gmailMessageId === cleanGmailId)) {
    return state;
  }

  const messages = state.messages.map((m) =>
    m.id === messageId
      ? {
          ...m,
          bridgeStatus: 'awaiting_reply' as BridgeStatus,
          gmailSubject: state.bridge.gmailSubject,
          gmailMessageId: cleanGmailId,
          sentAt: nowIso,
        }
      : m
  );

  const notifications = [
    {
      id: createId('notif'),
      title: 'Mensaje enviado por Gmail',
      detail: `Enviado en el hilo «${state.bridge.gmailSubject}» (ID Gmail: ${cleanGmailId}). Queda pendiente de respuesta de Instinct.`,
      agent: (target.author === 'Instinct' ? 'Instinct' : 'Invictus') as 'Instinct' | 'Invictus',
      timestamp: nowIso,
      read: false,
      threadId: target.threadId,
    },
    ...state.notifications,
  ];

  return {
    ...state,
    messages,
    notifications,
  };
}

export function addTaskState(
  state: AppState,
  input: {
    threadId: string;
    title: string;
    assignee: Participant;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string;
    notes: string;
  },
  nowIso: string = new Date().toISOString()
): AppState {
  const title = input.title.trim();
  if (!title) return state;

  const newTask: Task = {
    id: createId('task'),
    threadId: input.threadId,
    title,
    assignee: input.assignee,
    status: input.status,
    priority: input.priority,
    dueDate: input.dueDate || nowIso.slice(0, 10),
    notes: input.notes.trim(),
    updatedAt: nowIso,
    completedAt: input.status === 'done' ? nowIso : undefined,
  };

  return {
    ...state,
    tasks: [newTask, ...state.tasks],
  };
}

export function updateTaskState(
  state: AppState,
  taskId: string,
  patch: Partial<Pick<Task, 'title' | 'assignee' | 'status' | 'priority' | 'dueDate' | 'notes'>>,
  nowIso: string = new Date().toISOString()
): AppState {
  const tasks = state.tasks.map((t) => {
    if (t.id !== taskId) return t;
    const nextStatus = patch.status ?? t.status;
    return {
      ...t,
      ...patch,
      updatedAt: nowIso,
      completedAt:
        nextStatus === 'done'
          ? t.completedAt ?? nowIso
          : patch.status
          ? undefined
          : t.completedAt,
    };
  });

  return {
    ...state,
    tasks,
  };
}

export function approveDecisionState(
  state: AppState,
  decisionId: string,
  editedPreview?: string,
  nowIso: string = new Date().toISOString()
): AppState {
  const decision = state.decisions.find((d) => d.id === decisionId);
  if (!decision || decision.status !== 'pending') return state;

  const finalPreview = editedPreview?.trim() ? editedPreview.trim() : decision.previewText;

  const decisions = state.decisions.map((d) =>
    d.id === decisionId
      ? {
          ...d,
          status: 'approved' as const,
          previewText: finalPreview,
          resolvedAt: nowIso,
        }
      : d
  );

  // Mover tarea asociada a En curso
  const tasks = state.tasks.map((t) =>
    t.id === decision.linkedTaskId
      ? { ...t, status: 'in_progress' as TaskStatus, updatedAt: nowIso }
      : t
  );

  // Si hay un mensaje borrador vinculado, actualizar su contenido y dejarlo
  // listo para enviar. Aprobar autoriza el envío, pero no lo realiza: el
  // estado «enviado» exige el ID real de Gmail (markMessageSentViaGmail).
  const hasLinkedDraft = state.messages.some((m) => m.linkedDecisionId === decisionId);
  const messages = state.messages.map((m) =>
    m.linkedDecisionId === decisionId
      ? {
          ...m,
          content: finalPreview,
          bridgeStatus: 'ready_to_send' as BridgeStatus,
          gmailSubject: state.bridge.gmailSubject,
        }
      : m
  );

  const logMessage: Message = {
    id: createId('msg'),
    threadId: decision.threadId,
    author: 'Aarón',
    recipient: decision.requestingAgent,
    content: `Aprobación registrada para: «${decision.title}». ${
      decision.linkedTaskId ? 'La tarea asociada pasó a «En curso».' : ''
    }${hasLinkedDraft ? ` Texto autorizado para envío en Gmail «${state.bridge.gmailSubject}».` : ''}`,
    timestamp: nowIso,
    bridgeStatus: 'internal',
    connectorType: decision.connectorType,
    gmailSubject: hasLinkedDraft ? state.bridge.gmailSubject : undefined,
    linkedDecisionId: decision.id,
  };

  const notifications = [
    {
      id: createId('notif'),
      title: 'Decisión aprobada por Aarón',
      detail: `Se ejecutó «${decision.title}» y se registró en el hilo.`,
      agent: decision.requestingAgent,
      timestamp: nowIso,
      read: false,
      threadId: decision.threadId,
    },
    ...state.notifications,
  ];

  return {
    ...state,
    decisions,
    tasks,
    messages: [...messages, logMessage],
    notifications,
  };
}

export function rejectDecisionState(
  state: AppState,
  decisionId: string,
  reason = '',
  nowIso: string = new Date().toISOString()
): AppState {
  const decision = state.decisions.find((d) => d.id === decisionId);
  if (!decision || decision.status !== 'pending') return state;

  const cleanReason = reason.trim();

  const decisions = state.decisions.map((d) =>
    d.id === decisionId
      ? {
          ...d,
          status: 'rejected' as const,
          rejectionReason: cleanReason || 'Pospuesta por Aarón sin motivo adicional.',
          resolvedAt: nowIso,
        }
      : d
  );

  const logMessage: Message = {
    id: createId('msg'),
    threadId: decision.threadId,
    author: 'Aarón',
    recipient: decision.requestingAgent,
    content: `Decisión rechazada / pospuesta: «${decision.title}».${
      cleanReason ? ` Motivo: ${cleanReason}` : ''
    }`,
    timestamp: nowIso,
    bridgeStatus: 'internal',
    connectorType: decision.connectorType,
    linkedDecisionId: decision.id,
  };

  return {
    ...state,
    decisions,
    messages: [...state.messages, logMessage],
  };
}

export function recordBridgeCheckState(
  state: AppState,
  nowIso: string = new Date().toISOString()
): AppState {
  return {
    ...state,
    bridge: {
      ...state.bridge,
      lastCheckedAt: nowIso,
    },
    notifications: [
      {
        id: createId('notif'),
        title: 'Revisión de Gmail registrada',
        detail: `Invictus revisó el hilo «${state.bridge.gmailSubject}».`,
        agent: 'Invictus',
        timestamp: nowIso,
        read: false,
      },
      ...state.notifications,
    ],
  };
}

export function simulateGmailWebhookState(
  state: AppState,
  input: {
    threadId: string;
    content: string;
    requiresApproval: boolean;
    riskCategory?: RiskCategory;
    gmailMessageId?: string;
  },
  nowIso: string = new Date().toISOString()
): AppState {
  const trimmed = input.content.trim();
  if (!trimmed) return state;

  const gmailMessageId = input.gmailMessageId?.trim() || undefined;
  if (gmailMessageId && state.messages.some((m) => m.gmailMessageId === gmailMessageId)) {
    return state;
  }

  const targetThread =
    state.threads.find((t) => t.id === input.threadId) ?? state.threads[0];
  if (!targetThread) return state;

  const decisionId = input.requiresApproval ? createId('dec') : undefined;
  const riskCategory: RiskCategory = input.riskCategory ?? 'Compromiso';

  const newMessage: Message = {
    id: createId('msg'),
    threadId: targetThread.id,
    author: 'Instinct',
    recipient: 'Invictus',
    content: trimmed,
    timestamp: nowIso,
    bridgeStatus: 'replied',
    connectorType: 'gmail_bridge',
    gmailSubject: state.bridge.gmailSubject,
    gmailMessageId,
    linkedDecisionId: decisionId,
  };

  const decisions = input.requiresApproval && decisionId
    ? [
        {
          id: decisionId,
          threadId: targetThread.id,
          title: `Revisar mensaje entrante de Instinct en «${targetThread.shortTitle}»`,
          requestingAgent: 'Instinct' as const,
          riskCategory,
          actionSummary:
            'Mensaje recibido por webhook simulado de Gmail marcado como pendiente de aprobación explícita de Aarón.',
          previewText: trimmed,
          status: 'pending' as const,
          createdAt: nowIso,
          connectorType: 'gmail_bridge' as const,
        },
        ...state.decisions,
      ]
    : state.decisions;

  const notifications = [
    {
      id: createId('notif'),
      title: input.requiresApproval
        ? 'Webhook Gmail: requiere aprobación'
        : 'Webhook Gmail: mensaje de Instinct',
      detail: input.requiresApproval
        ? `Entró un mensaje en «${targetThread.shortTitle}» y se creó una decisión pendiente.`
        : `Se recibió un nuevo mensaje simulado en «${targetThread.shortTitle}».`,
      agent: 'Instinct' as const,
      timestamp: nowIso,
      read: false,
      threadId: targetThread.id,
    },
    ...state.notifications,
  ];

  const threads = state.threads.map((th) =>
    th.id === targetThread.id ? { ...th, updatedAt: nowIso } : th
  );

  return {
    ...state,
    threads,
    messages: [...state.messages, newMessage],
    decisions,
    notifications,
    bridge: {
      ...state.bridge,
      lastCheckedAt: nowIso,
    },
  };
}
