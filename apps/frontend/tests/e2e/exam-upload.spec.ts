import { expect, type Page, test } from '@playwright/test'
import {
  examResultMetadata,
  examResultReceipt,
} from '../../../backend/src/shared/infra/http/contracts/exam-results'
import { id } from '../support/agenda-data'
import {
  rxPatientId,
  rxPdf,
  rxStamp,
  setupPrescriptionApi,
} from '../support/prescription-api'

const dependentId = id(12),
  orderId = id(900),
  documentId = id(800),
  publicationId = id(990)
async function setup(page: Page, role = 'patient') {
  const base = await setupPrescriptionApi(page)
  base.role = role
  const pdf = await rxPdf,
    state = {
      base,
      role,
      deniedPatient: '',
      policyFailure: false,
      empty: false,
      more: false,
      uploadFailure: 0,
      uploadGate: null as Promise<void> | null,
      wrongScope: false,
      wrongReceipt: false,
      formats: ['application/pdf', 'image/jpeg', 'image/png'],
      receipts: [] as Record<string, unknown>[],
      calls: [] as {
        path: string
        query: URLSearchParams
        method: string
        body: string
        authorization?: string
      }[],
    }
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname,
      method = req.method(),
      headers = {
        'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers':
          'authorization,content-type,x-request-id,x-csrf-token',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, headers, json: body })
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (path === '/v1/me')
      return json({
        id: id(90),
        patientId: role === 'patient' ? rxPatientId : null,
        roles: [role],
        permissions: [],
        profile: {
          fullName:
            role === 'patient' ? 'Paciente Fictício' : 'Recepção Fictícia',
          email: 'test@example.test',
          phone: null,
        },
        consentState: 'active',
      })
    if (path === '/v1/me/dependents')
      return json({
        items: [
          {
            patientId: dependentId,
            fullName: 'Dependente Fictício',
            relationship: 'filho',
            status: 'active',
          },
        ],
      })
    if (
      !path.startsWith('/v1/clinical/exam-results') &&
      !path.endsWith('/exam-result-candidate') &&
      path !== `/v1/me/clinical-documents/${publicationId}`
    )
      return route.fallback()
    state.calls.push({
      path,
      query: url.searchParams,
      method,
      body: req.postData() ?? '',
      authorization: req.headers().authorization,
    })
    const patientId = url.searchParams.get('patientId') ?? rxPatientId
    if (path.endsWith('/upload-context'))
      return state.policyFailure || patientId === state.deniedPatient
        ? json(
            {
              error: {
                code:
                  patientId === state.deniedPatient
                    ? 'CONSENT_REQUIRED'
                    : 'SERVICE_UNAVAILABLE',
              },
            },
            patientId === state.deniedPatient ? 409 : 503,
          )
        : json({
            patientId,
            formats: state.formats,
            maxBytes: 20 * 1024 * 1024,
            maxFiles: 1,
            parameterKey: 'file.result_max_mb',
          })
    if (path.endsWith('/exam-result-candidate'))
      return json({
        patientId:
          url.searchParams.get('cpf') === '11144477735'
            ? dependentId
            : rxPatientId,
        fullName:
          url.searchParams.get('cpf') === '11144477735'
            ? 'Dependente Fictício'
            : 'Mariana Fictícia',
      })
    if (path.endsWith('/order-candidates')) {
      const next = url.searchParams.has('cursor')
      return json({
        patientId: state.wrongScope ? id(999) : patientId,
        items: state.empty
          ? []
          : [
              {
                id: next ? id(901) : orderId,
                documentId: next ? id(801) : documentId,
                issuedAt: rxStamp,
                requester: { id: id(21), name: 'Dra. Fictícia' },
                signatureStatus: 'issued_dev',
              },
            ],
        nextCursor: state.more && !next ? id(901) : null,
      })
    }
    if (path === '/v1/clinical/exam-results' && method === 'POST') {
      await state.uploadGate

      if (state.uploadFailure)
        return json(
          {
            error: {
              code:
                state.uploadFailure === 409
                  ? 'CONSENT_REQUIRED'
                  : state.uploadFailure === 422
                    ? 'INVALID_FILE'
                    : 'SERVICE_UNAVAILABLE',
            },
          },
          state.uploadFailure,
        )
      const raw = (req.postData() ?? '').match(
          /name="data"\r\n\r\n([\s\S]*?)\r\n--/,
        )?.[1],
        data = examResultMetadata.parse(JSON.parse(raw ?? '{}'))
      const receipt = examResultReceipt.parse({
        resultId: id(920 + state.receipts.length),
        fileId: id(930),
        patientId: state.wrongReceipt ? id(999) : data.patientId,
        origin: data.origin,
        orderId: data.orderId ?? null,
        receivedAt: rxStamp,
      })
      state.receipts.push(receipt)
      return json(receipt, 201)
    }
    if (path === `/v1/me/clinical-documents/${publicationId}`)
      return json({
        publicationId,
        patientId: rxPatientId,
        resourceType: 'ClinicalDocument',
        resourceId: documentId,
        type: 'exam_order',
        label: 'Pedido de exame publicado',
        publishedAt: rxStamp,
        date: rxStamp,
        signatureStatus: 'issued_dev',
        legalValidity: false,
        seal: 'sem validade jurídica',
        files: [],
      })
    return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
  })
  return { state, pdf }
}
async function open(page: Page, path = '/meu-historico/exames/enviar') {
  await page.goto(path)
  await expect(
    page.getByLabel('Arquivo do resultado (obrigatório)'),
  ).toBeVisible()
}
async function file(page: Page, pdf: Buffer, name = 'resultado.pdf') {
  await page
    .getByLabel('Arquivo do resultado (obrigatório)')
    .setInputFiles({ name, mimeType: 'application/pdf', buffer: pdf })
}
async function submit(page: Page) {
  await page
    .getByRole('button', {
      name: 'Enviar resultado para avaliação',
      exact: true,
    })
    .click()
}
async function ordered(page: Page) {
  await page.getByLabel('Origem do resultado').selectOption('ordered')
  await page
    .getByLabel('Pedido da clínica', { exact: true })
    .selectOption(orderId)
}
test('FE-040: paciente envia externo com multipart correto e recebe protocolo sem acesso ao arquivo', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  await open(page)
  await file(page, pdf)
  await submit(page)
  await expect(
    page.getByText('Resultado recebido', { exact: true }),
  ).toBeVisible()
  expect(state.receipts[0]?.origin).toBe('external')
  expect(state.receipts[0]?.orderId).toBeNull()
  const sent = state.calls.find((c) => c.method === 'POST')
  expect(sent?.body.indexOf('name="data"')).toBeLessThan(
    sent?.body.indexOf('name="resultFile"') ?? 0,
  )
  expect(sent?.authorization).toBe('Bearer test-only')
  await expect(
    page.getByRole('button', { name: /Baixar|Visualizar/ }),
  ).toHaveCount(0)
  expect(
    state.calls.some(
      (c) =>
        c.path.startsWith('/v1/files/') ||
        /exam-results\/[0-9a-f-]{36}$/.test(c.path),
    ),
  ).toBe(false)
})
test('FE-040: pedido publicado é escolhido explicitamente, mostra selo dev e associa aviso ao solicitante', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  await open(page)
  await ordered(page)
  await expect(
    page.getByText('Pedido demonstrativo · sem validade jurídica', {
      exact: false,
    }),
  ).toBeVisible()
  await file(page, pdf)
  await submit(page)
  await expect(
    page.getByText('Resultado recebido', { exact: true }),
  ).toBeVisible()
  expect(state.receipts[0]?.orderId).toBe(orderId)
  await expect(
    page.getByText('aviso ao solicitante foi encaminhado', { exact: false }),
  ).toBeVisible()
})
test('FE-040: responsável escolhe dependente e IDs arbitrários não abrem contexto de terceiro', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  await open(page)
  await page.getByLabel('Resultado de quem?').selectOption(dependentId)
  await file(page, pdf)
  await submit(page)
  await expect(
    page.getByText('Resultado recebido', { exact: true }),
  ).toBeVisible()
  expect(state.receipts[0]?.patientId).toBe(dependentId)
  await page.goto(`/meu-historico/exames/enviar?patientId=${id(999)}`)
  await expect(
    page.getByRole('heading', { name: 'Pessoa indisponível', exact: true }),
  ).toBeVisible()
  expect(
    state.calls.some(
      (c) =>
        c.path.endsWith('/upload-context') &&
        c.query.get('patientId') === id(999),
    ),
  ).toBe(false)
})
test('FE-040: trocar pessoa limpa arquivo e seleção antes de autorizar novo envio', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  await open(page)
  await ordered(page)
  await file(page, pdf)
  await page.getByLabel('Resultado de quem?').selectOption(dependentId)
  await expect(page.getByLabel('Origem do resultado')).toHaveValue('external')
  expect(
    await page
      .getByLabel('Arquivo do resultado (obrigatório)')
      .evaluate((input: HTMLInputElement) => input.files?.length),
  ).toBe(0)
  await submit(page)
  await expect(
    page.getByText('Selecione um arquivo.', { exact: true }),
  ).toBeVisible()
  expect(state.calls.filter((c) => c.method === 'POST')).toHaveLength(0)
})
test('FE-040: recepção identifica por CPF, envia associado e recebe somente recibo', async ({
  page,
}) => {
  const { state, pdf } = await setup(page, 'receptionist')
  await page.goto('/recepcao/exames/enviar')
  await page.getByLabel('CPF completo do paciente').fill('52998224725')
  await page
    .getByRole('button', { name: 'Identificar paciente', exact: true })
    .click()
  await expect(
    page.getByText('A recepção recebe somente metadados', { exact: false }),
  ).toBeVisible()
  await ordered(page)
  await file(page, pdf)
  await submit(page)
  await expect(
    page.getByText('Resultado recebido', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Baixar|Visualizar/ }),
  ).toHaveCount(0)
  expect(state.receipts[0]?.patientId).toBe(rxPatientId)
  expect(state.calls.some((c) => c.path.startsWith('/v1/files/'))).toBe(false)
})
test('FE-040: metadados falsificados e arquivo acima de file.result_max_mb são recusados sem POST', async ({
  page,
}) => {
  const { state } = await setup(page)
  await open(page)
  await page.getByLabel('Arquivo do resultado (obrigatório)').setInputFiles({
    name: 'falso.pdf',
    mimeType: 'image/png',
    buffer: Buffer.from('teste'),
  })
  await submit(page)
  await expect(
    page.getByText('Selecione um PDF, JPG ou PNG', { exact: false }),
  ).toBeVisible()
  await file(page, Buffer.alloc(20 * 1024 * 1024 + 1), 'grande.pdf')
  await submit(page)
  await expect(
    page.getByText('O arquivo está vazio ou ultrapassa', { exact: false }),
  ).toBeVisible()
  expect(state.calls.filter((c) => c.method === 'POST')).toHaveLength(0)
})
test('FE-040: conteúdo falso422 é erro do servidor e mantém contexto para correção', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  state.uploadFailure = 422
  await open(page)
  await ordered(page)
  await file(page, pdf)
  await submit(page)
  await expect(
    page.getByText('Arquivo recusado.', { exact: false }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Pedido da clínica', { exact: true }),
  ).toHaveValue(orderId)
  await expect(
    page.getByRole('button', { name: 'Enviar resultado para avaliação' }),
  ).toBeEnabled()
  expect(state.receipts).toHaveLength(0)
})
test('FE-040: consentimento revogado no envio limpa formulário e impede repetição', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  await open(page)
  await file(page, pdf)
  state.uploadFailure = 409
  await submit(page)
  await expect(
    page.getByRole('heading', {
      name: 'Envio de resultado indisponível',
      exact: true,
    }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Arquivo do resultado (obrigatório)'),
  ).toHaveCount(0)
  expect(state.receipts).toHaveLength(0)
})
test('FE-040: dependente revogado limpa dados anteriores e contexto indisponível tem retry', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  await open(page)
  await file(page, pdf)
  state.deniedPatient = dependentId
  await page.getByLabel('Resultado de quem?').selectOption(dependentId)
  await expect(
    page.getByRole('heading', {
      name: 'Envio de resultado indisponível',
      exact: true,
    }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Arquivo do resultado (obrigatório)'),
  ).toHaveCount(0)
  state.deniedPatient = ''
  await page
    .getByRole('button', { name: 'Tentar novamente', exact: true })
    .click()
  await expect(
    page.getByLabel('Arquivo do resultado (obrigatório)'),
  ).toBeVisible()
})
test('FE-040: falha desconhecida preserva contexto sem repetir POST e bloqueia troca de pessoa', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  state.uploadFailure = 503
  await open(page)
  await file(page, pdf)
  await submit(page)
  await expect(
    page.getByText('A resposta pode ter se perdido.', { exact: false }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Enviar resultado para avaliação' }),
  ).toBeDisabled()
  await expect(page.getByLabel('Resultado de quem?')).toBeDisabled()
  expect(state.calls.filter((c) => c.method === 'POST')).toHaveLength(1)
})
test('FE-040: pedido vazio, paginação e troca de origem não mantêm arquivo do contexto anterior', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  state.empty = true
  await open(page)
  await page.getByLabel('Origem do resultado').selectOption('ordered')
  await expect(
    page.getByRole('heading', {
      name: 'Nenhum pedido publicado disponível',
      exact: true,
    }),
  ).toBeVisible()
  state.empty = false
  state.more = true
  await page.getByLabel('Origem do resultado').selectOption('external')
  await ordered(page)
  await file(page, pdf)
  await page
    .getByRole('button', { name: 'Próximo bloco de pedidos', exact: true })
    .click()
  await expect(
    page.getByLabel('Pedido da clínica', { exact: true }),
  ).toHaveValue('')
  expect(
    await page
      .getByLabel('Arquivo do resultado (obrigatório)')
      .evaluate((input: HTMLInputElement) => input.files?.length),
  ).toBe(0)
  await page
    .getByLabel('Pedido da clínica', { exact: true })
    .selectOption(id(901))
  await file(page, pdf)
  await page.getByLabel('Origem do resultado').selectOption('external')
  expect(
    await page
      .getByLabel('Arquivo do resultado (obrigatório)')
      .evaluate((input: HTMLInputElement) => input.files?.length),
  ).toBe(0)
})
test('FE-040: resposta de pedidos de outro paciente não exibe lista nem permite envio', async ({
  page,
}) => {
  const { state } = await setup(page)
  state.wrongScope = true
  await open(page)
  await page.getByLabel('Origem do resultado').selectOption('ordered')
  await expect(
    page.getByRole('heading', {
      name: 'Envio de resultado indisponível',
      exact: true,
    }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Arquivo do resultado (obrigatório)'),
  ).toHaveCount(0)
})
test('FE-040: recibo de outro paciente não anuncia sucesso', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  state.wrongReceipt = true
  await open(page)
  await file(page, pdf)
  await submit(page)
  await expect(
    page.getByText('A resposta pode ter se perdido.', { exact: false }),
  ).toBeVisible()
  await expect(
    page.getByText('Resultado recebido', { exact: true }),
  ).toHaveCount(0)
})
test('FE-040: documento publicado abre envio com pedido exato sem varrer páginas', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  await page.goto(`/meu-historico/documentos/${publicationId}`)
  await page
    .getByRole('link', { name: 'Enviar resultado deste pedido', exact: true })
    .click()
  await expect(
    page.getByLabel('Pedido da clínica', { exact: true }),
  ).toHaveValue(orderId)
  expect(
    state.calls.some(
      (c) =>
        c.path.endsWith('/order-candidates') &&
        c.query.get('documentId') === documentId,
    ),
  ).toBe(true)
  await file(page, pdf)
  await submit(page)
  await expect(
    page.getByText('Resultado recebido', { exact: true }),
  ).toBeVisible()
  expect(state.receipts[0]?.orderId).toBe(orderId)
})
for (const role of ['admin', 'professional'])
  test(`FE-040: ${role} não recebe fluxo de envio`, async ({ page }) => {
    const { state } = await setup(page, role)
    await page.goto('/recepcao/exames/enviar')
    await expect(
      page.getByRole('heading', { name: 'Acesso não disponível' }),
    ).toBeVisible()
    expect(
      state.calls.filter((c) => c.path.startsWith('/v1/clinical/exam-results')),
    ).toHaveLength(0)
  })
