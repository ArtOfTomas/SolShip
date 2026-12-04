import { useEffect, useState } from 'react'
import {
  Activity,
  BadgeCheck,
  Check,
  Copy,
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  Globe,
  Layers,
  ShieldCheck,
  Sparkles,
  Tag,
  TrendingDown,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react'
import {
  formatCompactUsd,
  formatPercentChange,
  formatUsdPrice,
  shortenAddress,
} from '../lib/coingecko'
import type { LiveTokenMarketData, Startup } from '../types/startup'

interface StartupDossierDrawerProps {
  startup: Startup | null
  marketData?: LiveTokenMarketData
  isLoadingMarket: boolean
  marketError: string | null
  onClose: () => void
}

export function StartupDossierDrawer({
  startup,
  marketData,
  isLoadingMarket,
  marketError,
  onClose,
}: StartupDossierDrawerProps) {
  const [copiedAddress, setCopiedAddress] = useState(false)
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
        <header className="flex items-start justify-between gap-4 border-b border-zinc-800 px-6 py-5">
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
        </header>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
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

          {/* Card 2: AI 'What Actually Shipped' Digest */}
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <h3 className="text-xs font-semibold tracking-wider text-zinc-200 uppercase">
                  AI &ldquo;What Actually Shipped&rdquo; Digest
                </h3>
              </div>
              <span className="font-mono text-[11px] text-zinc-500">
                Updated {startup.shippingDigest.lastShippedAt}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <a
                href={`https://github.com/${startup.githubMainRepo}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-300 transition hover:border-zinc-700 hover:text-white"
              >
                <GitBranch className="h-3 w-3 text-zinc-500" />
                {startup.githubMainRepo}
              </a>
              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-400">
                <GitCommitHorizontal className="h-3 w-3 text-emerald-400" />
                {startup.shippingDigest.commits30d} commits (30d)
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-400">
                <Tag className="h-3 w-3 text-sky-400" />
                {startup.shippingDigest.releases30d} releases
              </span>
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
