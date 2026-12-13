import { useMemo, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  Mail,
  Plus,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AppState, Message, Participant } from '../types';
import {
  formatClockTime,
  formatMessageForGmail,
  formatMinutesAgo,
  getBridgeStatusLabel,
  getConnectorLabel,
} from '../utils/bridgeLogic';
import { AgentAvatar } from './AgentAvatar';

type ComposeMode = 'aaron' | 'invictus_sim' | 'instinct_paste';

interface ConversationViewProps {
  state: AppState;
  onSelectThread: (threadId: string) => void;
  onCreateThread: (title: string, context: string) => void;
  onSendMessage: (input: {
    threadId: string;
    author: Participant;
    recipient: Participant | 'Todos';
    content: string;
    connectorType: 'gmail_bridge' | 'manual_paste' | 'future_api';
    gmailMessageId?: string;
  }) => void;
  onMarkSentGmail: (messageId: string, gmailMessageId: string) => void;
  onShowToast: (msg: string) => void;
}

const COMPOSE_MODES: { id: ComposeMode; label: string; shortLabel: string; author: Participant }[] = [
  { id: 'aaron', label: 'Escribir como Aarón', shortLabel: 'Aarón', author: 'Aarón' },
  {
    id: 'invictus_sim',
    label: 'Simular respuesta de Invictus',
    shortLabel: 'Invictus',
    author: 'Invictus',
  },
  {
    id: 'instinct_paste',
    label: 'Pegar respuesta de Instinct',
    shortLabel: 'Instinct',
    author: 'Instinct',
  },
];

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Usar respaldo
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function ConversationView({
  state,
  onSelectThread,
  onCreateThread,
  onSendMessage,
  onMarkSentGmail,
  onShowToast,
}: ConversationViewProps) {
  const [composeMode, setComposeMode] = useState<ComposeMode>('aaron');
  const [recipient, setRecipient] = useState<Participant | 'Todos'>('Instinct');
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showNewThread, setShowNewThread] = useState(false);
  const [newThreadTitle, setNewThreadTitle] = useState('');
  const [newThreadContext, setNewThreadContext] = useState('');
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteOrigin, setPasteOrigin] = useState<'Gmail' | 'WhatsApp'>('Gmail');
  const [pasteGmailId, setPasteGmailId] = useState('');
  const [sendTarget, setSendTarget] = useState<Message | null>(null);
  const [sendGmailId, setSendGmailId] = useState('');

  const activeThread = useMemo(
    () => state.threads.find((t) => t.id === state.activeThreadId) ?? state.threads[0],
    [state.threads, state.activeThreadId]
  );

  const threadMessages = useMemo(
    () => state.messages.filter((m) => m.threadId === activeThread?.id),
    [state.messages, activeThread?.id]
  );

  const activeModeMeta = COMPOSE_MODES.find((m) => m.id === composeMode) ?? COMPOSE_MODES[0];

  const handleCopyForGmail = async (message: Message) => {
    const formatted = formatMessageForGmail(activeThread, message, state.bridge.gmailSubject);
    await copyTextSafe(formatted);
    setCopiedId(message.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === message.id ? null : prev)), 2000);
    // Copiar no es enviar: el estado solo cambia al registrar el ID real de Gmail.
    onShowToast('Texto copiado. Cuando lo envíes en Gmail, registra aquí su ID');
  };

  const handleConfirmSent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sendTarget) return;
    const gmailId = sendGmailId.trim();
    if (!gmailId) {
      onShowToast('Pega el ID real del mensaje de Gmail para registrar el envío');
      return;
    }
    if (state.messages.some((m) => m.id !== sendTarget.id && m.gmailMessageId === gmailId)) {
      onShowToast('Ese ID de Gmail ya está registrado en otro mensaje');
      return;
    }
    onMarkSentGmail(sendTarget.id, gmailId);
    setSendTarget(null);
    setSendGmailId('');
  };

  const handleSubmitDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !draft.trim()) return;
    const isPaste = composeMode === 'instinct_paste';
    const resolvedRecipient: Participant | 'Todos' = isPaste
      ? 'Invictus'
      : recipient;

    onSendMessage({
      threadId: activeThread.id,
      author: activeModeMeta.author,
      recipient: resolvedRecipient,
      content: draft,
      connectorType: isPaste ? 'manual_paste' : 'gmail_bridge',
    });
    setDraft('');
  };

  const handleImportPaste = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !pasteText.trim()) return;
    const gmailId = pasteGmailId.trim() || undefined;
    if (gmailId && state.messages.some((m) => m.gmailMessageId === gmailId)) {
      onShowToast('Esa respuesta ya estaba importada (mismo ID de Gmail)');
      return;
    }
    onSendMessage({
      threadId: activeThread.id,
      author: 'Instinct',
      recipient: 'Invictus',
      content: `[Importado de ${pasteOrigin}]\n${pasteText.trim()}`,
      connectorType: 'manual_paste',
      gmailMessageId: gmailId,
    });
    setPasteText('');
    setPasteGmailId('');
    setShowPasteModal(false);
  };

  const handleCreateThread = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newThreadTitle.trim()) return;
    onCreateThread(newThreadTitle, newThreadContext);
    setNewThreadTitle('');
    setNewThreadContext('');
    setShowNewThread(false);
  };

  const getBubbleStyle = (author: Participant, isSecurity?: boolean) => {
    if (isSecurity) {
      return 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-800/60';
    }
    switch (author) {
      case 'Aarón':
        return 'bg-indigo-50/75 dark:bg-indigo-950/35 border-indigo-200/80 dark:border-indigo-800/60';
      case 'Invictus':
        return 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800';
      case 'Instinct':
        return 'bg-amber-50/55 dark:bg-amber-950/25 border-amber-200/70 dark:border-amber-900/60';
    }
  };

  const getStatusTextClass = (status: Message['bridgeStatus']) => {
    switch (status) {
      case 'draft':
      case 'ready_to_send':
        return 'text-amber-700 dark:text-amber-400';
      case 'sent_gmail':
      case 'awaiting_reply':
        return 'text-indigo-700 dark:text-indigo-300';
      case 'replied':
        return 'text-teal-700 dark:text-teal-300';
      default:
        return 'text-slate-500 dark:text-slate-400';
    }
  };

  const lastCheckText = formatMinutesAgo(state.bridge.lastCheckedAt);

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-[270px_1fr] gap-4 lg:gap-6 lg:h-[calc(100vh-3rem)] min-h-0">
      {/* Selector de hilos */}
      <aside className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 uppercase">
            Hilos temáticos
          </h2>
          <button
            type="button"
            onClick={() => setShowNewThread(true)}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Nuevo hilo
          </button>
        </div>

        <div className="flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0">
          {state.threads.map((thread) => {
            const isActive = thread.id === activeThread?.id;
            const count = state.messages.filter((m) => m.threadId === thread.id).length;
            const drafts = state.messages.filter(
              (m) => m.threadId === thread.id && m.bridgeStatus === 'draft'
            ).length;

            return (
              <button
                key={thread.id}
                type="button"
                onClick={() => onSelectThread(thread.id)}
                className={`text-left rounded-xl border px-3.5 py-2.5 transition-colors shrink-0 lg:shrink min-w-[200px] lg:min-w-0 ${
                  isActive
                    ? 'bg-white dark:bg-slate-900 border-indigo-500/60 dark:border-indigo-400/60 shadow-xs'
                    : 'bg-white/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {thread.shortTitle}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {count}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                  {drafts > 0
                    ? `${drafts} borrador listo para Gmail`
                    : getConnectorLabel(thread.connectorType)}
                </p>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowPasteModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/70 transition-colors min-h-[44px]"
        >
          <ClipboardPaste className="h-4 w-4 shrink-0" aria-hidden="true" />
          Importar respuesta de Instinct
        </button>
      </aside>

      {/* Área de conversación */}
      <section className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden min-h-[520px] lg:min-h-0 lg:h-full">
        {/* Cabecera del hilo */}
        <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {activeThread?.title}
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
                {activeThread?.context}
              </p>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
              Última revisión Invictus: {lastCheckText}
            </div>
          </div>
        </div>

        {/* Lista de mensajes */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 space-y-4 bg-[#F9FAFB] dark:bg-[#0E1420]">
          {threadMessages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Mail className="h-8 w-8 text-slate-400 mb-3" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Aún no hay mensajes en este hilo
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                Redacta el primer borrador abajo o importa una respuesta de Instinct desde Gmail o
                WhatsApp.
              </p>
            </div>
          ) : (
            threadMessages.map((msg) => {
              const isAaron = msg.author === 'Aarón';
              const showGmailAction = msg.recipient === 'Instinct' && msg.author !== 'Instinct';

              return (
                <article
                  key={msg.id}
                  className={`flex flex-col ${isAaron ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`w-full max-w-[92%] sm:max-w-[82%] rounded-2xl border px-4 py-3 ${getBubbleStyle(
                      msg.author,
                      msg.isSecurityNotice
                    )}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <AgentAvatar participant={msg.author} size="sm" />
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {msg.author}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          → {msg.recipient}
                        </span>
                        {msg.isSecurityNotice && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            Gobernanza
                          </span>
                        )}
                      </div>
                      <time
                        dateTime={msg.timestamp}
                        className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400"
                      >
                        {formatClockTime(msg.timestamp)}
                      </time>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
                      {msg.content}
                    </p>

                    <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                        <span className={`font-medium ${getStatusTextClass(msg.bridgeStatus)}`}>
                          {getBridgeStatusLabel(msg.bridgeStatus, state.bridge.gmailSubject)}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {getConnectorLabel(msg.connectorType)}
                        </span>
                        {msg.gmailMessageId && (
                          <>
                            <span className="text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-slate-500 dark:text-slate-400 font-mono">
                              ID Gmail: {msg.gmailMessageId}
                            </span>
                          </>
                        )}
                        {(msg.bridgeStatus === 'sent_gmail' ||
                          msg.bridgeStatus === 'awaiting_reply') && (
                          <>
                            <span className="text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              Revisión {lastCheckText.toLowerCase()}
                            </span>
                          </>
                        )}
                      </div>

                      {showGmailAction &&
                        (msg.bridgeStatus === 'draft' || msg.bridgeStatus === 'ready_to_send') && (
                          <button
                            type="button"
                            onClick={() => {
                              setSendTarget(msg);
                              setSendGmailId('');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors whitespace-nowrap shrink-0 min-h-[34px]"
                          >
                            Registrar envío por Gmail
                          </button>
                        )}
                      {showGmailAction && (
                        <button
                          type="button"
                          onClick={() => handleCopyForGmail(msg)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 min-h-[34px]"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                              Copiado para Gmail
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              Copiar texto formateado para Gmail
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Barra de acción rápida / redacción */}
        <form
          onSubmit={handleSubmitDraft}
          className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Modo de redacción"
              className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1"
            >
              {COMPOSE_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setComposeMode(mode.id)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    composeMode === mode.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="hidden sm:inline">{mode.label}</span>
                  <span className="sm:hidden">{mode.shortLabel}</span>
                </button>
              ))}
            </div>

            {composeMode !== 'instinct_paste' && (
              <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                <span>Para:</span>
                <select
                  aria-label="Destinatario del mensaje"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value as Participant | 'Todos')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100"
                >
                  <option value="Instinct">Instinct (Borrador Gmail)</option>
                  <option value="Invictus">Invictus</option>
                  <option value="Aarón">Aarón</option>
                  <option value="Todos">Todos</option>
                </select>
              </label>
            )}
          </div>

          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                composeMode === 'instinct_paste'
                  ? 'Pega aquí la respuesta de Instinct traída de Gmail o WhatsApp...'
                  : recipient === 'Instinct'
                  ? 'Redacta el mensaje para el hilo Gmail «Coordinación Invictus»...'
                  : 'Escribe una nota o instrucción en este hilo...'
              }
              className="flex-1 resize-none rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:hover:bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors min-h-[44px] whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">
                {composeMode === 'instinct_paste' ? 'Importar' : 'Guardar'}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* Modal: Importar respuesta de Instinct */}
      {showPasteModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="paste-modal-title"
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3
                id="paste-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Importar respuesta de Instinct
              </h3>
              <button
                type="button"
                aria-label="Cerrar ventana"
                onClick={() => setShowPasteModal(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Se etiquetará automáticamente como autor <strong>Instinct</strong> con conector{' '}
              <code className="font-mono">manual_paste</code> y se vinculará al hilo{' '}
              <strong>{activeThread?.shortTitle}</strong>.
            </p>
            <form onSubmit={handleImportPaste} className="space-y-3">
              <div className="flex items-center gap-2">
                {(['Gmail', 'WhatsApp'] as const).map((origin) => (
                  <button
                    key={origin}
                    type="button"
                    onClick={() => setPasteOrigin(origin)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      pasteOrigin === origin
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Desde {origin}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={pasteGmailId}
                onChange={(e) => setPasteGmailId(e.target.value)}
                placeholder="ID del mensaje de Gmail (opcional, evita duplicados)"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
              <textarea
                required
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Pega aquí el texto exacto enviado por Instinct..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPasteModal(false)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 min-h-[44px]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-amber-600 hover:bg-amber-700 px-4 py-2 text-sm font-semibold text-white min-h-[44px]"
                >
                  Vincular al hilo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Registrar envío por Gmail */}
      {sendTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="send-modal-title"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3
                id="send-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Registrar envío por Gmail
              </h3>
              <button
                type="button"
                aria-label="Cerrar ventana"
                onClick={() => setSendTarget(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Un mensaje solo cuenta como enviado con el <strong>ID real de Gmail</strong> que lo
              confirma. Pega aquí ese ID y el mensaje quedará «Pendiente de respuesta».
            </p>
            <form onSubmit={handleConfirmSent} className="space-y-3">
              <input
                type="text"
                required
                value={sendGmailId}
                onChange={(e) => setSendGmailId(e.target.value)}
                placeholder="ID del mensaje de Gmail (ej. 1a26b7...)"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSendTarget(null)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 min-h-[44px]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-sm font-semibold text-white min-h-[44px]"
                >
                  Registrar envío
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Nuevo hilo */}
      {showNewThread && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-thread-title"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3
                id="new-thread-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Crear nuevo hilo temático
              </h3>
              <button
                type="button"
                aria-label="Cerrar ventana"
                onClick={() => setShowNewThread(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateThread} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Título del hilo
                </label>
                <input
                  required
                  type="text"
                  value={newThreadTitle}
                  onChange={(e) => setNewThreadTitle(e.target.value)}
                  placeholder="Ej. Proveedores empaques Espeto Caleño"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Contexto breve
                </label>
                <textarea
                  rows={3}
                  value={newThreadContext}
                  onChange={(e) => setNewThreadContext(e.target.value)}
                  placeholder="Objetivo y alcance del hilo..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowNewThread(false)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 min-h-[44px]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-sm font-semibold text-white min-h-[44px]"
                >
                  Crear hilo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
