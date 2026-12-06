export type StartupCategory = 'ANZ' | 'Seeker' | 'DeFi' | 'AI'

export type FilterCategory = 'All' | StartupCategory

export type ShippingStatus =
  | 'High Velocity'
  | 'Active'
  | 'Early Build'
  | 'Quiet / Private'

export interface StartupLinks {
  website?: string
  x?: string
  github?: string
  docs?: string
}

export interface StartupFounder {
  name: string
  role: string
  handle?: string
  verified: boolean
  bio: string
  trackRecord: string[]
}

export interface ShippingDigest {
  status: ShippingStatus
  cadenceLabel: string
  lastShippedAt: string
  summary: string
  highlights: string[]
  commits30d: number
  releases30d: number
}

export interface Startup {
  id: string
  name: string
  tagline: string
  categories: StartupCategory[]
  stage: string
  tokenAddress: string | null
  githubOrg: string | null
  githubMainRepo: string | null
  links: StartupLinks
  founders: StartupFounder[]
  shippingDigest: ShippingDigest
}

export interface LiveTokenMarketData {
  address: string
  name: string | null
  symbol: string | null
  imageUrl: string | null
  priceUsd: number | null
  priceChange24h: number | null
  fdvUsd: number | null
  volume24hUsd: number | null
  totalReserveUsd: number | null
  topPoolName: string | null
  topPoolAddress: string | null
}

export interface CoinGeckoTokenResource {
  id: string
  type: 'token'
  attributes: {
    address?: string
    name?: string
    symbol?: string
    image_url?: string | null
    price_usd?: string | number | null
    fdv_usd?: string | number | null
    market_cap_usd?: string | number | null
    total_reserve_in_usd?: string | number | null
    volume_usd?: {
      h24?: string | number | null
    } | null
  }
  relationships?: {
    top_pools?: {
      data?: Array<{
        id: string
        type: string
      }>
    }
  }
}

export interface CoinGeckoPoolResource {
  id: string
  type: 'pool'
  attributes?: {
    address?: string
    name?: string
    reserve_in_usd?: string | number | null
    price_change_percentage?: {
      m5?: string | number | null
      h1?: string | number | null
      h6?: string | number | null
      h24?: string | number | null
    } | null
  }
  relationships?: {
    base_token?: {
      data?: {
        id: string
        type: string
      } | null
    }
    quote_token?: {
      data?: {
        id: string
        type: string
      } | null
    }
  }
}

export interface CoinGeckoMultiTokenResponse {
  data?: CoinGeckoTokenResource[]
  included?: CoinGeckoPoolResource[]
}

export interface CoinGeckoTopHolderItem {
  rank?: number | string | null
  address?: string | null
  label?: string | null
  amount?: string | number | null
  percentage?: string | number | null
  value?: string | number | null
  explorer_url?: string | null
}

export interface CoinGeckoTopHoldersResponse {
  data?: {
    id?: string
    type?: string
    attributes?: {
      last_updated_timestamp?: string | null
      holders?: CoinGeckoTopHolderItem[] | null
    } | null
  } | null
}

export interface TokenHolder {
  rank: number
  address: string
  label: string | null
  percentage: number
  explorerUrl: string
}

export interface TokenHoldersData {
  holders: TokenHolder[]
  top10ConcentrationPct: number
  lastUpdatedAt: string | null
}

export type TokenHoldersCacheEntry =
  | { status: 'loading' }
  | { status: 'success'; data: TokenHoldersData }
  | { status: 'error'; error: string }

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

export type DivergenceSignalKind =
  | 'shipping-under-radar'
  | 'active-and-liquid'
  | 'ghost-repo'
  | 'unverified-repo'
  | 'low-velocity'

export interface DivergenceSignal {
  kind: DivergenceSignalKind
  label: string
  description: string
}
