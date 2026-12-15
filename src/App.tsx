import { useState } from 'react';
import {
  Bell,
  KanbanSquare,
  LayoutDashboard,
  Link2,
  MessageSquare,
  Moon,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import { ConversationView } from './components/ConversationView';
import { DashboardView } from './components/DashboardView';
import { DecisionsView } from './components/DecisionsView';
import { KanbanView } from './components/KanbanView';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { useAppState } from './hooks/useAppState';
import { NavTab } from './types';

export default function App() {
  const {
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
  } = useAppState();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [showNotifications, setShowNotifications] = useState(false);
  const [codeInput, setCodeInput] = useState('');

  const syncLabel =
    syncMode === 'remote'
      ? 'Sincronizado con la base compartida'
      : syncMode === 'needs_code'
        ? 'Falta el código de acceso'
        : syncMode === 'offline'
          ? 'Sin conexión: guardando en este navegador'
          : 'Solo este navegador (backend no configurado)';

  const pendingDecisionsCount = state.decisions.filter((d) => d.status === 'pending').length;
  const unreadNotificationsCount = state.notifications.filter((n) => !n.read).length;

  const navItems: {
    id: NavTab;
    label: string;
    icon: typeof MessageSquare;
    badge?: number;
  }[] = [
    { id: 'chat', label: 'Conversación', icon: MessageSquare },
    { id: 'tasks', label: 'Tareas', icon: KanbanSquare },
    {
      id: 'decisions',
      label: 'Decisiones',
      icon: ShieldAlert,
      badge: pendingDecisionsCount > 0 ? pendingDecisionsCount : undefined,
    },
    { id: 'dashboard', label: 'Resumen', icon: LayoutDashboard },
  ];

  const syncDotClass =
    syncMode === 'remote'
      ? 'bg-emerald-500 sync-dot-live'
      : syncMode === 'needs_code'
        ? 'bg-amber-500'
        : syncMode === 'offline'
          ? 'bg-rose-500'
          : 'bg-slate-400';

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Sidebar de escritorio */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/90 backdrop-blur-md px-4 py-5 justify-between">
        <div className="space-y-6">
          <div className="px-2">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-teal-500 text-white shadow-lg shadow-indigo-600/25">
                <Link2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-base font-bold tracking-tight whitespace-nowrap">
                  Puente <span className="text-gradient">Invictus–Instinct</span>
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Centro de coordinación
                </p>
              </div>
            </div>
            <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span className={`h-2 w-2 rounded-full ${syncDotClass}`} aria-hidden="true" />
              {syncLabel}
            </p>
          </div>

          <nav aria-label="Navegación principal" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-all whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/25'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-semibold font-mono tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowNotifications(true)}
            className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <span className="flex items-center gap-2">
              <Bell className="h-4 w-4" aria-hidden="true" />
              Avisos del puente
            </span>
            {unreadNotificationsCount > 0 && (
              <span className="font-mono tabular-nums text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                {unreadNotificationsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {state.theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4" aria-hidden="true" />
                Modo claro
              </>
            ) : (
              <>
                <Moon className="h-4 w-4" aria-hidden="true" />
                Modo oscuro
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Cabecera compacta móvil */}
      <header className="lg:hidden sticky top-0 z-30 h-13 flex items-center justify-between gap-4 px-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
        <span className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-teal-500 text-white shadow-md shadow-indigo-600/25">
            <Link2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-sm font-bold tracking-tight truncate">
            Puente <span className="text-gradient">Invictus–Instinct</span>
          </span>
          <span className={`h-2 w-2 shrink-0 rounded-full ${syncDotClass}`} aria-hidden="true" />
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="Abrir avisos del puente"
            onClick={() => setShowNotifications(true)}
            className="relative inline-flex items-center justify-center h-10 w-10 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Bell className="h-[18px] w-[18px]" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1.5 right-1.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold tabular-nums">
                {unreadNotificationsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            aria-label={state.theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            onClick={toggleTheme}
            className="inline-flex items-center justify-center h-10 w-10 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {state.theme === 'dark' ? (
              <Sun className="h-[18px] w-[18px]" />
            ) : (
              <Moon className="h-[18px] w-[18px]" />
            )}
          </button>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="flex-1 min-w-0 px-4 py-4 sm:px-6 sm:py-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
        {syncConflicts.length > 0 && (
          <section className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100" aria-labelledby="sync-conflict-title">
            <h2 id="sync-conflict-title" className="text-sm font-bold" role="status">Ediciones simultáneas pendientes</h2>
            <p className="mt-1 text-sm">Tus ediciones siguen aquí. Elige qué versión usar en los datos que cambiaron en ambas sesiones. Las demás ediciones se conservan.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => resolveSyncConflict('local')} className="min-h-11 rounded-xl bg-amber-900 px-3 text-sm font-semibold text-white hover:bg-amber-800">Conservar mis cambios</button>
              <button type="button" onClick={() => resolveSyncConflict('remote')} className="min-h-11 rounded-xl border border-amber-500 px-3 text-sm font-semibold hover:bg-amber-100 dark:hover:bg-amber-900">Usar cambios del servidor</button>
            </div>
          </section>
        )}
        {activeTab === 'chat' && (
          <ConversationView
            state={state}
            onSelectThread={setActiveThread}
            onCreateThread={createThread}
            onSendMessage={sendMessage}
            onMarkSentGmail={markSentGmail}
            onShowToast={showToast}
          />
        )}
        {activeTab === 'tasks' && (
          <KanbanView
            state={state}
            onCreateTask={createTask}
            onUpdateTask={updateTask}
            onDeleteTask={deleteTask}
          />
        )}
        {activeTab === 'decisions' && (
          <DecisionsView
            state={state}
            onApprove={approveDecision}
            onReject={rejectDecision}
          />
        )}
        {activeTab === 'dashboard' && (
          <DashboardView
            state={state}
            onOpenTasks={() => setActiveTab('tasks')}
            onOpenThread={(threadId) => { setActiveThread(threadId); setActiveTab('chat'); }}
            onOpenDecisions={() => setActiveTab('decisions')}
            onRecordBridgeCheck={recordBridgeCheck}
            onSimulateWebhook={simulateGmailWebhook}
            onResetSeedData={resetSeedData}
            onImportJsonState={importJsonState}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Navegación inferior fija para móvil */}
      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                  active
                    ? 'text-indigo-600 dark:text-indigo-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span
                  className={`relative inline-flex items-center justify-center rounded-full px-3 py-1 transition-all ${
                    active ? 'bg-indigo-100 dark:bg-indigo-950/70' : ''
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Drawer de notificaciones */}
      <NotificationsDrawer
        open={showNotifications}
        notifications={state.notifications}
        onClose={() => setShowNotifications(false)}
        onMarkAllRead={markAllNotificationsRead}
      />

      {/* Código de acceso del backend compartido */}
      {syncMode === 'needs_code' && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="access-code-title"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3
              id="access-code-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Código de acceso de la Puente
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              La base compartida ya está activa. Escribe tu código de acceso una vez: queda
              guardado solo en este navegador y la Puente se sincroniza entre tus dispositivos.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitAccessCode(codeInput);
                setCodeInput('');
              }}
              className="space-y-3"
            >
              <input
                type="password"
                required
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Código de acceso"
                autoComplete="current-password"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-sm font-semibold text-white min-h-[44px]"
                >
                  Conectar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast sutil */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-up fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 text-xs font-medium shadow-xl whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
