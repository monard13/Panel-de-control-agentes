import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { AppState, Participant, Task, TaskPriority, TaskStatus } from '../types';
import { getTaskStatusLabel, suggestAssignee } from '../utils/bridgeLogic';
import { AgentAvatar } from './AgentAvatar';

const COLUMNS: TaskStatus[] = ['proposed', 'in_progress', 'waiting_aaron', 'done'];

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  Alta: 'text-rose-700 dark:text-rose-400',
  Media: 'text-amber-700 dark:text-amber-400',
  Baja: 'text-slate-500 dark:text-slate-400',
};

interface KanbanViewProps {
  state: AppState;
  onCreateTask: (input: {
    threadId: string;
    title: string;
    assignee: Participant;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string;
    notes: string;
  }) => void;
  onUpdateTask: (
    taskId: string,
    patch: Partial<Pick<Task, 'title' | 'assignee' | 'status' | 'priority' | 'dueDate' | 'notes'>>
  ) => void;
  onDeleteTask: (taskId: string) => void;
}

export function KanbanView({
  state,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
}: KanbanViewProps) {
  const [mobileColumn, setMobileColumn] = useState<TaskStatus>('in_progress');
  const [assigneeFilter, setAssigneeFilter] = useState<Participant | 'Todos'>('Todos');
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newAssignee, setNewAssignee] = useState<Participant>('Invictus');
  const [newStatus, setNewStatus] = useState<TaskStatus>('proposed');
  const [newPriority, setNewPriority] = useState<TaskPriority>('Media');
  const [newDueDate, setNewDueDate] = useState('2026-12-18');
  const [manualAssigneeLocked, setManualAssigneeLocked] = useState(false);

  const suggestion = useMemo(
    () => suggestAssignee(newTitle, newNotes),
    [newTitle, newNotes]
  );

  const effectiveAssignee = manualAssigneeLocked ? newAssignee : suggestion.agent;

  const filteredTasks = useMemo(() => {
    if (assigneeFilter === 'Todos') return state.tasks;
    return state.tasks.filter((t) => t.assignee === assigneeFilter);
  }, [state.tasks, assigneeFilter]);

  const toggleNotes = (taskId: string) => {
    setExpandedNotes((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  const handleOpenCreate = () => {
    setNewTitle('');
    setNewNotes('');
    setNewStatus('proposed');
    setNewPriority('Media');
    setNewDueDate('2026-12-18');
    setManualAssigneeLocked(false);
    setShowCreateModal(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateTask({
      threadId: state.activeThreadId,
      title: newTitle,
      assignee: effectiveAssignee,
      status: newStatus,
      priority: newPriority,
      dueDate: newDueDate,
      notes: newNotes,
    });
    setShowCreateModal(false);
  };

  const renderTaskCard = (task: Task) => {
    const isExpanded = Boolean(expandedNotes[task.id]);
    return (
      <article
        key={task.id}
        className="card-surface card-hover rounded-2xl p-3.5 space-y-3"
      >
        <div className="space-y-2">
          <h3 className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100">
            {task.title}
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className={`font-semibold ${PRIORITY_STYLE[task.priority]}`}>
              Prioridad {task.priority}
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {task.dueDate}
            </span>
          </div>
        </div>

        {/* Controles rápidos de responsable y estado */}
        <div className="flex flex-col gap-2">
          <label className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
              Responsable
            </span>
            <div className="flex items-center gap-1.5 min-w-0 flex-1 max-w-[155px]">
              <AgentAvatar participant={task.assignee} size="sm" />
              <select
                aria-label={`Responsable de ${task.title}`}
                value={task.assignee}
                onChange={(e) =>
                  onUpdateTask(task.id, { assignee: e.target.value as Participant })
                }
                className="w-full min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                <option value="Sahara">Sahara</option>
                <option value="Invictus">Invictus</option>
                <option value="Instinct">Instinct</option>
                <option value="Aarón">Aarón</option>
              </select>
            </div>
          </label>

          <label className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
              Estado
            </span>
            <select
              aria-label={`Estado de ${task.title}`}
              value={task.status}
              onChange={(e) =>
                onUpdateTask(task.id, { status: e.target.value as TaskStatus })
              }
              className="flex-1 min-w-0 max-w-[155px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100"
            >
              {COLUMNS.map((col) => (
                <option key={col} value={col}>
                  {getTaskStatusLabel(col)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Notas desplegables */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={() => toggleNotes(task.id)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 min-h-[32px]"
          >
            {isExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {isExpanded ? 'Ocultar notas' : 'Ver notas'}
          </button>
          <button
            type="button"
            aria-label={`Eliminar tarea ${task.title}`}
            onClick={() => onDeleteTask(task.id)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {isExpanded && (
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-lg px-3 py-2">
            {task.notes || 'Sin notas adicionales registradas.'}
          </p>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-4">
      {/* Cabecera y filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100">
            Tablero de tareas
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {filteredTasks.length} tareas visibles · División automática por especialidad
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filtrar por responsable"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 p-1"
          >
            {(['Todos', 'Sahara', 'Invictus', 'Instinct', 'Aarón'] as const).map((person) => (
              <button
                key={person}
                type="button"
                onClick={() => setAssigneeFilter(person)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  assigneeFilter === person
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {person}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="btn-gradient inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold text-white min-h-[42px] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nueva tarea
          </button>
        </div>
      </div>

      {/* Pestañas horizontales para móvil */}
      <div
        role="tablist"
        aria-label="Columnas del tablero"
        className="flex lg:hidden gap-1.5 overflow-x-auto pb-1"
      >
        {COLUMNS.map((col) => {
          const count = filteredTasks.filter((t) => t.status === col).length;
          const active = mobileColumn === col;
          return (
            <button
              key={col}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setMobileColumn(col)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[42px] ${
                active
                  ? 'border-transparent bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/25'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
              }`}
            >
              {getTaskStatusLabel(col)} ({count})
            </button>
          );
        })}
      </div>

      {/* Vista móvil (1 columna activa) */}
      <div className="lg:hidden space-y-3">
        {filteredTasks.filter((t) => t.status === mobileColumn).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No hay tareas en «{getTaskStatusLabel(mobileColumn)}».
            </p>
          </div>
        ) : (
          filteredTasks
            .filter((t) => t.status === mobileColumn)
            .map((task) => renderTaskCard(task))
        )}
      </div>

      {/* Vista escritorio (4 columnas lado a lado) */}
      <div className="hidden lg:grid lg:grid-cols-4 gap-4 items-start">
        {COLUMNS.map((col) => {
          const tasksInCol = filteredTasks.filter((t) => t.status === col);
          return (
            <section
              key={col}
              className={`rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/40 p-3 space-y-3 min-h-[360px] border-t-4 ${
                col === 'proposed'
                  ? 'border-t-slate-400'
                  : col === 'in_progress'
                    ? 'border-t-indigo-500'
                    : col === 'waiting_aaron'
                      ? 'border-t-amber-500'
                      : 'border-t-emerald-500'
              }`}
            >
              <div className="flex items-center justify-between px-1">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      col === 'proposed'
                        ? 'bg-slate-400'
                        : col === 'in_progress'
                          ? 'bg-indigo-500'
                          : col === 'waiting_aaron'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                    }`}
                    aria-hidden="true"
                  />
                  {getTaskStatusLabel(col)}
                </h2>
                <span className="inline-flex min-w-[24px] items-center justify-center rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 font-mono tabular-nums text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {tasksInCol.length}
                </span>
              </div>

              {tasksInCol.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700/80 px-3 py-6 text-center text-xs text-slate-400">
                  Sin tareas aquí
                </div>
              ) : (
                <div className="space-y-3">{tasksInCol.map(renderTaskCard)}</div>
              )}
            </section>
          );
        })}
      </div>

      {/* Modal: Nueva tarea */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-task-title"
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3
                id="create-task-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Nueva tarea de coordinación
              </h3>
              <button
                type="button"
                aria-label="Cerrar ventana"
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Título de la tarea
                </label>
                <input
                  required
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ej. Comparar precios de láminas de acero inoxidable"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Sugerencia automática por rol */}
              <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/70 bg-indigo-50/70 dark:bg-indigo-950/35 px-3.5 py-2.5 flex items-start gap-2.5">
                <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-700 dark:text-slate-300 space-y-0.5">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Sugerencia automática: {suggestion.agent}
                  </p>
                  <p>{suggestion.reason}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Responsable
                  </span>
                  <select
                    value={effectiveAssignee}
                    onChange={(e) => {
                      setNewAssignee(e.target.value as Participant);
                      setManualAssigneeLocked(true);
                    }}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="Sahara">Sahara</option>
                <option value="Invictus">Invictus</option>
                    <option value="Instinct">Instinct</option>
                    <option value="Aarón">Aarón</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Estado inicial
                  </span>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as TaskStatus)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {COLUMNS.map((col) => (
                      <option key={col} value={col}>
                        {getTaskStatusLabel(col)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Prioridad
                  </span>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="Alta">Alta</option>
                    <option value="Media">Media</option>
                    <option value="Baja">Baja</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Fecha límite
                  </span>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 font-mono"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Notas
                </label>
                <textarea
                  rows={3}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Contexto, criterios de calidad o dependencias..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 min-h-[44px]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-sm font-semibold text-white min-h-[44px]"
                >
                  Crear tarea
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
