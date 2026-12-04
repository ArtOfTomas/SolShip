const COINGECKO_BASE_URL =
  'https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/multi'

const SUCCESS_CACHE_CONTROL = 's-maxage=60, stale-while-revalidate=300'

export async function GET(request: Request): Promise<Response> {
  const apiKey = process.env.COINGECKO_API_KEY?.trim()

  if (!apiKey) {
    return Response.json(
      {
        error: 'Server configuration error: COINGECKO_API_KEY is not set.',
      },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  const url = new URL(request.url)
  const rawAddresses = url.searchParams.get('addresses')

  const addresses = (rawAddresses ?? '')
    .split(',')
    .map((address) => address.trim())
    .filter(Boolean)

  if (addresses.length === 0) {
    return Response.json(
      {
        error:
          'Missing required "addresses" query parameter (comma-separated Solana token mint addresses).',
      },
      {
        status: 400,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  const cleanAddresses = addresses.join(',')
  const upstreamUrl = `${COINGECKO_BASE_URL}/${encodeURIComponent(cleanAddresses)}?include=top_pools`

  let upstreamResponse: Response
  try {
    upstreamResponse = await fetch(upstreamUrl, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        'x-cg-pro-api-key': apiKey,
      },
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown network error'
    return Response.json(
      {
        error: 'Failed to reach CoinGecko API.',
        upstreamUrl,
        details: message,
      },
      {
        status: 502,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  if (upstreamResponse.status !== 200) {
    let details: unknown
    const contentType = upstreamResponse.headers.get('content-type') ?? ''

    try {
      details = contentType.includes('application/json')
        ? await upstreamResponse.json()
        : await upstreamResponse.text()
    } catch {
      details = upstreamResponse.statusText || 'Unable to read error body'
    }

    const status =
      upstreamResponse.status >= 400 && upstreamResponse.status < 600
        ? upstreamResponse.status
        : 502

    return Response.json(
      {
        error: `CoinGecko API request failed with status ${upstreamResponse.status}.`,
        status: upstreamResponse.status,
        upstreamUrl,
        details,
      },
      {
        status,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  try {
    const data: unknown = await upstreamResponse.json()
    return Response.json(data, {
      status: 200,
      headers: {
        'Cache-Control': SUCCESS_CACHE_CONTROL,
      },
    })
  } catch {
    return Response.json(
      {
        error: 'Received invalid JSON response from CoinGecko API.',
      },
      {
        status: 502,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }
}
