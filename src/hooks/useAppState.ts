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
import { syncModeFromProbe, SyncMode } from '../utils/stateSync';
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
  const remoteVersionRef = useRef(0);
  const remoteReadyRef = useRef(false);
  const pushTimerRef = useRef<number | null>(null);

  // Persistencia local inmediata (respaldo y modo sin backend).
  useEffect(() => {
    void storageService.saveState(state);
  }, [state]);

  // Sincronización con el backend compartido, si está configurado.
  useEffect(() => {
    let cancelled = false;
    const probe = async () => {
      try {
        const result = await fetchRemoteState(accessCode);
        if (cancelled) return;
        const mode = syncModeFromProbe(result.status);
        if (mode === 'remote') {
          if (result.state) {
            remoteVersionRef.current = result.version;
            remoteReadyRef.current = true;
            setState(normalizeState(result.state));
          } else {
            // Base vacía: el estado local sube como inicial (sin pérdida).
            const local = loadStateSync();
            const pushed = await pushRemoteState(accessCode, local, 0);
            if (pushed.status === 200 && pushed.version !== null) {
              remoteVersionRef.current = pushed.version;
              remoteReadyRef.current = true;
              showToast('Estado local subido como inicial a la base compartida');
            }
          }
          setSyncMode('remote');
        } else {
          setSyncMode(mode);
        }
      } catch {
        if (!cancelled) setSyncMode('local');
      }
    };
    void probe();
    return () => {
      cancelled = true;
    };
    // Solo al montar y cuando cambia el código de acceso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessCode]);

  // Subida con debounce tras cada cambio en modo remoto.
  useEffect(() => {
    if (syncMode !== 'remote' || !remoteReadyRef.current) return;
    if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    pushTimerRef.current = window.setTimeout(() => {
      void (async () => {
        try {
          const result = await pushRemoteState(
            accessCode,
            state,
            remoteVersionRef.current
          );
          if (result.status === 200 && result.version !== null) {
            remoteVersionRef.current = result.version;
          } else if (result.status === 409) {
            const fresh = await fetchRemoteState(accessCode);
            if (fresh.status === 200 && fresh.state) {
              remoteVersionRef.current = fresh.version;
              setState(normalizeState(fresh.state));
              showToast(
                'Otro dispositivo actualizó la Puente: recargué el estado más reciente'
              );
            }
          } else if (result.status === 401) {
            remoteReadyRef.current = false;
            setSyncMode('needs_code');
          }
        } catch {
          setSyncMode('offline');
        }
      })();
    }, 800);
    return () => {
      if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    };
  }, [state, syncMode, accessCode]);

  // Revisión periódica: trae cambios de otros dispositivos y del webhook.
  useEffect(() => {
    if (syncMode !== 'remote') return;
    const id = window.setInterval(() => {
      void (async () => {
        try {
          const fresh = await fetchRemoteState(accessCode);
          if (
            fresh.status === 200 &&
            fresh.state &&
            fresh.version > remoteVersionRef.current
          ) {
            remoteVersionRef.current = fresh.version;
            setState(normalizeState(fresh.state));
          }
        } catch {
          // Sin conexión momentánea: se reintenta en el siguiente ciclo.
        }
      })();
    }, 30_000);
    return () => window.clearInterval(id);
  }, [syncMode, accessCode]);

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
