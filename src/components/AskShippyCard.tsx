import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Bot, Loader2, Send, Sparkles, X } from 'lucide-react'
import { askShippy, type ShippyPromptType } from '../lib/shippy'
import type {
  GitHubOrgActivity,
  LiveTokenMarketData,
  Startup,
  TokenHoldersData,
} from '../types/startup'

interface AskShippyCardProps {
  startup: Startup
  marketData?: LiveTokenMarketData
  holdersData?: TokenHoldersData
  githubData?: GitHubOrgActivity
  onClose?: () => void
}

const PRESET_PROMPTS: Array<{
  type: Exclude<ShippyPromptType, 'custom'>
  label: string
}> = [
  { type: 'shipping', label: 'What actually shipped?' },
  { type: 'risks', label: 'Whale & liquidity risks' },
  { type: 'thesis', label: '30s Bull vs. Bear' },
]

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-zinc-100">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <span key={index}>{part}</span>
  })
}

function parseBulletLines(reply: string): string[] {
  return reply
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^([-*•]|\d+\.)\s+/, '').trim())
    .filter(Boolean)
}

export function AskShippyCard({
  startup,
  marketData,
  holdersData,
  githubData,
  onClose,
}: AskShippyCardProps) {
  const [question, setQuestion] = useState('')
  const [activePromptLabel, setActivePromptLabel] = useState<string | null>(
    null,
  )
  const [activePromptType, setActivePromptType] =
    useState<ShippyPromptType | null>(null)
  const [reply, setReply] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const abortControllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  const runAnalysis = async (
    promptType: ShippyPromptType,
    label: string,
    customQuestion?: string,
  ) => {
    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    setActivePromptType(promptType)
    setActivePromptLabel(label)
    setIsLoading(true)
    setError(null)

    try {
      const text = await askShippy({
        startup,
        marketData,
        holdersData,
        githubData,
        promptType,
        question: customQuestion,
        signal: controller.signal,
      })

      if (controller.signal.aborted) {
        return
      }

      setReply(text)
    } catch (err) {
      if (controller.signal.aborted) {
        return
      }
      const message =
        err instanceof Error ? err.message : 'Unable to reach Shippy right now.'
      setError(message)
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false)
      }
    }
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = question.trim()
    if (!trimmed || isLoading) {
      return
    }
    setQuestion('')
    void runAnalysis('custom', trimmed, trimmed)
  }

  const bulletLines = reply ? parseBulletLines(reply) : []

  return (
    <section className="rounded-xl border border-emerald-500/25 bg-zinc-900/50 p-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Bot className="h-3.5 w-3.5" />
          </div>
          <h3 className="text-xs font-semibold tracking-wider text-zinc-100 uppercase">
            Ask Shippy <span className="text-zinc-500">·</span>{' '}
            <span className="text-emerald-300">Live Diligence AI</span>
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1 font-mono text-[10px] text-zinc-500 sm:flex">
            <Sparkles className="h-3 w-3 text-emerald-400/80" />
            <span>Onchain + GitHub</span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Ask Shippy panel"
              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-1.5 py-1 text-[11px] text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-100"
            >
              <X className="h-3 w-3" />
              <span>Close</span>
            </button>
          )}
        </div>
      </div>

      {/* 1-click prompt pills */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {PRESET_PROMPTS.map((preset) => {
          const isActive = activePromptType === preset.type
          return (
            <button
              key={preset.type}
              type="button"
              disabled={isLoading}
              onClick={() => void runAnalysis(preset.type, preset.label)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                isActive
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              <Sparkles className="h-2.5 w-2.5 text-emerald-400" />
              {preset.label}
            </button>
          )
        })}
      </div>

      {/* Compact custom question input */}
      <form onSubmit={handleSubmit} className="mt-3 flex items-center gap-2">
        <input
          type="text"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          disabled={isLoading}
          placeholder="Ask Shippy anything about this project..."
          aria-label={`Ask Shippy about ${startup.name}`}
          className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 transition focus:border-emerald-500/50 focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isLoading || !question.trim()}
          aria-label="Send question to Shippy"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:border-emerald-400/50 hover:bg-emerald-500/20 hover:text-white disabled:cursor-not-allowed disabled:border-zinc-800 disabled:bg-zinc-900 disabled:text-zinc-500"
        >
          {isLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          <span>Send</span>
        </button>
      </form>

      {/* Loading state */}
      {isLoading && (
        <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3.5">
          <div className="flex items-center gap-2 text-xs text-emerald-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
            <span>Shippy is analyzing onchain + GitHub telemetry...</span>
          </div>
          <div className="mt-3 space-y-2">
            <div className="h-3 w-11/12 animate-pulse rounded bg-zinc-800" />
            <div className="h-3 w-4/5 animate-pulse rounded bg-zinc-800/80" />
            <div className="h-3 w-9/12 animate-pulse rounded bg-zinc-800/60" />
          </div>
        </div>
      )}

      {/* Error state */}
      {!isLoading && error && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Rendered bullet-point response */}
      {!isLoading && !error && reply && (
        <div className="mt-3 rounded-lg border border-zinc-800/90 bg-zinc-950 p-4 pb-5">
          {activePromptLabel && (
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-800/80 pb-2">
              <span className="truncate font-mono text-[10px] tracking-wider text-zinc-400 uppercase">
                {activePromptLabel}
              </span>
              <span className="shrink-0 font-mono text-[10px] text-emerald-400/80">
                SHIPPY BRIEF
              </span>
            </div>
          )}

          {bulletLines.length > 0 ? (
            <ul className="space-y-2.5">
              {bulletLines.map((line, index) => (
                <li
                  key={`${index}-${line.slice(0, 16)}`}
                  className="flex items-start gap-2.5 text-xs leading-relaxed text-zinc-300"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  <span>{renderInlineBold(line)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs leading-relaxed whitespace-pre-line text-zinc-300">
              {reply}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
