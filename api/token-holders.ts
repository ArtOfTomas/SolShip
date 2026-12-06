const COINGECKO_SOLANA_TOKENS_URL =
  'https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens'

const SUCCESS_CACHE_CONTROL = 's-maxage=120, stale-while-revalidate=300'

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
  const cleanAddress = url.searchParams.get('address')?.trim() ?? ''

  if (!cleanAddress) {
    return Response.json(
      {
        error:
          'Missing required "address" query parameter (Solana token mint address).',
      },
      {
        status: 400,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  const upstreamUrl = `${COINGECKO_SOLANA_TOKENS_URL}/${encodeURIComponent(cleanAddress)}/top_holders?holders=10`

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
