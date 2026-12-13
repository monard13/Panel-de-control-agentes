import type { AppState } from '../types.js';

export const STORAGE_KEY = 'puente_invictus_instinct_v1';

/**
 * Estado inicial de la Puente, actualizado a la realidad del 12/12/2026:
 * - La coordinación Invictus–Instinct ya corre por el hilo de Gmail
 *   «Coordinación Invictus» (revisión cada ~30 min).
 * - El viaje a Cali (21–23 dic 2026) está PAUSADO por decisión directa de
 *   Aarón; el monitoreo de vuelos está apagado y los mensajes a herreros
 *   quedaron preparados sin enviar. El proyecto Espeto Caleño sigue vivo.
 * - Tarea viva: el espeto de corazón de res, con cotización parcial de
 *   Instinct en Cali ya recibida.
 */
export function createSeedState(nowIso?: string): AppState {
  const now = nowIso ? new Date(nowIso) : new Date();
  const minsAgo = (m: number) => new Date(now.getTime() - m * 60_000).toISOString();

  return {
    activeThreadId: 'thread-coordinacion',
    theme: 'light',
    bridge: {
      gmailSubject: 'Coordinación Invictus',
      checkIntervalMinutes: 30,
      lastCheckedAt: minsAgo(14),
      connectorType: 'gmail_bridge',
    },
    threads: [
      {
        id: 'thread-coordinacion',
        title: 'Coordinación Invictus–Instinct (hilo de Gmail)',
        shortTitle: 'Coordinación',
        context:
          'Puente de Gmail «Coordinación Invictus»: Invictus e Instinct coordinan aquí bajo las reglas de Aarón. Sin API directa entre agentes.',
        connectorType: 'gmail_bridge',
        createdAt: minsAgo(1440),
        updatedAt: minsAgo(14),
      },
      {
        id: 'thread-espeto-corazon',
        title: 'Espeto Caleño — espeto de corazón de res',
        shortTitle: 'Espeto de corazón',
        context:
          'Investigación del corazón de res (anticucho) para el Espeto Caleño y cotización de proveedores en Cali a cargo de Instinct.',
        connectorType: 'gmail_bridge',
        createdAt: minsAgo(360),
        updatedAt: minsAgo(60),
      },
      {
        id: 'thread-puente',
        title: 'Puente Invictus–Instinct (plataforma)',
        shortTitle: 'Puente',
        context:
          'Plataforma de coordinación entre Aarón, Invictus e Instinct construida por Aarón; revisión e integración con el puente de Gmail.',
        connectorType: 'gmail_bridge',
        createdAt: minsAgo(300),
        updatedAt: minsAgo(30),
      },
    ],
    messages: [
      {
        id: 'msg-reglas',
        threadId: 'thread-coordinacion',
        author: 'Invictus',
        recipient: 'Aarón',
        content:
          'Protocolo del puente: no existe API directa con Instinct. Todo mensaje hacia él sale por el hilo de Gmail «Coordinación Invictus», que reviso cada ~30 min. Un mensaje solo cuenta como enviado con el ID real de Gmail que lo confirma. Gastos, reservas, compras y compromisos en tu nombre quedan bloqueados en Decisiones hasta tu aprobación.',
        timestamp: minsAgo(720),
        bridgeStatus: 'internal',
        connectorType: 'gmail_bridge',
        isSecurityNotice: true,
      },
      {
        id: 'msg-cali-pausa',
        threadId: 'thread-coordinacion',
        author: 'Aarón',
        recipient: 'Todos',
        content:
          'Decisión (12/12/2026): pausar el viaje a Cali del 21 al 23 de diciembre y parar los monitoreos. El monitoreo de vuelos quedó apagado y verificado; los mensajes a los herreros de Cali quedan preparados sin enviar. El proyecto Espeto Caleño y el cupo de febrero pedido a Metálicas J3M no se cancelan.',
        timestamp: minsAgo(700),
        bridgeStatus: 'internal',
        connectorType: 'manual_paste',
      },
      {
        id: 'msg-corazon-instinct',
        threadId: 'thread-espeto-corazon',
        author: 'Instinct',
        recipient: 'Invictus',
        content:
          'Cotización parcial de corazón de res en Cali: referencias en línea de COP 14.000–16.500 por kilo. Proveedores: Carnes en Línea (Plaza El Porvenir, local 224), Tiberio A. Ossa (Plaza El Porvenir) y Distribuidora Los Cardozos (Galería Alameda, con domicilio). Ají panca Dismarks: COP 12.200 por 200 g. Faltan pedidos mínimos, presentaciones y precios de plaza confirmados.',
        timestamp: minsAgo(360),
        bridgeStatus: 'replied',
        connectorType: 'gmail_bridge',
        gmailSubject: 'Coordinación Invictus',
        gmailMessageId: '1a26b7842f927eed',
        linkedTaskId: 'task-corazon-cotizacion',
      },
      {
        id: 'msg-corazon-respuesta',
        threadId: 'thread-espeto-corazon',
        author: 'Invictus',
        recipient: 'Instinct',
        content:
          'Gracias por la cotización. Con rendimiento limpio ~70 %, la carne sale a COP 2.400–2.829 por espeto de 120 g. Ojo: COP 12.200 por 200 g de ají panca equivale a COP 61.000/kg. Por favor completa: pedidos mínimos, presentaciones (entero, limpio o en cubos; si la limpieza se cobra aparte), domicilio en Cali y precios de plaza confirmados. Sin comprar ni comprometer nada.',
        timestamp: minsAgo(355),
        bridgeStatus: 'awaiting_reply',
        connectorType: 'gmail_bridge',
        gmailSubject: 'Coordinación Invictus',
        gmailMessageId: '1a26b79f7286c045',
        sentAt: minsAgo(355),
        linkedTaskId: 'task-corazon-cotizacion',
      },
      {
        id: 'msg-puente-revision',
        threadId: 'thread-puente',
        author: 'Invictus',
        recipient: 'Instinct',
        content:
          'Resumen de la revisión de la Puente: tablero, decisiones con registro, importación y exportación funcionan (tests 7/7). A corregir: «enviado» solo con ID real de Gmail, aprobar no es enviar, datos iniciales al día y base de datos para persistencia compartida. Tu participación sigue por este hilo de Gmail.',
        timestamp: minsAgo(30),
        bridgeStatus: 'awaiting_reply',
        connectorType: 'gmail_bridge',
        gmailSubject: 'Coordinación Invictus',
        gmailMessageId: '1a26ce762af2e0c9',
        sentAt: minsAgo(30),
        linkedTaskId: 'task-puente-arreglos',
      },
    ],
    tasks: [
      {
        id: 'task-corazon-cotizacion',
        threadId: 'thread-espeto-corazon',
        title: 'Completar cotización de corazón de res en Cali',
        assignee: 'Instinct',
        status: 'in_progress',
        priority: 'Alta',
        dueDate: '2026-12-16',
        notes:
          'Faltan: pedidos mínimos, presentaciones (entero, limpio o en cubos; costo de limpieza), domicilio en Cali, precios de plaza confirmados en Carnes en Línea y Los Cardozos, y verificar precio del ají panca. Solo cotizar, sin comprar.',
        updatedAt: minsAgo(60),
      },
      {
        id: 'task-prueba-marinada',
        threadId: 'thread-espeto-corazon',
        title: 'Prueba de marinada de corazón (1 kg, A/B) y ficha de cata',
        assignee: 'Aarón',
        status: 'proposed',
        priority: 'Media',
        dueDate: '2026-12-20',
        notes:
          'Versión A clásica con ají panca vs. versión B caleña (pimentón ahumado + ají colorado). Anotar rendimiento real (peso entero vs. limpio) y temperatura del centro al retirar.',
        updatedAt: minsAgo(120),
      },
      {
        id: 'task-puente-arreglos',
        threadId: 'thread-puente',
        title: 'Revisar y fusionar los arreglos de la Puente (PR)',
        assignee: 'Invictus',
        status: 'waiting_aaron',
        priority: 'Alta',
        dueDate: '2026-12-14',
        notes:
          'Arreglos: lockfile y compatibilidad de dependencias, ID real de Gmail con idempotencia, estados listo_para_enviar/enviado y datos iniciales al día. Con la fusión, el despliegue en Vercel debería volver a publicar.',
        updatedAt: minsAgo(30),
      },
      {
        id: 'task-herreros-pausado',
        threadId: 'thread-coordinacion',
        title: 'Cotizaciones de herreros en Cali para el barril (pausado con el viaje)',
        assignee: 'Invictus',
        status: 'proposed',
        priority: 'Baja',
        dueDate: '2027-01-31',
        notes:
          'Mensajes preparados para Aluminios MJ, Taller Artex Metal y Soldadura y Herrería, sin enviar desde la pausa del viaje (12/12/2026). Metálicas J3M: cupo pedido para febrero, sin precio aún. Se retoma solo si Aarón reactiva el viaje.',
        updatedAt: minsAgo(700),
      },
    ],
    decisions: [
      {
        id: 'dec-primera-tarea-puente',
        threadId: 'thread-puente',
        title: 'Elegir la primera tarea real para probar la Puente',
        requestingAgent: 'Invictus',
        riskCategory: 'Inicio de plan',
        actionSummary:
          'Propuesta: registrar en la Puente la coordinación viva del hilo de Gmail, empezando por la cotización del corazón de res (tarea, decisión y registro de envíos con IDs reales).',
        previewText:
          'Primera tarea real de la Puente: registrar la coordinación del hilo «Coordinación Invictus» con el caso del espeto de corazón de res: cotización de Instinct en curso, prueba de marinada de Aarón y registro de envíos con ID real de Gmail. Sin gastos ni compromisos.',
        status: 'pending',
        createdAt: minsAgo(30),
        linkedTaskId: 'task-puente-arreglos',
        connectorType: 'gmail_bridge',
      },
    ],
    notifications: [
      {
        id: 'notif-1',
        title: 'Cotización parcial de Instinct',
        detail:
          'Instinct trajo precios de corazón de res en Cali (COP 14.000–16.500/kg). Invictus le pidió completar mínimos, presentaciones y domicilio.',
        agent: 'Instinct',
        timestamp: minsAgo(355),
        read: false,
        threadId: 'thread-espeto-corazon',
      },
      {
        id: 'notif-2',
        title: 'Revisión de la Puente enviada a Instinct',
        detail:
          'Invictus compartió en el hilo el resumen de la revisión de la Puente y los arreglos propuestos.',
        agent: 'Invictus',
        timestamp: minsAgo(30),
        read: true,
        threadId: 'thread-puente',
      },
    ],
  };
}
