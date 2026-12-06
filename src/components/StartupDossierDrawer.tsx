import { useEffect, useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  Check,
  Copy,
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  Globe,
  Layers,
  PieChart,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import {
  formatCompactUsd,
  formatPercentChange,
  formatUsdPrice,
  shortenAddress,
} from '../lib/coingecko'
import {
  computeDivergenceSignal,
  formatRelativeTime,
  isWithinDays,
} from '../lib/github'
import {
  computeDivergenceHeadline,
  findCategoryPeers,
} from '../lib/research'
import type {
  GitHubOrgActivity,
  LiveTokenMarketData,
  Startup,
  TokenHoldersCacheEntry,
} from '../types/startup'
import { AskShippyCard } from './AskShippyCard'
import { DivergenceBadge } from './DivergenceBadge'

interface StartupDossierDrawerProps {
  startup: Startup | null
  allStartups: Startup[]
  marketData?: LiveTokenMarketData
  allMarketData: Record<string, LiveTokenMarketData>
  isLoadingMarket: boolean
  marketError: string | null
  githubActivity?: GitHubOrgActivity
  allGithubActivity: Record<string, GitHubOrgActivity>
  isLoadingGithub: boolean
  githubError: string | null
  holdersState?: TokenHoldersCacheEntry
  onRetryHolders?: () => void
  onSelectStartup: (startup: Startup) => void
  onClose: () => void
}

function getConcentrationMeta(top10Pct: number): {
  label: string
  badgeClass: string
  barClass: string
  textClass: string
} {
  if (top10Pct < 30) {
    return {
      label: 'Distributed',
      badgeClass: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
      barClass: 'bg-emerald-400',
      textClass: 'text-emerald-400',
    }
  }
  if (top10Pct <= 60) {
    return {
      label: 'Moderate Concentration',
      badgeClass: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
      barClass: 'bg-amber-400',
      textClass: 'text-amber-400',
    }
  }
  return {
    label: 'High Whale Concentration',
    badgeClass: 'border-rose-500/25 bg-rose-500/10 text-rose-300',
    barClass: 'bg-rose-400',
    textClass: 'text-rose-400',
  }
}

export function StartupDossierDrawer({
  startup,
  allStartups,
  marketData,
  allMarketData,
  isLoadingMarket,
  marketError,
  githubActivity,
  allGithubActivity,
  isLoadingGithub,
  githubError,
  holdersState,
  onRetryHolders,
  onSelectStartup,
  onClose,
}: StartupDossierDrawerProps) {
  const [copiedAddress, setCopiedAddress] = useState(false)
  const [isShippyOpen, setIsShippyOpen] = useState(false)
  const [showClaimForm, setShowClaimForm] = useState(false)
  const [claimHandle, setClaimHandle] = useState('')
  const [claimSubmitted, setClaimSubmitted] = useState(false)

  useEffect(() => {
    if (!startup) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [startup, onClose])

  if (!startup) {
    return null
  }

  const hasToken = Boolean(startup.tokenAddress)
  const change = marketData?.priceChange24h ?? null
  const isPositive = change !== null && change > 0
  const isNegative = change !== null && change < 0
  const hasLiveGithub = githubActivity?.status === 'ok'
  const divergenceSignal = computeDivergenceSignal({
    startup,
    marketData,
    githubActivity,
  })
  const divergenceHeadline = computeDivergenceHeadline({
    startup,
    marketData,
    githubActivity,
  })
  const categoryPeers = findCategoryPeers(startup, allStartups)
  const displayedRepoSlug =
    hasLiveGithub && githubActivity.topRepoName && startup.githubOrg
      ? `${startup.githubOrg}/${githubActivity.topRepoName}`
      : startup.githubMainRepo
  const displayedRepoUrl =
    hasLiveGithub && githubActivity.topRepoUrl
      ? githubActivity.topRepoUrl
      : startup.githubMainRepo
        ? `https://github.com/${startup.githubMainRepo}`
        : null
  const displayedCommits30d = hasLiveGithub
    ? githubActivity.commits30d
    : startup.shippingDigest.commits30d
  const displayedUpdatedLabel =
    hasLiveGithub && githubActivity.lastPushAt
      ? formatRelativeTime(githubActivity.lastPushAt)
      : startup.shippingDigest.lastShippedAt

  const handleCopyAddress = async () => {
    if (!startup.tokenAddress) {
      return
    }
    try {
      await navigator.clipboard.writeText(startup.tokenAddress)
      setCopiedAddress(true)
      window.setTimeout(() => setCopiedAddress(false), 1800)
    } catch {
      // Clipboard API may be blocked in non-secure contexts
    }
  }

  const handleClaimSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!claimHandle.trim()) {
      return
    }
    setClaimSubmitted(true)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dossier-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close dossier"
        onClick={onClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-[2px] transition-opacity"
      />

      {/* Slide-over panel */}
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl">
        {/* Header */}
        <header className="relative z-30 flex items-start justify-between gap-4 border-b border-zinc-800 bg-zinc-950 px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="dossier-title"
                className="text-lg font-semibold tracking-tight text-zinc-100"
              >
                {startup.name}
              </h2>
              {marketData?.symbol ? (
                <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-zinc-300">
                  ${marketData.symbol}
                </span>
              ) : !hasToken ? (
                <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
                  PRE-TOKEN
                </span>
              ) : null}
              <span className="rounded border border-zinc-800 bg-zinc-900/60 px-2 py-0.5 text-[11px] text-zinc-400">
                {startup.stage}
              </span>
              {!isLoadingGithub && !(hasToken && isLoadingMarket) && (
                <DivergenceBadge signal={divergenceSignal} compact />
              )}
            </div>

            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
              {startup.tagline}
            </p>

            {/* Quick external links */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {startup.links.website && (
                <a
                  href={startup.links.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                >
                  <Globe className="h-3 w-3 text-zinc-400" />
                  Website
                </a>
              )}
              {startup.links.x && (
                <a
                  href={startup.links.x}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                >
                  <ExternalLink className="h-3 w-3 text-zinc-400" />X
                </a>
              )}
              {startup.links.github && (
                <a
                  href={startup.links.github}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                >
                  <GitBranch className="h-3 w-3 text-zinc-400" />
                  {startup.githubOrg}
                </a>
              )}
              {startup.tokenAddress && (
                <a
                  href={`https://solscan.io/token/${startup.tokenAddress}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                >
                  <Layers className="h-3 w-3 text-zinc-400" />
                  Solscan
                </a>
              )}
              <button
                type="button"
                onClick={() => setIsShippyOpen((prev) => !prev)}
                aria-expanded={isShippyOpen}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-zinc-950 shadow-[0_0_16px_rgba(16,185,129,0.35)] transition hover:bg-emerald-400 hover:shadow-[0_0_20px_rgba(52,211,153,0.45)]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Ask Shippy</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dossier drawer"
            className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Anchored dropdown overlay for Ask Shippy (hidden by default) */}
          <div
            className={
              isShippyOpen
                ? 'absolute top-full right-0 left-0 z-30 max-h-[70vh] overflow-y-auto border-b border-emerald-500/30 bg-zinc-950/95 p-5 shadow-2xl backdrop-blur-md'
                : 'hidden'
            }
          >
            <AskShippyCard
              startup={startup}
              marketData={marketData}
              holdersData={
                holdersState?.status === 'success'
                  ? holdersState.data
                  : undefined
              }
              githubData={githubActivity}
              onClose={() => setIsShippyOpen(false)}
            />
          </div>
        </header>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* 4-Word Divergence Headline */}
          <section className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 px-4 py-3.5">
            <p className="font-mono text-[10px] font-medium tracking-wider text-zinc-500 uppercase">
              Price vs. Shipping Verdict
            </p>
            {isLoadingGithub || (hasToken && isLoadingMarket) ? (
              <div className="mt-2 space-y-2">
                <div className="h-6 w-56 animate-pulse rounded bg-zinc-800" />
                <div className="h-3.5 w-72 animate-pulse rounded bg-zinc-800/70" />
              </div>
            ) : (
              <>
                <p className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">
                  <span className={divergenceHeadline.part1Class}>
                    {divergenceHeadline.part1Text}
                  </span>{' '}
                  <span className={divergenceHeadline.part2Class}>
                    {divergenceHeadline.part2Text}
                  </span>
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  {divergenceHeadline.subtitle}
                </p>
              </>
            )}
          </section>

          {/* Card 1: Live CoinGecko Market Snapshot */}
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-400" />
                <h3 className="text-xs font-semibold tracking-wider text-zinc-200 uppercase">
                  Live CoinGecko Market Snapshot
                </h3>
              </div>
              {hasToken && (
                <span className="font-mono text-[10px] text-zinc-500">
                  SOLANA ONCHAIN
                </span>
              )}
            </div>

            {!hasToken ? (
              <div className="mt-3 rounded-lg border border-dashed border-zinc-800 bg-zinc-950/70 p-4">
                <p className="text-sm font-medium text-zinc-300">
                  Pre-Token / Unlinked Startup
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                  {startup.name} does not have a verified SPL mint address
                  linked yet. Live CoinGecko price, FDV, and pool volume
                  telemetry will activate automatically once a token is linked.
                </p>
              </div>
            ) : isLoadingMarket ? (
              <div className="mt-3 grid grid-cols-2 gap-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-3"
                  >
                    <div className="h-3 w-16 animate-pulse rounded bg-zinc-800" />
                    <div className="mt-2 h-5 w-24 animate-pulse rounded bg-zinc-800/80" />
                  </div>
                ))}
              </div>
            ) : marketData ? (
              <>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-3">
                    <p className="text-[11px] text-zinc-500">Live Price</p>
                    <p className="mt-1 font-mono text-base font-semibold text-zinc-100 tabular-nums">
                      {formatUsdPrice(marketData.priceUsd)}
                    </p>
                  </div>

                  <div className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-3">
                    <p className="text-[11px] text-zinc-500">24h Change</p>
                    <div className="mt-1 flex items-center gap-1.5 font-mono text-base font-semibold tabular-nums">
                      {change !== null ? (
                        <span
                          className={`inline-flex items-center gap-1 ${
                            isPositive
                              ? 'text-emerald-400'
                              : isNegative
                                ? 'text-rose-400'
                                : 'text-zinc-300'
                          }`}
                        >
                          {isPositive ? (
                            <TrendingUp className="h-4 w-4" />
                          ) : isNegative ? (
                            <TrendingDown className="h-4 w-4" />
                          ) : null}
                          {formatPercentChange(change)}
                        </span>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-3">
                    <p className="text-[11px] text-zinc-500">
                      Fully Diluted Val.
                    </p>
                    <p className="mt-1 font-mono text-base font-semibold text-zinc-100 tabular-nums">
                      {formatCompactUsd(marketData.fdvUsd)}
                    </p>
                  </div>

                  <div className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-3">
                    <p className="text-[11px] text-zinc-500">24h Volume</p>
                    <p className="mt-1 font-mono text-base font-semibold text-zinc-100 tabular-nums">
                      {formatCompactUsd(marketData.volume24hUsd)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800/70 bg-zinc-950/70 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 text-zinc-400">
                    <span className="text-zinc-500">Mint:</span>
                    <code className="font-mono text-zinc-300">
                      {shortenAddress(startup.tokenAddress!)}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyAddress}
                      className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
                    >
                      {copiedAddress ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>

                  {marketData.topPoolName && (
                    <span className="font-mono text-[11px] text-zinc-500">
                      Top pool: {marketData.topPoolName}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950/80 p-3.5 text-xs text-zinc-400">
                <p className="font-medium text-zinc-300">
                  Live market telemetry unavailable
                </p>
                <p className="mt-1 text-zinc-500">
                  {marketError ??
                    'CoinGecko did not return onchain pool data for this mint address.'}
                </p>
              </div>
            )}
          </section>

          {/* Card 2: Whale Concentration (Top 10 Holders) */}
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PieChart className="h-4 w-4 text-zinc-300" />
                <h3 className="text-xs font-semibold tracking-wider text-zinc-200 uppercase">
                  Whale Concentration (Top 10 Holders)
                </h3>
              </div>

              {hasToken &&
                holdersState?.status === 'success' &&
                holdersState.data.holders.length > 0 && (
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                      getConcentrationMeta(
                        holdersState.data.top10ConcentrationPct,
                      ).badgeClass
                    }`}
                  >
                    {
                      getConcentrationMeta(
                        holdersState.data.top10ConcentrationPct,
                      ).label
                    }
                  </span>
                )}
            </div>

            {!hasToken ? (
              <div className="mt-3 rounded-lg border border-dashed border-zinc-800 bg-zinc-950/70 p-4">
                <p className="text-sm font-medium text-zinc-300">
                  Pre-Token / No Onchain Holders
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                  Top-holder concentration diligence will appear automatically
                  once {startup.name} links a live Solana SPL token mint.
                </p>
              </div>
            ) : !holdersState || holdersState.status === 'loading' ? (
              <div className="mt-3 space-y-3">
                <div className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="h-7 w-24 animate-pulse rounded bg-zinc-800" />
                    <div className="h-4 w-28 animate-pulse rounded bg-zinc-800/70" />
                  </div>
                  <div className="mt-3 h-2 w-full animate-pulse rounded-full bg-zinc-800" />
                </div>
                <div className="space-y-2 rounded-lg border border-zinc-800/80 bg-zinc-950 p-3">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between gap-3 py-1"
                    >
                      <div className="h-3.5 w-36 animate-pulse rounded bg-zinc-800" />
                      <div className="h-3.5 w-14 animate-pulse rounded bg-zinc-800/70" />
                    </div>
                  ))}
                </div>
              </div>
            ) : holdersState.status === 'error' ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/80 p-3.5 text-xs text-zinc-400">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-zinc-300">
                    Top holder data unavailable
                  </p>
                  <p className="mt-1 text-zinc-500">{holdersState.error}</p>
                </div>
                {onRetryHolders && (
                  <button
                    type="button"
                    onClick={onRetryHolders}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </button>
                )}
              </div>
            ) : holdersState.data.holders.length === 0 ? (
              <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950/80 p-3.5 text-xs text-zinc-400">
                <p className="font-medium text-zinc-300">
                  No top holder distribution indexed yet
                </p>
                <p className="mt-1 text-zinc-500">
                  CoinGecko Analyst+ has not indexed holder rankings for this
                  Solana mint address yet.
                </p>
              </div>
            ) : (
              (() => {
                const { holders, top10ConcentrationPct } = holdersState.data
                const meta = getConcentrationMeta(top10ConcentrationPct)
                const clampedPct = Math.min(
                  100,
                  Math.max(0, top10ConcentrationPct),
                )
                const top5Holders = holders.slice(0, 5)

                return (
                  <div className="mt-3 space-y-3">
                    {/* Metric + horizontal progress bar */}
                    <div className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-3.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <p className="text-[11px] text-zinc-500">
                            Top {holders.length} Concentration
                          </p>
                          <p
                            className={`mt-0.5 font-mono text-2xl font-semibold tabular-nums ${meta.textClass}`}
                          >
                            {top10ConcentrationPct.toFixed(1)}%
                          </p>
                        </div>
                        <span className="font-mono text-[11px] text-zinc-500">
                          of total supply
                        </span>
                      </div>

                      <div
                        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-800"
                        role="progressbar"
                        aria-label="Top 10 holder concentration percentage"
                        aria-valuenow={Number(clampedPct.toFixed(1))}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                          style={{ width: `${clampedPct}%` }}
                        />
                      </div>

                      <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-zinc-600">
                        <span>0%</span>
                        <span>30% Distributed</span>
                        <span>60% Moderate</span>
                        <span>100%</span>
                      </div>
                    </div>

                    {/* Compact Top 5 Holders list */}
                    <div className="rounded-lg border border-zinc-800/80 bg-zinc-950">
                      <div className="flex items-center justify-between border-b border-zinc-800/80 px-3 py-2 text-[11px] font-medium text-zinc-500">
                        <span>Top {top5Holders.length} Holders</span>
                        <span>Share Owned</span>
                      </div>
                      <ul className="divide-y divide-zinc-800/70">
                        {top5Holders.map((holder) => (
                          <li
                            key={`${holder.rank}-${holder.address}`}
                            className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="w-6 shrink-0 font-mono text-[11px] text-zinc-500">
                                #{holder.rank}
                              </span>
                              <div className="min-w-0">
                                {holder.label ? (
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className="truncate font-medium text-zinc-200"
                                      title={holder.label}
                                    >
                                      {holder.label}
                                    </span>
                                    <span className="hidden shrink-0 font-mono text-[10px] text-zinc-500 sm:inline">
                                      {shortenAddress(holder.address)}
                                    </span>
                                  </div>
                                ) : (
                                  <span
                                    className="font-mono text-zinc-300"
                                    title={holder.address}
                                  >
                                    {shortenAddress(holder.address)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2.5">
                              <span className="font-mono text-xs font-medium text-zinc-200 tabular-nums">
                                {holder.percentage.toFixed(2)}%
                              </span>
                              <a
                                href={holder.explorerUrl}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`Inspect holder #${holder.rank} on explorer`}
                                className="rounded border border-zinc-800 bg-zinc-900 p-1 text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-100"
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )
              })()
            )}
          </section>

          {/* Card 3: AI 'What Actually Shipped' Digest */}
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <h3 className="text-xs font-semibold tracking-wider text-zinc-200 uppercase">
                  AI &ldquo;What Actually Shipped&rdquo; Digest
                </h3>
              </div>
              <span className="font-mono text-[11px] text-zinc-500">
                Updated {displayedUpdatedLabel}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              {displayedRepoSlug && displayedRepoUrl && (
                <a
                  href={displayedRepoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                >
                  <GitBranch className="h-3 w-3 text-zinc-500" />
                  {displayedRepoSlug}
                </a>
              )}
              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-400">
                <GitCommitHorizontal className="h-3 w-3 text-emerald-400" />
                {displayedCommits30d} commits (30d)
              </span>
              {hasLiveGithub ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-400">
                  <Tag className="h-3 w-3 text-sky-400" />
                  {githubActivity.activeRepos30d} active repos
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-400">
                  <Tag className="h-3 w-3 text-sky-400" />
                  {startup.shippingDigest.releases30d} releases
                </span>
              )}
            </div>

            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              {startup.shippingDigest.summary}
            </p>

            <ul className="mt-3 space-y-2 border-t border-zinc-800/80 pt-3">
              {startup.shippingDigest.highlights.map((highlight) => (
                <li
                  key={highlight}
                  className="flex items-start gap-2.5 text-xs leading-relaxed text-zinc-400"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/80" />
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>

            {/* Live GitHub Commits (30d) */}
            <div className="mt-4 rounded-lg border border-zinc-800/80 bg-zinc-950">
              <div className="flex items-center justify-between border-b border-zinc-800/80 px-3 py-2 text-[11px] font-medium text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <GitCommitHorizontal className="h-3.5 w-3.5 text-emerald-400" />
                  Live GitHub Commits (30d)
                </span>
                {hasLiveGithub && githubActivity.topRepoName && (
                  <span className="font-mono text-[10px] text-zinc-500">
                    {githubActivity.topRepoName}
                  </span>
                )}
              </div>

              {!startup.githubOrg ? (
                <p className="px-3 py-2.5 text-xs text-zinc-500">
                  No public GitHub organization linked for live commit tracking.
                </p>
              ) : isLoadingGithub ? (
                <div className="space-y-2 p-3">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="h-3.5 w-48 animate-pulse rounded bg-zinc-800" />
                      <div className="h-3 w-12 animate-pulse rounded bg-zinc-800/70" />
                    </div>
                  ))}
                </div>
              ) : hasLiveGithub && githubActivity.recentCommits.length > 0 ? (
                <ul className="divide-y divide-zinc-800/70">
                  {githubActivity.recentCommits.map((commit, index) => (
                    <li key={`${commit.url}-${index}`}>
                      <a
                        href={commit.url}
                        target="_blank"
                        rel="noreferrer"
                        className="group flex items-center justify-between gap-3 px-3 py-2 text-xs transition hover:bg-zinc-900/70"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {commit.sha && (
                            <code className="shrink-0 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                              {commit.sha}
                            </code>
                          )}
                          <span className="truncate text-zinc-300 group-hover:text-white">
                            {commit.message}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-zinc-500">
                          <span>{formatRelativeTime(commit.date)}</span>
                          <ExternalLink className="h-3 w-3 text-zinc-600 transition group-hover:text-zinc-300" />
                        </div>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : hasLiveGithub ? (
                <p className="px-3 py-2.5 text-xs text-zinc-500">
                  No public commits pushed to{' '}
                  <span className="font-mono text-zinc-400">
                    {githubActivity.topRepoName ?? startup.githubOrg}
                  </span>{' '}
                  in the last 30 days.
                </p>
              ) : githubActivity?.status === 'not_found' ? (
                <p className="px-3 py-2.5 text-xs text-zinc-500">
                  Public GitHub org{' '}
                  <span className="font-mono text-zinc-400">
                    {startup.githubOrg}
                  </span>{' '}
                  is not publicly indexed yet.
                </p>
              ) : (
                <p className="px-3 py-2.5 text-xs text-zinc-500">
                  {githubActivity?.error ??
                    githubError ??
                    'Live GitHub commit feed temporarily unavailable.'}
                </p>
              )}
            </div>
          </section>

          {/* Card 3: Founder Track Record */}
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-zinc-300" />
                <h3 className="text-xs font-semibold tracking-wider text-zinc-200 uppercase">
                  Founder Track Record
                </h3>
              </div>
              <span className="font-mono text-[11px] text-zinc-500">
                {startup.founders.length}{' '}
                {startup.founders.length === 1 ? 'profile' : 'profiles'}
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {startup.founders.map((founder) => (
                <div
                  key={founder.name}
                  className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-zinc-100">
                          {founder.name}
                        </span>
                        {founder.verified && (
                          <BadgeCheck className="h-4 w-4 text-emerald-400" />
                        )}
                      </div>
                      <p className="text-xs text-zinc-500">
                        {founder.role}
                        {founder.handle ? ` · ${founder.handle}` : ''}
                      </p>
                    </div>

                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                        founder.verified
                          ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-500'
                      }`}
                    >
                      {founder.verified ? 'VERIFIED' : 'UNVERIFIED'}
                    </span>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    {founder.bio}
                  </p>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {founder.trackRecord.map((item) => (
                      <span
                        key={item}
                        className="rounded border border-zinc-800 bg-zinc-900/70 px-2 py-0.5 text-[11px] text-zinc-300"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Card 5: Category Peers Comps Card */}
          {categoryPeers.rows.length > 1 && (
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-zinc-300" />
                  <h3 className="text-xs font-semibold tracking-wider text-zinc-200 uppercase">
                    Category Peers{' '}
                    <span className="text-zinc-600">·</span>{' '}
                    <span className="text-zinc-400">Same Window</span>
                  </h3>
                </div>
                {categoryPeers.primaryCategory && (
                  <span className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                    {categoryPeers.primaryCategory} cohort
                  </span>
                )}
              </div>

              <div className="mt-3 overflow-hidden rounded-lg border border-zinc-800/80 bg-zinc-950">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-zinc-800/80 bg-zinc-900/50 font-mono text-[10px] font-medium tracking-wider text-zinc-500 uppercase">
                        <th className="py-2 pr-2 pl-3 whitespace-nowrap">
                          Project
                        </th>
                        <th className="px-2 py-2 text-right whitespace-nowrap">
                          24h %
                        </th>
                        <th className="px-2 py-2 text-right whitespace-nowrap">
                          FDV
                        </th>
                        <th className="py-2 pr-3 pl-2 text-right whitespace-nowrap">
                          30d Commits
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70">
                      {categoryPeers.rows.map((peer) => {
                        const isCurrent = peer.id === startup.id
                        const peerToken = peer.tokenAddress
                          ? allMarketData[peer.tokenAddress]
                          : undefined
                        const peerGithub = peer.githubOrg
                          ? allGithubActivity[peer.githubOrg]
                          : undefined
                        const peerChange = peerToken?.priceChange24h ?? null
                        const peerIsPos = peerChange !== null && peerChange >= 0
                        const peerIsNeg = peerChange !== null && peerChange < 0

                        const peerCommitsLabel =
                          peerGithub?.status === 'ok'
                            ? peerGithub.commits30d >= 1
                              ? `${peerGithub.commits30d}`
                              : peerGithub.lastPushAt &&
                                  isWithinDays(peerGithub.lastPushAt, 14)
                                ? `Push ${formatRelativeTime(peerGithub.lastPushAt)}`
                                : '0'
                            : peerGithub?.status === 'not_found' ||
                                !peer.githubOrg
                              ? '—'
                              : `${peer.shippingDigest.commits30d}`

                        return (
                          <tr
                            key={peer.id}
                            onClick={
                              isCurrent
                                ? undefined
                                : () => onSelectStartup(peer)
                            }
                            className={
                              isCurrent
                                ? 'bg-emerald-500/[0.08]'
                                : 'group cursor-pointer transition-colors hover:bg-zinc-900/70'
                            }
                          >
                            <td className="py-2.5 pr-2 pl-3 text-xs">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`truncate font-medium ${
                                    isCurrent
                                      ? 'text-emerald-200'
                                      : 'text-zinc-200 group-hover:text-white'
                                  }`}
                                >
                                  {peer.name}
                                </span>
                                {isCurrent ? (
                                  <span className="shrink-0 rounded border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-emerald-300 uppercase">
                                    Viewing
                                  </span>
                                ) : (
                                  <ArrowUpRight className="h-3 w-3 shrink-0 text-zinc-600 transition group-hover:text-emerald-400" />
                                )}
                              </div>
                            </td>

                            <td className="px-2 py-2.5 text-right font-mono text-[11px] whitespace-nowrap tabular-nums">
                              {!peer.tokenAddress ? (
                                <span className="text-zinc-600">Pre-token</span>
                              ) : peerChange !== null ? (
                                <span
                                  className={
                                    peerIsNeg
                                      ? 'text-rose-400'
                                      : peerIsPos
                                        ? 'text-emerald-400'
                                        : 'text-zinc-400'
                                  }
                                >
                                  {formatPercentChange(peerChange)}
                                </span>
                              ) : (
                                <span className="text-zinc-600">—</span>
                              )}
                            </td>

                            <td className="px-2 py-2.5 text-right font-mono text-[11px] whitespace-nowrap text-zinc-300 tabular-nums">
                              {peer.tokenAddress
                                ? formatCompactUsd(peerToken?.fdvUsd)
                                : '—'}
                            </td>

                            <td className="py-2.5 pr-3 pl-2 text-right font-mono text-[11px] whitespace-nowrap tabular-nums">
                              <span
                                className={
                                  peerGithub?.status === 'ok' &&
                                  (peerGithub.commits30d >= 1 ||
                                    isWithinDays(peerGithub.lastPushAt, 14))
                                    ? 'text-emerald-400'
                                    : 'text-zinc-500'
                                }
                              >
                                {peerCommitsLabel}
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Sticky Footer with Claim / Verify Profile */}
        <footer className="border-t border-zinc-800 bg-zinc-950 px-6 py-4">
          {showClaimForm ? (
            claimSubmitted ? (
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    Verification request logged for {startup.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowClaimForm(false)}
                    className="text-emerald-300/80 underline hover:text-emerald-200"
                  >
                    Done
                  </button>
                </div>
                <p className="mt-1 text-emerald-200/80">
                  We queued verification for{' '}
                  <span className="font-mono">{claimHandle}</span>. GitHub org
                  ownership &amp; wallet signature verification will unlock in
                  the next release.
                </p>
              </div>
            ) : (
              <form onSubmit={handleClaimSubmit} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="claim-handle"
                    className="text-xs font-medium text-zinc-300"
                  >
                    Verify via X handle, GitHub username, or work email
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowClaimForm(false)}
                    className="text-xs text-zinc-500 hover:text-zinc-300"
                  >
                    Cancel
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    id="claim-handle"
                    type="text"
                    value={claimHandle}
                    onChange={(event) => setClaimHandle(event.target.value)}
                    placeholder="@founder or founder@startup.xyz"
                    className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-zinc-100 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-white"
                  >
                    Submit
                  </button>
                </div>
              </form>
            )
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-zinc-500">
                Founder or core contributor at {startup.name}?
              </p>
              <button
                type="button"
                onClick={() => setShowClaimForm(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:border-emerald-400/50 hover:bg-emerald-500/20 hover:text-emerald-200"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Claim / Verify Profile
              </button>
            </div>
          )}
        </footer>
      </aside>
    </div>
  )
}
