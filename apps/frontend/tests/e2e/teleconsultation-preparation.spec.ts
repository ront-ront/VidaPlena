import { expect, test } from '@playwright/test'
import {
  mockDevices,
  setupTeleconsultation,
  videoId,
} from '../support/teleconsultation-api'

const path = `/teleconsultas/${videoId(8)}/preparo`
const testDevices = (page: import('@playwright/test').Page) =>
  page.getByRole('button', {
    name: 'Testar câmera, microfone e conexão',
    exact: true,
  })
const accept = (page: import('@playwright/test').Page) =>
  page.getByRole('button', { name: 'Registrar aceite', exact: true })
test('FE-030: termo versionado e aceite explícito, teste real dos dispositivos e probe autenticado', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page)
  await mockDevices(page)
  await page.goto(path)
  await expect(page.getByText('Versão remote-1', { exact: true })).toBeVisible()
  await expect(accept(page)).toBeDisabled()
  await page.getByRole('checkbox', { name: /Li o termo/ }).check()
  await accept(page).click()
  await expect(
    page.getByText('Aceite registrado', { exact: true }),
  ).toBeVisible()
  await testDevices(page).click()
  await expect(
    page.getByText('Dispositivos e conexão verificados', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Preparo concluído', { exact: true }),
  ).toBeVisible()
  expect(api.consents).toEqual([{ termVersion: 'remote-1', accepted: true }])
  expect(api.probeGets).toBe(1)
  expect(api.probePosts).toBe(1)
  expect(api.preflights[0]).toContain(videoId(8))
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => !['vp-theme'].includes(k)),
    ),
  ).toEqual([])
  await expect(
    page.getByRole('link', { name: 'Entrar na chamada' }),
  ).toHaveCount(0)
})
test('FE-030: recusa bloqueia testes/entrada e oferece presencial sem alterar consulta', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page)
  await mockDevices(page)
  await page.goto(path)
  await page.getByRole('button', { name: 'Não aceito o termo' }).click()
  await expect(page.getByText(/Sua recusa foi registrada/)).toBeVisible()
  await expect(testDevices(page)).toBeDisabled()
  await expect(
    page.getByRole('link', {
      name: 'Solicitar atendimento presencial',
      exact: true,
    }),
  ).toHaveAttribute('href', '/minhas-consultas')
  expect(api.consents).toEqual([{ termVersion: 'remote-1', accepted: false }])
  expect(api.probePosts).toBe(0)
})
test('FE-030: permissão negada tem instrução em português e não mede banda nem dá sucesso', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, { status: 'accepted' })
  await mockDevices(page, 'denied')
  await page.goto(path)
  await testDevices(page).click()
  await expect(
    page.getByText(/Acesso à câmera ou ao microfone negado/),
  ).toBeVisible()
  await expect(
    page.getByText('Preparo concluído', { exact: true }),
  ).toHaveCount(0)
  expect(api.probeGets).toBe(0)
})
test('FE-030: rede abaixo do mínimo impede preparo e libera recursos', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, { status: 'accepted' })
  api.delayMs = 700
  await mockDevices(page)
  await page.goto(path)
  await testDevices(page).click()
  await expect(page.getByText(/Conexão abaixo do mínimo/)).toBeVisible()
  await expect(
    page.getByText('Preparo concluído', { exact: true }),
  ).toHaveCount(0)
  expect(
    await page.evaluate(
      () =>
        (window as typeof window & { __vpDevices: { stopped: number } })
          .__vpDevices.stopped,
    ),
  ).toBe(2)
})
test('FE-030: responsável sem vínculo recebe negativa do servidor e não vê aceite registrado', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, { forbidden: true })
  await page.goto(path)
  await page.getByRole('checkbox', { name: /Li o termo/ }).check()
  await accept(page).click()
  await expect(page.getByText(/Você não tem permissão/)).toBeVisible()
  await expect(
    page.getByText('Aceite registrado', { exact: true }),
  ).toHaveCount(0)
  expect(api.consents).toHaveLength(1)
})
test('FE-030: conflito de versão exige atualizar termo e marcar novo aceite', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page)
  api.conflict = true
  await page.goto(path)
  await page.getByRole('checkbox', { name: /Li o termo/ }).check()
  await accept(page).click()
  await page.getByRole('button', { name: 'Atualizar termo' }).click()
  await expect(page.getByText('Versão remote-2', { exact: true })).toBeVisible()
  await expect(accept(page)).toBeDisabled()
  expect(api.consents).toHaveLength(1)
})
test('FE-030: nova entrada exige novo teste e desmontar/repetir encerra tracks anteriores', async ({
  page,
}) => {
  await setupTeleconsultation(page, { status: 'accepted' })
  await mockDevices(page)
  await page.goto(path)
  await testDevices(page).click()
  await expect(
    page.getByText('Preparo concluído', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Testar novamente', exact: true })
    .click()
  await expect(
    page.getByText('Preparo concluído', { exact: true }),
  ).toBeVisible()
  expect(
    await page.evaluate(
      () =>
        (window as typeof window & { __vpDevices: { stopped: number } })
          .__vpDevices.stopped,
    ),
  ).toBe(2)
  await page.getByRole('button', { name: 'Voltar às consultas' }).click()
  await expect(page).toHaveURL(/\/minhas-consultas$/)
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as typeof window & { __vpDevices: { stopped: number } })
            .__vpDevices.stopped,
      ),
    )
    .toBe(4)
  expect(
    await page.evaluate(
      () =>
        (window as typeof window & { __vpDevices: { stopped: number } })
          .__vpDevices.stopped,
    ),
  ).toBe(4)
  await page.goto(path)
  await expect(testDevices(page)).toBeEnabled()
  await expect(
    page.getByText('Preparo concluído', { exact: true }),
  ).toHaveCount(0)
})
test('FE-030: cancelar permissão pendente limpa captura tardia e não envia probes', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, { status: 'accepted' })
  await mockDevices(page, 'pending')
  await page.goto(path)
  await testDevices(page).click()
  await page.getByRole('button', { name: 'Cancelar teste' }).click()
  await page.evaluate(() =>
    (
      window as typeof window & { __vpAllowDevices: () => void }
    ).__vpAllowDevices(),
  )
  await expect(page.getByText(/Teste interrompido/)).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as typeof window & { __vpDevices: { stopped: number } })
            .__vpDevices.stopped,
      ),
    )
    .toBe(2)
  expect(api.probeGets).toBe(0)
})
test('FE-030: falha ao ler termo é recuperável sem inventar texto/aceite', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page)
  api.termError = true
  await page.goto(path)
  await expect(
    page.getByRole('heading', { name: 'Não foi possível concluir o preparo' }),
  ).toBeVisible()
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  api.termError = false
  await page.getByRole('button', { name: 'Atualizar termo' }).click()
  await expect(page.getByText('Versão remote-1', { exact: true })).toBeVisible()
  expect(api.consents).toHaveLength(0)
})
test('FE-030: profissional acompanha termo, mas não consente pelo paciente', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, { role: 'professional' })
  await page.goto(path)
  await expect(
    page.getByText(/O paciente ou responsável legal precisa/),
  ).toBeVisible()
  await expect(accept(page)).toHaveCount(0)
  expect(api.consents).toHaveLength(0)
})
test('FE-030: expiração da política retira resultado e obriga repetir', async ({
  page,
}) => {
  await setupTeleconsultation(page, {
    status: 'accepted',
    policy: { pretestMaxAgeSeconds: 1 },
  })
  await mockDevices(page)
  await page.goto(path)
  await testDevices(page).click()
  await expect(
    page.getByText('Preparo concluído', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText(/O teste expirou/)).toBeVisible()
  await expect(
    page.getByText('Preparo concluído', { exact: true }),
  ).toHaveCount(0)
})
test('FE-030: leitura, teclado e layout em360px não geram rolagem horizontal', async ({
  page,
}) => {
  await setupTeleconsultation(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto(path)
  await expect(page.getByRole('main')).toHaveCount(1)
  await page.getByRole('checkbox', { name: /Li o termo/ }).focus()
  await page.keyboard.press('Space')
  await expect(accept(page)).toBeEnabled()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: '/tmp/vidaplena-fe030-mobile.png',
    fullPage: true,
  })
})

test('FE-030: admin não abre preparo nem consulta termos clínicos', async ({
  page,
}) => {
  const api = await setupTeleconsultation(page, { role: 'admin' })
  await page.goto(path)
  await expect(
    page.getByRole('heading', { name: 'Acesso não disponível', exact: true }),
  ).toBeVisible()
  expect(api.reads).toBe(0)
  expect(api.preflights).toEqual([])
})
