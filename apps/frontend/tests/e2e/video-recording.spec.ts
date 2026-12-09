import { createHash } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { expect, type Page, test } from '@playwright/test'
import { inspectWebm } from '../../../backend/src/infrastructure/files/webm-recording-inspector'
import { id } from '../support/agenda-data'
import { observeRecording, setupRecordingApi } from '../support/recording-api'
import {
  mockDevices,
  setupTeleconsultation,
  videoId,
  videoPolicy,
} from '../support/teleconsultation-api'
import { connectNativePeer, setupVideoWire } from '../support/video-wire'
import { setupEvolutionApi } from '../support/workspace-evolution-api'

async function setup(
  page: Page,
  options: {
    role?: 'patient' | 'professional'
    accepted?: boolean
    unsupported?: boolean
    policy?: Record<string, number>
  } = {},
) {
  const role = options.role ?? 'professional'
  if (role === 'professional') {
    const clinical = await setupEvolutionApi(page)
    clinical.scope = 'post'
    clinical.appointmentId = videoId(8)
  }
  const api = await setupTeleconsultation(page, {
    role,
    status: 'accepted',
    clinicalPatientId: id(11),
    policy: {
      probeBytes: 1048576,
      heartbeatSeconds:
        options.policy?.heartbeatSeconds ?? videoPolicy.heartbeatSeconds,
    },
  })
  const wire = await setupVideoWire(
    page,
    {
      ...videoPolicy,
      probeBytes: 1048576,
      heartbeatSeconds:
        options.policy?.heartbeatSeconds ?? videoPolicy.heartbeatSeconds,
    },
    role,
  )
  await mockDevices(page)
  await observeRecording(page)
  if (options.unsupported)
    await page.addInitScript(() =>
      Object.defineProperty(window, 'MediaRecorder', {
        value: undefined,
        configurable: true,
      }),
    )
  const recording = await setupRecordingApi(page, wire, options)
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
  api.videoStatus = 'active'
  await connectNativePeer(page, wire)
  await expect(
    page.getByText('Chamada conectada', { exact: true }),
  ).toBeVisible({ timeout: 15000 })
  await expect(
    page.getByRole('heading', { name: 'Gravação opcional', exact: true }),
  ).toBeVisible()
  return { api, wire, recording }
}
const probe = (page: Page) =>
  page.evaluate(() => {
    const value = (
      window as typeof window & {
        __vpRecording: {
          recorders: MediaRecorder[]
          outputs: MediaStreamTrack[]
        }
      }
    ).__vpRecording
    return {
      count: value.recorders.length,
      inactive: value.recorders.every((item) => item.state === 'inactive'),
      ended: value.outputs.every((item) => item.readyState === 'ended'),
    }
  })
async function start(page: Page) {
  const supported = await page.evaluate(
    () =>
      typeof MediaRecorder !== 'undefined' &&
      [
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp9,opus',
        'video/webm',
      ].some((type) => MediaRecorder.isTypeSupported(type)),
  )
  if (!supported) {
    await expect(
      page.getByText(
        'A gravação WebM não está disponível neste navegador. A teleconsulta pode continuar sem gravar.',
        { exact: true },
      ),
    ).toBeVisible()
    test.skip(
      true,
      'MediaRecorder WebM ausente neste engine; fallback é verificado em caso próprio.',
    )
  }
  await expect(
    page.getByRole('button', { name: 'Iniciar gravação', exact: true }),
  ).toBeEnabled()
  await page
    .getByRole('button', { name: 'Iniciar gravação', exact: true })
    .click()
  await expect(
    page.getByText(/A teleconsulta está sendo gravada\./),
  ).toBeVisible()
}
async function waitForData(page: Page) {
  await expect(
    page.getByText(/A teleconsulta está sendo gravada\. 00:0[2-9]/),
  ).toBeVisible({ timeout: 12000 })
}

