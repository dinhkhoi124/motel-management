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
    // Encrypts citizen ID numbers. Without the same key, the stored numbers cannot be read.
    ID_NUMBER_KEY: z
      .string('is required')
      .transform((text) => Buffer.from(text, 'base64'))
      .refine(
        (key) => key.length === 32,
        'must be 32 bytes in base64. Make one with: openssl rand -base64 32',
      ),
    // Without it, messages of the bank are refused and every payment is recorded by hand.
    SEPAY_WEBHOOK_SECRET: optional,
    // Without it, messages that never arrived are not looked up.
    SEPAY_API_KEY: optional,
    OPENAI_API_KEY: optional,
    OPENAI_MODEL: optional,
    /** Texts per 24 hours. After that, the templates are used. */
    AI_DAILY_LIMIT: z.coerce.number().int().min(0).default(100),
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
