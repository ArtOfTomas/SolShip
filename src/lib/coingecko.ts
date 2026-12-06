import type {
  CoinGeckoMultiTokenResponse,
  CoinGeckoPoolResource,
  CoinGeckoTokenResource,
  CoinGeckoTopHoldersResponse,
  LiveTokenMarketData,
  TokenHolder,
  TokenHoldersData,
} from '../types/startup'

function parseFiniteNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function findMatchingPool(
  token: CoinGeckoTokenResource,
  poolMap: Map<string, CoinGeckoPoolResource>,
  allPools: CoinGeckoPoolResource[],
): CoinGeckoPoolResource | null {
  const topPoolIds =
    token.relationships?.top_pools?.data?.map((ref) => ref.id) ?? []

  // 1. Prefer a referenced top pool where this token is the base token (accurate 24h delta)
  for (const poolId of topPoolIds) {
    const pool = poolMap.get(poolId)
    if (
      pool &&
      pool.relationships?.base_token?.data?.id === token.id &&
      parseFiniteNumber(pool.attributes?.price_change_percentage?.h24) !== null
    ) {
      return pool
    }
  }

  // 2. Fall back to any included pool where this token is the base token, sorted by liquidity
  const basePools = allPools
    .filter(
      (pool) =>
        pool.relationships?.base_token?.data?.id === token.id &&
        parseFiniteNumber(pool.attributes?.price_change_percentage?.h24) !== null,
    )
    .sort((a, b) => {
      const reserveA = parseFiniteNumber(a.attributes?.reserve_in_usd) ?? 0
      const reserveB = parseFiniteNumber(b.attributes?.reserve_in_usd) ?? 0
      return reserveB - reserveA
    })

  if (basePools.length > 0) {
    return basePools[0]
  }

  // 3. Final fallback: first referenced top pool present in included
  for (const poolId of topPoolIds) {
    const pool = poolMap.get(poolId)
    if (pool) {
      return pool
    }
  }

  return null
}

export function parseCoinGeckoMultiTokenResponse(
  payload: CoinGeckoMultiTokenResponse,
): Record<string, LiveTokenMarketData> {
  const tokens = Array.isArray(payload.data) ? payload.data : []
  const included = Array.isArray(payload.included) ? payload.included : []

  const allPools = included.filter(
    (item): item is CoinGeckoPoolResource => item?.type === 'pool',
  )
  const poolMap = new Map<string, CoinGeckoPoolResource>()
  for (const pool of allPools) {
    poolMap.set(pool.id, pool)
  }

  const byAddress: Record<string, LiveTokenMarketData> = {}

  for (const token of tokens) {
    const address = token.attributes?.address?.trim()
    if (!address) {
      continue
    }

    const matchedPool = findMatchingPool(token, poolMap, allPools)
    const rawImage = token.attributes?.image_url
    const imageUrl =
      rawImage && rawImage !== 'missing.png' ? rawImage : null

    byAddress[address] = {
      address,
      name: token.attributes?.name ?? null,
      symbol: token.attributes?.symbol ?? null,
      imageUrl,
      priceUsd: parseFiniteNumber(token.attributes?.price_usd),
      priceChange24h: parseFiniteNumber(
        matchedPool?.attributes?.price_change_percentage?.h24,
      ),
      fdvUsd:
        parseFiniteNumber(token.attributes?.fdv_usd) ??
        parseFiniteNumber(token.attributes?.market_cap_usd),
      volume24hUsd: parseFiniteNumber(token.attributes?.volume_usd?.h24),
      totalReserveUsd:
        parseFiniteNumber(token.attributes?.total_reserve_in_usd) ??
        parseFiniteNumber(matchedPool?.attributes?.reserve_in_usd),
      topPoolName: matchedPool?.attributes?.name ?? null,
      topPoolAddress: matchedPool?.attributes?.address ?? null,
    }
  }

  return byAddress
}

