import { expect, type Page, test } from '@playwright/test'
import {
  emergencyContextSchema,
  emergencyDetailSchema,
} from '../../../backend/src/shared/infra/http/contracts/emergency-access'
import { id } from '../support/agenda-data'
import {
  rxPatientId,
  rxStamp,
  setupPrescriptionApi,
} from '../support/prescription-api'

const grantId = id(101)
async function setup(page: Page) {
  const base = await setupPrescriptionApi(page)
  base.scope = 'emergency'
  base.hasAllergy = false
  const started = performance.now(),
    serverNow = () =>
      new Date(Date.parse(rxStamp) + performance.now() - started).toISOString()
  const state = {
    base,
    duration: 17,
    ttl: 17 * 60000,
    expiresAt: '',
    status: 'active',
    grantFailure: false,
    detailFailure: false,
    detailDenied: false,
    contextFailure: false,
    wrongPatient: false,
    closeFailure: false,
    closeLost: false,
    calls: [] as {
      method: string
      path: string
      body: Record<string, unknown>
    }[],
  }
  const expiry = () =>
    (state.expiresAt ||= new Date(
      Date.parse(serverNow()) + state.ttl,
    ).toISOString())
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname,
      method = req.method()
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-request-id,x-csrf-token',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, headers, json: body })
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (
      !path.startsWith('/v1/clinical/emergency-access') &&
      path !== `/v1/clinical/records/${rxPatientId}` &&
      path !== '/v1/scheduling/context'
    )
      return route.fallback()
    state.calls.push({
      method,
      path,
      body: req.postData() ? req.postDataJSON() : {},
    })
    if (path === '/v1/scheduling/context')
      return json({
        clinicTimeZone: 'America/Fortaleza',
        serverNow: serverNow(),
        localDate: '2030-05-12',
      })
    if (path.endsWith('/context'))
      return state.contextFailure
        ? json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
        : json(
            emergencyContextSchema.parse({
              patient: {
                id: state.wrongPatient ? id(999) : rxPatientId,
                name: 'Mariana Fictícia',
              },
              durationMinutes: state.duration,
              serverNow: serverNow(),
            }),
          )
    if (path === '/v1/clinical/emergency-access')
      return state.grantFailure
        ? json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
        : json({ grantId, expiresAt: expiry() }, 201)
    if (path.endsWith('/close')) {
      if (state.closeFailure)
        return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
      state.status = 'closed'
      if (state.closeLost) return route.abort('failed')
      return json({ grantId, closedAt: serverNow(), status: 'closed' })
    }
    if (path === `/v1/clinical/emergency-access/${grantId}`)
      return state.detailDenied
        ? json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
        : state.detailFailure
          ? json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
          : json(
              emergencyDetailSchema.parse({
                grantId,
                patientId: rxPatientId,
                professionalId: id(21),
                grantedAt: rxStamp,
                expiresAt: expiry(),
                status: state.status,
                reviewed: false,
                closedAt: state.status === 'closed' ? serverNow() : null,
                justification: 'Motivo fictício de urgência',
                review: null,
              }),
            )
    if (path === `/v1/clinical/records/${rxPatientId}`)
      return state.status !== 'active' ||
        Date.parse(serverNow()) >= Date.parse(expiry())
        ? json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
        : json({
            recordId: id(100),
            recordNumber: 'VP-TESTE-001',
            patient: {
              id: rxPatientId,
              name: 'Mariana Fictícia',
              birthDate: '1990-06-15',
            },
            lastEncounterAt: rxStamp,
            firstVisit: false,
            alerts: [],
            currentEncounter: null,
            linkBasis: {
              id: grantId,
              kind: 'emergency',
              scope: 'emergency',
              expiresAt: expiry(),
            },
          })
    return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
  })
  return state
}
async function identify(page: Page) {
  await page.goto(`/prontuarios/acesso-urgente?patientId=${rxPatientId}`)
  await page
    .getByRole('button', { name: 'Conferir paciente', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Mariana Fictícia', exact: true }),
  ).toBeVisible()
}
async function review(page: Page) {
  await page
    .getByLabel('Justificativa da urgência (obrigatória)')
    .fill('Atendimento de urgência fictício, com justificativa')
  await page
    .getByRole('button', {
      name: 'Revisar solicitação de urgência',
      exact: true,
    })
    .click()
}
async function request(page: Page) {
  await review(page)
  await page
    .getByRole('button', { name: 'Solicitar acesso de urgência', exact: true })
    .click()
}
test('FE-028: justificativa vazia não concede, confirmação pode ser cancelada e prazo vem da API', async ({
  page,
}) => {
  const state = await setup(page)
  await identify(page)
  await expect(
    page.getByText('Duração máxima: 17 min', { exact: false }),
  ).toBeVisible()
  await page
    .getByRole('button', {
      name: 'Revisar solicitação de urgência',
      exact: true,
    })
    .click()
  await expect(
    page.getByText('Informe uma justificativa', { exact: false }),
  ).toBeVisible()
  expect(state.calls.filter((c) => c.method === 'POST')).toHaveLength(0)
  await review(page)
  await expect(
    page.getByRole('dialog', {
      name: 'Solicitar acesso excepcional?',
      exact: true,
    }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('button', {
      name: 'Revisar solicitação de urgência',
      exact: true,
    }),
  ).toBeFocused()
  expect(state.calls.filter((c) => c.method === 'POST')).toHaveLength(0)
})
test('FE-028: concede com aviso enfileirado, prontuário somente leitura e encerramento limpa dados', async ({
  page,
}) => {
  const state = await setup(page)
  await identify(page)
  await request(page)
  await expect(
    page.getByText('Acesso de urgência ativo e auditado', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Aviso de revisão registrado', { exact: false }),
  ).toBeVisible()
  expect(
    state.calls.find(
      (c) => c.method === 'POST' && c.path.endsWith('/emergency-access'),
    )?.body,
  ).toEqual({
    patientId: rxPatientId,
    justification: 'Atendimento de urgência fictício, com justificativa',
  })
  await page
    .getByRole('link', { name: 'Abrir prontuário autorizado', exact: true })
    .click()
  await expect(
    page.getByText('Acesso de urgência auditado', { exact: false }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Iniciar atendimento', exact: true }),
  ).toHaveCount(0)
  await page
    .getByRole('button', { name: 'Encerrar acesso de urgência', exact: true })
    .click()
  await page
    .getByRole('button', { name: 'Confirmar encerramento', exact: true })
    .click()
  await expect(
    page.getByText('Acesso ao prontuário indisponível', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Mariana Fictícia', exact: true }),
  ).toHaveCount(0)
  expect(state.calls.filter((c) => c.path.endsWith('/close'))).toHaveLength(1)
})
test('FE-028: expiração usa tempo do servidor mesmo com relógio do cliente atrasado', async ({
  page,
}) => {
  const state = await setup(page)
  state.ttl = 3000
  await page.goto(`/prontuarios/${rxPatientId}`)
  await expect(
    page.getByText('Acesso de urgência auditado', { exact: false }),
  ).toBeVisible()
  await page.evaluate(() => {
    Date.now = () => Date.parse('2020-01-01T00:00:00Z')
  })
  await expect(
    page.getByText('Acesso ao prontuário indisponível', { exact: true }),
  ).toBeVisible({ timeout: 7000 })
  await expect(
    page.getByRole('heading', { name: 'Mariana Fictícia', exact: true }),
  ).toHaveCount(0)
})
test('FE-028: concessão existente expira sem oferecer abertura ou encerramento', async ({
  page,
}) => {
  const state = await setup(page)
  state.ttl = 2200
  await page.goto(`/prontuarios/acesso-urgente?grantId=${grantId}`)
  await expect(
    page.getByText('Acesso de urgência ativo e auditado', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Acesso de urgência expirado', { exact: true }),
  ).toBeVisible({ timeout: 7000 })
  await expect(
    page.getByRole('link', { name: 'Abrir prontuário autorizado' }),
  ).toHaveCount(0)
})
test('FE-028: recepção não chama contexto ou concessão', async ({ page }) => {
  const state = await setup(page)
  state.base.role = 'receptionist'
  await page.goto('/prontuarios/acesso-urgente')
  await expect(
    page.getByRole('heading', { name: 'Acesso não disponível' }),
  ).toBeVisible()
  expect(state.calls).toHaveLength(0)
})
for (const invalid of ['contextFailure', 'wrongPatient'] as const)
  test(`FE-028: ${invalid} não exibe identificação nem formulário clínico`, async ({
    page,
  }) => {
    const state = await setup(page)
    state[invalid] = true
    await page.goto(`/prontuarios/acesso-urgente?patientId=${rxPatientId}`)
    await page.getByRole('button', { name: 'Conferir paciente' }).click()
    await expect(
      page.getByText('Paciente indisponível para identificação.', {
        exact: false,
      }),
    ).toBeVisible()
    await expect(
      page.getByLabel('Justificativa da urgência (obrigatória)'),
    ).toHaveCount(0)
  })
test('FE-028: falha da concessão mantém justificativa e impede repetição automática', async ({
  page,
}) => {
  const state = await setup(page)
  state.grantFailure = true
  await identify(page)
  await request(page)
  await expect(
    page.getByText('Concessão indisponível:', { exact: false }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Justificativa da urgência (obrigatória)'),
  ).toHaveValue('Atendimento de urgência fictício, com justificativa')
  await expect(
    page.getByRole('button', { name: 'Revisar solicitação de urgência' }),
  ).toBeDisabled()
  expect(state.calls.filter((c) => c.method === 'POST')).toHaveLength(1)
})
test('FE-028: perda do detalhe após201 permite conferir sem outra concessão', async ({
  page,
}) => {
  const state = await setup(page)
  state.detailFailure = true
  await identify(page)
  await request(page)
  await expect(
    page.getByRole('button', { name: 'Conferir concessão registrada' }),
  ).toBeVisible()
  state.detailFailure = false
  await page
    .getByRole('button', { name: 'Conferir concessão registrada' })
    .click()
  await expect(
    page.getByText('Acesso de urgência ativo e auditado', { exact: true }),
  ).toBeVisible()
  expect(state.calls.filter((c) => c.method === 'POST')).toHaveLength(1)
})
for (const lost of [false, true])
  test(`FE-028: encerramento ${lost ? 'reconciliado após resposta perdida' : 'com falha e retry explícito'}`, async ({
    page,
  }) => {
    const state = await setup(page)
    state.closeLost = lost
    state.closeFailure = !lost
    await page.goto(`/prontuarios/acesso-urgente?grantId=${grantId}`)
    await page
      .getByRole('button', { name: 'Encerrar acesso de urgência' })
      .click()
    await page.getByRole('button', { name: 'Confirmar encerramento' }).click()
    if (!lost) {
      await expect(
        page.getByText('O acesso ainda está ativo.', { exact: false }),
      ).toBeVisible()
      state.closeFailure = false
      await page.getByRole('button', { name: 'Confirmar encerramento' }).click()
    }
    await expect(
      page.getByText('Acesso de urgência encerrado', { exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Abrir prontuário autorizado' }),
    ).toHaveCount(0)
  })
test('FE-028: 360px mantém identificação, justificativa, foco e ações sem overflow', async ({
  page,
}) => {
  await setup(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await identify(page)
  await page.getByLabel('Justificativa da urgência (obrigatória)').focus()
  await expect(
    page.getByLabel('Justificativa da urgência (obrigatória)'),
  ).toBeFocused()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: '/tmp/vidaplena-fe028-360.png',
    fullPage: true,
  })
})

test('FE-028: negativa ao conferir encerramento remove prontuário anterior', async ({
  page,
}) => {
  const state = await setup(page)
  await page.goto(`/prontuarios/${rxPatientId}`)
  await expect(
    page.getByText('Acesso de urgência auditado', { exact: false }),
  ).toBeVisible()
  state.closeFailure = true
  state.detailDenied = true
  await page
    .getByRole('button', { name: 'Encerrar acesso de urgência', exact: true })
    .click()
  await page
    .getByRole('button', { name: 'Confirmar encerramento', exact: true })
    .click()
  await expect(
    page.getByText('Acesso ao prontuário indisponível', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Mariana Fictícia', exact: true }),
  ).toHaveCount(0)
})
