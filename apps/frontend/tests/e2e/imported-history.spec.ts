import { createHash } from 'node:crypto'
import { expect, type Page, test } from '@playwright/test'
import {
  importedHistoryDetail,
  importedHistoryReceipt,
} from '../../../backend/src/shared/infra/http/contracts/imported-history'
import { id } from '../support/agenda-data'
import {
  rxPatientId,
  rxPdf,
  rxStamp,
  setupPrescriptionApi,
} from '../support/prescription-api'

const historyId = id(700),
  fileId = id(701),
  detailPath = `/prontuarios/${rxPatientId}/historico-importado/${historyId}`
async function setup(page: Page, role = 'professional') {
  const base = await setupPrescriptionApi(page)
  base.role = role
  base.hasAllergy = false
  const pdf = await rxPdf,
    value = importedHistoryDetail.parse({
      id: historyId,
      patientId: rxPatientId,
      originalDate: '2020-05-01',
      origin: 'Acervo fictício',
      originalAuthor: 'Autor anterior fictício',
      importedBy: id(90),
      importedAt: rxStamp,
      signatureStatus: 'not_signed',
      file: {
        id: fileId,
        contentType: 'application/pdf',
        size: pdf.length,
        sha256: createHash('sha256').update(pdf).digest('hex'),
        scanStatus: 'skipped_dev',
      },
      check: null,
      addenda: [],
    })
  const state = {
    base,
    value,
    policyFailure: false,
    uploadFailure: 0,
    candidateDenied: false,
    detailDenied: false,
    wrongPatient: false,
    downloadExpired: false,
    addendumFailure: false,
    calls: [] as {
      path: string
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
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, headers, json: body })
    if (
      !path.includes('/imported-history') &&
      !path.endsWith('/import-candidate') &&
      !path.endsWith('/timeline') &&
      path !== `/v1/files/${fileId}/download-link` &&
      !path.startsWith('/v1/file-download/')
    )
      return route.fallback()
    state.calls.push({
      path,
      method,
      body: req.postData() ?? '',
      authorization: req.headers().authorization,
    })
    if (path.endsWith('/policy'))
      return state.policyFailure
        ? json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
        : json({
            blindEntry: true,
            formats: ['application/pdf', 'image/jpeg', 'image/png'],
            maxBytes: 10 * 1024 * 1024,
            maxFiles: 1,
            parameterKey: 'file.attachment_max_mb',
          })
    if (path.endsWith('/import-candidate'))
      return state.candidateDenied
        ? json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
        : json({ patientId: rxPatientId, fullName: 'Mariana Fictícia' })
    if (path === `/v1/clinical/records/${rxPatientId}/imported-history`) {
      if (state.uploadFailure)
        return json(
          {
            error: {
              code:
                state.uploadFailure === 422
                  ? 'INVALID_FILE'
                  : 'SERVICE_UNAVAILABLE',
            },
          },
          state.uploadFailure,
        )
      const body = req.postData() ?? '',
        raw = body.match(/name="data"\r\n\r\n([\s\S]*?)\r\n--/)?.[1],
        metadata = JSON.parse(raw ?? '{}')
      return json(
        importedHistoryReceipt.parse({
          id: historyId,
          patientId: rxPatientId,
          origin: metadata.origin,
          originalDate: metadata.originalDate ?? null,
          importedBy: id(90),
          importedAt: rxStamp,
          signatureStatus: 'not_signed',
          fileReceived: true,
        }),
        201,
      )
    }
    if (path.endsWith('/timeline'))
      return json({
        items: [
          {
            id: id(710),
            resourceId: historyId,
            type: 'imported_history',
            date: '2020-05-01T03:00:00.000Z',
            specialty: null,
            professional: null,
            modality: null,
            summary: 'Histórico importado — não equivale a evolução assinada',
            importedOrigin: {
              origin: 'Acervo fictício',
              importedAt: rxStamp,
              importedBy: id(90),
            },
          },
        ],
        nextCursor: null,
        restricted: false,
      })
    if (path === `/v1/clinical/imported-history/${historyId}`)
      return state.detailDenied
        ? json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
        : json({
            ...state.value,
            patientId: state.wrongPatient ? id(999) : rxPatientId,
          })
    if (path.endsWith('/check')) {
      state.value.check ??= {
        id: id(720),
        professional: { id: id(21), name: 'Dra. Fictícia' },
        checkedAt: rxStamp,
      }
      return json(state.value.check)
    }
    if (path.endsWith('/addenda')) {
      if (state.addendumFailure)
        return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
      const body = req.postDataJSON()
      const item = {
        id: id(730 + state.value.addenda.length),
        professional: { id: id(21), name: 'Dra. Fictícia' },
        reason: body.reason,
        correctionText: body.correctionText,
        createdAt: rxStamp,
      }
      state.value.addenda.push(item)
      return json(item, 201)
    }
    if (path === `/v1/files/${fileId}/download-link`)
      return json({
        url: `/v1/file-download/${'i'.repeat(60)}`,
        expiresAt: '2030-05-12T14:00:00.000Z',
      })
    if (path.startsWith('/v1/file-download/'))
      return state.downloadExpired
        ? json({ error: { code: 'INVALID_FILE' } }, 410)
        : route.fulfill({
            headers: { ...headers, 'Content-Type': 'application/pdf' },
            body: pdf,
          })
    return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
  })
  return { state, pdf }
}
async function identify(page: Page) {
  await page.goto('/importacoes/historico')
  await page.getByLabel('CPF completo do paciente').fill('52998224725')
  await page
    .getByRole('button', { name: 'Identificar paciente', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Mariana Fictícia', exact: true }),
  ).toBeVisible()
}
async function fill(page: Page, pdf: Buffer) {
  await page
    .getByLabel('Origem do histórico (obrigatória)')
    .fill('Acervo fictício')
  await page.getByLabel('Data original (se conhecida)').fill('2020-05-01')
  await page
    .getByLabel('Autor original (se conhecido)')
    .fill('Autor anterior fictício')
  await page.getByLabel('Arquivo do histórico (obrigatório)').setInputFiles({
    name: 'historico.pdf',
    mimeType: 'application/pdf',
    buffer: pdf,
  })
}
async function open(page: Page) {
  await page.goto(detailPath)
  await expect(
    page.getByRole('heading', { name: 'Histórico importado', exact: true }),
  ).toBeVisible()
  await expect(page.getByText('Acervo fictício', { exact: true })).toBeVisible()
}
test('FE-029: admin envia multipart cego e recebe protocolo sem conteúdo ou download', async ({
  page,
}) => {
  const { state, pdf } = await setup(page, 'admin')
  await identify(page)
  await expect(page.getByText('Entrada cega:', { exact: false })).toBeVisible()
  await fill(page, pdf)
  await page
    .getByRole('button', { name: 'Registrar histórico importado', exact: true })
    .click()
  await expect(
    page.getByText('Histórico recebido', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText(historyId, { exact: true })).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Visualizar|Baixar/ }),
  ).toHaveCount(0)
  const sent = state.calls.find((c) => c.method === 'POST')
  expect(sent?.body.indexOf('name="data"')).toBeLessThan(
    sent?.body.indexOf('name="file"') ?? 0,
  )
  expect(sent?.authorization).toBe('Bearer test-only')
  expect(
    state.calls.some(
      (c) =>
        c.path === `/v1/clinical/imported-history/${historyId}` ||
        c.path.startsWith('/v1/files/'),
    ),
  ).toBe(false)
})
test('FE-029: gestor também faz entrada cega e política indisponível bloqueia formulário', async ({
  page,
}) => {
  const { state } = await setup(page, 'manager')
  state.policyFailure = true
  await page.goto('/importacoes/historico')
  await expect(
    page.getByRole('heading', { name: 'Política de importação indisponível' }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Arquivo do histórico (obrigatório)'),
  ).toHaveCount(0)
  state.policyFailure = false
  await page
    .getByRole('button', { name: 'Tentar novamente', exact: true })
    .click()
  await expect(page.getByLabel('CPF completo do paciente')).toBeVisible()
})
test('FE-029: valida metadados, formato e file.attachment_max_mb antes do envio', async ({
  page,
}) => {
  const { state } = await setup(page, 'admin')
  await identify(page)
  await page
    .getByRole('button', { name: 'Registrar histórico importado' })
    .click()
  await expect(
    page.getByText('Selecione um arquivo.', { exact: true }),
  ).toBeVisible()
  await page.getByLabel('Arquivo do histórico (obrigatório)').setInputFiles({
    name: 'arquivo.exe',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('teste'),
  })
  await page
    .getByRole('button', { name: 'Registrar histórico importado' })
    .click()
  await expect(
    page.getByText('Selecione um PDF, JPG ou PNG', { exact: false }),
  ).toBeVisible()
  await page.getByLabel('Arquivo do histórico (obrigatório)').setInputFiles({
    name: 'grande.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
  })
  await page
    .getByRole('button', { name: 'Registrar histórico importado' })
    .click()
  await expect(
    page.getByText('O arquivo está vazio ou ultrapassa', { exact: false }),
  ).toBeVisible()
  expect(state.calls.some((c) => c.method === 'POST')).toBe(false)
})
test('FE-029: falsificação422 mantém metadados e arquivo, sem sucesso', async ({
  page,
}) => {
  const { state, pdf } = await setup(page, 'admin')
  state.uploadFailure = 422
  await identify(page)
  await fill(page, pdf)
  await page
    .getByRole('button', { name: 'Registrar histórico importado' })
    .click()
  await expect(
    page.getByText('Arquivo recusado:', { exact: false }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Origem do histórico (obrigatória)'),
  ).toHaveValue('Acervo fictício')
  await expect(
    page.getByText('Histórico recebido', { exact: true }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Registrar histórico importado' }),
  ).toBeEnabled()
})
test('FE-029: falha desconhecida não repete upload e identificação negativa não permite envio', async ({
  page,
}) => {
  const { state, pdf } = await setup(page, 'admin')
  state.candidateDenied = true
  await page.goto('/importacoes/historico')
  await page.getByLabel('CPF completo do paciente').fill('52998224725')
  await page.getByRole('button', { name: 'Identificar paciente' }).click()
  await expect(
    page.getByText('Paciente não encontrado', { exact: false }),
  ).toBeVisible()
  state.candidateDenied = false
  await page.getByRole('button', { name: 'Identificar paciente' }).click()
  await fill(page, pdf)
  state.uploadFailure = 503
  await page
    .getByRole('button', { name: 'Registrar histórico importado' })
    .click()
  await expect(
    page.getByText('Resultado não confirmado.', { exact: false }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Registrar histórico importado' }),
  ).toBeDisabled()
  expect(state.calls.filter((c) => c.method === 'POST')).toHaveLength(1)
})
test('FE-029: leitura identifica original e conferência/adendo preservam fonte', async ({
  page,
}) => {
  const { state } = await setup(page),
    source = structuredClone(state.value)
  await open(page)
  await expect(
    page.getByText('Registro legado não assinado', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Autor anterior fictício', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Registrar minha conferência', exact: true })
    .click()
  await expect(
    page.getByText('Conferido por Dra. Fictícia', { exact: false }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Revisar adendo do histórico' })
    .click()
  await expect(
    page.getByText('Informe justificativa e correção', { exact: false }),
  ).toBeVisible()
  await page
    .getByLabel('Justificativa da correção (obrigatória)')
    .fill('Correção identificada ao conferir')
  await page
    .getByLabel('Correção por adendo (obrigatória)')
    .fill('Texto retificado fictício')
  await page
    .getByRole('button', { name: 'Revisar adendo do histórico' })
    .click()
  await page
    .getByRole('button', { name: 'Confirmar adendo', exact: true })
    .click()
  await expect(
    page.getByText('Adendo registrado', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Texto retificado fictício', { exact: true }),
  ).toBeVisible()
  expect(state.value.file).toEqual(source.file)
  expect(state.value.origin).toBe(source.origin)
  expect(state.value.originalDate).toBe(source.originalDate)
  expect(
    state.calls.some((c) => c.method === 'PATCH' || c.method === 'DELETE'),
  ).toBe(false)
})
test('FE-029: conferência existente mantém autoria real e urgência não oferece escrita', async ({
  page,
}) => {
  const { state } = await setup(page)
  state.value.check = {
    id: id(720),
    professional: { id: id(22), name: 'Outro profissional fictício' },
    checkedAt: rxStamp,
  }
  state.base.scope = 'emergency'
  await open(page)
  await expect(
    page.getByText('Conferido por Outro profissional fictício', {
      exact: false,
    }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Registrar minha conferência' }),
  ).toHaveCount(0)
  await expect(
    page.getByLabel('Correção por adendo (obrigatória)'),
  ).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Visualizar original' }),
  ).toBeVisible()
})
test('FE-029: adendo não confirmado preserva texto e exige releitura antes de novo envio', async ({
  page,
}) => {
  const { state } = await setup(page)
  state.addendumFailure = true
  await open(page)
  await page
    .getByLabel('Justificativa da correção (obrigatória)')
    .fill('Motivo preservado')
  await page
    .getByLabel('Correção por adendo (obrigatória)')
    .fill('Texto preservado')
  await page
    .getByRole('button', { name: 'Revisar adendo do histórico' })
    .click()
  await page
    .getByRole('button', { name: 'Confirmar adendo', exact: true })
    .click()
  await expect(
    page.getByText('Não foi possível confirmar o adendo.', { exact: false }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Correção por adendo (obrigatória)'),
  ).toHaveValue('Texto preservado')
  await expect(
    page.getByRole('button', { name: 'Revisar adendo do histórico' }),
  ).toBeDisabled()
  expect(state.calls.filter((c) => c.path.endsWith('/addenda'))).toHaveLength(1)
})
test('FE-029: original é baixado com autorização e link expirado permite novo acesso', async ({
  page,
}) => {
  const { state } = await setup(page)
  state.downloadExpired = true
  await open(page)
  await page.getByRole('button', { name: 'Visualizar original' }).click()
  await expect(
    page.getByText('Arquivo indisponível.', { exact: false }),
  ).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  state.downloadExpired = false
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar original' }).click()
  expect((await download).suggestedFilename()).toContain('nao-assinado')
  expect(
    state.calls
      .filter((c) => c.path.startsWith('/v1/file-download/'))
      .every((c) => c.authorization === 'Bearer test-only'),
  ).toBe(true)
})
for (const denied of ['detailDenied', 'wrongPatient'] as const)
  test(`FE-029: ${denied} remove conteúdo e impede correção`, async ({
    page,
  }) => {
    const { state } = await setup(page)
    state[denied] = true
    await page.goto(detailPath)
    await expect(
      page.getByText(
        denied === 'wrongPatient'
          ? 'Não foi possível abrir o prontuário'
          : 'Acesso ao prontuário indisponível',
        { exact: true },
      ),
    ).toBeVisible()
    await expect(
      page.getByText('Acervo fictício', { exact: true }),
    ).toHaveCount(0)
    await expect(
      page.getByLabel('Correção por adendo (obrigatória)'),
    ).toHaveCount(0)
  })
test('FE-029: timeline abre histórico importado e perfis administrativos não leem URL clínica', async ({
  page,
}) => {
  const { state } = await setup(page)
  await page.goto(`/prontuarios/${rxPatientId}`)
  await page
    .getByRole('link', { name: 'Abrir histórico importado', exact: true })
    .click()
  await expect(page).toHaveURL(new RegExp(historyId))
  await expect(page.getByText('Acervo fictício', { exact: true })).toBeVisible()
  state.base.role = 'admin'
  await page.goto(detailPath)
  await expect(
    page.getByRole('heading', { name: 'Acesso não disponível' }),
  ).toBeVisible()
  await expect(page.getByText('Acervo fictício', { exact: true })).toHaveCount(
    0,
  )
})
test('FE-029: adendo não enviado retorna somente após nova autorização e sem armazenamento persistente', async ({
  page,
}) => {
  const { state } = await setup(page)
  await open(page)
  await page
    .getByLabel('Justificativa da correção (obrigatória)')
    .fill('Justificativa em memória')
  await page
    .getByLabel('Correção por adendo (obrigatória)')
    .fill('Texto em memória')
  page.once('dialog', (dialog) => dialog.accept())
  await page
    .getByRole('link', { name: 'Voltar ao histórico clínico', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Histórico clínico', exact: true }),
  ).toBeVisible()
  state.detailDenied = true
  await page.goBack()
  await expect(
    page.getByText('Acesso ao prontuário indisponível', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Correção por adendo (obrigatória)'),
  ).toHaveCount(0)
  const stores = await page.evaluate(() =>
    JSON.stringify({ ...localStorage, ...sessionStorage }),
  )
  expect(stores).not.toContain('Texto em memória')
})
test('FE-029: 360px mantém metadados e ações legíveis sem overflow', async ({
  page,
}) => {
  await setup(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page)
  await page.getByLabel('Justificativa da correção (obrigatória)').focus()
  await expect(
    page.getByLabel('Justificativa da correção (obrigatória)'),
  ).toBeFocused()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: '/tmp/vidaplena-fe029-360.png',
    fullPage: true,
  })
})

test('FE-029: pré-consulta não consulta nem exibe o conteúdo importado', async ({
  page,
}) => {
  const { state } = await setup(page)
  state.base.scope = 'pre'
  await page.goto(detailPath)
  await expect(
    page.getByRole('heading', {
      name: 'Histórico importado indisponível na pré-consulta',
      exact: true,
    }),
  ).toBeVisible()
  expect(
    state.calls.some(
      (c) => c.path === `/v1/clinical/imported-history/${historyId}`,
    ),
  ).toBe(false)
  await expect(
    page.getByRole('button', { name: 'Visualizar original' }),
  ).toHaveCount(0)
})
test('FE-029: adendo em memória retorna depois de nova leitura autorizada', async ({
  page,
}) => {
  const { state } = await setup(page)
  await open(page)
  await page
    .getByLabel('Justificativa da correção (obrigatória)')
    .fill('Motivo de teste em memória')
  await page
    .getByLabel('Correção por adendo (obrigatória)')
    .fill('Correção de teste em memória')
  const before = state.calls.filter(
    (c) => c.path === `/v1/clinical/imported-history/${historyId}`,
  ).length
  page.once('dialog', (dialog) => dialog.accept())
  await page
    .getByRole('link', { name: 'Voltar ao histórico clínico', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Histórico clínico', exact: true }),
  ).toBeVisible()
  await page.goBack()
  await expect(
    page.getByLabel('Correção por adendo (obrigatória)'),
  ).toHaveValue('Correção de teste em memória')
  expect(
    state.calls.filter(
      (c) => c.path === `/v1/clinical/imported-history/${historyId}`,
    ).length,
  ).toBeGreaterThan(before)
})

test('FE-029: trocar paciente limpa arquivo e metadados do contexto anterior', async ({
  page,
}) => {
  const { state, pdf } = await setup(page, 'admin')
  await identify(page)
  await fill(page, pdf)
  await page.getByLabel('CPF completo do paciente').fill('11144477735')
  await page
    .getByRole('button', { name: 'Identificar paciente', exact: true })
    .click()
  await expect(
    page.getByLabel('Origem do histórico (obrigatória)'),
  ).toHaveValue('')
  expect(
    await page
      .getByLabel('Arquivo do histórico (obrigatório)')
      .evaluate((input: HTMLInputElement) => input.files?.length),
  ).toBe(0)
  await page
    .getByLabel('Origem do histórico (obrigatória)')
    .fill('Novo contexto')
  await page
    .getByRole('button', { name: 'Registrar histórico importado', exact: true })
    .click()
  await expect(
    page.getByText('Selecione um arquivo.', { exact: true }),
  ).toBeVisible()
  expect(state.calls.some((c) => c.method === 'POST')).toBe(false)
})
