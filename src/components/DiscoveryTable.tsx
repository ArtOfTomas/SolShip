import { useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  GitCommitHorizontal,
  SearchX,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import {
  formatCompactUsd,
  formatPercentChange,
  formatUsdPrice,
  shortenAddress,
} from '../lib/coingecko'
import {
  computeDivergenceSignal,
  computeLiveShippingStatus,
  formatLiveCommitCadence,
} from '../lib/github'
import type {
  GitHubOrgActivity,
  LiveTokenMarketData,
  ShippingStatus,
  Startup,
  StartupCategory,
} from '../types/startup'
import { DivergenceBadge } from './DivergenceBadge'

interface DiscoveryTableProps {
  startups: Startup[]
  marketData: Record<string, LiveTokenMarketData>
  isLoadingMarket: boolean
  marketError: string | null
  githubActivity: Record<string, GitHubOrgActivity>
  isLoadingGithub: boolean
  selectedStartupId: string | null
  onSelectStartup: (startup: Startup) => void
  onResetFilters: () => void
}

const CATEGORY_STYLES: Record<StartupCategory, string> = {
  DeFi: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
  AI: 'border-violet-500/20 bg-violet-500/10 text-violet-300',
  ANZ: 'border-sky-500/20 bg-sky-500/10 text-sky-300',
  Seeker: 'border-amber-500/20 bg-amber-500/10 text-amber-300',
}

const SHIPPING_STATUS_STYLES: Record<
  ShippingStatus,
  { badge: string; dot: string }
> = {
  'High Velocity': {
    badge: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
  },
  Active: {
    badge: 'border-sky-500/25 bg-sky-500/10 text-sky-300',
    dot: 'bg-sky-400',
  },
  'Early Build': {
    badge: 'border-zinc-700 bg-zinc-900 text-zinc-300',
    dot: 'bg-zinc-400',
  },
  'Quiet / Private': {
    badge: 'border-zinc-800 bg-zinc-900/90 text-zinc-400',
    dot: 'bg-zinc-500',
  },
}

function StartupAvatar({
  name,
  imageUrl,
}: {
  name: string
  imageUrl: string | null
}) {
  const [imageFailed, setImageFailed] = useState(false)
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  if (imageUrl && !imageFailed) {
    return (
      <img
        src={imageUrl}
        alt={`${name} icon`}
        onError={() => setImageFailed(true)}
        className="h-9 w-9 shrink-0 rounded-lg border border-zinc-800 bg-zinc-900 object-cover"
      />
    )
  }

  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 font-mono text-xs font-semibold text-zinc-300">
      {initials}
    </div>
  )
}

