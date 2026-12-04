import { expect, type Page, test } from '@playwright/test'
import {
  documentTypeChange,
  documentTypeResponse,
  documentTypesResponse,
} from '../../../backend/src/shared/infra/http/contracts/clinical-documents'
import { documentTypeCodes } from '../../src/services/clinical-documents'
import { id } from '../support/agenda-data'
import { rxStamp, setupPrescriptionApi } from '../support/prescription-api'

const labels = {
  prescription: 'Prescrição',
  certificate: 'Atestado',
  exam_order: 'Pedido de exame',
  declaration: 'Declaração de comparecimento',
  report: 'Relatório',
  referral: 'Encaminhamento',
} as const
async function setup(page: Page, role = 'admin') {
  const base = await setupPrescriptionApi(page)
  base.role = role
  const items = documentTypeCodes.map((code, index) => {
    const value = documentTypeResponse.parse({
      id: id(50 + index),
      code,
      label: labels[code],
      version: 1,
      requiredSignatureLevel: code === 'declaration' ? 'simple' : 'qualified',
      templateVersion: '1',
      active: true,
      source: 'seed',
      changedBy: null,
      changedAt: rxStamp,
    })
    return { ...value, history: [{ ...value, reason: null as string | null }] }
  })
  const state = {
    items,
    role,
    listFailure: false,
    failAfterWrite: false,
    writeFailure: 0,
    mode: 'success',
    empty: false,
    provider: { kind: 'dev', developmentOnly: true, legalValidity: false },
    reads: 0,
    writes: [] as {
      id: string
      body: ReturnType<typeof documentTypeChange.parse>
    }[],
  }
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname,
      method = req.method(),
      headers = {
        'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers':
          'authorization,content-type,x-request-id,x-csrf-token',
        'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,OPTIONS',
      }
    if (method === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    const json = (body: unknown, status = 200) =>
      route.fulfill({ headers, status, json: body })
    if (path === '/v1/me')
      return json({
        id: id(90),
        patientId: null,
        roles: [role],
        permissions: [],
        profile: {
          fullName: 'Admin Fictício',
          email: 'admin@example.test',
          phone: null,
        },
        consentState: 'active',
      })
    if (path === '/v1/document-types') {
      state.reads++
      if (state.listFailure || (state.failAfterWrite && state.writes.length))
        return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
      return json(
        documentTypesResponse.parse({
          items: state.empty ? [] : state.items,
          provider: state.provider,
        }),
      )
    }
    if (path.startsWith('/v1/admin/document-types/') && method === 'PUT') {
      const typeId = path.split('/').at(-1) ?? '',
        body = documentTypeChange.parse(req.postDataJSON())
      state.writes.push({ id: typeId, body })
      const index = state.items.findIndex((item) => item.id === typeId),
        current = state.items[index]
      if (state.writeFailure)
        return json(
          {
            error: {
              code:
                state.writeFailure === 403
                  ? 'FORBIDDEN'
                  : state.writeFailure === 400
                    ? 'VALIDATION_ERROR'
                    : 'SERVICE_UNAVAILABLE',
            },
          },
          state.writeFailure,
        )
      if (state.mode === 'conflict') {
        const other = documentTypeResponse.parse({
          ...current,
          version: current.version + 1,
          templateVersion: '2',
          active: false,
          changedBy: { id: id(91), name: 'Outro administrador' },
          source: 'admin',
        })
        state.items[index] = {
          ...other,
          history: [
            { ...other, reason: 'Revisão do modelo por outro administrador' },
            ...current.history,
          ],
        }
        state.mode = 'success'
        return json({ error: { code: 'CONFLICT' } }, 409)
      }
      if (body.expectedVersion !== current.version)
        return json({ error: { code: 'CONFLICT' } }, 409)
      const value = documentTypeResponse.parse({
        ...current,
        version: current.version + 1,
        requiredSignatureLevel: body.requiredSignatureLevel,
        templateVersion: body.templateVersion,
        active: body.active,
        changedBy: { id: id(90), name: 'Admin Fictício' },
        source: 'admin',
      })
      state.items[index] = {
        ...value,
        history: [{ ...value, reason: body.reason }, ...current.history],
      }
      if (state.mode === 'lost') {
        state.mode = 'success'
        return route.abort('failed')
      }
      return json(value)
    }
    return route.fallback()
  })
  return state
}
async function open(page: Page) {
  await page.goto('/admin/documentos/tipos')
  await expect(
    page
      .getByRole('main')
      .getByRole('heading', { name: 'Tipos documentais', exact: true }),
  ).toBeVisible()
}
async function edit(page: Page, label = 'Atestado') {
  await page
    .getByRole('button', {
      name: `Configurar assinatura de ${label}`,
      exact: true,
    })
    .click()
  return page.getByRole('dialog', {
    name: `Configurar assinatura de ${label}`,
    exact: true,
  })
}
async function change(page: Page, level = 'simple') {
  await page.getByLabel('Nível de assinatura exigido').selectOption(level)
  await page
    .getByLabel('Justificativa da alteração (obrigatória)')
    .fill('Ajuste técnico fictício para desenvolvimento')
}
const confirm = (page: Page) =>
  page
    .getByRole('button', { name: 'Confirmar alteração do nível', exact: true })
    .click()
