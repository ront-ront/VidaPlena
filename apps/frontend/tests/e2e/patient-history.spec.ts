import { createHash } from 'node:crypto'
import { expect, type Page, test } from '@playwright/test'
import {
  patientHistoryResponse,
  publishedDocumentResponse,
} from '../../../backend/src/shared/infra/http/contracts/patient-publications'
import { id } from '../support/agenda-data'
import { rxPdf } from '../support/prescription-api'

const patient = id(11),
  dependent = id(12),
  publication = id(501),
  stamp = '2030-05-12T12:00:00.000Z'
async function setup(page: Page) {
  const pdf = await rxPdf
  const document = publishedDocumentResponse.parse({
    publicationId: publication,
    patientId: patient,
    resourceType: 'ClinicalDocument',
    resourceId: id(201),
    type: 'certificate',
    label: 'Atestado publicado fictício',
    date: stamp,
    publishedAt: stamp,
    signatureStatus: 'issued_dev',
    legalValidity: false,
    seal: 'sem validade jurídica',
    verificationCode: 'CODIGO-FICTICIO',
    files: [
      {
        id: id(601),
        contentType: 'application/pdf',
        size: pdf.length,
        sha256: createHash('sha256').update(pdf).digest('hex'),
      },
    ],
  })
  const item = {
    id: publication,
    type: 'document',
    date: stamp,
    publishedAt: stamp,
    professional: { id: id(21), name: 'Dra. Fictícia' },
    specialty: { id: id(31), name: 'Clínica de testes' },
    modality: 'onsite',
    summary: 'Documento liberado pela equipe',
    publishedDocument: document,
  }
  const state = {
    role: 'patient',
    denied: false,
    dependentDenied: false,
    docDenied: false,
    expired: false,
    tampered: false,
    paged: false,
    empty: false,
    calls: [] as {
      path: string
      query: URLSearchParams
      authorization?: string
    }[],
    document,
  }
  await page
    .context()
    .addCookies([
      { name: 'vp_csrf', value: 'test-only', url: 'http://127.0.0.1:3400' },
    ])
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-request-id,x-csrf-token',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    }
    if (req.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers })
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, headers, json: body })
    state.calls.push({
      path,
      query: url.searchParams,
      authorization: req.headers().authorization,
    })
    if (path === '/v1/auth/refresh')
      return json({
        accessToken: 'test-only',
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      })
    if (path === '/v1/me')
      return json({
        id: id(90),
        patientId: patient,
        roles: [state.role],
        permissions: [],
        profile: {
          fullName: 'Paciente Fictício',
          email: 'patient@example.test',
          phone: null,
        },
        consentState: 'active',
      })
    if (path === '/v1/me/dependents')
      return json({
        items: [
          {
            patientId: dependent,
            fullName: 'Dependente Fictício',
            relationship: 'filho',
            status: 'active',
          },
        ],
      })
    if (path === '/v1/scheduling/context')
      return json({
        clinicTimeZone: 'America/Fortaleza',
        serverNow: stamp,
        localDate: '2030-05-12',
      })
    if (path === '/v1/catalog/specialties')
      return json({
        items: [
          {
            id: id(31),
            code: 'TEST',
            name: 'Clínica de testes',
            modalities: ['onsite'],
            durations: { first: 30, return: 30 },
          },
        ],
        nextCursor: null,
      })
    if (path === '/v1/me/clinical-history') {
      if (
        state.denied ||
        (state.dependentDenied &&
          url.searchParams.get('patientId') === dependent)
      )
        return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 403)
      if (state.empty) return json({ items: [], nextCursor: null })
      const next = url.searchParams.has('cursor')
      const items = next
        ? [
            {
              ...item,
              id: id(502),
              type: 'orientation',
              summary: 'Orientação publicada',
              orientation: 'Orientação exclusiva do segundo bloco',
              publishedDocument: undefined,
            },
          ]
        : [item]
      const response = patientHistoryResponse.parse({
        items,
        nextCursor: state.paged && !next ? id(502) : null,
      })
      // Unknown/internal source keys must never be rendered by the portal.
      return json({
        ...response,
        items: response.items.map((v) => ({
          ...v,
          internalNote: 'SEGREDO_INTERNO',
          diagnosticHypotheses: 'HIPOTESE_INTERNA',
        })),
      })
    }
    if (path.startsWith('/v1/me/clinical-documents/'))
      return state.docDenied || !path.endsWith(publication)
        ? json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
        : json(state.document)
    if (path === `/v1/files/${id(601)}/download-link`)
      return json({
        url: `/v1/file-download/${'a'.repeat(60)}`,
        expiresAt: '2030-05-12T13:00:00.000Z',
      })
    if (path.startsWith('/v1/file-download/'))
      return state.expired
        ? json({ error: { code: 'UNAUTHENTICATED' } }, 403)
        : route.fulfill({
            headers: { ...headers, 'Content-Type': 'application/pdf' },
            body: state.tampered ? Buffer.from('invalid') : pdf,
          })
    return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
  })
  return state
}
async function open(page: Page) {
  await page.goto('/meu-historico')
  await expect(
    page
      .getByRole('main')
      .getByRole('heading', { name: 'Meu histórico', exact: true }),
  ).toBeVisible()
}
test('FE-027: histórico allowlist mostra origem e selo, sem conteúdo interno e abre por publicationId', async ({
  page,
}) => {
  const state = await setup(page)
  await open(page)
  await expect(page.getByText('Documento liberado pela equipe')).toBeVisible()
  await expect(
    page.getByText('sem validade jurídica', { exact: false }),
  ).toBeVisible()
  await expect(page.getByText('SEGREDO_INTERNO')).toHaveCount(0)
  await expect(page.getByText('HIPOTESE_INTERNA')).toHaveCount(0)
  await page.getByRole('link', { name: 'Abrir documento publicado' }).click()
  await expect(page).toHaveURL(new RegExp(publication))
  await expect(
    page.getByRole('heading', { name: 'Atestado publicado fictício' }),
  ).toBeVisible()
  expect(
    state.calls.some(
      (c) => c.path === `/v1/me/clinical-documents/${publication}`,
    ),
  ).toBe(true)
  expect(state.calls.some((c) => c.path.startsWith('/v1/clinical/'))).toBe(
    false,
  )
})
test('FE-027: troca de dependente revogado limpa dados anteriores', async ({
  page,
}) => {
  const state = await setup(page)
  state.dependentDenied = true
  await open(page)
  await expect(page.getByText('Documento liberado pela equipe')).toBeVisible()
  await page.getByLabel('Histórico de quem?').selectOption(dependent)
  await expect(
    page.getByRole('heading', { name: 'Histórico indisponível' }),
  ).toBeVisible()
  await expect(page.getByText('Documento liberado pela equipe')).toHaveCount(0)
})
test('FE-027: consentimento revogado e documento não publicado negam rota direta', async ({
  page,
}) => {
  const state = await setup(page)
  state.denied = true
  await open(page)
  await expect(
    page.getByRole('heading', { name: 'Histórico indisponível' }),
  ).toBeVisible()
  await page.goto(`/meu-historico/documentos/${id(999)}`)
  await expect(
    page.getByRole('heading', { name: 'Documento indisponível' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Baixar arquivo/ }),
  ).toHaveCount(0)
})
test('FE-027: filtros usam dia no fuso clínico e paginação substitui apenas o bloco solicitado', async ({
  page,
}) => {
  const state = await setup(page)
  state.paged = true
  await open(page)
  await expect(page.getByText('Documento liberado pela equipe')).toBeVisible()
  await page.getByLabel('Tipo de registro').selectOption('document')
  await page.getByLabel('Especialidade', { exact: true }).selectOption(id(31))
  await page.getByLabel('De', { exact: true }).fill('2030-05-12')
  await page.getByLabel('Até (inclusive)').fill('2030-05-12')
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect
    .poll(() =>
      state.calls
        .filter((c) => c.path.endsWith('/clinical-history'))
        .at(-1)
        ?.query.get('from'),
    )
    .toBe('2030-05-12T03:00:00Z')
  expect(
    state.calls
      .filter((c) => c.path.endsWith('/clinical-history'))
      .at(-1)
      ?.query.get('to'),
  ).toBe('2030-05-13T03:00:00Z')
  await page.getByRole('button', { name: 'Próximo bloco' }).click()
  await expect(
    page.getByText('Orientação exclusiva do segundo bloco'),
  ).toBeVisible()
  await expect(page.getByText('Documento liberado pela equipe')).toHaveCount(0)
  expect(
    state.calls
      .filter((c) => c.path.endsWith('/clinical-history'))
      .at(-1)
      ?.query.get('cursor'),
  ).toBe(id(502))
})
test('FE-027: período inválido não envia filtro e estado vazio explica publicação', async ({
  page,
}) => {
  const state = await setup(page)
  state.empty = true
  await open(page)
  await expect(
    page.getByRole('heading', { name: 'Nenhum registro publicado' }),
  ).toBeVisible()
  const before = state.calls.filter((c) =>
    c.path.endsWith('/clinical-history'),
  ).length
  await page.getByLabel('De', { exact: true }).fill('2030-05-13')
  await page.getByLabel('Até (inclusive)').fill('2030-05-12')
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect(
    page.getByText('Confira as datas:', { exact: false }),
  ).toBeVisible()
  expect(
    state.calls.filter((c) => c.path.endsWith('/clinical-history')).length,
  ).toBe(before)
})
test('FE-027: download autenticado confere publicação nova e bytes do arquivo', async ({
  page,
}) => {
  const state = await setup(page)
  await page.goto(`/meu-historico/documentos/${publication}`)
  await expect(
    page.getByRole('button', { name: 'Baixar arquivo 1' }),
  ).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar arquivo 1' }).click()
  expect((await download).suggestedFilename()).toContain(
    'sem-validade-juridica',
  )
  expect(
    state.calls.filter((c) =>
      c.path.endsWith(`/clinical-documents/${publication}`),
    ).length,
  ).toBeGreaterThanOrEqual(2)
  expect(
    state.calls
      .filter((c) => c.path.startsWith('/v1/file-download/'))
      .every((c) => c.authorization === 'Bearer test-only'),
  ).toBe(true)
})
for (const failure of ['docDenied', 'expired', 'tampered'] as const)
  test(`FE-027: ${failure} limpa documento e não abre arquivo`, async ({
    page,
  }) => {
    const state = await setup(page)
    await page.goto(`/meu-historico/documentos/${publication}`)
    await expect(
      page.getByRole('button', { name: 'Visualizar arquivo 1' }),
    ).toBeVisible()
    state[failure] = true
    await page.getByRole('button', { name: 'Visualizar arquivo 1' }).click()
    await expect(
      page.getByRole('heading', { name: 'Documento indisponível' }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Atestado publicado fictício' }),
    ).toHaveCount(0)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    state[failure] = false
    await page
      .getByRole('button', { name: 'Tentar novamente', exact: true })
      .click()
    await expect(
      page.getByRole('button', { name: 'Visualizar arquivo 1' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Visualizar arquivo 1' }).click()
    await expect(
      page.getByRole('dialog', { name: 'Arquivo publicado', exact: true }),
    ).toBeVisible()
  })
test('FE-027: anulação preserva selo e origem sem apresentar assinatura válida', async ({
  page,
}) => {
  const state = await setup(page)
  state.document.signatureStatus = 'voided'
  state.document.voidedAt = stamp
  await page.goto(`/meu-historico/documentos/${publication}`)
  await expect(
    page.getByText('Documento anulado · sem validade jurídica'),
  ).toBeVisible()
})
test('FE-027: papel interno não consulta portal do paciente', async ({
  page,
}) => {
  const state = await setup(page)
  state.role = 'receptionist'
  await page.goto('/meu-historico')
  await expect(
    page.getByRole('heading', { name: 'Acesso não disponível' }),
  ).toBeVisible()
  expect(state.calls.some((c) => c.path.endsWith('/clinical-history'))).toBe(
    false,
  )
})
test('FE-027: 360px e tema escuro mantêm filtros, foco e conteúdo sem overflow', async ({
  page,
}) => {
  await setup(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.addInitScript(() => localStorage.setItem('vp-theme', 'dark'))
  await open(page)
  await expect(page.getByText('Documento liberado pela equipe')).toBeVisible()
  await page.getByLabel('Histórico de quem?').focus()
  await expect(page.getByLabel('Histórico de quem?')).toBeFocused()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: '/tmp/vidaplena-fe027-360.png',
    fullPage: true,
  })
})
