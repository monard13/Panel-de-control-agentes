import { useEffect, useState } from 'react';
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
import { loadStateSync, storageService } from '../services/storageService';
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

  useEffect(() => {
    void storageService.saveState(state);
  }, [state]);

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
