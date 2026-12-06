import { ArrowUpRight, Flame } from 'lucide-react'
import { formatPercentChange } from '../lib/coingecko'
import { formatRelativeTime, isWithinDays } from '../lib/github'
import { selectSpotlightStartups } from '../lib/research'
import type {
  GitHubOrgActivity,
  LiveTokenMarketData,
  Startup,
  StartupCategory,
} from '../types/startup'

interface SpotlightStripProps {
  startups: Startup[]
  marketData: Record<string, LiveTokenMarketData>
  isLoadingMarket: boolean
  githubActivity: Record<string, GitHubOrgActivity>
  isLoadingGithub: boolean
  onSelectStartup: (startup: Startup) => void
}

const CATEGORY_STYLES: Record<StartupCategory, string> = {
  DeFi: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
  AI: 'border-violet-500/20 bg-violet-500/10 text-violet-300',
  ANZ: 'border-sky-500/20 bg-sky-500/10 text-sky-300',
  Seeker: 'border-amber-500/20 bg-amber-500/10 text-amber-300',
}

function getPrimaryCategory(startup: Startup): StartupCategory {
  const priority: StartupCategory[] = ['DeFi', 'AI', 'Seeker', 'ANZ']
  for (const cat of priority) {
    if (startup.categories.includes(cat)) {
      return cat
    }
  }
  return startup.categories[0] ?? 'DeFi'
}

function formatSpotlightShipping(
  startup: Startup,
  activity?: GitHubOrgActivity,
): { value: string; toneClass: string } {
  if (activity?.status === 'ok') {
    if (activity.commits30d >= 1) {
      const unit = activity.commits30d === 1 ? 'commit' : 'commits'
      return {
        value: `${activity.commits30d} ${unit}`,
        toneClass: 'text-emerald-400',
      }
    }
    if (activity.lastPushAt && isWithinDays(activity.lastPushAt, 14)) {
      return {
        value: `Push ${formatRelativeTime(activity.lastPushAt)}`,
        toneClass: 'text-cyan-300',
      }
    }
    return {
      value: activity.lastPushAt
        ? `Push ${formatRelativeTime(activity.lastPushAt)}`
        : '0 commits',
      toneClass: 'text-zinc-500',
    }
  }

  if (activity?.status === 'not_found' || !startup.githubOrg) {
    return {
      value: 'Unlinked',
      toneClass: 'text-zinc-500',
    }
  }

  return {
    value: `${startup.shippingDigest.commits30d} commits`,
    toneClass: 'text-cyan-300',
  }
}

export function SpotlightStrip({
  startups,
  marketData,
  isLoadingMarket,
  githubActivity,
  isLoadingGithub,
  onSelectStartup,
}: SpotlightStripProps) {
  const spotlightStartups = selectSpotlightStartups(
    startups,
    marketData,
    githubActivity,
    3,
  )

  if (spotlightStartups.length === 0) {
    return null
  }

  return (
    <section aria-label="Price vs. Shipping Spotlight" className="mt-5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="h-3.5 w-3.5 text-emerald-400" />
          <h2 className="font-mono text-[11px] font-semibold tracking-wider text-zinc-300 uppercase">
            Price vs. Shipping <span className="text-zinc-600">·</span>{' '}
            <span className="text-zinc-400">Top-3 Spotlight</span>
          </h2>
        </div>
        <span className="hidden font-mono text-[10px] tracking-wider text-zinc-500 uppercase sm:inline">
          Divergence &amp; Active Builders
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {spotlightStartups.map((startup) => {
          const token = startup.tokenAddress
            ? marketData[startup.tokenAddress]
            : undefined
          const activity = startup.githubOrg
            ? githubActivity[startup.githubOrg]
            : undefined
          const primaryCategory = getPrimaryCategory(startup)
          const hasToken = Boolean(startup.tokenAddress)
          const change = token?.priceChange24h ?? null
          const isPositive = change !== null && change >= 0
          const isNegative = change !== null && change < 0
          const shipping = formatSpotlightShipping(startup, activity)

          return (
            <button
              key={startup.id}
              type="button"
              onClick={() => onSelectStartup(startup)}
              className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 text-left transition hover:border-emerald-500/40 hover:bg-zinc-900"
            >
              {/* Left: Identity + primary category */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-semibold tracking-tight text-zinc-100 group-hover:text-white">
                    {startup.name}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-600 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-emerald-400" />
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {token?.symbol ? (
                    <span className="rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-300">
                      ${token.symbol}
                    </span>
                  ) : !hasToken ? (
                    <span className="rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
                      PRE-TOKEN
                    </span>
                  ) : null}
                  <span
                    className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${CATEGORY_STYLES[primaryCategory]}`}
                  >
                    {primaryCategory}
                  </span>
                </div>
              </div>

              {/* Right: Two bold side-by-side metrics */}
              <div className="flex shrink-0 items-center gap-3.5 border-l border-zinc-800/90 pl-3.5">
                <div className="text-right">
                  <p className="font-mono text-[9px] font-medium tracking-wider text-zinc-500 uppercase">
                    24H PRICE
                  </p>
                  {!hasToken ? (
                    <p className="mt-1 font-mono text-xs font-semibold text-zinc-400">
                      Pre-token
                    </p>
                  ) : isLoadingMarket ? (
                    <div className="mt-1.5 ml-auto h-4 w-14 animate-pulse rounded bg-zinc-800" />
                  ) : change !== null ? (
                    <p
                      className={`mt-1 font-mono text-xs font-semibold tabular-nums ${
                        isNegative
                          ? 'text-rose-400'
                          : isPositive
                            ? 'text-emerald-400'
                            : 'text-zinc-300'
                      }`}
                    >
                      <span className="mr-0.5 text-[9px]" aria-hidden="true">
                        {isNegative ? '▼' : '▲'}
                      </span>
                      {formatPercentChange(change)}
                    </p>
                  ) : (
                    <p className="mt-1 font-mono text-xs font-semibold text-zinc-500">
                      —
                    </p>
                  )}
                </div>

                <div className="text-right">
                  <p className="font-mono text-[9px] font-medium tracking-wider text-zinc-500 uppercase">
                    30D SHIPPING
                  </p>
                  {isLoadingGithub && startup.githubOrg ? (
                    <div className="mt-1.5 ml-auto h-4 w-16 animate-pulse rounded bg-zinc-800" />
                  ) : (
                    <p
                      className={`mt-1 font-mono text-xs font-semibold whitespace-nowrap tabular-nums ${shipping.toneClass}`}
                    >
                      {shipping.value}
                    </p>
                  )}
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
