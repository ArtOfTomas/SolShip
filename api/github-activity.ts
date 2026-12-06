const GITHUB_API_BASE = 'https://api.github.com'
const SUCCESS_CACHE_CONTROL = 's-maxage=900, stale-while-revalidate=3600'

interface GitHubRepoItem {
  name?: string
  html_url?: string
  pushed_at?: string | null
}

interface GitHubCommitItem {
  sha?: string
  html_url?: string
  commit?: {
    message?: string
    author?: {
      date?: string | null
    } | null
    committer?: {
      date?: string | null
    } | null
  } | null
}

export interface GitHubRecentCommit {
  message: string
  date: string | null
  url: string
  sha?: string
}

export interface GitHubOrgActivity {
  status: 'ok' | 'not_found' | 'rate_limited' | 'error'
  topRepoName: string | null
  topRepoUrl: string | null
  lastPushAt: string | null
  commits30d: number
  activeRepos30d: number
  recentCommits: GitHubRecentCommit[]
  error?: string
}

function emptyActivity(
  status: GitHubOrgActivity['status'],
  error?: string,
): GitHubOrgActivity {
  return {
    status,
    topRepoName: null,
    topRepoUrl: null,
    lastPushAt: null,
    commits30d: 0,
    activeRepos30d: 0,
    recentCommits: [],
    ...(error ? { error } : {}),
  }
}

function isRateLimited(response: Response): boolean {
  if (response.status === 429) {
    return true
  }
  if (response.status === 403) {
    const remaining = response.headers.get('x-ratelimit-remaining')
    return remaining === '0'
  }
  return false
}

