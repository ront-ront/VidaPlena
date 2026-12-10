import assert from 'node:assert/strict'
import { test } from 'node:test'
import { publicEnvironment } from './env'

test('FE-032 P-104: parâmetros públicos de adaptação são coerentes e configuráveis', () => {
  const defaults = publicEnvironment.parse({})
  assert.ok(
    defaults.NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS <
      defaults.NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS,
  )
  const configured = publicEnvironment.parse({
    NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS: '200',
    NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS: '400',
    NEXT_PUBLIC_VIDEO_AUDIO_RETRY_SECONDS: '20',
  })
  assert.equal(configured.NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS, 200)
  assert.equal(configured.NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS, 400)
  assert.equal(configured.NEXT_PUBLIC_VIDEO_AUDIO_RETRY_SECONDS, 20)
  for (const input of [
    { NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS: 0 },
    { NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS: 10001 },
    {
      NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS: 512,
      NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS: 256,
    },
    {
      NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS: 256,
      NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS: 256,
    },
    { NEXT_PUBLIC_VIDEO_AUDIO_RETRY_SECONDS: 0 },
    { NEXT_PUBLIC_VIDEO_AUDIO_RETRY_SECONDS: 'invalid' },
  ])
    assert.equal(publicEnvironment.safeParse(input).success, false)
})
