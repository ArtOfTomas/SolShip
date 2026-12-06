import type {
  DivergenceSignal,
  GitHubOrgActivity,
  LiveTokenMarketData,
  Startup,
} from '../types/startup'

const TEN_MILLION_USD = 10_000_000

export async function fetchGitHubActivity(
  orgs: string[],
  signal?: AbortSignal,
): Promise<Record<string, GitHubOrgActivity>> {
  const uniqueOrgs = Array.from(
    new Set(orgs.map((org) => org.trim()).filter(Boolean)),
  )

  if (uniqueOrgs.length === 0) {
    return {}
  }

  const query = encodeURIComponent(uniqueOrgs.join(','))
  const response = await fetch(`/api/github-activity?orgs=${query}`, {
    method: 'GET',
    headers: {
      accept: 'application/json',
    },
    signal,
  })

  if (!response.ok) {
    let errorMessage = `GitHub activity request failed (${response.status})`
    try {
      const errorPayload = (await response.json()) as { error?: string }
      if (errorPayload?.error) {
        errorMessage = errorPayload.error
      }
    } catch {
      // Keep default status message when body is not JSON
    }
    throw new Error(errorMessage)
  }

  const payload = (await response.json()) as Record<string, GitHubOrgActivity>
  return payload && typeof payload === 'object' ? payload : {}
}

export function formatRelativeTime(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return 'unknown'
  }

  const timestamp = Date.parse(isoDate)
  if (!Number.isFinite(timestamp)) {
    return 'unknown'
  }

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000))

  if (diffSeconds < 60) {
    return 'just now'
  }

  const diffMinutes = Math.floor(diffSeconds / 60)
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`
  }

  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) {
    return `${diffHours}h ago`
  }

  const diffDays = Math.floor(diffHours / 24)
  if (diffDays < 30) {
    return `${diffDays}d ago`
  }

  const diffMonths = Math.floor(diffDays / 30)
  if (diffMonths < 12) {
    return `${diffMonths}mo ago`
  }

  const diffYears = Math.floor(diffMonths / 12)
  return `${diffYears}y ago`
}

export function formatLiveCommitCadence(
  activity: GitHubOrgActivity | undefined,
  fallbackCadence: string,
): { label: string; isLive: boolean } {
  if (!activity || activity.status !== 'ok') {
    return {
      label: fallbackCadence,
      isLive: false,
    }
  }

  const commitWord = activity.commits30d === 1 ? 'commit' : 'commits'
  const suffix = activity.lastPushAt
    ? formatRelativeTime(activity.lastPushAt)
    : '30d'

  return {
    label: `${activity.commits30d} ${commitWord} · ${suffix}`,
    isLive: true,
  }
}

export function computeDivergenceSignal({
  startup,
  marketData,
  githubActivity,
}: {
  startup: Startup
  marketData?: LiveTokenMarketData
  githubActivity?: GitHubOrgActivity
}): DivergenceSignal {
  const hasGithubOrg = Boolean(startup.githubOrg?.trim())

  if (!hasGithubOrg || githubActivity?.status === 'not_found') {
    return {
      kind: 'unverified-repo',
      label: 'Unverified Repo',
      description: 'No public GitHub organization is currently verified.',
    }
  }

  const commits30d =
    githubActivity?.status === 'ok'
      ? githubActivity.commits30d
      : startup.shippingDigest.commits30d

  const hasLiveToken = Boolean(startup.tokenAddress)
  const fdvUsd = marketData?.fdvUsd ?? null

  if (commits30d >= 5) {
    if (!hasLiveToken || fdvUsd === null || fdvUsd < TEN_MILLION_USD) {
      return {
        kind: 'shipping-under-radar',
        label: 'Shipping Under Radar',
        description:
          'High recent GitHub commit velocity relative to pre-token or sub-$10M FDV valuation.',
      }
    }

    return {
      kind: 'active-and-liquid',
      label: 'Active & Liquid',
      description:
        'Sustained public engineering velocity paired with >=$10M FDV market liquidity.',
    }
  }

  if (commits30d === 0 && hasLiveToken) {
    return {
      kind: 'ghost-repo',
      label: 'Ghost Repo',
      description:
        'Live token trading onchain with 0 public commits recorded in the last 30 days.',
    }
  }

  return {
    kind: 'low-velocity',
    label: 'Quiet Build',
    description:
      'Public GitHub org linked with light commit activity over the last 30 days.',
  }
}
