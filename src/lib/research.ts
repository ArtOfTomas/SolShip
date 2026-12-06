import { isWithinDays } from './github'
import type {
  GitHubOrgActivity,
  LiveTokenMarketData,
  Startup,
  StartupCategory,
} from '../types/startup'

const PEER_CATEGORY_PRIORITY: StartupCategory[] = [
  'DeFi',
  'AI',
  'Seeker',
  'ANZ',
]

const TEN_MILLION_USD = 10_000_000

export interface DivergenceHeadline {
  part1Text: string
  part1Class: string
  part2Text: string
  part2Class: string
  subtitle: string
}

export function isStartupGithubActive(
  startup: Startup,
  githubActivity?: GitHubOrgActivity,
): boolean {
  const hasGithubOrg = Boolean(startup.githubOrg?.trim())
  if (!hasGithubOrg || githubActivity?.status === 'not_found') {
    return false
  }
  if (githubActivity?.status === 'ok') {
    return (
      githubActivity.commits30d >= 1 ||
      isWithinDays(githubActivity.lastPushAt, 14)
    )
  }
  return startup.shippingDigest.commits30d >= 1
}

export function computeDivergenceHeadline({
  startup,
  marketData,
  githubActivity,
}: {
  startup: Startup
  marketData?: LiveTokenMarketData
  githubActivity?: GitHubOrgActivity
}): DivergenceHeadline {
  const hasToken = Boolean(startup.tokenAddress)
  const hasGithubOrg = Boolean(startup.githubOrg?.trim())
  const isUnverifiedRepo =
    !hasGithubOrg || githubActivity?.status === 'not_found'
  const githubActive = isStartupGithubActive(startup, githubActivity)
  const priceChange24h = marketData?.priceChange24h ?? null

  if (isUnverifiedRepo) {
    if (!hasToken) {
      return {
        part1Text: 'Pre-token.',
        part1Class: 'text-zinc-300',
        part2Text: 'Repo unlinked.',
        part2Class: 'text-zinc-500',
        subtitle:
          'No SPL mint or public GitHub org verified yet; tracking dossier milestones.',
      }
    }
    return {
      part1Text: 'Market live.',
      part1Class: 'text-zinc-300',
      part2Text: 'Repo unlinked.',
      part2Class: 'text-zinc-500',
      subtitle:
        'Live SPL token trading onchain without a verified public GitHub organization.',
    }
  }

  if (!hasToken) {
    if (githubActive) {
      return {
        part1Text: 'Pre-token.',
        part1Class: 'text-zinc-300',
        part2Text: 'Actively building.',
        part2Class: 'text-emerald-400',
        subtitle:
          'Public engineering activity detected ahead of any SPL token launch.',
      }
    }
    return {
      part1Text: 'Pre-token.',
      part1Class: 'text-zinc-300',
      part2Text: 'Repo quiet.',
      part2Class: 'text-zinc-500',
      subtitle: 'No SPL token linked and no recent public GitHub pushes.',
    }
  }

  if (!githubActive) {
    return {
      part1Text: 'Token live.',
      part1Class: 'text-zinc-300',
      part2Text: 'Repo quiet.',
      part2Class: 'text-rose-400',
      subtitle:
        'Onchain market is active with 0 public commits in 30d and no push within 14d.',
    }
  }

  if (priceChange24h !== null && priceChange24h < 0) {
    return {
      part1Text: 'Price down.',
      part1Class: 'text-amber-400',
      part2Text: 'Code shipping.',
      part2Class: 'text-emerald-400',
      subtitle:
        '24h market drawdown diverging against active public GitHub shipping velocity.',
    }
  }

  return {
    part1Text: 'Price up.',
    part1Class: 'text-emerald-400',
    part2Text: 'Code shipping.',
    part2Class: 'text-emerald-300',
    subtitle:
      'Positive or steady 24h price action backed by active public GitHub shipping.',
  }
}

export function selectSpotlightStartups(
  startups: Startup[],
  marketData: Record<string, LiveTokenMarketData>,
  githubActivity: Record<string, GitHubOrgActivity>,
  count = 3,
): Startup[] {
  const scored = startups.map((startup, originalIndex) => {
    const token = startup.tokenAddress
      ? marketData[startup.tokenAddress]
      : undefined
    const activity = startup.githubOrg
      ? githubActivity[startup.githubOrg]
      : undefined

    const hasLiveGithub = activity?.status === 'ok'
    const githubActive = isStartupGithubActive(startup, activity)
    const commits = hasLiveGithub
      ? activity.commits30d
      : startup.shippingDigest.commits30d
    const priceChange = token?.priceChange24h ?? null
    const fdvUsd = token?.fdvUsd ?? null
    const isPreToken = !startup.tokenAddress
    const isLowCap = fdvUsd !== null && fdvUsd < TEN_MILLION_USD

    let score = 0

    // Tier 1: Price down 24h while GitHub is actively shipping (core divergence signal)
    if (githubActive && priceChange !== null && priceChange < 0) {
      score += 1000 + Math.min(Math.abs(priceChange) * 5, 100)
    }

    // Tier 2: Active low-cap (<$10M FDV) or pre-token builders
    if (githubActive && (isLowCap || isPreToken)) {
      score += 650
    } else if (isPreToken || isLowCap) {
      score += 220
    }

    // Tier 3: Verified live GitHub velocity
    if (hasLiveGithub && githubActive) {
      score += 400
    } else if (githubActive) {
      score += 150
    }

    // Bonus for commit count and live token liquidity visibility
    score += Math.min(commits * 4, 160)
    if (token?.priceUsd !== null && token?.priceUsd !== undefined) {
      score += 40
    }

    return { startup, score, originalIndex }
  })

  scored.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score
    }
    return a.originalIndex - b.originalIndex
  })

  return scored.slice(0, count).map((entry) => entry.startup)
}

export interface CategoryPeersResult {
  primaryCategory: StartupCategory | null
  rows: Startup[]
}

export function findCategoryPeers(
  currentStartup: Startup,
  allStartups: Startup[],
): CategoryPeersResult {
  const rankedCategories = PEER_CATEGORY_PRIORITY.filter((category) =>
    currentStartup.categories.includes(category),
  )

  let primaryCategory: StartupCategory | null = rankedCategories[0] ?? null
  for (const category of rankedCategories) {
    const hasPeerInCategory = allStartups.some(
      (candidate) =>
        candidate.id !== currentStartup.id &&
        candidate.categories.includes(category),
    )
    if (hasPeerInCategory) {
      primaryCategory = category
      break
    }
  }

  const peers = allStartups
    .filter(
      (candidate) =>
        candidate.id !== currentStartup.id &&
        candidate.categories.some((category) =>
          currentStartup.categories.includes(category),
        ),
    )
    .sort((a, b) => {
      const rankFor = (startup: Startup) => {
        for (let i = 0; i < PEER_CATEGORY_PRIORITY.length; i += 1) {
          const cat = PEER_CATEGORY_PRIORITY[i]
          if (
            currentStartup.categories.includes(cat) &&
            startup.categories.includes(cat)
          ) {
            return i
          }
        }
        return PEER_CATEGORY_PRIORITY.length
      }

      const diff = rankFor(a) - rankFor(b)
      if (diff !== 0) {
        return diff
      }
      return a.name.localeCompare(b.name)
    })

  return {
    primaryCategory,
    rows: [currentStartup, ...peers],
  }
}
