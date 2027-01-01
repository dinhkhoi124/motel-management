export interface AiAnswer {
  text: string
  model: string
  inputTokens: number | null
  outputTokens: number | null
}

/** The only thing the app knows about an AI provider. */
export interface AiClient {
  write(instructions: string, input: string): Promise<AiAnswer>
}

/** Null when no key is set. */
export const AI_CLIENT = Symbol('AI_CLIENT')
