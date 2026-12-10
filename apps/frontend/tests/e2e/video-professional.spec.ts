import { expect, type Page, test } from '@playwright/test'
import { publicEnvironment } from '../../src/services/env'
import { id } from '../support/agenda-data'
import {
  mockDevices,
  setupTeleconsultation,
  videoId,
  videoPolicy,
} from '../support/teleconsultation-api'
import { connectNativePeer, setupVideoWire } from '../support/video-wire'
import { setupEvolutionApi } from '../support/workspace-evolution-api'

const base = `/teleconsultas/${videoId(8)}`
const adaptation = publicEnvironment.parse({})
async function setup(page: Page) {
  const clinical = await setupEvolutionApi(page)
  clinical.scope = 'post'
  clinical.appointmentId = videoId(8)
  const api = await setupTeleconsultation(page, {
    role: 'professional',
    status: 'accepted',
    clinicalPatientId: id(11),
  })
  const wire = await setupVideoWire(page, videoPolicy, 'professional')
  await mockDevices(page)
  return { clinical, api, wire }
}
async function enter(page: Page) {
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
  await page.waitForURL(`${base}/sala`, { timeout: 20000 })
  await expect(
    page.getByRole('heading', { name: 'Sala do profissional', exact: true }),
  ).toBeVisible({ timeout: 20000 })
  await expect(page.getByText('Sala de espera', { exact: true })).toBeVisible()
}
const stopped = (page: Page) =>
  page.evaluate(
    () =>
      (window as typeof window & { __vpDevices: { stopped: number } })
        .__vpDevices.stopped,
  )

