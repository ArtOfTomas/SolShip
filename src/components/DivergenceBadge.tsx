import {
  Activity,
  Ghost,
  HelpCircle,
  PauseCircle,
  Radar,
} from 'lucide-react'
import type { DivergenceSignal, DivergenceSignalKind } from '../types/startup'

interface DivergenceBadgeProps {
  signal: DivergenceSignal
  compact?: boolean
}

const SIGNAL_STYLES: Record<
  DivergenceSignalKind,
  { badge: string; icon: typeof Radar }
> = {
  'active-low-cap': {
    badge:
      'border-cyan-500/30 bg-gradient-to-r from-emerald-500/15 to-cyan-500/15 text-cyan-300',
    icon: Radar,
  },
  'active-and-liquid': {
    badge: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
    icon: Activity,
  },
  'ghost-repo': {
    badge: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
    icon: Ghost,
  },
  'unverified-repo': {
    badge: 'border-zinc-700/80 bg-zinc-900 text-zinc-400',
    icon: HelpCircle,
  },
  'low-velocity': {
    badge: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
    icon: PauseCircle,
  },
}

export function DivergenceBadge({
  signal,
  compact = false,
}: DivergenceBadgeProps) {
  const { badge, icon: Icon } = SIGNAL_STYLES[signal.kind]

  return (
    <span
      title={signal.description}
      className={`inline-flex cursor-help items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${badge} ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      }`}
    >
      <Icon className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
      <span>{signal.label}</span>
    </span>
  )
}
