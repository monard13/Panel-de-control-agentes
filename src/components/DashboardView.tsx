import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Hourglass,
  KanbanSquare,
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
} from '../utils/bridgeLogic';

interface DashboardViewProps {
  state: AppState;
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

  const kpis = useMemo(() => {
    const inProgress = state.tasks.filter((t) => t.status === 'in_progress').length;
    const waiting = state.tasks.filter((t) => t.status === 'waiting_aaron').length;
    const done = state.tasks.filter((t) => t.status === 'done').length;
    const pendingDecisions = state.decisions.filter((d) => d.status === 'pending').length;
    const registered = state.messages.filter((m) => m.gmailMessageId).length;
    const awaiting = state.messages.filter((m) => m.bridgeStatus === 'awaiting_reply').length;
    const total = state.tasks.length;
    const progress = total > 0 ? Math.round((done / total) * 100) : 0;
    return { inProgress, waiting, done, pendingDecisions, registered, awaiting, total, progress };
  }, [state]);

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

  const kpiCards = [
    {
      label: 'Tareas en curso',
      value: kpis.inProgress,
      detail: `${kpis.done} de ${kpis.total} completadas`,
      icon: KanbanSquare,
      tile: 'from-indigo-500 to-violet-600 shadow-indigo-500/30',
      anim: 'animate-fade-up-1',
    },
    {
      label: 'Esperando a Aarón',
      value: kpis.waiting,
      detail: 'tareas que necesitan tu paso',
      icon: Hourglass,
      tile: 'from-amber-500 to-orange-500 shadow-amber-500/30',
      anim: 'animate-fade-up-2',
    },
    {
      label: 'Decisiones pendientes',
      value: kpis.pendingDecisions,
      detail: 'aprobaciones por resolver',
      icon: ShieldAlert,
      tile: 'from-rose-500 to-pink-600 shadow-rose-500/30',
      anim: 'animate-fade-up-3',
    },
    {
      label: 'Mensajes registrados',
      value: kpis.registered,
      detail: `${kpis.awaiting} esperando respuesta`,
      icon: MailCheck,
      tile: 'from-teal-500 to-emerald-600 shadow-teal-500/30',
      anim: 'animate-fade-up-4',
    },
  ];

  return (
    <div className="space-y-6 max-w-5xl animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100">
            Resúmenes y estado del puente
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Vista ejecutiva del flujo Aarón ↔ Invictus ↔ Instinct y control del puente Gmail.
          </p>
        </div>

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

      {/* Indicadores clave */}
      <section aria-label="Indicadores clave" className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className={`card-surface card-hover animate-fade-up ${card.anim} rounded-3xl p-4 sm:p-5`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {card.label}
                  </p>
                  <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-slate-50">
                    {card.value}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{card.detail}</p>
                </div>
                <span
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg ${card.tile}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
            </article>
          );
        })}
      </section>

      {/* Progreso general de tareas */}
      <section className="card-surface rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Progreso de tareas
          </h2>
          <span className="text-sm font-bold tabular-nums text-indigo-600 dark:text-indigo-300">
            {kpis.progress}%
          </span>
        </div>
        <div
          className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          role="progressbar"
          aria-valuenow={kpis.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Porcentaje de tareas completadas"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-teal-400 transition-all duration-700"
            style={{ width: `${kpis.progress}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {kpis.done} completadas · {kpis.inProgress} en curso · {kpis.waiting} esperando a Aarón
        </p>
      </section>

      {/* Panel del puente Gmail */}
      <section className="card-surface rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-400">
              <MailCheck className="h-4 w-4" aria-hidden="true" />
              Conector activo · {getConnectorLabel(state.bridge.connectorType)}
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
            Invictus revisó Gmail ahora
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
              Frecuencia de vigilancia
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

      {/* Resumen ejecutivo automático */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Hecho hoy */}
        <article className="card-surface rounded-3xl p-4 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Hecho hoy
            </h3>
            <span className="font-mono tabular-nums text-lg font-semibold text-teal-700 dark:text-teal-400">
              {summary.doneToday.length}
            </span>
          </div>
          {summary.doneToday.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aún no se han marcado tareas como «Hecho» hoy.
            </p>
          ) : (
            <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
              {summary.doneToday.map((t) => (
                <li key={t.id} className="leading-snug">
                  · {t.title}
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* Bloqueado esperando a Instinct */}
        <article className="card-surface rounded-3xl p-4 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Esperando a Instinct
            </h3>
            <span className="font-mono tabular-nums text-lg font-semibold text-amber-700 dark:text-amber-400">
              {summary.blockedInstinct.length + summary.awaitingMessages.length}
            </span>
          </div>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            {summary.blockedInstinct.map((t) => (
              <li key={t.id} className="leading-snug">
                · {t.title}
              </li>
            ))}
            {summary.draftMessages.length > 0 && (
              <li className="text-amber-700 dark:text-amber-400 font-medium">
                {summary.draftMessages.length} borrador(es) por enviar a Gmail
              </li>
            )}
            {summary.blockedInstinct.length === 0 && summary.draftMessages.length === 0 && (
              <li className="text-slate-500 dark:text-slate-400">
                Sin pendientes bloqueados con Instinct.
              </li>
            )}
          </ul>
        </article>

        {/* Requiere atención urgente de Aarón */}
        <article className="card-surface rounded-3xl p-4 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Atención urgente de Aarón
            </h3>
            <span className="font-mono tabular-nums text-lg font-semibold text-rose-700 dark:text-rose-400">
              {summary.urgentAaron.length + summary.pendingDecisions.length}
            </span>
          </div>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            {summary.pendingDecisions.map((d) => (
              <li key={d.id} className="leading-snug font-medium text-rose-800 dark:text-rose-300">
                · Decisión: {d.title}
              </li>
            ))}
            {summary.urgentAaron.map((t) => (
              <li key={t.id} className="leading-snug">
                · Tarea: {t.title}
              </li>
            ))}
            {summary.urgentAaron.length === 0 && summary.pendingDecisions.length === 0 && (
              <li className="text-slate-500 dark:text-slate-400">
                No hay bloqueos urgentes para Aarón.
              </li>
            )}
          </ul>
        </article>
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

      {/* Matriz de roles por defecto */}
      <section className="card-surface rounded-3xl p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          División de roles por defecto
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-600 dark:text-slate-400">
          <div>
            <p className="font-semibold text-teal-700 dark:text-teal-400 mb-1">Invictus</p>
            <p>
              Monitoreo de precios, verificaciones en vivo, análisis de documentos, cotizaciones y
              comparaciones numéricas.
            </p>
          </div>
          <div>
            <p className="font-semibold text-amber-700 dark:text-amber-400 mb-1">Instinct</p>
            <p>
              Gestión de agenda, planes familiares, seguimiento por WhatsApp/Gmail y sincronización
              con Instinct de Carolina.
            </p>
          </div>
          <div>
            <p className="font-semibold text-indigo-700 dark:text-indigo-400 mb-1">Aarón</p>
            <p>
              Aprobaciones finales, pagos, reservas, compromisos externos y decisiones estratégicas.
            </p>
          </div>
        </div>
      </section>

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
