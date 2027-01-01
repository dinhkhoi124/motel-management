import { z } from 'zod'

// Compose passes an unset variable as an empty string.
const optional = z.preprocess((value) => (value === '' ? undefined : value), z.string().optional())

const schema = z
  .object({
    PORT: z.coerce.number().int().positive().default(8370),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'must start with postgresql://'),
    LOG_LEVEL: z.enum(['silent', 'error', 'warn', 'info', 'debug']).default('info'),
    APP_VERSION: z.string().default('dev'),
    // Number of proxies in front of the API. Too high a value lets a visitor fake their address.
    TRUSTED_PROXIES: z.coerce.number().int().min(0).default(0),
    OPENAI_API_KEY: optional,
    OPENAI_MODEL: optional,
    AI_TIMEOUT_SECONDS: z.coerce.number().positive().default(20),
  })
  .refine((env) => !env.OPENAI_API_KEY || env.OPENAI_MODEL, {
    path: ['OPENAI_MODEL'],
    message: 'is required when OPENAI_API_KEY is set',
  })

export type Env = z.infer<typeof schema>

export const ENV = Symbol('ENV')

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = schema.safeParse(source)
  if (result.success) return result.data
  // Names and reasons only. The values may be secrets.
  const problems = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
  throw new Error(`Invalid environment\n${problems.join('\n')}`)
}
