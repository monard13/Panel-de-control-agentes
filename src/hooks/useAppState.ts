import { useEffect, useRef, useState } from 'react';
import {
  AppState,
  ConnectorType,
  Participant,
  RiskCategory,
  Task,
  TaskPriority,
  TaskStatus,
  ThemeMode,
} from '../types';
import {
  loadStateSync,
  normalizeState,
  storageService,
} from '../services/storageService';
import {
  fetchRemoteState,
  loadAccessCode,
  pushRemoteState,
  saveAccessCode,
} from '../services/remoteStorage';
import { rebaseState, syncModeFromProbe, SyncMode } from '../utils/stateSync';
import {
  addMessageState,
  addTaskState,
  approveDecisionState,
  createId,
  markMessageSentViaGmail,
  recordBridgeCheckState,
  rejectDecisionState,
  simulateGmailWebhookState,
  updateTaskState,
} from '../utils/bridgeLogic';

export function useAppState() {
  const [state, setState] = useState<AppState>(() => loadStateSync());
  const [toast, setToast] = useState<string | null>(null);
  const [syncMode, setSyncMode] = useState<SyncMode>('local');
  const [accessCode, setAccessCode] = useState<string>(() => loadAccessCode());
  const [syncConflicts, setSyncConflicts] = useState<string[]>([]);
  const draftRef = useRef(state);
  draftRef.current = state;
  const baseRef = useRef<AppState | null>(null);
  const conflictBaseRef = useRef<AppState | null>(null);
  const conflictRef = useRef<ReturnType<typeof rebaseState<AppState>> | null>(null);
  const pullOrPush = useRef<((pull: boolean) => Promise<void>) | null>(null);
  const draftKey = 'puente-pending-v1';

  // Keep each open tab's pending edits independent, including on reload.
  useEffect(() => {
    void storageService.saveState(state);
    try {
      if (baseRef.current) {
        sessionStorage.setItem(draftKey, JSON.stringify({ base: conflictBaseRef.current ?? baseRef.current, draft: state }));
      }
    } catch {
      // Browser storage may be unavailable; the in-memory draft remains intact.
    }
  }, [state]);

  const resolveSyncConflict = (choice: 'local' | 'remote') => {
    const conflict = conflictRef.current;
    if (!conflict || !baseRef.current) return;
    const afterReview = rebaseState(conflict.state, draftRef.current,
      choice === 'local' ? conflict.state : conflict.remoteChoice).state;
    conflictBaseRef.current = null;
    conflictRef.current = null;
    setSyncConflicts([]);
    draftRef.current = afterReview;
    setState(afterReview);
    void pullOrPush.current?.(false);
  };

  useEffect(() => {
    let cancelled = false;
    let busy = false;
    let version = 0;
    let initialized = false;
    let restored = false;
    let restoredDraft: { base: AppState; draft: AppState } | null = null;
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (raw) restoredDraft = JSON.parse(raw);
    } catch {
      // Do not use a malformed browser draft.
    }

    const accept = (remote: AppState, remoteVersion: number) => {
      const normalized = normalizeState(remote);
      if (!restored && restoredDraft?.base && restoredDraft.draft) {
        baseRef.current = normalizeState(restoredDraft.base);
        draftRef.current = normalizeState(restoredDraft.draft);
      }
      restored = true;
      const before = baseRef.current;
      const merged = baseRef.current
        ? rebaseState(baseRef.current, draftRef.current, normalized)
        : { state: { ...normalized, theme: draftRef.current.theme }, remoteChoice: normalized, conflicts: [] };
      baseRef.current = normalized;
      version = remoteVersion;
      if (merged.conflicts.length) {
        conflictBaseRef.current = before;
        conflictRef.current = merged;
        setSyncConflicts(merged.conflicts);
        showToast('Hay cambios simultáneos. Tu borrador sigue aquí; elige qué versión conservar.');
      }
      draftRef.current = merged.state;
      setState(merged.state);
    };

    const sync = async (pull: boolean) => {
      if (cancelled || busy || conflictRef.current) return;
      busy = true;
      try {
        if (!initialized || pull) {
          const result = await fetchRemoteState(accessCode);
          if (cancelled) return;
          if (result.status !== 200) {
            setSyncMode(initialized && result.status !== 401 ? 'offline' : syncModeFromProbe(result.status));
            return;
          }
          if (result.state && (!initialized || result.version > version)) {
            accept(result.state, result.version);
          }
          if (!result.state && !initialized) {
            baseRef.current = null;
            version = result.version;
          }
          initialized = true;
          setSyncMode('remote');
        }
        if (conflictRef.current) return;
        // Navigation and theme are tab preferences, not reasons to overwrite the board.
        const draft = draftRef.current;
        const outgoing = baseRef.current
          ? { ...draft, theme: baseRef.current.theme, activeThreadId: baseRef.current.activeThreadId }
          : draft;
        if (baseRef.current && JSON.stringify(baseRef.current) === JSON.stringify(outgoing)) return;
        const result = await pushRemoteState(accessCode, outgoing, version);
        if (cancelled) return;
        if (result.status === 200 && result.version !== null) {
          version = result.version;
          baseRef.current = outgoing;
          try { sessionStorage.setItem(draftKey, JSON.stringify({ base: outgoing, draft: draftRef.current })); } catch {}
          setSyncMode('remote');
        } else if (result.status === 409) {
          const fresh = await fetchRemoteState(accessCode);
          if (cancelled) return;
          if (fresh.status === 200 && fresh.state) accept(fresh.state, fresh.version);
          else setSyncMode(fresh.status === 401 ? 'needs_code' : 'offline');
        } else {
          setSyncMode(result.status === 401 ? 'needs_code' : 'offline');
        }
      } catch {
        if (!cancelled) setSyncMode('offline');
      } finally {
        busy = false;
      }
    };

    pullOrPush.current = sync;
    void sync(true);
    const id = window.setInterval(() => void sync(true), 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      pullOrPush.current = null;
    };
  }, [accessCode]);

  useEffect(() => {
    if (syncMode !== 'remote' || syncConflicts.length) return;
    const timer = window.setTimeout(() => void pullOrPush.current?.(false), 800);
    return () => window.clearTimeout(timer);
  }, [state, syncMode, syncConflicts.length]);

  const submitAccessCode = (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    saveAccessCode(clean);
    setAccessCode(clean);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  const showToast = (message: string) => setToast(message);

  const toggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: (prev.theme === 'dark' ? 'light' : 'dark') as ThemeMode,
    }));
  };

  const setActiveThread = (threadId: string) => {
    setState((prev) => ({ ...prev, activeThreadId: threadId }));
  };

  const createThread = (title: string, context: string) => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const now = new Date().toISOString();
    const id = createId('thread');
    const shortTitle = cleanTitle.length > 26 ? `${cleanTitle.slice(0, 24)}…` : cleanTitle;
    setState((prev) => ({
      ...prev,
      activeThreadId: id,
      threads: [
        ...prev.threads,
        {
          id,
          title: cleanTitle,
          shortTitle,
          context: context.trim() || 'Hilo de coordinación entre Aarón, Invictus e Instinct.',
          connectorType: 'gmail_bridge',
          createdAt: now,
          updatedAt: now,
        },
      ],
    }));
    showToast('Nuevo hilo creado');
  };

  const sendMessage = (input: {
    threadId: string;
    author: Participant;
    recipient: Participant | 'Todos';
    content: string;
    connectorType: ConnectorType;
    gmailMessageId?: string;
  }) => {
    setState((prev) => addMessageState(prev, input));
    if (input.author === 'Instinct') {
      showToast('Respuesta de Instinct importada');
    } else if (input.recipient === 'Instinct') {
      showToast('Borrador listo para Gmail');
    } else {
      showToast('Mensaje agregado al hilo');
    }
  };

  const simulateGmailWebhook = (input: {
    threadId: string;
    content: string;
    requiresApproval: boolean;
    riskCategory?: RiskCategory;
  }) => {
    if (!input.content.trim()) return;
    setState((prev) => simulateGmailWebhookState(prev, input));
    showToast(
      input.requiresApproval
        ? 'Webhook simulado: mensaje agregado y decisión pendiente creada'
        : 'Webhook simulado: mensaje de Instinct agregado al hilo'
    );
  };

  const markSentGmail = (messageId: string, gmailMessageId: string) => {
    if (!gmailMessageId.trim()) {
      showToast('Falta el ID real de Gmail: sin ese ID el mensaje no cuenta como enviado');
      return;
    }
    setState((prev) => markMessageSentViaGmail(prev, messageId, gmailMessageId));
    showToast('Envío registrado con su ID de Gmail. Pendiente de respuesta de Instinct');
  };

  const createTask = (input: {
    threadId: string;
    title: string;
    assignee: Participant;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string;
    notes: string;
  }) => {
    setState((prev) => addTaskState(prev, input));
    showToast('Tarea agregada al tablero');
  };

  const updateTask = (
    taskId: string,
    patch: Partial<Pick<Task, 'title' | 'assignee' | 'status' | 'priority' | 'dueDate' | 'notes'>>
  ) => {
    setState((prev) => updateTaskState(prev, taskId, patch));
  };

  const deleteTask = (taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
    showToast('Tarea eliminada');
  };

  const approveDecision = (decisionId: string, editedPreview?: string) => {
    setState((prev) => approveDecisionState(prev, decisionId, editedPreview));
    showToast('Decisión aprobada y registrada en el hilo');
  };

  const rejectDecision = (decisionId: string, reason?: string) => {
    setState((prev) => rejectDecisionState(prev, decisionId, reason));
    showToast('Decisión pospuesta / rechazada');
  };

  const recordBridgeCheck = () => {
    setState((prev) => recordBridgeCheckState(prev));
    showToast('Revisión de Gmail registrada ahora');
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const importJsonState = async (rawJson: string): Promise<boolean> => {
    try {
      const next = await storageService.importJson(rawJson);
      setState(next);
      showToast('Estado JSON importado correctamente');
      return true;
    } catch {
      showToast('JSON inválido: no se pudo importar el estado');
      return false;
    }
  };

  const resetSeedData = () => {
    void storageService.resetToSeed(state.theme).then((fresh) => {
      setState(fresh);
      showToast('Datos iniciales restaurados');
    });
  };

  return {
    state,
    toast,
    syncMode,
    syncConflicts,
    resolveSyncConflict,
    submitAccessCode,
    showToast,
    toggleTheme,
    setActiveThread,
    createThread,
    sendMessage,
    simulateGmailWebhook,
    markSentGmail,
    createTask,
    updateTask,
    deleteTask,
    approveDecision,
    rejectDecision,
    recordBridgeCheck,
    markAllNotificationsRead,
    importJsonState,
    resetSeedData,
  };
}