export function DiscoveryTable({
  startups,
  marketData,
  isLoadingMarket,
  marketError,
  githubActivity,
  isLoadingGithub,
  selectedStartupId,
  onSelectStartup,
  onResetFilters,
}: DiscoveryTableProps) {
  if (startups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 px-6 py-16 text-center">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400">
          <SearchX className="h-5 w-5" />
        </div>
        <p className="text-sm font-medium text-zinc-200">
          No matching Solana startups
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          Try adjusting your search query or switching category filters.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
        >
          Reset filters
        </button>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-950">
      <div className="overflow-x-auto lg:overflow-visible">
        <table className="w-full min-w-[900px] border-separate border-spacing-0 text-left">
          <thead>
            <tr className="text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
              <th className="rounded-tl-xl border-b border-zinc-800 bg-zinc-900 py-3 pr-4 pl-4 whitespace-nowrap sm:pl-5 lg:sticky lg:top-16 lg:z-20">
                Startup
              </th>
              <th className="border-b border-zinc-800 bg-zinc-900 px-4 py-3 text-right whitespace-nowrap lg:sticky lg:top-16 lg:z-20">
                Live Price &amp; 24h %
              </th>
              <th className="border-b border-zinc-800 bg-zinc-900 px-4 py-3 text-right whitespace-nowrap lg:sticky lg:top-16 lg:z-20">
                FDV / 24h Vol
              </th>
              <th className="border-b border-zinc-800 bg-zinc-900 px-4 py-3 whitespace-nowrap lg:sticky lg:top-16 lg:z-20">
                Shipping Status
              </th>
              <th className="border-b border-zinc-800 bg-zinc-900 px-4 py-3 whitespace-nowrap lg:sticky lg:top-16 lg:z-20">
                Signal
              </th>
              <th className="rounded-tr-xl border-b border-zinc-800 bg-zinc-900 py-3 pr-4 pl-4 text-right whitespace-nowrap sm:pr-5 lg:sticky lg:top-16 lg:z-20">
                Action
              </th>
            </tr>
          </thead>

          <tbody>
            {startups.map((startup, index) => {
              const isLastRow = index === startups.length - 1
              const cellBorderClass = isLastRow
                ? ''
                : 'border-b border-zinc-800/80'
              const token = startup.tokenAddress
                ? marketData[startup.tokenAddress]
                : undefined
              const orgActivity = startup.githubOrg
                ? githubActivity[startup.githubOrg]
                : undefined
              const commitCadence = formatLiveCommitCadence(
                orgActivity,
                startup.shippingDigest.cadenceLabel,
              )
              const divergenceSignal = computeDivergenceSignal({
                startup,
                marketData: token,
                githubActivity: orgActivity,
              })
              const isSelected = selectedStartupId === startup.id
              const hasToken = Boolean(startup.tokenAddress)
              const change = token?.priceChange24h ?? null
              const isPositive = change !== null && change > 0
              const isNegative = change !== null && change < 0
              const liveShippingStatus = computeLiveShippingStatus(
                startup,
                orgActivity,
              )
              const statusStyle = SHIPPING_STATUS_STYLES[liveShippingStatus]

              return (
                <tr
                  key={startup.id}
                  tabIndex={0}
                  role="button"
                  aria-label={`Open dossier for ${startup.name}`}
                  onClick={() => onSelectStartup(startup)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onSelectStartup(startup)
                    }
                  }}
                  className={`group cursor-pointer transition-colors outline-none focus-visible:bg-zinc-900/90 ${
                    isSelected
                      ? 'bg-zinc-900/80'
                      : 'bg-zinc-950 hover:bg-zinc-900/50'
                  }`}
                >
                  {/* Startup column */}
                  <td
                    className={`py-4 pr-4 pl-4 align-middle sm:pl-5 ${cellBorderClass} ${isLastRow ? 'rounded-bl-xl' : ''}`}
                  >
                    <div className="flex items-start gap-3">
                      <StartupAvatar
                        name={startup.name}
                        imageUrl={token?.imageUrl ?? null}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold tracking-tight text-zinc-100 group-hover:text-white">
                            {startup.name}
                          </span>
                          {token?.symbol ? (
                            <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-400">
                              ${token.symbol}
                            </span>
                          ) : !hasToken ? (
                            <span className="rounded border border-zinc-800 bg-zinc-900/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-500">
                              PRE-TOKEN
                            </span>
                          ) : (
                            <span className="rounded border border-zinc-800 bg-zinc-900/60 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
                              {shortenAddress(startup.tokenAddress!)}
                            </span>
                          )}
                        </div>

                        <p className="mt-1 line-clamp-1 max-w-md text-xs text-zinc-400">
                          {startup.tagline}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {startup.categories.map((category) => (
                            <span
                              key={category}
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${CATEGORY_STYLES[category]}`}
                            >
                              {category}
                            </span>
                          ))}
                          <span className="text-[11px] text-zinc-600">·</span>
                          <span className="text-[11px] text-zinc-500">
                            {startup.stage}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Live Price & 24h % column */}
                  <td
                    className={`px-4 py-4 text-right align-middle ${cellBorderClass}`}
                  >
                    {!hasToken ? (
                      <div className="flex flex-col items-end">
                        <span className="font-mono text-xs text-zinc-500">
                          Pre-token
                        </span>
                        <span className="mt-1 text-[11px] text-zinc-600">
                          No mint linked
                        </span>
                      </div>
                    ) : isLoadingMarket ? (
                      <div className="flex flex-col items-end gap-1.5">
                        <div className="h-4 w-20 animate-pulse rounded bg-zinc-800" />
                        <div className="h-4 w-14 animate-pulse rounded bg-zinc-800/70" />
                      </div>
                    ) : token ? (
                      <div className="flex flex-col items-end">
                        <span className="font-mono text-sm font-medium text-zinc-100 tabular-nums">
                          {formatUsdPrice(token.priceUsd)}
                        </span>
                        {change !== null ? (
                          <span
                            className={`mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                              isPositive
                                ? 'bg-emerald-500/10 text-emerald-400'
                                : isNegative
                                  ? 'bg-rose-500/10 text-rose-400'
                                  : 'bg-zinc-800 text-zinc-400'
                            }`}
                          >
                            {isPositive ? (
                              <TrendingUp className="h-3 w-3" />
                            ) : isNegative ? (
                              <TrendingDown className="h-3 w-3" />
                            ) : (
                              <Activity className="h-3 w-3" />
                            )}
                            {formatPercentChange(change)}
                          </span>
                        ) : (
                          <span className="mt-1 font-mono text-[11px] text-zinc-500">
                            —
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col items-end">
                        <span className="font-mono text-xs text-zinc-500">
                          —
                        </span>
                        <span className="mt-1 text-[11px] text-zinc-600">
                          {marketError ? 'Feed unavailable' : 'Not indexed'}
                        </span>
                      </div>
                    )}
                  </td>

                  {/* FDV / 24h Vol column */}
                  <td
                    className={`px-4 py-4 text-right align-middle ${cellBorderClass}`}
                  >
                    {!hasToken ? (
                      <div className="flex flex-col items-end font-mono text-xs text-zinc-600">
                        <span>—</span>
                        <span className="mt-1 text-[11px]">Unlisted</span>
                      </div>
                    ) : isLoadingMarket ? (
                      <div className="flex flex-col items-end gap-1.5">
                        <div className="h-4 w-16 animate-pulse rounded bg-zinc-800" />
                        <div className="h-3.5 w-20 animate-pulse rounded bg-zinc-800/70" />
                      </div>
                    ) : token ? (
                      <div className="flex flex-col items-end font-mono tabular-nums">
                        <span className="text-sm font-medium text-zinc-200">
                          {formatCompactUsd(token.fdvUsd)}
                        </span>
                        <span className="mt-1 text-[11px] text-zinc-500">
                          Vol {formatCompactUsd(token.volume24hUsd)}
                        </span>
                      </div>
                    ) : (
                      <span className="font-mono text-xs text-zinc-600">—</span>
                    )}
                  </td>

                  {/* Shipping Status column */}
                  <td className={`px-4 py-4 align-middle ${cellBorderClass}`}>
                    <div className="flex flex-col items-start gap-1.5">
                      {isLoadingGithub && startup.githubOrg ? (
                        <div className="h-5 w-24 animate-pulse rounded-full bg-zinc-800/80" />
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${statusStyle.badge}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                          />
                          {liveShippingStatus}
                        </span>
                      )}
                      {isLoadingGithub && startup.githubOrg ? (
                        <div className="h-3.5 w-28 animate-pulse rounded bg-zinc-800/80" />
                      ) : (
                        <span
                          title={
                            commitCadence.isLive && orgActivity?.topRepoName
                              ? `Live GitHub commits on ${startup.githubOrg}/${orgActivity.topRepoName}`
                              : 'Estimated 30d cadence from dossier'
                          }
                          className="inline-flex items-center gap-1 font-mono text-[11px] whitespace-nowrap text-zinc-400"
                        >
                          <GitCommitHorizontal
                            className={`h-3 w-3 ${
                              commitCadence.isLive
                                ? 'text-emerald-400/80'
                                : 'text-zinc-600'
                            }`}
                          />
                          {commitCadence.label}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Signal / Divergence column */}
                  <td className={`px-4 py-4 align-middle ${cellBorderClass}`}>
                    {isLoadingGithub || (hasToken && isLoadingMarket) ? (
                      <div className="h-6 w-32 animate-pulse rounded-full bg-zinc-800/80" />
                    ) : (
                      <DivergenceBadge signal={divergenceSignal} />
                    )}
                  </td>

                  {/* Action column */}
                  <td
                    className={`py-4 pr-4 pl-4 text-right align-middle sm:pr-5 ${cellBorderClass} ${isLastRow ? 'rounded-br-xl' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        onSelectStartup(startup)
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition group-hover:border-zinc-700 group-hover:bg-zinc-800 group-hover:text-zinc-100"
                    >
                      View Dossier
                      <ArrowUpRight className="h-3.5 w-3.5 text-zinc-500 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-200" />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
