import type {
  DivergenceSignal,
  GitHubOrgActivity,
  LiveTokenMarketData,
  ShippingStatus,
  Startup,
} from '../types/startup'

const TEN_MILLION_USD = 10_000_000
const MS_PER_DAY = 24 * 60 * 60 * 1000

function getDaysSinceIso(isoDate: string | null | undefined): number | null {
  if (!isoDate) {
    return null
  }
  const timestamp = Date.parse(isoDate)
  if (!Number.isFinite(timestamp)) {
    return null
  }
  return Math.max(0, (Date.now() - timestamp) / MS_PER_DAY)
}

export function isWithinDays(
  isoDate: string | null | undefined,
  days: number,
): boolean {
  const elapsedDays = getDaysSinceIso(isoDate)
  return elapsedDays !== null && elapsedDays <= days
}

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

export function computeLiveShippingStatus(
  startup: Startup,
  githubActivity?: GitHubOrgActivity,
): ShippingStatus {
  const hasGithubOrg = Boolean(startup.githubOrg?.trim())
  if (!hasGithubOrg || !githubActivity || githubActivity.status !== 'ok') {
    return startup.shippingDigest.status
  }

  if (githubActivity.commits30d >= 10) {
    return 'High Velocity'
  }

  if (
    githubActivity.commits30d >= 1 ||
    isWithinDays(githubActivity.lastPushAt, 14)
  ) {
    return 'Active'
  }

  const daysSincePush = getDaysSinceIso(githubActivity.lastPushAt)
  if (
    githubActivity.commits30d === 0 &&
    (daysSincePush === null || daysSincePush > 30)
  ) {
    return 'Quiet / Private'
  }

  return 'Quiet / Private'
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
      description:
        'Unverified Repo: No public GitHub organization linked or indexed.',
    }
  }

  const hasLiveGithub = githubActivity?.status === 'ok'
  const commits30d = hasLiveGithub
    ? githubActivity.commits30d
    : startup.shippingDigest.commits30d
  const pushedWithin14Days =
    hasLiveGithub && isWithinDays(githubActivity.lastPushAt, 14)

  const hasLiveToken = Boolean(startup.tokenAddress)
  const fdvUsd = marketData?.fdvUsd ?? null

  if (commits30d >= 5 || pushedWithin14Days) {
    if (!hasLiveToken || fdvUsd === null || fdvUsd < TEN_MILLION_USD) {
      return {
        kind: 'active-low-cap',
        label: 'Active · Low Cap',
        description:
          'Active · Low Cap: Active public GitHub commits (5+ in 30d or pushed within 14d) with <$10M FDV or pre-token.',
      }
    }

    return {
      kind: 'active-and-liquid',
      label: 'Active & Liquid',
      description:
        'Active & Liquid: Active public GitHub commits (5+ in 30d or pushed within 14d) with >=$10M FDV.',
    }
  }

  if (commits30d === 0 && hasLiveToken && !pushedWithin14Days) {
    return {
      kind: 'ghost-repo',
      label: 'Ghost Repo',
      description:
        'Ghost Repo: Live token onchain with 0 public commits in 30d and no GitHub pushes within 14d.',
    }
  }

  return {
    kind: 'low-velocity',
    label: 'Quiet Build',
    description:
      'Quiet Build: Linked public GitHub org with light commit activity (1–4 commits in 30d) and no pushes within 14d.',
  }
}