test('FE-032: profissional vê paciente autorizado e encerra com controles reutilizados', async ({
  page,
}) => {
  const { api, clinical } = await setup(page)
  await enter(page)
  await expect(
    page.getByRole('heading', { name: 'Mariana Fictícia', exact: true }),
  ).toBeVisible()
  expect(
    clinical.calls.some((c) => c.path === `/v1/clinical/records/${id(11)}`),
  ).toBe(true)
  await page
    .getByRole('button', { name: 'Encerrar chamada', exact: true })
    .click()
  await expect(
    page.getByText('Chamada encerrada.', { exact: true }),
  ).toBeVisible()
  expect(api.ends).toEqual([{ reason: 'professional_ended' }])
  await expect(
    page.getByRole('heading', { name: 'Mariana Fictícia', exact: true }),
  ).toHaveCount(0)
  expect(await stopped(page)).toBe(4)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const tracks = (
          window as typeof window & { __vpTracks: MediaStreamTrack[] }
        ).__vpTracks
        return [
          tracks.length,
          tracks.every((track) => track.readyState === 'ended'),
        ]
      }),
    )
    .toEqual([4, true])
})
test('FE-032: profissional alheio recebe negativa no preflight antes de abrir mídia', async ({
  page,
}) => {
  const { api, wire } = await setup(page)
  api.preflightDenied = 403
  await page.goto(`${base}/sala`)
  await expect(
    page.getByRole('heading', { name: 'Acesso não disponível', exact: true }),
  ).toBeVisible()
  expect(api.creates).toHaveLength(0)
  expect(wire.sockets).toHaveLength(0)
  expect(await stopped(page)).toBe(0)
})
test('FE-032: vínculo negado não expõe prontuário e mantém chamada independente', async ({
  page,
}) => {
  const { clinical, wire } = await setup(page)
  clinical.recordDenied = true
  await enter(page)
  await expect(
    page.getByText('Acesso ao prontuário indisponível', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Mariana Fictícia', exact: true }),
  ).toHaveCount(0)
  expect(wire.sockets).toHaveLength(1)
  expect(await stopped(page)).toBe(2)
})
test('FE-032: nova negativa remove dados anteriores sem desmontar a chamada', async ({
  page,
}) => {
  const { clinical, wire, api } = await setup(page)
  await enter(page)
  await expect(
    page.getByRole('heading', { name: 'Mariana Fictícia', exact: true }),
  ).toBeVisible()
  api.videoStatus = 'active'
  await connectNativePeer(page, wire)
  await expect(page.getByText('Conectada', { exact: true })).toBeVisible({
    timeout: 15000,
  })
  clinical.recordDenied = true
  await page
    .getByRole('button', { name: 'Atualizar acesso', exact: true })
    .click()
  await expect(
    page.getByText('Acesso ao prontuário indisponível', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Mariana Fictícia', exact: true }),
  ).toHaveCount(0)
  expect(wire.sockets).toHaveLength(1)
  expect(await stopped(page)).toBe(2)
  await expect(page.getByText('Conectada', { exact: true })).toBeVisible()
  await page
    .getByRole('button', { name: 'Encerrar chamada', exact: true })
    .click()
  await page.evaluate(() =>
    (window as typeof window & { __vpStopPeer: () => void }).__vpStopPeer(),
  )
})
test('FE-032: tablet alterna painéis mantendo editor FE-022, mídia e sessão', async ({
  page,
}) => {
  const { clinical, wire, api } = await setup(page)
  clinical.scope = 'during'
  await page.setViewportSize({ width: 820, height: 1180 })
  await enter(page)
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Queixa na mesma chamada')
  await page.getByRole('button', { name: 'Só vídeo', exact: true }).click()
  await expect(page.getByLabel('Queixa', { exact: false })).toBeHidden()
  await page.getByRole('button', { name: 'Só prontuário', exact: true }).click()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
    'Queixa na mesma chamada',
  )
  expect(wire.sockets).toHaveLength(1)
  expect(api.creates).toHaveLength(1)
  expect(await stopped(page)).toBe(2)
  await page
    .getByRole('button', { name: 'Salvar rascunho', exact: true })
    .click()
  await expect.poll(() => clinical.updates).toBe(1)
  await page
    .getByRole('button', { name: 'Vídeo e prontuário', exact: true })
    .click()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: '/tmp/vidaplena-fe032-tablet.png',
    fullPage: true,
  })
  await page
    .getByRole('button', { name: 'Encerrar chamada', exact: true })
    .click()
})
test('FE-032: oferta profissional conecta peer nativo e baixa banda prioriza áudio sem religar câmera manual', async ({
  page,
}) => {
  await page.clock.install()
  const { api, wire } = await setup(page)
  await page.addInitScript(() => {
    const exposed = window as typeof window & { __vpBandwidth: number }
    exposed.__vpBandwidth = 0
    RTCPeerConnection.prototype.getStats = async () =>
      new Map([
        [
          'pair',
          {
            type: 'candidate-pair',
            state: 'succeeded',
            nominated: true,
            availableOutgoingBitrate: exposed.__vpBandwidth,
          },
        ],
      ]) as RTCStatsReport
  })
  await enter(page)
  api.videoStatus = 'active'
  await connectNativePeer(page, wire)
  await expect(page.getByText('Conectada', { exact: true })).toBeVisible({
    timeout: 15000,
  })
  await expect(
    page.getByText(/vídeo pausado para priorizar áudio/),
  ).toBeVisible()
  expect(wire.sent.some((m) => m.type === 'offer')).toBe(true)
  const tracks = () =>
    page
      .getByLabel('Prévia da sua câmera', { exact: true })
      .evaluate((video) => {
        const stream = (video as HTMLVideoElement).srcObject as MediaStream
        return {
          audio: stream.getAudioTracks()[0].enabled,
          video: stream.getVideoTracks()[0].enabled,
        }
      })
  expect(await tracks()).toEqual({ audio: true, video: false })
  await page
    .getByRole('button', { name: 'Desativar câmera', exact: true })
    .click()
  await page.evaluate((rate) => {
    ;(window as typeof window & { __vpBandwidth: number }).__vpBandwidth = rate
  }, videoPolicy.minUploadMbps * 2000000)
  await page.clock.fastForward(videoPolicy.heartbeatSeconds * 1000)
  await expect(
    page.getByText(/vídeo pausado para priorizar áudio/),
  ).toHaveCount(0)
  expect(await tracks()).toEqual({ audio: true, video: false })
  await page
    .getByRole('button', { name: 'Encerrar chamada', exact: true })
    .click()
  await page.evaluate(() =>
    (window as typeof window & { __vpStopPeer: () => void }).__vpStopPeer(),
  )
})
test('FE-032 P-104: estimativa RNF-011 mantém vídeo; histerese e tentativa preservam áudio/câmera manual', async ({
  page,
}) => {
  await page.clock.install()
  const { api, wire } = await setup(page)
  await page.addInitScript(() => {
    const exposed = window as typeof window & { __vpBandwidth: number }
    exposed.__vpBandwidth = 1_500_000 // Perfil RNF-011, distinto do pré-teste RNF-025.
    RTCPeerConnection.prototype.getStats = async () =>
      new Map([
        [
          'pair',
          {
            type: 'candidate-pair',
            state: 'succeeded',
            nominated: true,
            availableOutgoingBitrate: exposed.__vpBandwidth,
          },
        ],
      ]) as RTCStatsReport
  })
  const tracks = () =>
    page
      .getByLabel('Prévia da sua câmera', { exact: true })
      .evaluate((video) => {
        const stream = (video as HTMLVideoElement).srcObject as MediaStream
        return {
          audio: stream.getAudioTracks()[0].enabled,
          video: stream.getVideoTracks()[0].enabled,
        }
      })
  const estimate = (rate: number) =>
    page.evaluate((value) => {
      ;(window as typeof window & { __vpBandwidth: number }).__vpBandwidth =
        value
    }, rate)
  const tick = () => page.clock.fastForward(videoPolicy.heartbeatSeconds * 1000)
  await enter(page)
  api.videoStatus = 'active'
  await connectNativePeer(page, wire)
  await expect(page.getByText('Conectada', { exact: true })).toBeVisible({
    timeout: 15000,
  })
  await expect.poll(tracks).toEqual({ audio: true, video: true })
  await expect(
    page.getByText(/vídeo pausado para priorizar áudio/),
  ).toHaveCount(0)

  await estimate(0)
  await tick()
  await expect.poll(tracks).toEqual({ audio: true, video: false })
  await expect(
    page.getByText(/vídeo pausado para priorizar áudio/),
  ).toBeVisible()
  // Entre video.audio_pause_kbps e video.audio_resume_kbps, antes do retry.
  await estimate(
    (adaptation.NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS +
      adaptation.NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS) *
      500,
  )
  await tick()
  await expect.poll(tracks).toEqual({ audio: true, video: false })
  await page.clock.fastForward(
    adaptation.NEXT_PUBLIC_VIDEO_AUDIO_RETRY_SECONDS * 1000,
  )
  await expect.poll(tracks).toEqual({ audio: true, video: true })

  await estimate(0)
  await tick()
  await expect.poll(tracks).toEqual({ audio: true, video: false })
  await estimate(adaptation.NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS * 1000)
  await tick()
  await expect.poll(tracks).toEqual({ audio: true, video: true })
  await estimate(Number.NaN)
  await tick()
  await expect.poll(tracks).toEqual({ audio: true, video: true })

  await page
    .getByRole('button', { name: 'Desativar câmera', exact: true })
    .click()
  await estimate(0)
  await tick()
  await expect.poll(tracks).toEqual({ audio: true, video: false })
  await page.clock.fastForward(
    adaptation.NEXT_PUBLIC_VIDEO_AUDIO_RETRY_SECONDS * 1000,
  )
  await expect(
    page.getByText(/vídeo pausado para priorizar áudio/),
  ).toHaveCount(0)
  await expect.poll(tracks).toEqual({ audio: true, video: false })
  await page
    .getByRole('button', { name: 'Encerrar chamada', exact: true })
    .click()
  await page.evaluate(() =>
    (window as typeof window & { __vpStopPeer: () => void }).__vpStopPeer(),
  )
})
test('FE-032: papel da consulta prevalece sobre múltiplos perfis globais', async ({
  page,
}) => {
  await setupTeleconsultation(page, {
    roles: ['patient', 'professional'],
    status: 'accepted',
  })
  await setupVideoWire(page)
  await mockDevices(page)
  await page.goto(`${base}/sala`)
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
  await expect(
    page.getByRole('heading', { name: 'Sala da teleconsulta', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Sala do profissional', exact: true }),
  ).toHaveCount(0)
})
test('FE-032: grant clínico incompleto é recusado e captura liberada', async ({
  page,
}) => {
  const { api, wire } = await setup(page)
  api.malformedClinicalContext = true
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
  await expect(
    page.getByText('Conexão indisponível', { exact: true }),
  ).toBeVisible()
  expect(wire.sockets).toHaveLength(0)
  expect(await stopped(page)).toBe(4)
})

test('FE-032: profissional atualiza aceite do paciente sem consentir por ele', async ({
  page,
}) => {
  const { api } = await setup(page)
  api.status = 'pending'
  await page.goto(`${base}/preparo`)
  await expect(
    page.getByRole('button', {
      name: 'Verificar aceite do paciente',
      exact: true,
    }),
  ).toBeVisible()
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  api.status = 'accepted'
  await page
    .getByRole('button', { name: 'Verificar aceite do paciente', exact: true })
    .click()
  await expect(
    page.getByText('Aceite registrado', { exact: true }),
  ).toBeVisible()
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
  await expect(
    page.getByRole('heading', { name: 'Sala do profissional', exact: true }),
  ).toBeVisible({ timeout: 20000 })
  expect(api.consents).toHaveLength(0)
})
