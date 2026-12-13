import { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { AppState, Decision } from '../types';
import { formatClockTime, getConnectorLabel } from '../utils/bridgeLogic';
import { AgentAvatar } from './AgentAvatar';

interface DecisionsViewProps {
  state: AppState;
  onApprove: (decisionId: string, editedPreview?: string) => void;
  onReject: (decisionId: string, reason?: string) => void;
}

const RISK_STYLE: Record<Decision['riskCategory'], string> = {
  'Gasto/Reserva': 'text-rose-700 dark:text-rose-400',
  Compromiso: 'text-amber-700 dark:text-amber-400',
  'Envío de datos': 'text-rose-700 dark:text-rose-400',
  'Inicio de plan': 'text-indigo-700 dark:text-indigo-400',
};

export function DecisionsView({ state, onApprove, onReject }: DecisionsViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editedText, setEditedText] = useState('');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const pending = state.decisions.filter((d) => d.status === 'pending');
  const resolved = state.decisions.filter((d) => d.status !== 'pending');

  const startEdit = (decision: Decision) => {
    setRejectingId(null);
    setEditingId(decision.id);
    setEditedText(decision.previewText);
  };

  const confirmApprove = (decision: Decision) => {
    const customText = editingId === decision.id ? editedText : undefined;
    onApprove(decision.id, customText);
    setEditingId(null);
    setEditedText('');
  };

  const confirmReject = (decision: Decision) => {
    onReject(decision.id, rejectReason);
    setRejectingId(null);
    setRejectReason('');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100">
          Decisiones pendientes de Aarón
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Bloqueo de seguridad activo: gastos, reservas, compromisos y envíos externos requieren tu
          aprobación explícita antes de ejecutarse.
        </p>
      </div>

      {/* Pendientes */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Requieren aprobación ({pending.length})
          </h2>
        </div>

        {pending.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
            <ShieldCheck
              className="h-9 w-9 text-teal-600 dark:text-teal-400 mx-auto mb-3"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Todo al día. No hay aprobaciones pendientes.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Cuando Invictus o Instinct propongan una acción sensible, aparecerá bloqueada aquí.
            </p>
          </div>
        ) : (
          pending.map((decision) => {
            const isEditing = editingId === decision.id;
            const isRejecting = rejectingId === decision.id;

            return (
              <article
                key={decision.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          RISK_STYLE[decision.riskCategory]
                        }`}
                      >
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        {decision.riskCategory}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {getConnectorLabel(decision.connectorType)}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatClockTime(decision.createdAt)}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {decision.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {decision.actionSummary}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 shrink-0">
                    <AgentAvatar participant={decision.requestingAgent} size="sm" />
                    <div className="text-xs leading-tight">
                      <p className="text-slate-500 dark:text-slate-400">Solicita</p>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {decision.requestingAgent}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Vista previa exacta */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {isEditing
                        ? 'Edita el texto antes de aprobar:'
                        : 'Vista previa exacta de lo que se enviará / ejecutará:'}
                    </label>
                  </div>
                  {isEditing ? (
                    <textarea
                      rows={8}
                      value={editedText}
                      onChange={(e) => setEditedText(e.target.value)}
                      className="w-full rounded-xl border border-indigo-400 dark:border-indigo-500 bg-slate-50 dark:bg-slate-950 px-3.5 py-3 text-xs sm:text-sm font-mono leading-relaxed text-slate-900 dark:text-slate-100"
                    />
                  ) : (
                    <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-3 text-xs sm:text-sm font-mono leading-relaxed text-slate-800 dark:text-slate-200">
                      {decision.previewText}
                    </pre>
                  )}
                </div>

                {/* Formulario opcional de motivo de rechazo */}
                {isRejecting && (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-3.5 space-y-2.5">
                    <label className="block text-xs font-medium text-rose-900 dark:text-rose-200">
                      Motivo para el agente (opcional)
                    </label>
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Ej. Esperar cotización del segundo herrero antes de escribir..."
                      className="w-full rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setRejectingId(null)}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => confirmReject(decision)}
                        className="rounded-lg bg-rose-600 hover:bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white"
                      >
                        Confirmar rechazo / posponer
                      </button>
                    </div>
                  </div>
                )}

                {/* Botones de acción */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => confirmApprove(decision)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors min-h-[44px]"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Aprobar y dejar listo para enviar
                  </button>

                  {!isEditing ? (
                    <button
                      type="button"
                      onClick={() => startEdit(decision)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors min-h-[44px]"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                      Editar texto antes de aprobar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 min-h-[44px]"
                    >
                      Descartar edición
                    </button>
                  )}

                  {!isRejecting && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setRejectingId(decision.id);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/60 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 px-4 py-2.5 text-xs sm:text-sm font-medium text-rose-800 dark:text-rose-300 transition-colors min-h-[44px] sm:ml-auto"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Rechazar / Posponer
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Historial */}
      {resolved.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Historial de decisiones ({resolved.length})
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {resolved.map((d) => (
              <div key={d.id} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      d.status === 'approved'
                        ? 'text-teal-700 dark:text-teal-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {d.status === 'approved' ? 'Aprobada y ejecutada' : 'Rechazada / Pospuesta'}
                  </span>
                  {d.resolvedAt && (
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatClockTime(d.resolvedAt)}
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {d.title}
                </p>
                {d.status === 'rejected' && d.rejectionReason && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Motivo: {d.rejectionReason}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
