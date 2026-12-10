import { z } from 'zod'

const origin = z
  .url({ protocol: /^https?$/ })
  .refine(
    (value) => new URL(value).origin === value,
    'Informe somente a origem da API.',
  )

export const publicEnvironment = z
  .object({
    NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS: z.coerce
      .number()
      .int()
      .min(1)
      .max(10000)
      .default(256),
    NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS: z.coerce
      .number()
      .int()
      .min(1)
      .max(10000)
      .default(512),
    NEXT_PUBLIC_VIDEO_AUDIO_RETRY_SECONDS: z.coerce
      .number()
      .int()
      .min(5)
      .max(120)
      .default(15),
    NEXT_PUBLIC_REPORT_POLL_SECONDS: z.coerce
      .number()
      .int()
      .min(1)
      .max(60)
      .default(5),
    NEXT_PUBLIC_REPORT_PREVIEW_PAGE_ROWS: z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(10),
    NEXT_PUBLIC_API_ORIGIN: origin.default('http://localhost:3333'),
    NEXT_PUBLIC_PASSWORD_MIN_LENGTH: z.coerce
      .number()
      .int()
      .min(1)
      .max(72)
      .default(10),
    NEXT_PUBLIC_ATTACHMENT_MAX_MB: z.coerce
      .number()
      .int()
      .min(1)
      .max(1024)
      .default(10),
    NEXT_PUBLIC_LEGAL_ADULT_AGE_YEARS: z.coerce
      .number()
      .int()
      .min(16)
      .max(21)
      .default(18),
  })
  .refine(
    (value) =>
      value.NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS >
      value.NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS,
    {
      path: ['NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS'],
      message: 'A retomada deve ficar acima do limite de pausa.',
    },
  )

const parsed = publicEnvironment.safeParse({
  NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS:
    process.env.NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS,
  NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS:
    process.env.NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS,
  NEXT_PUBLIC_VIDEO_AUDIO_RETRY_SECONDS:
    process.env.NEXT_PUBLIC_VIDEO_AUDIO_RETRY_SECONDS,
  NEXT_PUBLIC_REPORT_POLL_SECONDS: process.env.NEXT_PUBLIC_REPORT_POLL_SECONDS,
  NEXT_PUBLIC_REPORT_PREVIEW_PAGE_ROWS:
    process.env.NEXT_PUBLIC_REPORT_PREVIEW_PAGE_ROWS,
  NEXT_PUBLIC_API_ORIGIN: process.env.NEXT_PUBLIC_API_ORIGIN,
  NEXT_PUBLIC_PASSWORD_MIN_LENGTH: process.env.NEXT_PUBLIC_PASSWORD_MIN_LENGTH,
  NEXT_PUBLIC_ATTACHMENT_MAX_MB: process.env.NEXT_PUBLIC_ATTACHMENT_MAX_MB,
  NEXT_PUBLIC_LEGAL_ADULT_AGE_YEARS:
    process.env.NEXT_PUBLIC_LEGAL_ADULT_AGE_YEARS,
})

if (!parsed.success) {
  throw new Error(
    'Configuração pública inválida. Confira as variáveis NEXT_PUBLIC_.',
  )
}

export const publicEnv = parsed.data
