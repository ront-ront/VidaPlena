import { expect, test } from '@playwright/test'
import {
  mockDevices,
  setupTeleconsultation,
  videoId,
} from '../support/teleconsultation-api'
import { connectNativePeer, setupVideoWire } from '../support/video-wire'

test('FE-034/P-90: eventos de gravação não encerram a chamada WebRTC nativa', async ({
  page,
}) => {
  await setupTeleconsultation(page, { status: 'accepted' })
  await mockDevices(page)
  const wire = await setupVideoWire(page)
  const base = `/teleconsultas/${videoId(8)}`
  await page.goto(`${base}/preparo`)
  await page
    .getByRole('button', {
      name: 'Testar câmera, microfone e conexão',
      exact: true,
    })
    .click()
  await expect(
    page.getByText('Preparo concluído', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Entrar na chamada', exact: true })
    .click()
  await expect(page.getByText('Sala de espera', { exact: true })).toBeVisible()
  await connectNativePeer(page, wire)
  await expect(
    page.getByText('Chamada conectada', { exact: true }),
  ).toBeVisible({ timeout: 15000 })
  const at = new Date().toISOString()
  const events = [
    {
      type: 'recording-consent',
      payload: { recordingAllowed: true, status: 'accepted' },
    },
    {
      type: 'recording-state',
      payload: {
        control: {
          requestedAt: at,
          capture: {
            captureId: videoId(900),
            consentEventId: videoId(901),
            startedAt: at,
            expiresAt: new Date(Date.now() + 20000).toISOString(),
          },
        },
      },
    },
    {
      type: 'recording-consent',
      payload: { recordingAllowed: false, status: 'revoked' },
    },
  ]
  for (const event of events) {
    wire.sockets.at(-1)?.send(
      JSON.stringify({
        ...event,
        sessionId: videoId(40),
        participantId: videoId(30),
        seq: 0,
        at,
      }),
    )
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    )
    await page
      .getByRole('button', { name: 'Desativar microfone', exact: true })
      .click()
    await expect(
      page.getByRole('button', { name: 'Ativar microfone', exact: true }),
    ).toBeEnabled()
    await page
      .getByRole('button', { name: 'Ativar microfone', exact: true })
      .click()
    await expect(
      page.getByText('Chamada conectada', { exact: true }),
    ).toBeVisible()
  }
  expect(
    await page.evaluate(
      () =>
        (window as typeof window & { __vpPeer: RTCPeerConnection }).__vpPeer
          .connectionState,
    ),
  ).toBe('connected')
  await page
    .getByRole('button', { name: 'Sair da chamada', exact: true })
    .click()
  await page.evaluate(() =>
    (window as typeof window & { __vpStopPeer: () => void }).__vpStopPeer(),
  )
})
