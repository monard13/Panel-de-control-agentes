import { useState } from 'react';
import {
  Bell,
  KanbanSquare,
  LayoutDashboard,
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
    resetSeedData,
  } = useAppState();

  const [activeTab, setActiveTab] = useState<NavTab>('chat');
  const [showNotifications, setShowNotifications] = useState(false);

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

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Sidebar de escritorio */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 px-4 py-5 justify-between">
        <div className="space-y-6">
          <div className="px-2">
            <p className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              Puente Invictus–Instinct
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Centro de coordinación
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
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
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
        <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
          Puente Invictus–Instinct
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
            onRecordBridgeCheck={recordBridgeCheck}
            onSimulateWebhook={simulateGmailWebhook}
            onResetSeedData={resetSeedData}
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
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span className="relative">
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

      {/* Toast sutil */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
