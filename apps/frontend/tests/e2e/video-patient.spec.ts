import { expect, type Page, test } from '@playwright/test'
import {
  mockDevices,
  setupTeleconsultation,
  videoId,
  videoPolicy,
} from '../support/teleconsultation-api'
import {
  connectNativeProfessional,
  setupVideoWire,
} from '../support/video-wire'

const base = `/teleconsultas/${videoId(8)}`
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
    page.getByRole('heading', { name: 'Sala da teleconsulta', exact: true }),
  ).toBeVisible({ timeout: 20000 })
  await expect(page.getByText('Sala de espera', { exact: true })).toBeVisible()
}
const stats = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as typeof window & {
          __vpDevices: { requested: number; stopped: number }
        }
      ).__vpDevices,
  )
test('FE-031: espera autorizada, handoff em memória, controles e saída desligam mídia', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, { status: 'accepted' }),
    wire = await setupVideoWire(page)
  await mockDevices(page)
  await enter(page)
  expect(api.probePosts).toBe(1)
  expect(api.creates).toHaveLength(1)
  expect(wire.sockets).toHaveLength(1)
  await expect(
    page.getByText('Aguardando o profissional', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Desativar microfone' }).click()
  await expect(
    page.getByRole('button', { name: 'Ativar microfone' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Desativar câmera' }).click()
  await expect(
    page.getByRole('button', { name: 'Ativar câmera' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Sair da chamada' }).click()
  await expect(
    page.getByText('Chamada encerrada.', { exact: true }),
  ).toBeVisible()
  expect(api.ends).toHaveLength(1)
  expect((await stats(page)).stopped).toBe(4)
  expect(
    await page.evaluate(() => JSON.stringify(Object.entries(sessionStorage))),
  ).not.toContain('wsTicket')
})
test('FE-031: entrada direta/reload não reutiliza teste ou ticket e exige preparo', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, { status: 'accepted' })
  await mockDevices(page)
  await setupVideoWire(page)
  await page.goto(`${base}/sala`)
  await expect(
    page.getByRole('heading', { name: 'Prepare sua teleconsulta' }),
  ).toBeVisible()
  expect(api.creates).toHaveLength(0)
  await page
    .getByRole('button', { name: 'Testar câmera, microfone e conexão' })
    .click()
  await expect(
    page.getByText('Preparo concluído', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Entrar na chamada' }).click()
  await expect(page.getByText('Sala de espera', { exact: true })).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Prepare sua teleconsulta' }),
  ).toBeVisible()
  expect(api.creates).toHaveLength(1)
})
test('FE-031: WebRTC nativo conecta peer remoto com vídeo/áudio, sem mídia pelo WS', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, { status: 'accepted' }),
    wire = await setupVideoWire(page)
  await mockDevices(page)
  await enter(page)
  api.videoStatus = 'active'
  await connectNativeProfessional(page, wire)
  await expect(page.getByText('Conectada', { exact: true })).toBeVisible({
    timeout: 15000,
  })
  await expect
    .poll(() =>
      page
        .getByLabel('Vídeo e áudio do profissional')
        .evaluate(
          (video) =>
            ((video as HTMLVideoElement).srcObject as MediaStream)?.getTracks()
              .length,
        ),
    )
    .toBe(2)
  expect(wire.sent.some((m) => m.type === 'answer')).toBe(true)
  expect(
    wire.sent.every(
      (m) =>
        typeof m === 'object' &&
        ['answer', 'ice-candidate', 'connection-state'].includes(
          String(m.type),
        ),
    ),
  ).toBe(true)
  await page.getByLabel('Vídeo e áudio do profissional').evaluate((video) => {
    ;(window as typeof window & { __vpRemote: MediaStream }).__vpRemote = (
      video as HTMLVideoElement
    ).srcObject as MediaStream
  })
  await page.getByRole('button', { name: 'Sair da chamada' }).click()
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as typeof window & { __vpRemote: MediaStream }).__vpRemote
          .getTracks()
          .every((track) => track.readyState === 'ended'),
      ),
    )
    .toBe(true)
  await page.evaluate(() =>
    (window as typeof window & { __vpStopPeer: () => void }).__vpStopPeer(),
  )
})
test('FE-031: queda curta para mídia e reconecta mesma sessão com ticket novo', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, { status: 'accepted' }),
    wire = await setupVideoWire(page)
  await mockDevices(page)
  await enter(page)
  await wire.sockets[0].close()
  await expect.poll(() => api.creates.length).toBe(2)
  await expect(page.getByText('Sala de espera', { exact: true })).toBeVisible()
  await expect.poll(() => new Set(wire.tickets).size).toBe(2)
  expect((await stats(page)).stopped).toBeGreaterThanOrEqual(4)
  await page.getByRole('button', { name: 'Sair da chamada' }).click()
})
test('FE-031: revogação ou envelope de outra sala encerra todos os tracks imediatamente', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, { status: 'accepted' }),
    wire = await setupVideoWire(page)
  await mockDevices(page)
  await enter(page)
  wire.end('authorization_changed')
  await expect(page.getByText('Encerrada', { exact: true })).toBeVisible()
  expect((await stats(page)).stopped).toBe(4)
  expect(api.creates).toHaveLength(1)
})
test('FE-031: identidade/escopo de sinal inválidos não entram na chamada', async ({
  page,
}) => {
  // The real default probe avoids timing noise from a tiny routed response under load.
  const api = await setupTeleconsultation(page, {
      status: 'accepted',
      policy: { probeBytes: 1048576 },
    }),
    wire = await setupVideoWire(page)
  await mockDevices(page)
  await enter(page)
  wire.malformed()
  await expect(
    page.getByText('Conexão indisponível', { exact: true }),
  ).toBeVisible()
  expect((await stats(page)).stopped).toBe(4)
  expect(api.creates).toHaveLength(1)
})
test('FE-031: autorização retirada no create não abre socket e encerra captura local', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, { status: 'accepted' }),
    wire = await setupVideoWire(page)
  api.sessionDenied = 403
  await mockDevices(page)
  await page.goto(`${base}/preparo`)
  await page
    .getByRole('button', { name: 'Testar câmera, microfone e conexão' })
    .click()
  await expect(
    page.getByText('Preparo concluído', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Entrar na chamada' }).click()
  await expect(
    page.getByText('Conexão indisponível', { exact: true }),
  ).toBeVisible()
  expect(wire.sockets).toHaveLength(0)
  expect((await stats(page)).stopped).toBe(4)
})
test('FE-031: controles em360px são alcançáveis por teclado e não há overflow', async ({
  page,
}) => {
  await setupTeleconsultation(page, { status: 'accepted' })
  await setupVideoWire(page)
  await mockDevices(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await enter(page)
  const button = page.getByRole('button', { name: 'Desativar microfone' })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('button', { name: 'Ativar microfone' }),
  ).toBeFocused()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: '/tmp/vidaplena-fe031-mobile.png',
    fullPage: true,
  })
})

