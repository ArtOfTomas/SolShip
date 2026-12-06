const GEMINI_MODEL = 'gemini-3.5-flash-lite'
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`

const SYSTEM_INSTRUCTION =
  'You are Shippy, a sharp Solana venture & onchain diligence analyst on SolShip. Give concise, candid, institutional-grade answers in 3–4 crisp bullet points using ONLY the live CoinGecko, holder concentration, and GitHub data provided. No fluff, no hype, no financial advice disclaimers.'

type PromptType = 'shipping' | 'risks' | 'thesis' | 'custom'

interface ShippyRequestBody {
  startup?: {
    id?: string
    name?: string
    tagline?: string
    categories?: string[]
    stage?: string
    tokenAddress?: string | null
    githubOrg?: string | null
    githubMainRepo?: string | null
    founders?: Array<{
      name?: string
      role?: string
      verified?: boolean
    }>
    shippingDigest?: {
      status?: string
      summary?: string
      highlights?: string[]
      commits30d?: number
      lastShippedAt?: string
    }
  }
  marketData?: {
    symbol?: string | null
    priceUsd?: number | null
    priceChange24h?: number | null
    fdvUsd?: number | null
    volume24hUsd?: number | null
    totalReserveUsd?: number | null
    topPoolName?: string | null
  } | null
  holdersData?: {
    top10ConcentrationPct?: number
    holders?: Array<{
      rank?: number
      address?: string
      label?: string | null
      percentage?: number
    }>
  } | null
  githubData?: {
    status?: string
    topRepoName?: string | null
    lastPushAt?: string | null
    commits30d?: number
    activeRepos30d?: number
    recentCommits?: Array<{
      message?: string
      date?: string | null
    }>
  } | null
  promptType?: PromptType
  question?: string
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string
      }>
    }
    finishReason?: string
  }>
  error?: {
    message?: string
    code?: number
    status?: string
  }
}

const PROMPT_INSTRUCTIONS: Record<Exclude<PromptType, 'custom'>, string> = {
  shipping:
    'Summarize what actually shipped recently and evaluate whether its live engineering velocity matches its current market stage and valuation.',
  risks:
    'Analyze liquidity depth, the FDV-to-24h-volume ratio, and Top 10 whale holder concentration risks. Call out any missing or pre-token data directly.',
  thesis:
    'Give a candid 30-second bull vs. bear diligence take for a Solana venture investor evaluating this project today.',
}

function buildTelemetryContext(body: ShippyRequestBody): string {
  const startup = body.startup ?? {}
  const market = body.marketData
  const holders = body.holdersData
  const github = body.githubData

  const fdvToVolRatio =
    market?.fdvUsd && market?.volume24hUsd && market.volume24hUsd > 0
      ? Number((market.fdvUsd / market.volume24hUsd).toFixed(2))
      : null

  const contextPayload = {
    project: {
      name: startup.name ?? 'Unknown',
      tagline: startup.tagline ?? '',
      stage: startup.stage ?? 'Unknown',
      categories: startup.categories ?? [],
      tokenAddress: startup.tokenAddress ?? null,
      githubOrg: startup.githubOrg ?? null,
      founders: (startup.founders ?? []).map((f) => ({
        name: f.name,
        role: f.role,
        verified: f.verified,
      })),
    },
    liveCoinGeckoMarket: startup.tokenAddress
      ? market
        ? {
            symbol: market.symbol ?? null,
            priceUsd: market.priceUsd ?? null,
            priceChange24hPct: market.priceChange24h ?? null,
            fdvUsd: market.fdvUsd ?? null,
            volume24hUsd: market.volume24hUsd ?? null,
            fdvTo24hVolumeRatio: fdvToVolRatio,
            totalReserveUsd: market.totalReserveUsd ?? null,
            topPoolName: market.topPoolName ?? null,
          }
        : 'Token linked, but live CoinGecko market data is currently unavailable.'
      : 'Pre-token (no SPL mint linked).',
    liveTop10Holders: startup.tokenAddress
      ? holders && Array.isArray(holders.holders) && holders.holders.length > 0
        ? {
            top10ConcentrationPct: Number(
              (holders.top10ConcentrationPct ?? 0).toFixed(2),
            ),
            topHolders: holders.holders.slice(0, 5).map((h) => ({
              rank: h.rank,
              labelOrAddress: h.label || h.address,
              percentage: h.percentage,
            })),
          }
        : 'Top holder distribution data is currently unavailable or not indexed.'
      : 'Pre-token (no onchain token holders).',
    liveGitHubVelocity:
      github && github.status === 'ok'
        ? {
            topRepoName: github.topRepoName ?? null,
            lastPushAt: github.lastPushAt ?? null,
            commits30d: github.commits30d ?? 0,
            activeRepos30d: github.activeRepos30d ?? 0,
            recentCommits: (github.recentCommits ?? []).slice(0, 3),
          }
        : {
            liveStatus: github?.status ?? 'unavailable',
            fallbackDossierDigest: startup.shippingDigest
              ? {
                  status: startup.shippingDigest.status,
                  summary: startup.shippingDigest.summary,
                  highlights: startup.shippingDigest.highlights,
                }
              : null,
          },
  }

  return JSON.stringify(contextPayload, null, 2)
}

export async function POST(request: Request): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY?.trim()

  if (!apiKey) {
    return Response.json(
      {
        error: 'Server configuration error: GEMINI_API_KEY is not set.',
      },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  let body: ShippyRequestBody
  try {
    body = (await request.json()) as ShippyRequestBody
  } catch {
    return Response.json(
      {
        error: 'Invalid JSON request body.',
      },
      {
        status: 400,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  if (!body || typeof body !== 'object' || !body.startup?.name) {
    return Response.json(
      {
        error: 'Missing required "startup" object in request body.',
      },
      {
        status: 400,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  const customQuestion = body.question?.trim() ?? ''
  const promptType = body.promptType

  let taskDirective: string
  if (customQuestion) {
    taskDirective = `Answer this specific investor question concisely: "${customQuestion}"`
  } else if (
    promptType === 'shipping' ||
    promptType === 'risks' ||
    promptType === 'thesis'
  ) {
    taskDirective = PROMPT_INSTRUCTIONS[promptType]
  } else {
    return Response.json(
      {
        error:
          'Provide a valid "promptType" ("shipping", "risks", or "thesis") or a non-empty "question".',
      },
      {
        status: 400,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  const telemetryJson = buildTelemetryContext(body)
  const userPrompt = [
    `Task: ${taskDirective}`,
    'Format: Return 3–4 crisp markdown bullet points (each starting with "- "). Lead each bullet with a short bold label where helpful. Rely strictly on the telemetry below; if a metric is missing or pre-token, state that plainly instead of guessing.',
    '',
    'Live SolShip Telemetry:',
    telemetryJson,
  ].join('\n')

  const upstreamUrl = `${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`

  let upstreamResponse: Response
  try {
    upstreamResponse = await fetch(upstreamUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 450,
        },
      }),
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown network error'
    return Response.json(
      {
        error: 'Failed to reach Gemini API.',
        details: message,
      },
      {
        status: 502,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  let payload: GeminiResponse | null = null
  try {
    payload = (await upstreamResponse.json()) as GeminiResponse
  } catch {
    payload = null
  }

  if (!upstreamResponse.ok) {
    const upstreamMessage =
      payload?.error?.message ||
      `Gemini API request failed with status ${upstreamResponse.status}.`
    const status =
      upstreamResponse.status >= 400 && upstreamResponse.status < 600
        ? upstreamResponse.status
        : 502

    return Response.json(
      {
        error: upstreamMessage,
        status: upstreamResponse.status,
      },
      {
        status,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  const reply =
    payload?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim() ?? ''

  if (!reply) {
    return Response.json(
      {
        error: 'Shippy returned an empty analysis. Please try again.',
      },
      {
        status: 502,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }

  return Response.json(
    { reply },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    },
  )
}