test('FE-034: sem aceite o botão não inicia MediaRecorder e a solicitação não fabrica consentimento', async ({
  page,
}) => {
  const { recording } = await setup(page)
  await expect(
    page.getByRole('button', { name: 'Iniciar gravação', exact: true }),
  ).toBeDisabled()
  expect((await probe(page)).count).toBe(0)
  await page
    .getByRole('button', {
      name: 'Solicitar consentimento de gravação',
      exact: true,
    })
    .click()
  await expect
    .poll(
      () =>
        recording.state.requests.filter((item) => item.action === 'request')
          .length,
    )
    .toBe(1)
  expect(recording.state.status).toBe('pending')
  expect(recording.state.consents).toHaveLength(0)
  expect((await probe(page)).count).toBe(0)
})

test('FE-034: MediaRecorder real envia WebM aceito pelo inspector, sem desligar a chamada', async ({
  page,
  browserName,
}) => {
  const { recording } = await setup(page, { accepted: true })
  await start(page)
  await waitForData(page)
  await page
    .getByRole('button', { name: 'Parar e enviar gravação', exact: true })
    .click()
  await expect(
    page.getByText(
      'Gravação recebida. Material auxiliar, separado da evolução clínica.',
      { exact: true },
    ),
  ).toBeVisible({ timeout: 15000 })
  expect(recording.state.uploads).toHaveLength(1)
  const { bytes, metadata } = recording.state.uploads[0]
  await writeFile(`/tmp/vidaplena-fe034-native-${browserName}.webm`, bytes)
  expect(bytes.subarray(0, 4).toString('hex')).toBe('1a45dfa3')
  const result = await inspectWebm(
    Readable.from([bytes]),
    {
      maxBytes: recording.policy.maxBytes,
      maxMinutes: recording.policy.maxMinutes,
      maxBufferMb: 8,
      maxDepth: 32,
      maxElements: 2000000,
    },
    {
      size: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    },
  )
  expect(result.tracks).toBe(2)
  expect(
    Math.abs(
      result.durationMs -
        (Date.parse(metadata.stoppedAt) - Date.parse(metadata.startedAt)),
    ),
  ).toBeLessThanOrEqual(recording.policy.durationToleranceSeconds * 1000)
  await expect
    .poll(() => probe(page))
    .toEqual({ count: 1, inactive: true, ended: true })
  await expect(
    page.getByText('Chamada conectada', { exact: true }),
  ).toBeVisible()
  expect(
    await page.evaluate(() =>
      (window as typeof window & { __vpTracks: MediaStreamTrack[] }).__vpTracks
        .slice(-2)
        .every((track) => track.readyState === 'live'),
    ),
  ).toBe(true)
  const download = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'Baixar gravação', exact: true })
    .click()
  expect((await download).suggestedFilename()).toContain('.webm')
  expect(recording.state.links).toBe(1)
})

test('FE-034: revogação interrompe recorder, descarta buffer e não reinicia após novo aceite', async ({
  page,
}) => {
  const { recording } = await setup(page, { accepted: true })
  await start(page)
  await waitForData(page)
  recording.revoke()
  await expect
    .poll(() => probe(page))
    .toEqual({ count: 1, inactive: true, ended: true })
  await expect(
    page.getByRole('button', { name: 'Iniciar gravação', exact: true }),
  ).toBeDisabled()
  expect(recording.state.uploads).toHaveLength(0)
  await expect(
    page.getByText('Chamada conectada', { exact: true }),
  ).toBeVisible()
  recording.state.status = 'accepted'
  await page
    .getByRole('button', { name: 'Atualizar gravação', exact: true })
    .click()
  await expect(
    page.getByRole('button', { name: 'Iniciar gravação', exact: true }),
  ).toBeEnabled()
  expect((await probe(page)).count).toBe(1)
  await expect(
    page.getByRole('button', {
      name: 'Tentar enviar gravação novamente',
      exact: true,
    }),
  ).toHaveCount(0)
})

