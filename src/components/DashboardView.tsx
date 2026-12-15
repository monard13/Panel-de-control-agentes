import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CircleDot,
  ListTodo,
  Copy,
  Download,
  MailCheck,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Upload,
  Webhook,
  X,
} from 'lucide-react';
import { AppState, RiskCategory } from '../types';
import {
  buildExecutiveSummary,
  buildExportText,
  formatMinutesAgo,
  getConnectorLabel,
  getTaskStatusLabel,
} from '../utils/bridgeLogic';

interface DashboardViewProps {
  state: AppState;
  onOpenTasks: () => void;
  onOpenThread: (threadId: string) => void;
  onOpenDecisions: () => void;
  onRecordBridgeCheck: () => void;
  onSimulateWebhook: (input: {
    threadId: string;
    content: string;
    requiresApproval: boolean;
    riskCategory?: RiskCategory;
  }) => void;
  onResetSeedData: () => void;
  onImportJsonState: (rawJson: string) => Promise<boolean>;
  onShowToast: (msg: string) => void;
}

export function DashboardView({
  state,
  onOpenTasks,
  onOpenThread,
  onOpenDecisions,
  onRecordBridgeCheck,
  onSimulateWebhook,
  onResetSeedData,
  onImportJsonState,
  onShowToast,
}: DashboardViewProps) {
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState<'text' | 'json'>('text');
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const [webhookThreadId, setWebhookThreadId] = useState(state.activeThreadId);
  const [webhookMessage, setWebhookMessage] = useState('');
  const [webhookRequiresApproval, setWebhookRequiresApproval] = useState(false);
  const [webhookRiskCategory, setWebhookRiskCategory] = useState<RiskCategory>('Compromiso');

  const handleSimulateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookMessage.trim()) return;
    onSimulateWebhook({
      threadId: webhookThreadId || state.activeThreadId,
      content: webhookMessage,
      requiresApproval: webhookRequiresApproval,
      riskCategory: webhookRiskCategory,
    });
    setWebhookMessage('');
    setWebhookRequiresApproval(false);
  };

  const summary = useMemo(() => buildExecutiveSummary(state), [state]);

  const openTasks = useMemo(
    () => state.tasks.filter((task) => task.status !== 'done').sort((a, b) =>
      (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || a.title.localeCompare(b.title)
    ),
    [state.tasks]
  );
  const owners = [...new Set(openTasks.map((task) => task.assignee))];
  const [selectedOwner, setSelectedOwner] = useState('');
  const visibleTasks = openTasks.filter((task) => !selectedOwner || task.assignee === selectedOwner);
  const waiting = openTasks.filter((task) => task.status === 'waiting_aaron');
  const threadLabels = new Map(state.threads.map((thread) => [thread.id, thread.title]));

  const [showAllTasks, setShowAllTasks] = useState(false);
  const pendingByTask = new Map(summary.pendingDecisions.filter((d) => d.linkedTaskId).map((d) => [d.linkedTaskId, d]));
  const evidenceByTask = useMemo(() => {
    const latest = new Map<string, AppState['messages'][number]>();
    for (const message of state.messages) {
      if (!message.linkedTaskId || message.isSecurityNotice ||
          message.bridgeStatus === 'draft' || message.bridgeStatus === 'ready_to_send') continue;
      const previous = latest.get(message.linkedTaskId);
      if (!previous || Date.parse(message.timestamp) >= Date.parse(previous.timestamp)) {
        latest.set(message.linkedTaskId, message);
      }
    }
    return latest;
  }, [state.messages]);

  const exportContent = useMemo(() => {
    if (exportFormat === 'json') {
      return JSON.stringify(state, null, 2);
    }
    return buildExportText(state);
  }, [exportFormat, state]);

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      setImportText(text);
      setImportError(null);
    } catch {
      setImportError('No se pudo leer el archivo elegido.');
    }
  };

  const handleImportSubmit = async () => {
    if (!importText.trim()) {
      setImportError('Elige un archivo JSON o pega el contenido del estado.');
      return;
    }
    const ok = await onImportJsonState(importText);
    if (ok) {
      setShowImportModal(false);
      setImportText('');
      setImportError(null);
    } else {
      setImportError('JSON inválido: no se pudo importar el estado.');
    }
  };

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportContent);
      setCopied(true);
      onShowToast('Resumen copiado al portapapeles');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onShowToast('No se pudo copiar automáticamente; selecciona el texto');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-up">
      <header className="puente-hero relative isolate overflow-hidden rounded-[1.75rem] p-6 text-white sm:p-9">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-teal-200">
          <CircleDot className="h-4 w-4" aria-hidden="true" /> Puente · Seguimiento
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">Panel de operaciones</h1>
        <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-200 sm:text-base">
          Revisa lo que necesita tu decisión y sigue el trabajo de cada responsable.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[0.92fr_1.08fr]">
        <section className="card-surface rounded-3xl p-5 sm:p-6" aria-labelledby="decision-inbox">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-amber-100 p-2.5 text-amber-800 dark:bg-amber-900/45 dark:text-amber-200">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 id="decision-inbox" className="text-lg font-bold">Necesita tu decisión</h2>
          </div>
          {summary.pendingDecisions.length + waiting.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">No hay decisiones ni tareas esperando tu respuesta.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
              {summary.pendingDecisions.map((decision) => (
                <li key={decision.id} className="py-3 first:pt-0">
                  <p className="break-words text-sm font-semibold">{decision.title}</p>
                  <p className="mt-1 break-words text-xs text-slate-600 dark:text-slate-300">
                    {decision.requestingAgent} · {decision.riskCategory}
                  </p>
                </li>
              ))}
              {waiting.filter((task) => !summary.pendingDecisions.some((decision) => decision.linkedTaskId === task.id)).map((task) => (
                <li key={task.id} className="py-3 first:pt-0">
                  <p className="break-words text-sm font-semibold">{task.title}</p>
                  <p className="mt-1 text-xs text-amber-800 dark:text-amber-200">Tarea en espera · {task.assignee}</p>
                  <button type="button" onClick={onOpenTasks} className="mt-1 min-h-11 text-sm font-semibold underline">Abrir tareas</button>
                </li>
              ))}
            </ul>
          )}
          {summary.pendingDecisions.length > 0 && <button type="button" onClick={onOpenDecisions} className="mt-4 inline-flex min-h-11 items-center gap-1 rounded-xl bg-indigo-700 px-3 text-sm font-semibold text-white hover:bg-indigo-800">
            Abrir decisiones <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </button>}
        </section>

        <section className="card-surface min-w-0 rounded-3xl p-5 sm:p-6" aria-labelledby="owner-tasks">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-teal-100 p-2.5 text-teal-800 dark:bg-teal-900/45 dark:text-teal-200">
                <ListTodo className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 id="owner-tasks" className="text-lg font-bold">Tareas por responsable</h2>
            </div>
            <select aria-label="Filtrar por responsable" value={selectedOwner} onChange={(event) => setSelectedOwner(event.target.value)}
              className="min-h-11 max-w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
              <option value="">Todo el equipo</option>
              {[...new Set([...owners, ...(selectedOwner ? [selectedOwner] : [])])].map((owner) => <option key={owner}>{owner}</option>)}
            </select>
          </div>
          <ul className="mt-4 space-y-2">
            {(showAllTasks ? visibleTasks : visibleTasks.slice(0, 5)).map((task) => {
              const evidence = evidenceByTask.get(task.id);
              const decision = pendingByTask.get(task.id);
              const next = decision ? `Resolver: ${decision.title}` :
                task.status === 'waiting_aaron' ? 'Responder o desbloquear la tarea' :
                task.status === 'proposed' ? 'Revisar la propuesta con el responsable' :
                'Revisar el avance con el responsable';
              return (
              <li key={task.id} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 basis-48 break-words text-sm font-semibold">{task.title}</p>
                  <span className="rounded-full bg-indigo-100 px-2 py-1 text-xs font-medium text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200">{getTaskStatusLabel(task.status)}</span>
                </div>
                <p className="mt-1 break-words text-xs text-slate-600 dark:text-slate-300">
                  {[task.assignee, threadLabels.get(task.threadId), task.dueDate || 'Sin fecha'].filter(Boolean).join(' · ')}
                </p>
                <p className="mt-2 break-words text-sm"><strong>Siguiente paso sugerido:</strong> {next}</p>
                {task.notes.trim() && <p className="mt-1 line-clamp-2 whitespace-pre-line break-words text-xs text-slate-600 dark:text-slate-300"><strong>Nota:</strong> {task.notes}</p>}
                <p className="mt-2 break-words text-xs text-slate-600 dark:text-slate-300">
                  <strong>Último registro vinculado:</strong>{' '}
                  {evidence ? `${evidence.author} · ${formatMinutesAgo(evidence.timestamp)} · ${evidence.gmailMessageId ? 'referencia Gmail registrada; entregable no verificado desde Puente' : 'sin referencia Gmail'}` : 'Sin evidencia vinculada'}
                </p>
                <div className="mt-1 flex flex-wrap gap-x-3">
                  {threadLabels.has(task.threadId) && <button type="button" onClick={() => onOpenThread(task.threadId)} className="min-h-11 text-xs font-semibold underline">Abrir hilo de origen</button>}
                  {decision && <button type="button" onClick={onOpenDecisions} className="min-h-11 text-xs font-semibold underline">Ver decisiones</button>}
                </div>
              </li>
            ); })}
          </ul>
          {visibleTasks.length > 5 && <button type="button" onClick={() => setShowAllTasks((v) => !v)} className="mt-1 min-h-11 text-sm font-semibold underline">{showAllTasks ? 'Mostrar solo 5 tareas' : `Mostrar las ${visibleTasks.length} tareas abiertas`}</button>}
          {visibleTasks.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-300">No hay tareas abiertas en esta vista.</p>}
          <button type="button" onClick={onOpenTasks} className="mt-4 inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-indigo-800 hover:bg-indigo-50 dark:text-indigo-200 dark:hover:bg-indigo-950">
            Ver tablero de tareas <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </section>
      </div>

      <details className="card-surface rounded-3xl p-5 sm:p-6">
        <summary className="cursor-pointer text-sm font-bold">Roles del equipo</summary>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Sahara', 'Coordina', 'Ordena prioridades, reparte el trabajo y reúne avances, bloqueos y decisiones.'],
            ['Invictus', 'Ejecuta y verifica', 'Contrasta cifras y fuentes, y ejecuta las tareas operativas ya autorizadas.'],
            ['Instinct', 'Investiga y apoya', 'Prepara comparativas y borradores, y hace seguimiento de los pendientes.'],
            ['Monard', 'Decide y aprueba', 'Define prioridades y aprueba gastos, compromisos y decisiones importantes.'],
          ].map(([name, role, description]) => (
            <div key={name} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
              <h3 className="font-bold">{name}</h3>
              <p className="mt-1 text-xs font-semibold text-violet-700 dark:text-violet-300">{role}</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>
            </div>
          ))}
        </div>
      </details>

      <details className="card-surface rounded-3xl p-5 sm:p-6">
        <summary className="cursor-pointer text-sm font-bold">Administración e integración</summary>
        <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-bold">Copias y restauración</h3>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="btn-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold text-white min-h-[42px] whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Exportar estado (JSON / Texto)
          </button>
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors min-h-[42px] whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Importar JSON
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors min-h-[42px] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reiniciar datos
          </button>
        </div>
      </div>

      {/* Panel del puente Gmail */}
      <section className="card-surface rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-400">
              <MailCheck className="h-4 w-4" aria-hidden="true" />
              Conector configurado · {getConnectorLabel(state.bridge.connectorType)}
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
              Hilo configurado: «{state.bridge.gmailSubject}»
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Instinct no tiene API directa. Los mensajes se preparan en borrador, salen hacia
              este asunto de Gmail y se importan de vuelta de forma manual o vía Invictus.
            </p>
          </div>

          <button
            type="button"
            onClick={onRecordBridgeCheck}
            className="inline-flex items-center gap-2 rounded-xl border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-950/70 px-4 py-2.5 text-xs sm:text-sm font-semibold text-teal-900 dark:text-teal-200 transition-colors min-h-[44px] whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Registrar revisión manual
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-0.5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Asunto dedicado
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono">
              {state.bridge.gmailSubject}
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Intervalo configurado (no confirma revisión)
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              Cada ~{state.bridge.checkIntervalMinutes} min
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Última revisión registrada
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatMinutesAgo(state.bridge.lastCheckedAt)}
            </p>
          </div>
        </div>
      </section>

      {/* Simulador de Webhook de Gmail */}
      <section className="card-surface rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
            <Webhook className="h-4 w-4" aria-hidden="true" />
            Pruebas del puente · /api/gmail-webhook
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Simulador de Webhook de Gmail
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Simula un correo entrante de <strong>Instinct</strong> desde el hilo «
            {state.bridge.gmailSubject}». El mensaje se registra en la conversación y, si requiere
            aprobación, crea automáticamente un ítem en <strong>Decisiones</strong>.
          </p>
        </div>

        <form onSubmit={handleSimulateSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Hilo destino
              </span>
              <select
                value={webhookThreadId}
                onChange={(e) => setWebhookThreadId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              >
                {state.threads.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.shortTitle}
                  </option>
                ))}
              </select>
            </label>

            {webhookRequiresApproval && (
              <label className="block">
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Categoría de riesgo
                </span>
                <select
                  value={webhookRiskCategory}
                  onChange={(e) => setWebhookRiskCategory(e.target.value as RiskCategory)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="Gasto/Reserva">Gasto/Reserva</option>
                  <option value="Compromiso">Compromiso</option>
                  <option value="Envío de datos">Envío de datos</option>
                  <option value="Inicio de plan">Inicio de plan</option>
                </select>
              </label>
            )}
          </div>

          <label className="block">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Mensaje entrante simulado de Instinct
            </span>
            <textarea
              required
              rows={3}
              value={webhookMessage}
              onChange={(e) => setWebhookMessage(e.target.value)}
              placeholder="Ej. Carolina confirma disponibilidad el 22 de dic en la tarde. ¿Confirmamos almuerzo familiar?"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none min-h-[38px]">
              <input
                type="checkbox"
                checked={webhookRequiresApproval}
                onChange={(e) => setWebhookRequiresApproval(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Requiere aprobación de Aarón
            </label>

            <button
              type="submit"
              disabled={!webhookMessage.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 disabled:hover:bg-amber-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors min-h-[44px] whitespace-nowrap shrink-0"
            >
              <Webhook className="h-4 w-4" aria-hidden="true" />
              Simular correo entrante
            </button>
          </div>
        </form>
      </section>

        </div>
      </details>

      {/* Modal: Importar estado JSON */}
      {showImportModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <h2
                id="import-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Importar estado (JSON)
              </h2>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Cerrar"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              El estado importado reemplaza el estado actual de la Puente. Si la base
              compartida está activa, el estado importado se sincroniza a la base.
              Exporta el estado actual antes si quieres conservar una copia.
            </p>
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Archivo JSON
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => void handleImportFile(e.target.files?.[0])}
                  className="mt-1 block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-700"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                O pega el JSON aquí
                <textarea
                  value={importText}
                  onChange={(e) => {
                    setImportText(e.target.value);
                    setImportError(null);
                  }}
                  rows={6}
                  placeholder='{"threads": [...], "messages": [...], "tasks": [...]}'
                  className="mt-1 block w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-100"
                />
              </label>
              {importError && (
                <p className="text-xs text-red-600 dark:text-red-400">{importError}</p>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[42px]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleImportSubmit()}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs sm:text-sm font-semibold text-white min-h-[42px]"
              >
                Importar y reemplazar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Exportar estado */}
      {showExportModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-modal-title"
        >
          <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3
                id="export-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Exportar estado del puente
              </h3>
              <button
                type="button"
                aria-label="Cerrar ventana"
                onClick={() => setShowExportModal(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => setExportFormat('text')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    exportFormat === 'text'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Texto resumen
                </button>
                <button
                  type="button"
                  onClick={() => setExportFormat('json')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    exportFormat === 'json'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  JSON completo
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopyExport}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white min-h-[38px]"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copiado' : 'Copiar todo'}
              </button>
            </div>

            <pre className="flex-1 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
              {exportContent}
            </pre>
          </div>
        </div>
      )}

      {/* Modal: Confirmar reinicio de datos */}
      {confirmReset && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3
              id="reset-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              ¿Reiniciar datos iniciales?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Se restaurará el proyecto precargado «Viaje a Cali (21–23 Dic 2026) y Proyecto Espeto
              Caleño» y se descartarán los cambios guardados en este navegador.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 min-h-[44px]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetSeedData();
                  setConfirmReset(false);
                }}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-sm font-semibold text-white min-h-[44px]"
              >
                Restaurar datos
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