test('FE-041: seis tipos/defaults e estado real do provedor vêm da API', async ({
  page,
}) => {
  const state = await setup(page)
  await open(page)
  await expect(
    page.getByRole('table', {
      name: 'Níveis de assinatura por tipo documental',
      exact: true,
    }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Configurar assinatura de/ }),
  ).toHaveCount(6)
  for (const item of state.items) {
    const row = page.getByRole('row').filter({
      has: page.getByRole('rowheader', { name: item.label, exact: true }),
    })
    await expect(row).toContainText(
      item.code === 'declaration' ? 'Simples' : 'Qualificada',
    )
    await expect(row).toContainText('Padrão da instalação')
  }
  await expect(
    page.getByText(
      'Assinatura simulada em desenvolvimento · sem validade jurídica',
      { exact: true },
    ),
  ).toBeVisible()
  expect(state.writes).toHaveLength(0)
})
test('FE-041: alteração exige justificativa, preserva modelo/estado e mostra autoria/histórico', async ({
  page,
}) => {
  const state = await setup(page)
  await open(page)
  const dialog = await edit(page)
  await page.getByLabel('Nível de assinatura exigido').selectOption('simple')
  await confirm(page)
  await expect(
    dialog.getByText('Informe uma justificativa de 1 a 1.000 caracteres.', {
      exact: true,
    }),
  ).toBeVisible()
  expect(state.writes).toHaveLength(0)
  await page
    .getByLabel('Justificativa da alteração (obrigatória)')
    .fill('Ajuste técnico fictício para desenvolvimento')
  await confirm(page)
  await expect(
    page.getByText('Alteração registrada na versão 2.', { exact: false }),
  ).toBeVisible()
  expect(state.writes[0]?.body).toEqual({
    expectedVersion: 1,
    requiredSignatureLevel: 'simple',
    templateVersion: '1',
    active: true,
    reason: 'Ajuste técnico fictício para desenvolvimento',
  })
  await edit(page)
  await expect(
    page.getByRole('region', {
      name: 'Histórico de alterações do tipo',
      exact: true,
    }),
  ).toContainText('Admin Fictício')
  await expect(
    page.getByRole('region', {
      name: 'Histórico de alterações do tipo',
      exact: true,
    }),
  ).toContainText('Versão 1')
  await expect(
    page.getByRole('region', {
      name: 'Histórico de alterações do tipo',
      exact: true,
    }),
  ).toContainText('Versão 2')
})
test('FE-041: conflito preserva motivo e exige revisão sem restaurar campos alterados por outro admin', async ({
  page,
}) => {
  const state = await setup(page)
  state.mode = 'conflict'
  await open(page)
  await edit(page)
  await change(page)
  await confirm(page)
  await expect(
    page.getByRole('region', {
      name: 'Comparação da configuração',
      exact: true,
    }),
  ).toContainText('Servidor: versão 2')
  await expect(
    page.getByLabel('Justificativa da alteração (obrigatória)'),
  ).toHaveValue('Ajuste técnico fictício para desenvolvimento')
  await expect(
    page.getByRole('button', { name: 'Confirmar alteração do nível' }),
  ).toBeDisabled()
  expect(state.writes).toHaveLength(1)
  await page
    .getByRole('button', {
      name: 'Usar versão atual para revisão',
      exact: true,
    })
    .click()
  await confirm(page)
  await expect(
    page.getByText('Alteração registrada na versão 3.', { exact: false }),
  ).toBeVisible()
  expect(state.writes[1]?.body).toMatchObject({
    expectedVersion: 2,
    templateVersion: '2',
    active: false,
    requiredSignatureLevel: 'simple',
  })
})
test('FE-041: resposta perdida é confirmada pelo histórico, sem outro PUT', async ({
  page,
}) => {
  const state = await setup(page)
  state.mode = 'lost'
  await open(page)
  await edit(page)
  await change(page)
  await confirm(page)
  await expect(
    page.getByText('Alteração registrada na versão 2.', { exact: false }),
  ).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(state.writes).toHaveLength(1)
})
test('FE-041: alteração não confirmada bloqueia até consultar estado e só repete com ação explícita', async ({
  page,
}) => {
  const state = await setup(page)
  state.writeFailure = 503
  state.failAfterWrite = true
  await open(page)
  await edit(page)
  await change(page)
  await confirm(page)
  await expect(
    page.getByText('Não foi possível confirmar a alteração nem consultar', {
      exact: false,
    }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Confirmar alteração do nível' }),
  ).toBeDisabled()
  await expect(
    page.getByLabel('Justificativa da alteração (obrigatória)'),
  ).toHaveValue('Ajuste técnico fictício para desenvolvimento')
  state.failAfterWrite = false
  state.writeFailure = 0
  await page
    .getByRole('button', { name: 'Consultar configuração atual', exact: true })
    .click()
  await expect(
    page.getByRole('button', { name: 'Confirmar alteração do nível' }),
  ).toBeEnabled()
  expect(state.writes).toHaveLength(1)
  await confirm(page)
  await expect(
    page.getByText('Alteração registrada na versão 2.', { exact: false }),
  ).toBeVisible()
  expect(state.writes).toHaveLength(2)
})
test('FE-041: configurar qualificada em dev mantém aviso de simulação, sem emitir documento', async ({
  page,
}) => {
  const state = await setup(page)
  await open(page)
  const dialog = await edit(page, 'Declaração de comparecimento')
  await change(page, 'qualified')
  await expect(
    dialog.getByText('a emissão permanece sem validade jurídica.', {
      exact: false,
    }),
  ).toBeVisible()
  await confirm(page)
  await expect(
    page.getByText('Alteração registrada na versão 2.', { exact: false }),
  ).toBeVisible()
  const declaration = state.items.find((item) => item.code === 'declaration')
  expect(declaration?.requiredSignatureLevel).toBe('qualified')
  expect(state.provider.legalValidity).toBe(false)
  expect(state.writes[0]?.id).toBe(declaration?.id)
})
for (const role of ['professional', 'manager', 'receptionist', 'patient'])
  test(`FE-041: ${role} não consulta configuração administrativa`, async ({
    page,
  }) => {
    const state = await setup(page, role)
    await page.goto('/admin/documentos/tipos')
    await expect(
      page.getByRole('heading', { name: 'Acesso não disponível', exact: true }),
    ).toBeVisible()
    expect(state.reads).toBe(0)
    expect(state.writes).toHaveLength(0)
  })
test('FE-041: permissão retirada durante alteração remove catálogo e histórico', async ({
  page,
}) => {
  const state = await setup(page)
  state.writeFailure = 403
  await open(page)
  await edit(page)
  await change(page)
  await confirm(page)
  await expect(
    page.getByRole('heading', { name: 'Acesso não disponível', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
test('FE-041: loading/erro/vazio e provedor indisponível têm ações seguras', async ({
  page,
}) => {
  const state = await setup(page)
  state.listFailure = true
  await open(page)
  await expect(
    page.getByRole('heading', { name: 'Catálogo indisponível', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Configurar assinatura de/ }),
  ).toHaveCount(0)
  state.listFailure = false
  state.empty = true
  await page
    .getByRole('button', { name: 'Tentar novamente', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Nenhum tipo disponível', exact: true }),
  ).toBeVisible()
  state.empty = false
  state.provider.kind = 'disabled'
  state.provider.developmentOnly = false
  await page
    .getByRole('button', { name: 'Atualizar catálogo', exact: true })
    .click()
  await expect(
    page.getByText(
      'Provedor de assinatura indisponível; configurar níveis não habilita emissão.',
      { exact: true },
    ),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Configurar assinatura de/ }),
  ).toHaveCount(6)
})
test('FE-041: Escape/cancelamento não escrevem e restauram foco', async ({
  page,
}) => {
  const state = await setup(page)
  await open(page)
  await edit(page)
  await change(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    page.getByRole('button', {
      name: 'Configurar assinatura de Atestado',
      exact: true,
    }),
  ).toBeFocused()
  expect(state.writes).toHaveLength(0)
})
test('FE-041: 820/360px usam cartões e modal legível com teclado sem overflow', async ({
  page,
}) => {
  await setup(page)
  for (const width of [820, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page)
    await expect(
      page.getByRole('region', {
        name: 'Catálogo de tipos documentais',
        exact: true,
      }),
    ).toBeVisible()
    const dialog = await edit(page, 'Declaração de comparecimento')
    await page.getByLabel('Nível de assinatura exigido').focus()
    await expect(page.getByLabel('Nível de assinatura exigido')).toBeFocused()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
    expect(
      await dialog.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
    ).toBe(true)
    await page.screenshot({
      path: `/tmp/vidaplena-fe041-${width}.png`,
      fullPage: true,
    })
    await page.keyboard.press('Escape')
  }
})