test('FE-034: revogação durante envio aborta upload e remove consulta/download local', async ({
  page,
}) => {
  const { recording } = await setup(page, { accepted: true })
  recording.state.holdUpload = true
  await start(page)
  await waitForData(page)
  await page
    .getByRole('button', { name: 'Parar e enviar gravação', exact: true })
    .click()
  await expect.poll(() => recording.state.uploads.length).toBe(1)
  recording.revoke()
  recording.state.releaseUpload?.()
  await expect(
    page.getByRole('button', { name: 'Baixar gravação', exact: true }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('button', {
      name: 'Tentar enviar gravação novamente',
      exact: true,
    }),
  ).toHaveCount(0)
  await expect(
    page.getByText('Chamada conectada', { exact: true }),
  ).toBeVisible()
  expect(recording.state.items).toHaveLength(0)
})

test('FE-034: paciente recusa/aceita termo separado e revoga offline com retry até confirmar', async ({
  page,
}) => {
  const { recording } = await setup(page, { role: 'patient' })
  recording.state.requestedAt = new Date().toISOString()
  await page
    .getByRole('button', { name: 'Atualizar gravação', exact: true })
    .click()
  await expect(
    page.getByRole('textbox', { name: 'Termo de gravação recording-1' }),
  ).toHaveValue(/Termo fictício de gravação/)
  await expect(
    page.getByRole('button', { name: 'Aceitar gravação', exact: true }),
  ).toBeDisabled()
  await page
    .getByRole('button', { name: 'Recusar gravação', exact: true })
    .click()
  await expect.poll(() => recording.state.status).toBe('refused')
  await page
    .getByRole('checkbox', {
      name: 'Li o termo e autorizo a gravação desta teleconsulta.',
    })
    .check()
  await page
    .getByRole('button', { name: 'Aceitar gravação', exact: true })
    .click()
  await expect(
    page.getByRole('button', { name: 'Revogar gravação', exact: true }),
  ).toBeVisible()
  expect((await probe(page)).count).toBe(0)
  await page.context().setOffline(true)
  await page
    .getByRole('button', { name: 'Revogar gravação', exact: true })
    .click()
  await expect(
    page.getByText(
      /Retirada solicitada\. A confirmação do servidor ainda está pendente/,
    ),
  ).toBeVisible()
  expect(recording.state.revokes).toBe(0)
  const pending = await page.evaluate(() =>
    localStorage.getItem(
      'vp-recording-revocations:40000000-0000-4000-8000-000000000001',
    ),
  )
  expect(pending).toContain(videoId(40))
  expect(pending).not.toMatch(/accessToken|Termo fictício|consentEventId|bytes/)
  recording.state.revokeFailures = 1
  await page.context().setOffline(false)
  await expect
    .poll(() => recording.state.revokes, { timeout: 10000 })
    .toBeGreaterThanOrEqual(2)
  await expect(
    page.getByText(
      /Revogação confirmada\. Gravações e derivados estão bloqueados/,
    ),
  ).toBeVisible()
  expect(
    await page.evaluate(() =>
      localStorage.getItem(
        'vp-recording-revocations:40000000-0000-4000-8000-000000000001',
      ),
    ),
  ).toBeNull()
  expect((await probe(page)).count).toBe(0)
})

test('FE-034: navegador sem MediaRecorder informa indisponibilidade e mantém a chamada', async ({
  page,
}) => {
  await setup(page, { accepted: true, unsupported: true })
  await expect(
    page.getByText(
      'A gravação WebM não está disponível neste navegador. A teleconsulta pode continuar sem gravar.',
      { exact: true },
    ),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Iniciar gravação', exact: true }),
  ).toBeDisabled()
  expect((await probe(page)).count).toBe(0)
  await page
    .getByRole('button', { name: 'Desativar microfone', exact: true })
    .click()
  await expect(
    page.getByRole('button', { name: 'Ativar microfone', exact: true }),
  ).toBeEnabled()
  await expect(
    page.getByText('Chamada conectada', { exact: true }),
  ).toBeVisible()
})

test('FE-034: limite de tamanho para a captura descarta o buffer sem encerrar a chamada', async ({
  page,
}) => {
  const { recording } = await setup(page, {
    accepted: true,
    policy: { maxBytes: 1 },
  })
  await start(page)
  await expect(
    page.getByText(
      'O limite de tamanho foi atingido. A captura foi interrompida e o buffer foi descartado.',
      { exact: true },
    ),
  ).toBeVisible({ timeout: 10000 })
  await expect
    .poll(() => probe(page))
    .toEqual({ count: 1, inactive: true, ended: true })
  expect(recording.state.uploads).toHaveLength(0)
  await expect(
    page.getByText('Chamada conectada', { exact: true }),
  ).toBeVisible()
})

test('FE-034: limite de duração para e envia um WebM válido sem reinício automático', async ({
  page,
}) => {
  const { recording } = await setup(page, {
    accepted: true,
    policy: { maxMinutes: 0.06, durationToleranceSeconds: 0.2 },
  })
  await start(page)
  await expect(
    page.getByText(
      'Gravação recebida. Material auxiliar, separado da evolução clínica.',
      { exact: true },
    ),
  ).toBeVisible({ timeout: 12000 })
  expect(recording.state.uploads).toHaveLength(1)
  const upload = recording.state.uploads[0]
  const span =
    Date.parse(upload.metadata.stoppedAt) -
    Date.parse(upload.metadata.startedAt)
  expect(span).toBeLessThanOrEqual(recording.policy.maxMinutes * 60000)
  expect((await probe(page)).count).toBe(1)
  await expect(
    page.getByText('Chamada conectada', { exact: true }),
  ).toBeVisible()
})

for (const committed of [false, true])
  test(`FE-034: retry de envio ${committed ? 'já recebido não duplica gravação' : 'ainda não recebido mantém um único arquivo'}`, async ({
    page,
  }) => {
    const { recording } = await setup(page, { accepted: true })
    recording.state.uploadFailure = true
    recording.state.storeBeforeFailure = committed
    await start(page)
    await waitForData(page)
    await page
      .getByRole('button', { name: 'Parar e enviar gravação', exact: true })
      .click()
    await expect(
      page.getByRole('button', {
        name: 'Tentar enviar gravação novamente',
        exact: true,
      }),
    ).toBeVisible()
    expect(recording.state.uploads).toHaveLength(1)
    recording.state.uploadFailure = false
    await page
      .getByRole('button', {
        name: 'Tentar enviar gravação novamente',
        exact: true,
      })
      .click()
    await expect(
      page.getByText(
        'Gravação recebida. Material auxiliar, separado da evolução clínica.',
        { exact: true },
      ),
    ).toBeVisible()
    expect(recording.state.uploads).toHaveLength(committed ? 1 : 2)
    expect(recording.state.items).toHaveLength(1)
  })

test('FE-034: negação na renovação do lease interrompe e não retoma a captura', async ({
  page,
}) => {
  const { recording } = await setup(page, {
    accepted: true,
    policy: { heartbeatSeconds: 2, captureLeaseSeconds: 4 },
  })
  await start(page)
  recording.state.denyRenew = true
  await expect
    .poll(() => probe(page), { timeout: 10000 })
    .toEqual({ count: 1, inactive: true, ended: true })
  expect(recording.state.requests.some((item) => item.action === 'renew')).toBe(
    true,
  )
  expect(recording.state.uploads).toHaveLength(0)
  await expect(
    page.getByText('Chamada conectada', { exact: true }),
  ).toBeVisible()
  recording.state.denyRenew = false
  await page
    .getByRole('button', { name: 'Atualizar gravação', exact: true })
    .click()
  await expect(
    page.getByRole('button', { name: 'Iniciar gravação', exact: true }),
  ).toBeEnabled()
  expect((await probe(page)).count).toBe(1)
})

test('FE-034: recarga recupera somente a intenção de revogar e confirma sem nova captura', async ({
  page,
}) => {
  const { recording } = await setup(page, { role: 'patient', accepted: true })
  recording.state.revokeFailures = 100
  await page
    .getByRole('button', { name: 'Revogar gravação', exact: true })
    .click()
  await expect.poll(() => recording.state.revokes).toBeGreaterThanOrEqual(1)
  await page.reload()
  await expect(
    page.getByText(/Há revogação de gravação aguardando confirmação/),
  ).toBeVisible()
  recording.state.revokeFailures = 0
  await expect
    .poll(() => recording.state.status, { timeout: 10000 })
    .toBe('revoked')
  await expect(
    page.getByText(/Há revogação de gravação aguardando confirmação/),
  ).toHaveCount(0)
  expect(
    await page.evaluate(() =>
      localStorage.getItem(
        'vp-recording-revocations:40000000-0000-4000-8000-000000000001',
      ),
    ),
  ).toBeNull()
  expect((await probe(page)).count).toBe(0)
})

test('FE-034: permissão de captura negada libera os recursos de saída e preserva a chamada', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const native = AudioContext.prototype.createMediaStreamDestination
    const destinations = new WeakMap<AudioContext, MediaStreamTrack[]>()
    const root = window as typeof window & {
      __vpDeniedAudio: MediaStreamTrack[]
    }
    root.__vpDeniedAudio = []
    AudioContext.prototype.createMediaStreamDestination = function () {
      const destination = native.call(this)
      destinations.set(this, destination.stream.getTracks())
      return destination
    }
    AudioContext.prototype.resume = function () {
      root.__vpDeniedAudio.push(...(destinations.get(this) ?? []))
      return Promise.reject(
        new DOMException('permissão negada', 'NotAllowedError'),
      )
    }
  })
  await setup(page, { accepted: true })
  const supported = await page.evaluate(
    () => typeof MediaRecorder !== 'undefined',
  )
  test.skip(
    !supported,
    'MediaRecorder ausente; fallback é verificado em caso próprio.',
  )
  await page
    .getByRole('button', { name: 'Iniciar gravação', exact: true })
    .click()
  await expect(
    page.getByText(
      'Não foi possível gravar áudio e vídeo. Confira as permissões e tente novamente.',
      { exact: true },
    ),
  ).toBeVisible()
  expect(
    await page.evaluate(() => {
      const root = window as typeof window & {
        __vpDeniedAudio: MediaStreamTrack[]
        __vpTracks: MediaStreamTrack[]
      }
      return (
        root.__vpDeniedAudio.length > 0 &&
        root.__vpDeniedAudio.every((track) => track.readyState === 'ended') &&
        root.__vpTracks.slice(-2).every((track) => track.readyState === 'live')
      )
    }),
  ).toBe(true)
  await expect(
    page.getByText('Chamada conectada', { exact: true }),
  ).toBeVisible()
})