async function fetchOrgActivity(
  org: string,
  headers: Record<string, string>,
  thirtyDaysAgoMs: number,
  thirtyDaysAgoISO: string,
): Promise<GitHubOrgActivity> {
  const reposUrl = `${GITHUB_API_BASE}/orgs/${encodeURIComponent(org)}/repos?sort=pushed&per_page=5`

  let reposResponse: Response
  try {
    reposResponse = await fetch(reposUrl, {
      method: 'GET',
      headers,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Network error reaching GitHub'
    return emptyActivity('error', message)
  }

  if (reposResponse.status === 404) {
    return emptyActivity('not_found', `GitHub org "${org}" not found`)
  }

  if (isRateLimited(reposResponse)) {
    return emptyActivity('rate_limited', 'GitHub API rate limit exceeded')
  }

  if (!reposResponse.ok) {
    return emptyActivity(
      'error',
      `GitHub repos request failed (${reposResponse.status})`,
    )
  }

  let repos: GitHubRepoItem[]
  try {
    const raw: unknown = await reposResponse.json()
    repos = Array.isArray(raw) ? (raw as GitHubRepoItem[]) : []
  } catch {
    return emptyActivity('error', 'Invalid JSON from GitHub repos endpoint')
  }

  if (repos.length === 0) {
    return emptyActivity('ok')
  }

  const activeRepos30d = repos.filter((repo) => {
    if (!repo?.pushed_at) {
      return false
    }
    const pushedMs = Date.parse(repo.pushed_at)
    return Number.isFinite(pushedMs) && pushedMs >= thirtyDaysAgoMs
  }).length

  const topRepo = repos[0]
  const topRepoName = topRepo?.name?.trim() || null
  const topRepoUrl = topRepo?.html_url?.trim() || null
  const lastPushAt = topRepo?.pushed_at ?? null

  if (!topRepoName) {
    return {
      status: 'ok',
      topRepoName: null,
      topRepoUrl,
      lastPushAt,
      commits30d: 0,
      activeRepos30d,
      recentCommits: [],
    }
  }

  const commitsUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(org)}/${encodeURIComponent(topRepoName)}/commits?since=${encodeURIComponent(thirtyDaysAgoISO)}&per_page=50`

  let commitsResponse: Response
  try {
    commitsResponse = await fetch(commitsUrl, {
      method: 'GET',
      headers,
    })
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Network error fetching GitHub commits'
    return {
      status: 'error',
      topRepoName,
      topRepoUrl,
      lastPushAt,
      commits30d: 0,
      activeRepos30d,
      recentCommits: [],
      error: message,
    }
  }

  // GitHub returns 409 Conflict for an empty repository
  if (commitsResponse.status === 409) {
    return {
      status: 'ok',
      topRepoName,
      topRepoUrl,
      lastPushAt,
      commits30d: 0,
      activeRepos30d,
      recentCommits: [],
    }
  }

  if (isRateLimited(commitsResponse)) {
    return {
      status: 'rate_limited',
      topRepoName,
      topRepoUrl,
      lastPushAt,
      commits30d: 0,
      activeRepos30d,
      recentCommits: [],
      error: 'GitHub API rate limit exceeded',
    }
  }

  if (!commitsResponse.ok) {
    return {
      status: 'error',
      topRepoName,
      topRepoUrl,
      lastPushAt,
      commits30d: 0,
      activeRepos30d,
      recentCommits: [],
      error: `GitHub commits request failed (${commitsResponse.status})`,
    }
  }

  let commits: GitHubCommitItem[]
  try {
    const raw: unknown = await commitsResponse.json()
    commits = Array.isArray(raw) ? (raw as GitHubCommitItem[]) : []
  } catch {
    return {
      status: 'error',
      topRepoName,
      topRepoUrl,
      lastPushAt,
      commits30d: 0,
      activeRepos30d,
      recentCommits: [],
      error: 'Invalid JSON from GitHub commits endpoint',
    }
  }

  const recentCommits: GitHubRecentCommit[] = commits
    .slice(0, 3)
    .map((item) => {
      const firstLine =
        (item.commit?.message ?? '').split(/\r?\n/)[0]?.trim() || 'Commit'
      const date =
        item.commit?.author?.date ?? item.commit?.committer?.date ?? null
      const url = item.html_url?.trim() || topRepoUrl || ''
      const sha = item.sha ? item.sha.slice(0, 7) : undefined
      return {
        message: firstLine,
        date,
        url,
        ...(sha ? { sha } : {}),
      }
    })

  return {
    status: 'ok',
    topRepoName,
    topRepoUrl,
    lastPushAt,
    commits30d: commits.length,
    activeRepos30d,
    recentCommits,
  }
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const rawOrgs = url.searchParams.get('orgs')

  const orgs = Array.from(
    new Set(
      (rawOrgs ?? '')
        .split(',')
        .map((org) => org.trim())
        .filter(Boolean),
    ),
  )

  if (orgs.length === 0) {
    return Response.json(
      {
        error:
          'Missing required "orgs" query parameter (comma-separated GitHub organization names).',
      },
      {
        status: 400,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'SolShip-Terminal',
  }

  const githubToken = process.env.GITHUB_TOKEN?.trim()
  if (githubToken) {
    headers.Authorization = `Bearer ${githubToken}`
  }

  const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000
  const thirtyDaysAgoISO = new Date(thirtyDaysAgoMs).toISOString()

  const settled = await Promise.allSettled(
    orgs.map(async (org) => {
      const activity = await fetchOrgActivity(
        org,
        headers,
        thirtyDaysAgoMs,
        thirtyDaysAgoISO,
      )
      return { org, activity }
    }),
  )

  const result: Record<string, GitHubOrgActivity> = {}

  for (let index = 0; index < settled.length; index += 1) {
    const entry = settled[index]
    const org = orgs[index]

    if (entry.status === 'fulfilled') {
      result[entry.value.org] = entry.value.activity
    } else {
      const message =
        entry.reason instanceof Error
          ? entry.reason.message
          : 'Unexpected error fetching GitHub activity'
      result[org] = emptyActivity('error', message)
    }
  }

  return Response.json(result, {
    status: 200,
    headers: {
      'Cache-Control': SUCCESS_CACHE_CONTROL,
    },
  })
}
