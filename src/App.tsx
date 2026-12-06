import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Radar,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { DiscoveryTable } from './components/DiscoveryTable'
import { SpotlightStrip } from './components/SpotlightStrip'
import { StartupDossierDrawer } from './components/StartupDossierDrawer'
import startupsJson from './data/startups.json'
import {
  fetchTokenHolders,
  fetchTokenMarketData,
  formatCompactUsd,
} from './lib/coingecko'
import { fetchGitHubActivity } from './lib/github'
import type {
  FilterCategory,
  GitHubOrgActivity,
  LiveTokenMarketData,
  Startup,
  TokenHoldersCacheEntry,
} from './types/startup'

const STARTUPS = startupsJson as Startup[]

const FILTER_CATEGORIES: FilterCategory[] = [
  'All',
  'ANZ',
  'Seeker',
  'DeFi',
  'AI',
]

export function App() {
  const [selectedCategory, setSelectedCategory] =
    useState<FilterCategory>('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedStartupId, setSelectedStartupId] = useState<string | null>(
    null,
  )

  const tokenAddresses = useMemo(
    () =>
      STARTUPS.map((startup) => startup.tokenAddress).filter(
        (address): address is string =>
          typeof address === 'string' && address.trim().length > 0,
      ),
    [],
  )

  const githubOrgs = useMemo(
    () =>
      Array.from(
        new Set(
          STARTUPS.map((startup) => startup.githubOrg).filter(
            (org): org is string =>
              typeof org === 'string' && org.trim().length > 0,
          ),
        ),
      ),
    [],
  )

  const [marketData, setMarketData] = useState<
    Record<string, LiveTokenMarketData>
  >({})
  const [isLoadingMarket, setIsLoadingMarket] = useState(
    () => tokenAddresses.length > 0,
  )
  const [marketError, setMarketError] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null)

  const [githubActivity, setGithubActivity] = useState<
    Record<string, GitHubOrgActivity>
  >({})
  const [isLoadingGithub, setIsLoadingGithub] = useState(
    () => githubOrgs.length > 0,
  )
  const [githubError, setGithubError] = useState<string | null>(null)

  const [holdersCache, setHoldersCache] = useState<
    Record<string, TokenHoldersCacheEntry>
  >({})

  const searchInputRef = useRef<HTMLInputElement>(null)
  const activeFetchRef = useRef<AbortController | null>(null)
  const activeGithubFetchRef = useRef<AbortController | null>(null)
  const inFlightHoldersRef = useRef<Set<string>>(new Set())

  // Fetch /api/token-data?addresses=... once on load
  useEffect(() => {
    if (tokenAddresses.length === 0) {
      return
    }

    const controller = new AbortController()
    activeFetchRef.current = controller

    fetchTokenMarketData(tokenAddresses, controller.signal)
      .then((hydrated) => {
        if (controller.signal.aborted) {
          return
        }
        setMarketData(hydrated)
        setMarketError(null)
        setLastSyncedAt(new Date())
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        const message =
          error instanceof Error
            ? error.message
            : 'Unable to load live CoinGecko market telemetry.'
        setMarketError(message)
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingMarket(false)
        }
      })

    return () => controller.abort()
  }, [tokenAddresses])

  // Fetch /api/github-activity?orgs=... once on load
  useEffect(() => {
    if (githubOrgs.length === 0) {
      return
    }

    const controller = new AbortController()
    activeGithubFetchRef.current = controller

    fetchGitHubActivity(githubOrgs, controller.signal)
      .then((activityMap) => {
        if (controller.signal.aborted) {
          return
        }
        setGithubActivity(activityMap)
        setGithubError(null)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        const message =
          error instanceof Error
            ? error.message
            : 'Unable to load live GitHub velocity.'
        setGithubError(message)
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingGithub(false)
        }
      })

    return () => controller.abort()
  }, [githubOrgs])

  const handleRefreshAll = async () => {
    const tasks: Promise<void>[] = []

    if (tokenAddresses.length > 0) {
      activeFetchRef.current?.abort()
      const controller = new AbortController()
      activeFetchRef.current = controller

      setIsLoadingMarket(true)
      setMarketError(null)

      tasks.push(
        fetchTokenMarketData(tokenAddresses, controller.signal)
          .then((hydrated) => {
            if (controller.signal.aborted) {
              return
            }
            setMarketData(hydrated)
            setLastSyncedAt(new Date())
          })
          .catch((error: unknown) => {
            if (controller.signal.aborted) {
              return
            }
            const message =
              error instanceof Error
                ? error.message
                : 'Unable to load live CoinGecko market telemetry.'
            setMarketError(message)
          })
          .finally(() => {
            if (!controller.signal.aborted) {
              setIsLoadingMarket(false)
            }
          }),
      )
    }

    if (githubOrgs.length > 0) {
      activeGithubFetchRef.current?.abort()
      const controller = new AbortController()
      activeGithubFetchRef.current = controller

      setIsLoadingGithub(true)
      setGithubError(null)

      tasks.push(
        fetchGitHubActivity(githubOrgs, controller.signal)
          .then((activityMap) => {
            if (controller.signal.aborted) {
              return
            }
            setGithubActivity(activityMap)
          })
          .catch((error: unknown) => {
            if (controller.signal.aborted) {
              return
            }
            const message =
              error instanceof Error
                ? error.message
                : 'Unable to load live GitHub velocity.'
            setGithubError(message)
          })
          .finally(() => {
            if (!controller.signal.aborted) {
              setIsLoadingGithub(false)
            }
          }),
      )
    }

    await Promise.all(tasks)
  }

  // Press "/" anywhere outside an input to focus search
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const categoryCounts = useMemo(() => {
    const counts: Record<FilterCategory, number> = {
      All: STARTUPS.length,
      ANZ: 0,
      Seeker: 0,
      DeFi: 0,
      AI: 0,
    }
    for (const startup of STARTUPS) {
      for (const category of startup.categories) {
        counts[category] += 1
      }
    }
    return counts
  }, [])

  const filteredStartups = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()

    return STARTUPS.filter((startup) => {
      const matchesCategory =
        selectedCategory === 'All' ||
        startup.categories.includes(selectedCategory)

      if (!matchesCategory) {
        return false
      }

      if (!normalizedQuery) {
        return true
      }

      const token = startup.tokenAddress
        ? marketData[startup.tokenAddress]
        : undefined

      const haystack = [
        startup.name,
        startup.tagline,
        startup.stage,
        startup.githubOrg,
        startup.githubMainRepo,
        startup.tokenAddress ?? '',
        token?.symbol ?? '',
        ...startup.categories,
        ...startup.founders.map((founder) => founder.name),
      ]
        .join(' ')
        .toLowerCase()

      return haystack.includes(normalizedQuery)
    })
  }, [selectedCategory, searchQuery, marketData])

  const selectedStartup = useMemo(
    () => STARTUPS.find((item) => item.id === selectedStartupId) ?? null,
    [selectedStartupId],
  )

  const loadTokenHolders = (address: string, force = false) => {
    const cleanAddress = address.trim()
    if (!cleanAddress) {
      return
    }

    const existing = holdersCache[cleanAddress]
    if (!force && existing?.status === 'success') {
      return
    }

    if (inFlightHoldersRef.current.has(cleanAddress)) {
      return
    }

    inFlightHoldersRef.current.add(cleanAddress)
    setHoldersCache((prev) => ({
      ...prev,
      [cleanAddress]: { status: 'loading' },
    }))

    void fetchTokenHolders(cleanAddress)
      .then((data) => {
        setHoldersCache((prev) => ({
          ...prev,
          [cleanAddress]: { status: 'success', data },
        }))
      })
      .catch((error: unknown) => {
        const message =
          error instanceof Error
            ? error.message
            : 'Unable to load top token holders.'
        setHoldersCache((prev) => ({
          ...prev,
          [cleanAddress]: { status: 'error', error: message },
        }))
      })
      .finally(() => {
        inFlightHoldersRef.current.delete(cleanAddress)
      })
  }

  const handleSelectStartup = (startup: Startup) => {
    setSelectedStartupId(startup.id)
    if (startup.tokenAddress) {
      loadTokenHolders(startup.tokenAddress)
    }
  }

  const selectedMarketData = selectedStartup?.tokenAddress
    ? marketData[selectedStartup.tokenAddress]
    : undefined

  const selectedHoldersState = selectedStartup?.tokenAddress
    ? holdersCache[selectedStartup.tokenAddress]
    : undefined

  const selectedGithubActivity = selectedStartup?.githubOrg
    ? githubActivity[selectedStartup.githubOrg]
    : undefined

  const terminalMetrics = useMemo(() => {
    let totalFdv = 0
    let totalVol24h = 0
    let hasFdv = false
    let hasVol = false

    for (const address of tokenAddresses) {
      const token = marketData[address]
      if (!token) {
        continue
      }
      if (token.fdvUsd !== null) {
        totalFdv += token.fdvUsd
        hasFdv = true
      }
      if (token.volume24hUsd !== null) {
        totalVol24h += token.volume24hUsd
        hasVol = true
      }
    }

    return {
      trackedCount: STARTUPS.length,
      tokenizedCount: tokenAddresses.length,
      totalFdv: hasFdv ? totalFdv : null,
      totalVol24h: hasVol ? totalVol24h : null,
    }
  }, [marketData, tokenAddresses])

  const handleResetFilters = () => {
    setSelectedCategory('All')
    setSearchQuery('')
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100 selection:bg-emerald-500/30 selection:text-emerald-100">
      {/* Top Terminal Header */}
      <header className="relative z-30 h-16 border-b border-zinc-800/90 bg-zinc-950/95 backdrop-blur-md lg:sticky lg:top-0">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <Radar className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-zinc-100">
                  SolShip
                </span>
                <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                  v1
                </span>
              </div>
              <p className="hidden text-[11px] text-zinc-500 sm:block">
                Solana Onchain Startup Discovery Terminal
              </p>
            </div>
          </div>

          {/* Live Feed Status & Refresh */}
          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1 text-[11px] sm:inline-flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isLoadingMarket
                    ? 'animate-pulse bg-amber-400'
                    : marketError
                      ? 'bg-rose-400'
                      : 'bg-emerald-400'
                }`}
              />
              <span className="font-mono text-zinc-400">
                {isLoadingMarket
                  ? 'SYNCING FEED'
                  : marketError
                    ? 'FEED DEGRADED'
                    : 'SOLANA LIVE'}
              </span>
              {lastSyncedAt && !isLoadingMarket && (
                <span className="font-mono text-zinc-600">
                  ·{' '}
                  {lastSyncedAt.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleRefreshAll()}
              disabled={isLoadingMarket || isLoadingGithub}
              aria-label="Refresh live market and GitHub data"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingMarket || isLoadingGithub ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-7 sm:px-6">
        {/* Title + KPI strip */}
        <section className="flex flex-col justify-between gap-6 border-b border-zinc-800/80 pb-6 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-100 sm:text-3xl">
              Discover what&rsquo;s actually shipping on Solana.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Live SPL market telemetry paired with verified engineering
              velocity and founder track records. Click any row to open its full
              dossier.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:min-w-[440px]">
            <div className="rounded-lg border border-zinc-800/90 bg-zinc-900/35 px-3 py-2.5">
              <p className="text-[10px] font-medium tracking-wider text-zinc-500 uppercase">
                Startups
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-zinc-100 tabular-nums">
                {terminalMetrics.trackedCount}
              </p>
            </div>

            <div className="rounded-lg border border-zinc-800/90 bg-zinc-900/35 px-3 py-2.5">
              <p className="text-[10px] font-medium tracking-wider text-zinc-500 uppercase">
                Live Tokens
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-zinc-100 tabular-nums">
                {terminalMetrics.tokenizedCount}
              </p>
            </div>

            <div className="rounded-lg border border-zinc-800/90 bg-zinc-900/35 px-3 py-2.5">
              <p className="text-[10px] font-medium tracking-wider text-zinc-500 uppercase">
                Tracked FDV
              </p>
              {isLoadingMarket ? (
                <div className="mt-1.5 h-4 w-16 animate-pulse rounded bg-zinc-800" />
              ) : (
                <p className="mt-1 font-mono text-sm font-semibold text-zinc-100 tabular-nums">
                  {formatCompactUsd(terminalMetrics.totalFdv)}
                </p>
              )}
            </div>

            <div className="rounded-lg border border-zinc-800/90 bg-zinc-900/35 px-3 py-2.5">
              <p className="text-[10px] font-medium tracking-wider text-zinc-500 uppercase">
                24h Vol
              </p>
              {isLoadingMarket ? (
                <div className="mt-1.5 h-4 w-16 animate-pulse rounded bg-zinc-800" />
              ) : (
                <p className="mt-1 font-mono text-sm font-semibold text-zinc-100 tabular-nums">
                  {formatCompactUsd(terminalMetrics.totalVol24h)}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Non-blocking API error notice */}
        {marketError && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/25 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>
                Live CoinGecko telemetry could not be loaded ({marketError}).
                Startup dossiers remain browsable.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleRefreshAll()}
              className="rounded border border-rose-400/30 bg-rose-500/15 px-2.5 py-1 font-medium text-rose-100 transition hover:bg-rose-500/25"
            >
              Retry
            </button>
          </div>
        )}

        {/* Price vs. Shipping Top-3 Spotlight Strip */}
        <SpotlightStrip
          startups={STARTUPS}
          marketData={marketData}
          isLoadingMarket={isLoadingMarket}
          githubActivity={githubActivity}
          isLoadingGithub={isLoadingGithub}
          onSelectStartup={handleSelectStartup}
        />

        {/* Filter Pills + Search Toolbar */}
        <section className="mt-6 mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter startups by category"
          >
            {FILTER_CATEGORIES.map((category) => {
              const isActive = selectedCategory === category
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedCategory(category)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    isActive
                      ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                      : 'border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-200'
                  }`}
                >
                  <span>{category}</span>
                  <span
                    className={`font-mono text-[10px] ${
                      isActive ? 'text-zinc-600' : 'text-zinc-500'
                    }`}
                  >
                    {categoryCounts[category]}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search startup, ticker, founder…"
              aria-label="Search startups"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900/70 py-1.5 pr-9 pl-8.5 text-xs text-zinc-100 placeholder:text-zinc-500 transition focus:border-zinc-600 focus:bg-zinc-900 focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 sm:inline-block">
                /
              </kbd>
            )}
          </div>
        </section>

        {/* Discovery Table */}
        <DiscoveryTable
          startups={filteredStartups}
          marketData={marketData}
          isLoadingMarket={isLoadingMarket}
          marketError={marketError}
          githubActivity={githubActivity}
          isLoadingGithub={isLoadingGithub}
          selectedStartupId={selectedStartupId}
          onSelectStartup={handleSelectStartup}
          onResetFilters={handleResetFilters}
        />
      </main>

      {/* Methodology Footer + 'Built by Exponential' bar */}
      <footer className="mt-auto border-t border-zinc-800/80 bg-zinc-950">
        {/* 3-Column 'Read With Care' Methodology */}
        <div className="border-b border-zinc-800/80">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-7 sm:px-6 md:grid-cols-3">
            <div>
              <h2 className="font-mono text-[10px] font-semibold tracking-wider text-zinc-300 uppercase">
                Market Telemetry
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-zinc-500">
                Live SPL pool prices, FDV, volume, and top-10 holder
                concentration via CoinGecko Analyst+ API.
              </p>
            </div>

            <div>
              <h2 className="font-mono text-[10px] font-semibold tracking-wider text-zinc-300 uppercase">
                Shipping Velocity
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-zinc-500">
                Rolling 30-day public commit counts and push recency pulled live
                from each project&rsquo;s public GitHub organization.
              </p>
            </div>

            <div>
              <h2 className="font-mono text-[10px] font-semibold tracking-wider text-amber-400/90 uppercase">
                Read With Care
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-zinc-500">
                Private repositories are not visible on public GitHub. A Quiet /
                Private or Ghost Repo flag indicates no public commits in 30+
                days, not necessarily an inactive team. Not investment advice.
              </p>
            </div>
          </div>
        </div>

        {/* Built by Exponential bar */}
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-zinc-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500">
            <span>SOLSHIP TERMINAL</span>
            <span className="text-zinc-700">·</span>
            <span>Onchain data via CoinGecko Pro</span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800/90 bg-zinc-900/60 px-3 py-1 text-[11px] text-zinc-400">
            <Sparkles className="h-3 w-3 text-emerald-400/80" />
            <span>Built by</span>
            <span className="font-medium text-zinc-200">Exponential</span>
          </div>
        </div>
      </footer>

      {/* Slide-over Startup Dossier Drawer */}
      <StartupDossierDrawer
        key={selectedStartup?.id ?? 'closed'}
        startup={selectedStartup}
        allStartups={STARTUPS}
        marketData={selectedMarketData}
        allMarketData={marketData}
        isLoadingMarket={isLoadingMarket}
        marketError={marketError}
        githubActivity={selectedGithubActivity}
        allGithubActivity={githubActivity}
        isLoadingGithub={isLoadingGithub}
        githubError={githubError}
        holdersState={selectedHoldersState}
        onRetryHolders={
          selectedStartup?.tokenAddress
            ? () => loadTokenHolders(selectedStartup.tokenAddress!, true)
            : undefined
        }
        onSelectStartup={handleSelectStartup}
        onClose={() => setSelectedStartupId(null)}
      />
    </div>
  )
}

export default App