test('FE-034: termo em360px permite aceite por teclado sem overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  const { recording } = await setup(page, { role: 'patient' })
  recording.state.requestedAt = new Date().toISOString()
  await page
    .getByRole('button', { name: 'Atualizar gravação', exact: true })
    .click()
  const term = page.getByRole('textbox', {
    name: 'Termo de gravação recording-1',
  })
  await expect(term).toHaveAttribute('readonly', '')
  const check = page.getByRole('checkbox', {
    name: 'Li o termo e autorizo a gravação desta teleconsulta.',
  })
  await check.focus()
  await page.keyboard.press('Space')
  await expect(check).toBeChecked()
  await page.keyboard.press('Tab')
  const accept = page.getByRole('button', {
    name: 'Aceitar gravação',
    exact: true,
  })
  await expect(accept).toBeFocused()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: '/tmp/vidaplena-fe034-patient-mobile.png',
    fullPage: true,
  })
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('button', { name: 'Revogar gravação', exact: true }),
  ).toBeVisible()
  expect((await probe(page)).count).toBe(0)
  await expect(
    page.getByRole('button', { name: 'Baixar gravação', exact: true }),
  ).toHaveCount(0)
})

test('FE-034: falha de consulta remove autorização local e recupera sem captura automática', async ({
  page,
}) => {
  const { recording } = await setup(page, { accepted: true })
  for (const status of [403, 503]) {
    recording.state.denyReads = status
    await page
      .getByRole('button', { name: 'Atualizar gravação', exact: true })
      .click()
    await expect(
      page.getByText(
        'Não foi possível consultar a gravação. Tente atualizar; a chamada pode continuar.',
        { exact: true },
      ),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Iniciar gravação', exact: true }),
    ).toBeDisabled()
    recording.state.denyReads = 0
    await page
      .getByRole('button', { name: 'Atualizar gravação', exact: true })
      .click()
    await expect(
      page.getByText('Consentimento ativo', { exact: true }),
    ).toBeVisible()
    expect((await probe(page)).count).toBe(0)
  }
  await expect(
    page.getByText('Chamada conectada', { exact: true }),
  ).toBeVisible()
})
