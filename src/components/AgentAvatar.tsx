import { Participant } from '../types';

const AVATAR_STYLES: Record<Participant, { bg: string; text: string; initial: string }> = {
  Aarón: {
    bg: 'bg-indigo-600 dark:bg-indigo-500',
    text: 'text-white',
    initial: 'A',
  },
  Sahara: { bg: 'bg-violet-700 dark:bg-violet-600', text: 'text-white', initial: 'S' },
  Invictus: {
    bg: 'bg-teal-700 dark:bg-teal-600',
    text: 'text-white',
    initial: 'V',
  },
  Instinct: {
    bg: 'bg-amber-600 dark:bg-amber-500',
    text: 'text-white',
    initial: 'I',
  },
};

export function getParticipantBadgeClass(participant: Participant): string {
  switch (participant) {
    case 'Aarón':
      return 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200/80 dark:border-indigo-800/70';
    case 'Sahara':
      return 'text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/60 border-violet-200 dark:border-violet-800';
    case 'Invictus':
      return 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border-teal-200/80 dark:border-teal-800/70';
    case 'Instinct':
      return 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-200/80 dark:border-amber-800/70';
  }
}

interface AgentAvatarProps {
  participant: Participant;
  size?: 'sm' | 'md';
}

export function AgentAvatar({ participant, size = 'md' }: AgentAvatarProps) {
  const style = AVATAR_STYLES[participant];
  const dims = size === 'sm' ? 'h-6 w-6 text-[11px]' : 'h-8 w-8 text-xs';
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold select-none ${dims} ${style.bg} ${style.text}`}
    >
      {style.initial}
    </span>
  );
}