test('FE-040: 360px/tema escuro mantêm rótulos, foco e ações sem overflow', async ({
  page,
}) => {
  await setup(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.addInitScript(() => localStorage.setItem('vp-theme', 'dark'))
  await page.goto(`/meu-historico/documentos/${publicationId}`)
  await expect(
    page.getByRole('link', {
      name: 'Enviar resultado deste pedido',
      exact: true,
    }),
  ).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: '/tmp/vidaplena-fe040-portal-360.png',
    fullPage: true,
  })
  await page
    .getByRole('link', { name: 'Enviar resultado deste pedido', exact: true })
    .click()
  await expect(
    page.getByLabel('Pedido da clínica', { exact: true }),
  ).toHaveValue(orderId)
  await page.getByLabel('Arquivo do resultado (obrigatório)').focus()
  await expect(
    page.getByLabel('Arquivo do resultado (obrigatório)'),
  ).toBeFocused()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: '/tmp/vidaplena-fe040-360.png',
    fullPage: true,
  })
})

test('FE-040: formatos efetivos da configuração controlam orientação, seletor e pré-validação', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  state.formats = ['image/png']
  await open(page)
  await expect(page.getByText('PNG · até', { exact: false })).toBeVisible()
  await expect(
    page.getByLabel('Arquivo do resultado (obrigatório)'),
  ).toHaveAttribute('accept', '.png')
  await file(page, pdf)
  await submit(page)
  await expect(
    page.getByText('Selecione um arquivo em um dos formatos permitidos', {
      exact: false,
    }),
  ).toBeVisible()
  expect(state.calls.filter((c) => c.method === 'POST')).toHaveLength(0)
})

test('FE-040: upload pendente mostra progresso e bloqueia edição até receber protocolo', async ({
  page,
}) => {
  const { state, pdf } = await setup(page)
  const gate = Promise.withResolvers<void>()
  state.uploadGate = gate.promise
  await open(page)
  await file(page, pdf)
  await submit(page)
  try {
    await expect(
      page.getByRole('progressbar', {
        name: 'Enviando resultado',
        exact: true,
      }),
    ).toBeVisible()
    await expect(page.getByLabel('Resultado de quem?')).toBeDisabled()
    await expect(
      page.getByLabel('Arquivo do resultado (obrigatório)'),
    ).toBeDisabled()
    expect(state.calls.filter((c) => c.method === 'POST')).toHaveLength(1)
  } finally {
    gate.resolve()
  }
  await expect(
    page.getByText('Resultado recebido', { exact: true }),
  ).toBeVisible()
})
