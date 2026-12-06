import type {
  GitHubOrgActivity,
  LiveTokenMarketData,
  Startup,
  TokenHoldersData,
} from '../types/startup'

export type ShippyPromptType = 'shipping' | 'risks' | 'thesis' | 'custom'

export interface AskShippyParams {
  startup: Startup
  marketData?: LiveTokenMarketData
  holdersData?: TokenHoldersData
  githubData?: GitHubOrgActivity
  promptType: ShippyPromptType
  question?: string
  signal?: AbortSignal
}

export async function askShippy({
  startup,
  marketData,
  holdersData,
  githubData,
  promptType,
  question,
  signal,
}: AskShippyParams): Promise<string> {
  const response = await fetch('/api/shippy', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      startup,
      marketData: marketData ?? null,
      holdersData: holdersData ?? null,
      githubData: githubData ?? null,
      promptType,
      ...(question?.trim() ? { question: question.trim() } : {}),
    }),
    signal,
  })

  let payload: { reply?: string; error?: string } | null = null
  try {
    payload = (await response.json()) as { reply?: string; error?: string }
  } catch {
    payload = null
  }

  if (!response.ok) {
    throw new Error(
      payload?.error || `Shippy analysis failed (${response.status}).`,
    )
  }

  if (!payload?.reply?.trim()) {
    throw new Error('Shippy returned an empty response. Please try again.')
  }

  return payload.reply.trim()
}
