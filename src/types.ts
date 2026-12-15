export type Participant = 'Aarón' | 'Sahara' | 'Invictus' | 'Instinct';

export type ConnectorType = 'gmail_bridge' | 'manual_paste' | 'future_api';

export type BridgeStatus =
  | 'draft'
  | 'ready_to_send'
  | 'sent_gmail'
  | 'awaiting_reply'
  | 'replied'
  | 'internal';

export type TaskStatus = 'proposed' | 'in_progress' | 'waiting_aaron' | 'done';

export type TaskPriority = 'Alta' | 'Media' | 'Baja';

export type RiskCategory =
  | 'Gasto/Reserva'
  | 'Compromiso'
  | 'Envío de datos'
  | 'Inicio de plan';

export type DecisionStatus = 'pending' | 'approved' | 'rejected';

export type NavTab = 'chat' | 'tasks' | 'decisions' | 'dashboard';

export type ThemeMode = 'light' | 'dark';

export interface Thread {
  id: string;
  title: string;
  shortTitle: string;
  context: string;
  connectorType: ConnectorType;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  threadId: string;
  author: Participant;
  recipient: Participant | 'Todos';
  content: string;
  timestamp: string;
  bridgeStatus: BridgeStatus;
  connectorType: ConnectorType;
  gmailSubject?: string;
  /** ID real del mensaje de Gmail. Sin este ID, un mensaje nunca cuenta como enviado. */
  gmailMessageId?: string;
  sentAt?: string;
  isSecurityNotice?: boolean;
  linkedTaskId?: string;
  linkedDecisionId?: string;
}

export interface Task {
  id: string;
  threadId: string;
  title: string;
  assignee: Participant;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  notes: string;
  updatedAt: string;
  completedAt?: string;
}

export interface Decision {
  id: string;
  threadId: string;
  title: string;
  requestingAgent: 'Invictus' | 'Instinct';
  riskCategory: RiskCategory;
  previewText: string;
  actionSummary: string;
  status: DecisionStatus;
  createdAt: string;
  resolvedAt?: string;
  rejectionReason?: string;
  linkedTaskId?: string;
  connectorType: ConnectorType;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  agent: 'Invictus' | 'Instinct';
  timestamp: string;
  read: boolean;
  threadId?: string;
}

export interface BridgeConfig {
  gmailSubject: string;
  checkIntervalMinutes: number;
  lastCheckedAt: string;
  connectorType: ConnectorType;
}

export interface AppState {
  threads: Thread[];
  messages: Message[];
  tasks: Task[];
  decisions: Decision[];
  notifications: NotificationItem[];
  bridge: BridgeConfig;
  activeThreadId: string;
  theme: ThemeMode;
}
