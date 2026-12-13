import { AppState } from '../types';

export const STORAGE_KEY = 'puente_invictus_instinct_v1';

export function createSeedState(nowIso?: string): AppState {
  const now = nowIso ? new Date(nowIso) : new Date();
  const minsAgo = (m: number) => new Date(now.getTime() - m * 60_000).toISOString();

  return {
    activeThreadId: 'thread-cali-espeto',
    theme: 'light',
    bridge: {
      gmailSubject: 'Coordinación Invictus',
      checkIntervalMinutes: 30,
      lastCheckedAt: minsAgo(14),
      connectorType: 'gmail_bridge',
    },
    threads: [
      {
        id: 'thread-cali-espeto',
        title: 'Viaje a Cali (21–23 Dic 2026) y Proyecto Espeto Caleño',
        shortTitle: 'Cali & Espeto Caleño',
        context:
          'Fabricación en Cali de una churrasquera vertical en barril de acero para Espeto Caleño + logística de viaje familiar.',
        connectorType: 'gmail_bridge',
        createdAt: minsAgo(360),
        updatedAt: minsAgo(14),
      },
      {
        id: 'thread-reglas-sistema',
        title: 'Reglas de Coordinación y Gobernanza',
        shortTitle: 'Reglas y Sistema',
        context:
          'Protocolo operativo del puente Gmail «Coordinación Invictus», límites de autonomía y escalabilidad hacia webhook futuro.',
        connectorType: 'gmail_bridge',
        createdAt: minsAgo(1440),
        updatedAt: minsAgo(120),
      },
    ],
    messages: [
      {
        id: 'msg-1',
        threadId: 'thread-cali-espeto',
        author: 'Aarón',
        recipient: 'Todos',
        content:
          'Arrancamos coordinación para el viaje a Cali del 21 al 23 de diciembre de 2026. Objetivo doble: revisar con herreros locales la fabricación de la churrasquera vertical en barril de acero para Espeto Caleño y alinear la agenda familiar.',
        timestamp: minsAgo(180),
        bridgeStatus: 'internal',
        connectorType: 'manual_paste',
      },
      {
        id: 'msg-2',
        threadId: 'thread-cali-espeto',
        author: 'Invictus',
        recipient: 'Aarón',
        content:
          'Recibido. Ya abrí dos líneas de trabajo: comparación de cotizaciones de herreros en Cali (calibre de acero inoxidable, soldadura TIG y tiempos de entrega) y monitoreo de tarifas de vuelos ida y vuelta para el 21–23 de diciembre.',
        timestamp: minsAgo(155),
        bridgeStatus: 'internal',
        connectorType: 'gmail_bridge',
        linkedTaskId: 'task-herreros',
      },
      {
        id: 'msg-3',
        threadId: 'thread-cali-espeto',
        author: 'Invictus',
        recipient: 'Instinct',
        content:
          'Hola Instinct. Aarón prepara viaje a Cali del 21 al 23 de dic de 2026 por el proyecto Espeto Caleño. Por favor confirma:\n1. Disponibilidad familiar en esas fechas.\n2. Si existen compromisos ya agendados en Cali.\n3. Coordinación preliminar con Instinct de Carolina para alinear horarios.',
        timestamp: minsAgo(48),
        bridgeStatus: 'draft',
        connectorType: 'gmail_bridge',
        gmailSubject: 'Coordinación Invictus',
        linkedDecisionId: 'dec-primer-paquete',
      },
      {
        id: 'msg-4',
        threadId: 'thread-cali-espeto',
        author: 'Instinct',
        recipient: 'Invictus',
        content:
          'Nota de referencia (importada de chat previo): Para el bloque del 22 de diciembre por la mañana todavía no hay reservas familiares confirmadas. Quedo atento al paquete formal en el hilo de Gmail «Coordinación Invictus» para validar con Instinct de Carolina.',
        timestamp: minsAgo(32),
        bridgeStatus: 'replied',
        connectorType: 'manual_paste',
      },
      {
        id: 'msg-5',
        threadId: 'thread-reglas-sistema',
        author: 'Invictus',
        recipient: 'Aarón',
        content:
          'Recordatorio del protocolo puente: no existe API directa con Instinct. Cada mensaje dirigido a él se prepara como borrador para el hilo de Gmail «Coordinación Invictus» (que reviso cada ~30 min). Cualquier gasto, reserva, compromiso o envío de datos privados queda bloqueado en la pestaña Decisiones.',
        timestamp: minsAgo(120),
        bridgeStatus: 'internal',
        connectorType: 'gmail_bridge',
        isSecurityNotice: true,
      },
    ],
    tasks: [
      {
        id: 'task-herreros',
        threadId: 'thread-cali-espeto',
        title: 'Comparar cotizaciones de herreros en Cali para barril de acero',
        assignee: 'Invictus',
        status: 'in_progress',
        priority: 'Alta',
        dueDate: '2026-12-16',
        notes:
          'Evaluar al menos 3 talleres en Cali. Verificar acero inoxidable grado alimenticio, espesor del barril, sistema vertical de varillas y garantía de acabado.',
        updatedAt: minsAgo(60),
      },
      {
        id: 'task-vuelos',
        threadId: 'thread-cali-espeto',
        title: 'Monitorear precios de vuelos a Cali (21 al 23 dic 2026)',
        assignee: 'Invictus',
        status: 'in_progress',
        priority: 'Alta',
        dueDate: '2026-12-15',
        notes:
          'Alertar únicamente cuando aparezcan opciones con equipaje incluido por debajo del promedio de la semana. Prohibida la compra sin aprobación de Aarón.',
        updatedAt: minsAgo(45),
      },
      {
        id: 'task-agenda',
        threadId: 'thread-cali-espeto',
        title:
          'Coordinar agenda del viaje, planes familiares y sincronizar con Instinct de Carolina',
        assignee: 'Instinct',
        status: 'proposed',
        priority: 'Media',
        dueDate: '2026-12-17',
        notes:
          'Depende del primer paquete de coordinación en Gmail. Confirmar ventanas libres para visitas a talleres y comidas familiares.',
        updatedAt: minsAgo(35),
      },
      {
        id: 'task-confirmar',
        threadId: 'thread-cali-espeto',
        title: 'Confirmar inicio de coordinación conjunta Cali + Espeto Caleño',
        assignee: 'Aarón',
        status: 'waiting_aaron',
        priority: 'Alta',
        dueDate: '2026-12-13',
        notes:
          'Aprobar el envío del primer paquete al hilo Gmail «Coordinación Invictus» desde la sección Decisiones.',
        updatedAt: minsAgo(25),
      },
    ],
    decisions: [
      {
        id: 'dec-primer-paquete',
        threadId: 'thread-cali-espeto',
        title:
          'Autorizar envío de primer paquete de coordinación al hilo Gmail «Coordinación Invictus»',
        requestingAgent: 'Invictus',
        riskCategory: 'Inicio de plan',
        actionSummary:
          'Compartir fechas del viaje a Cali (21–23 dic 2026) y solicitar disponibilidad familiar + sincronización con Instinct de Carolina.',
        previewText:
          'Asunto: Coordinación Invictus\n\nHola Instinct,\n\nAarón autoriza iniciar la coordinación para el viaje a Cali (21 al 23 de diciembre de 2026) vinculado al proyecto Espeto Caleño.\n\nPor favor confirma:\n1. Disponibilidad familiar en esas fechas.\n2. Eventos o pendientes ya registrados en WhatsApp/Gmail para esos días.\n3. Coordinación con Instinct de Carolina para alinear tiempos.\n\nNota: No realizar reservas ni compras hasta nueva aprobación explícita de Aarón.\n\n— Invictus',
        status: 'pending',
        createdAt: minsAgo(48),
        linkedTaskId: 'task-confirmar',
        connectorType: 'gmail_bridge',
      },
    ],
    notifications: [
      {
        id: 'notif-1',
        title: 'Borrador listo para Gmail',
        detail:
          'Invictus preparó el primer mensaje de coordinación para Instinct sobre Cali (21–23 dic). Requiere tu aprobación en Decisiones.',
        agent: 'Invictus',
        timestamp: minsAgo(48),
        read: false,
        threadId: 'thread-cali-espeto',
      },
      {
        id: 'notif-2',
        title: 'Última revisión del puente',
        detail:
          'Invictus verificó el hilo «Coordinación Invictus» hace 14 min sin correos nuevos pendientes.',
        agent: 'Invictus',
        timestamp: minsAgo(14),
        read: true,
        threadId: 'thread-cali-espeto',
      },
    ],
  };
}