test('FE-031: mídia nativa volta após reconexão, com fila de sinais reiniciada', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, {
      status: 'accepted',
      policy: { signalMessagesPerSecond: 1 },
    }),
    wire = await setupVideoWire(page, {
      ...videoPolicy,
      signalMessagesPerSecond: 1,
    })
  await mockDevices(page)
  await enter(page)
  api.videoStatus = 'active'
  await connectNativeProfessional(page, wire)
  await expect(page.getByText('Conectada', { exact: true })).toBeVisible({
    timeout: 15000,
  })
  await wire.sockets[0].close()
  await page.evaluate(() =>
    (window as typeof window & { __vpStopPeer: () => void }).__vpStopPeer(),
  )
  await expect.poll(() => wire.sockets.length).toBe(2)
  await connectNativeProfessional(page, wire)
  await expect(page.getByText('Conectada', { exact: true })).toBeVisible({
    timeout: 15000,
  })
  expect(api.creates).toHaveLength(2)
  await page.getByRole('button', { name: 'Sair da chamada' }).click()
  await page.evaluate(() =>
    (window as typeof window & { __vpStopPeer: () => void }).__vpStopPeer(),
  )
})
test('FE-031: offline atinge prazo da política sem retomar mídia ou criar outra sessão', async ({
  page,
  context,
}) => {
  await page.clock.install()
  const api = await setupTeleconsultation(page, { status: 'accepted' })
  await setupVideoWire(page)
  await mockDevices(page)
  await enter(page)
  await context.setOffline(true)
  await expect(page.getByText('Reconectando', { exact: true })).toBeVisible()
  await page.clock.fastForward(videoPolicy.reconnectSeconds * 1000 + 1)
  await expect(
    page.getByText('Conexão indisponível', { exact: true }),
  ).toBeVisible()
  expect((await stats(page)).stopped).toBe(4)
  await context.setOffline(false)
  expect(api.creates).toHaveLength(1)
})