export async function fetchTokenMarketData(
  addresses: string[],
  signal?: AbortSignal,
): Promise<Record<string, LiveTokenMarketData>> {
  const uniqueAddresses = Array.from(
    new Set(addresses.map((address) => address.trim()).filter(Boolean)),
  )

  if (uniqueAddresses.length === 0) {
    return {}
  }

  const query = encodeURIComponent(uniqueAddresses.join(','))
  const response = await fetch(`/api/token-data?addresses=${query}`, {
    method: 'GET',
    headers: {
      accept: 'application/json',
    },
    signal,
  })

  if (!response.ok) {
    let errorMessage = `Market data request failed (${response.status})`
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

  const payload = (await response.json()) as CoinGeckoMultiTokenResponse
  return parseCoinGeckoMultiTokenResponse(payload)
}

function parsePercentage(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  const cleaned = value.trim().replace(/%$/, '')
  if (!cleaned) {
    return null
  }
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : null
}

function resolveSafeExplorerUrl(
  explorerUrl: string | null | undefined,
  address: string,
): string {
  const trimmed = explorerUrl?.trim()
  if (
    trimmed &&
    (trimmed.startsWith('https://') || trimmed.startsWith('http://'))
  ) {
    return trimmed
  }
  return `https://solscan.io/account/${encodeURIComponent(address)}`
}

export function parseCoinGeckoTopHoldersResponse(
  payload: CoinGeckoTopHoldersResponse,
): TokenHoldersData {
  const rawHolders = payload.data?.attributes?.holders
  const items = Array.isArray(rawHolders) ? rawHolders : []

  const parsedHolders: TokenHolder[] = []

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index]
    const address = item?.address?.trim()
    const percentage = parsePercentage(item?.percentage)

    if (!address || percentage === null) {
      continue
    }

    const rawRank = parseFiniteNumber(item?.rank)
    const rank =
      rawRank !== null && rawRank > 0 ? Math.round(rawRank) : index + 1
    const trimmedLabel = item?.label?.trim()
    const label = trimmedLabel ? trimmedLabel : null

    parsedHolders.push({
      rank,
      address,
      label,
      percentage,
      explorerUrl: resolveSafeExplorerUrl(item?.explorer_url, address),
    })
  }

  parsedHolders.sort((a, b) => a.rank - b.rank)

  const top10 = parsedHolders.slice(0, 10)
  const top10ConcentrationPct = top10.reduce(
    (sum, holder) => sum + holder.percentage,
    0,
  )

  return {
    holders: top10,
    top10ConcentrationPct,
    lastUpdatedAt: payload.data?.attributes?.last_updated_timestamp ?? null,
  }
}

export async function fetchTokenHolders(
  address: string,
  signal?: AbortSignal,
): Promise<TokenHoldersData> {
  const cleanAddress = address.trim()
  if (!cleanAddress) {
    return {
      holders: [],
      top10ConcentrationPct: 0,
      lastUpdatedAt: null,
    }
  }

  const response = await fetch(
    `/api/token-holders?address=${encodeURIComponent(cleanAddress)}`,
    {
      method: 'GET',
      headers: {
        accept: 'application/json',
      },
      signal,
    },
  )

  if (!response.ok) {
    let errorMessage = `Top holders request failed (${response.status})`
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

  const payload = (await response.json()) as CoinGeckoTopHoldersResponse
  return parseCoinGeckoTopHoldersResponse(payload)
}

export function formatUsdPrice(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—'
  }

  if (value === 0) {
    return '$0.00'
  }

  const abs = Math.abs(value)
  if (abs >= 1000) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  }
  if (abs >= 1) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    }).format(value)
  }
  if (abs >= 0.01) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    }).format(value)
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumSignificantDigits: 3,
    maximumSignificantDigits: 5,
  }).format(value)
}

export function formatCompactUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—'
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatPercentChange(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—'
  }

  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(2)}%`
}

export function shortenAddress(address: string): string {
  if (address.length <= 12) {
    return address
  }
  return `${address.slice(0, 4)}…${address.slice(-4)}`
}
