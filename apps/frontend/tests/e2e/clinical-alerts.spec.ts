import { expect, type Page, test } from '@playwright/test'
import { id } from '../support/agenda-data'

const patientId = id(11),
  stamp = '2030-05-12T12:10:00.000Z'
const author = { id: id(21), name: 'Dra. Fictícia' }
function alert(n = 60) {
  return {
    id: id(n),
    patientId,
    kind: 'allergy',
    term: 'Dipirona fictícia',
    substanceCode: null as string | null,
    verificationState: 'reported',
    active: true,
    version: 1,
    author,
    date: stamp,
    history: [
      {
        id: id(n + 100),
        kind: 'created',
        version: 1,
        author,
        date: stamp,
        reason: null as string | null,
      },
    ],
  }
}
async function setup(page: Page) {
  const state = {
    items: [alert()],
    scope: 'during',
    kind: 'care_link',
    readFailure: 0,
    wrong: false,
    createFailure: '' as '' | 'lost' | 'invalid',
    conflict: false,
    more: false,
    headerFailure: false,
    calls: [] as {
      method: string
      path: string
      query: string
      body: Record<string, unknown>
    }[],
  }
  await page
    .context()
    .addCookies([
      { name: 'vp_csrf', value: 'test-only', url: 'http://127.0.0.1:3400' },
    ])
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname,
      method = req.method()
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-request-id,x-csrf-token,idempotency-key',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
    }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, headers, json: body })
    if (method === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    const body = req.postData()
      ? (req.postDataJSON() as Record<string, unknown>)
      : {}
    state.calls.push({ method, path, query: url.search, body })
    if (path === '/v1/auth/refresh')
      return json({
        accessToken: 'test-only',
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      })
    if (path === '/v1/me')
      return json({
        id: id(90),
        patientId: null,
        roles: ['professional'],
        permissions: [],
        profile: {
          fullName: 'Dra. Fictícia',
          email: 'prof@example.test',
          phone: null,
        },
        consentState: 'active',
      })
    if (path === '/v1/scheduling/context')
      return json({
        clinicTimeZone: 'America/Fortaleza',
        serverNow: stamp,
        localDate: '2030-05-12',
      })
    if (path === '/v1/clinical/evolution-policy')
      return json({ requiredFields: ['complaint', 'conduct'] })
    if (path === '/v1/professionals/me/profile')
      return json({
        id: id(21),
        displayName: 'Dra. Fictícia',
        modalities: ['onsite'],
      })
    if (path === `/v1/clinical/encounters/${id(200)}/evolutions/draft`)
      return json({
        evolution: {
          evolutionId: id(201),
          encounterId: id(200),
          patientId,
          authorProfessionalId: id(21),
          status: 'draft',
          draftVersion: 1,
          savedAt: stamp,
          complaint: 'Queixa salva',
          history: '',
          physicalExam: '',
          diagnosticHypotheses: '',
          conduct: 'Conduta salva',
          diagnosisCodes: [],
        },
      })
    if (path === `/v1/clinical/records/${patientId}`)
      return state.headerFailure
        ? json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
        : json({
            recordId: id(100),
            recordNumber: 'VP-TESTE-001',
            patient: {
              id: patientId,
              name: 'Mariana Fictícia',
              birthDate: '1990-06-15',
            },
            lastEncounterAt: stamp,
            firstVisit: false,
            alerts: state.items
              .filter((a) => a.active)
              .map(({ history: _history, ...a }) => a),
            currentEncounter:
              state.scope === 'during'
                ? {
                    id: id(200),
                    appointmentId: id(1),
                    status: 'in_progress',
                    startedAt: stamp,
                    endedAt: null,
                  }
                : null,
            linkBasis: {
              id: id(101),
              expiresAt: new Date(Date.parse(stamp) + 3600000).toISOString(),
              kind: state.kind,
              scope: state.scope,
            },
          })
    if (path === `/v1/clinical/records/${patientId}/timeline`)
      return json({
        items: [],
        nextCursor: null,
        restricted: state.scope === 'pre',
      })
    if (path === '/v1/catalog/specialties')
      return json({ items: [], nextCursor: null })
    if (
      path === `/v1/clinical/records/${patientId}/alerts` &&
      method === 'GET'
    ) {
      if (state.readFailure)
        return json(
          {
            error: {
              code:
                state.readFailure === 404
                  ? 'NOT_FOUND_OR_FORBIDDEN'
                  : 'SERVICE_UNAVAILABLE',
            },
          },
          state.readFailure,
        )
      const cursor = url.searchParams.has('cursor'),
        active = url.searchParams.get('active')
      let items =
        state.more && cursor
          ? [
              {
                ...alert(61),
                term: 'Condição crítica fictícia',
                kind: 'condition',
              },
            ]
          : state.items
      if (active) items = items.filter((a) => a.active === (active === 'true'))
      return json({
        items: items.map((a) => ({
          ...a,
          patientId: state.wrong ? id(12) : patientId,
          ...(state.scope === 'pre' ? { history: undefined } : {}),
        })),
        nextCursor: state.more && !cursor ? id(60) : null,
      })
    }
    if (
      path === `/v1/clinical/records/${patientId}/alerts` &&
      method === 'POST'
    ) {
      if (state.createFailure === 'invalid')
        return json({ error: { code: 'VALIDATION_ERROR' } }, 400)
      const value = {
        ...alert(70),
        kind: String(body.kind),
        term: String(body.term),
        substanceCode: body.substanceCode ? String(body.substanceCode) : null,
        verificationState: String(body.verificationState),
      }
      state.items.push(value)
      if (state.createFailure === 'lost') {
        state.createFailure = ''
        return route.abort('failed')
      }
      return json(value, 201)
    }
    if (
      path === `/v1/clinical/alerts/${id(60)}/confirm` ||
      path === `/v1/clinical/alerts/${id(60)}/deactivate`
    ) {
      const item = state.items[0]
      if (state.conflict) {
        state.conflict = false
        item.version++
        return json({ error: { code: 'CONFLICT' } }, 409)
      }
      if (body.expectedVersion !== item.version)
        return json({ error: { code: 'CONFLICT' } }, 409)
      const confirming = path.endsWith('/confirm')
      item.version++
      item.active = confirming
      if (confirming) item.verificationState = 'confirmed'
      item.history.push({
        id: id(item.version + 300),
        kind: confirming ? 'confirmed' : 'deactivated',
        version: item.version,
        author,
        date: stamp,
        reason: confirming ? null : String(body.reason),
      })
      return json(item)
    }
    return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
  })
  return state
}
async function open(page: Page) {
  await page.goto(`/prontuarios/${patientId}`)
  await page
    .getByRole('button', { name: 'Detalhes dos alertas clínicos', exact: true })
    .click()
  await expect(
    page.getByRole('list', { name: 'Alertas detalhados' }),
  ).toBeVisible()
}
const actions = (s: Awaited<ReturnType<typeof setup>>, suffix = '/alerts') =>
  s.calls.filter((c) => c.method === 'POST' && c.path.endsWith(suffix))

test('FE-023: criar atualiza header com autoria/relato e preserva evolução não salva', async ({
  page,
}) => {
  const s = await setup(page)
  await open(page)
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Texto clínico local que não pode sumir')
  await page.getByLabel('Tipo de alerta').selectOption('condition')
  await page
    .getByLabel('Termo do alerta (obrigatório)')
    .fill('Condição crítica informada fictícia')
  await page
    .getByRole('button', { name: 'Registrar alerta', exact: true })
    .click()
  const header = page.getByRole('region', { name: 'Identificação do paciente' })
  await expect(header).toContainText(
    'Condição crítica: Condição crítica informada fictícia',
  )
  await expect(header).toContainText('Registrado por Dra. Fictícia')
  await expect(header).toContainText('Relatado · aguarda confirmação clínica')
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
    'Texto clínico local que não pode sumir',
  )
  await expect(
    page.getByRole('region', { name: 'Comparação do rascunho' }),
  ).toHaveCount(0)
  expect(actions(s)[0].body.verificationState).toBe('reported')
})
test('FE-023: confirmação clínica é explícita e preserva registro/autoria e novo evento', async ({
  page,
}) => {
  const s = await setup(page)
  await open(page)
  await expect(
    page.getByText('Relatado — não confirmado', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Confirmar relato de Dipirona fictícia' })
    .click()
  expect(actions(s, '/confirm')).toHaveLength(0)
  await page
    .getByRole('button', { name: 'Confirmar avaliação clínica' })
    .click()
  await expect(
    page.getByText('Confirmado clinicamente', { exact: true }),
  ).toBeVisible()
  await page
    .getByText('Histórico de Dipirona fictícia', { exact: true })
    .click()
  const list = page.getByRole('list', { name: 'Alertas detalhados' })
  await expect(list).toContainText('Registro original')
  await expect(list).toContainText('Confirmação clínica')
  expect(actions(s, '/confirm')[0].body).toEqual({ expectedVersion: 1 })
})
test('FE-023: desativar exige motivo, remove destaque e mantém original/eventos sem DELETE', async ({
  page,
}) => {
  const s = await setup(page)
  await open(page)
  await page
    .getByRole('button', { name: 'Desativar alerta de Dipirona fictícia' })
    .click()
  await page
    .getByRole('button', { name: 'Confirmar desativação', exact: true })
    .click()
  await expect(
    page.getByText('Informe a justificativa para desativar.'),
  ).toBeVisible()
  expect(actions(s, '/deactivate')).toHaveLength(0)
  await page
    .getByLabel('Justificativa da desativação (obrigatória)')
    .fill('Revisão clínica fictícia justificada')
  await page
    .getByRole('button', { name: 'Confirmar desativação', exact: true })
    .click()
  await expect(page.getByText('Inativo', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Identificação do paciente' }),
  ).not.toContainText('Dipirona fictícia')
  await page
    .getByText('Histórico de Dipirona fictícia', { exact: true })
    .click()
  await expect(
    page.getByRole('list', { name: 'Alertas detalhados' }),
  ).toContainText('Revisão clínica fictícia justificada')
  expect(
    s.calls.some((c) => c.method === 'DELETE' || c.method === 'PATCH'),
  ).toBe(false)
})
test('FE-023: registro com resposta perdida mantém formulário e pede conferência sem reenviar', async ({
  page,
}) => {
  const s = await setup(page)
  await open(page)
  s.createFailure = 'lost'
  await page
    .getByLabel('Termo do alerta (obrigatório)')
    .fill('Alerta de teste com resposta perdida')
  await page
    .getByRole('button', { name: 'Registrar alerta', exact: true })
    .click()
  await expect(
    page.getByText('Não foi possível confirmar o registro.', { exact: false }),
  ).toBeVisible()
  await expect(page.getByLabel('Termo do alerta (obrigatório)')).toHaveValue(
    'Alerta de teste com resposta perdida',
  )
  await expect(
    page.getByRole('button', { name: 'Registrar alerta', exact: true }),
  ).toBeDisabled()
  await page
    .getByRole('button', { name: 'Atualizar alertas', exact: true })
    .click()
  await expect(
    page.getByRole('region', { name: 'Identificação do paciente' }),
  ).toContainText('Alerta de teste com resposta perdida')
  expect(actions(s)).toHaveLength(1)
})
test('FE-023: validação/erro preservam formulário e leitura pode ser repetida', async ({
  page,
}) => {
  const s = await setup(page)
  await open(page)
  await page
    .getByRole('button', { name: 'Registrar alerta', exact: true })
    .click()
  await expect(
    page.getByText('Informe o termo do alerta', { exact: false }),
  ).toBeVisible()
  expect(actions(s)).toHaveLength(0)
  await page
    .getByLabel('Termo do alerta (obrigatório)')
    .fill('Termo que deve ser mantido')
  s.createFailure = 'invalid'
  await page
    .getByRole('button', { name: 'Registrar alerta', exact: true })
    .click()
  await expect(
    page.getByText('Confira os campos indicados e tente novamente.'),
  ).toBeVisible()
  await expect(page.getByLabel('Termo do alerta (obrigatório)')).toHaveValue(
    'Termo que deve ser mantido',
  )
  s.readFailure = 503
  await page.getByLabel('Estado dos alertas').selectOption('false')
  await expect(
    page.getByText('Não foi possível carregar os alertas', { exact: true }),
  ).toBeVisible()
  s.readFailure = 0
  await page
    .getByRole('button', { name: 'Tentar novamente', exact: true })
    .click()
  await expect(
    page.getByText('Nenhum alerta neste filtro', { exact: true }),
  ).toBeVisible()
})
test('FE-023: conflito conserva justificativa, recarga exige novo expectedVersion', async ({
  page,
}) => {
  const s = await setup(page)
  await open(page)
  s.conflict = true
  await page
    .getByRole('button', { name: 'Desativar alerta de Dipirona fictícia' })
    .click()
  await page
    .getByLabel('Justificativa da desativação (obrigatória)')
    .fill('Motivo mantido após conflito')
  await page
    .getByRole('button', { name: 'Confirmar desativação', exact: true })
    .click()
  await expect(
    page.getByText('A versão ou o estado do alerta mudou.', { exact: false }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Justificativa da desativação (obrigatória)'),
  ).toHaveValue('Motivo mantido após conflito')
  await page
    .getByRole('button', { name: 'Voltar aos alertas', exact: true })
    .click()
  await page
    .getByRole('button', { name: 'Atualizar alertas', exact: true })
    .click()
  await expect(
    page.getByRole('list', { name: 'Alertas detalhados' }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Desativar alerta de Dipirona fictícia' })
    .click()
  await expect(
    page.getByLabel('Justificativa da desativação (obrigatória)'),
  ).toHaveValue('Motivo mantido após conflito')
  await page
    .getByRole('button', { name: 'Confirmar desativação', exact: true })
    .click()
  await expect(page.getByText('Inativo', { exact: true })).toBeVisible()
  expect(actions(s, '/deactivate').map((c) => c.body.expectedVersion)).toEqual([
    1, 2,
  ])
})
for (const scope of ['pre', 'post', 'emergency'])
  test(`FE-023: ${scope} não oferece escrita e pré-consulta omite inativos/histórico`, async ({
    page,
  }) => {
    const s = await setup(page)
    s.scope = scope
    s.kind = scope === 'emergency' ? 'emergency' : 'care_link'
    await open(page)
    await expect(
      page.getByRole('button', { name: 'Registrar alerta', exact: true }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('button', {
        name: 'Confirmar relato de Dipirona fictícia',
      }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('button', {
        name: 'Desativar alerta de Dipirona fictícia',
      }),
    ).toHaveCount(0)
    if (scope === 'pre') {
      await expect(page.getByLabel('Estado dos alertas')).toHaveCount(0)
      await expect(
        page.getByText('Histórico de Dipirona fictícia', { exact: true }),
      ).toHaveCount(0)
      expect(s.calls.find((c) => c.path.endsWith('/alerts'))?.query).toBe(
        '?active=true',
      )
    }
  })
test('FE-023: paginação carrega só bloco seguinte e inativos são filtrados no servidor', async ({
  page,
}) => {
  const s = await setup(page)
  s.more = true
  await open(page)
  await page
    .getByRole('button', { name: 'Carregar alertas anteriores', exact: true })
    .click()
  await expect(
    page.getByRole('list', { name: 'Alertas detalhados' }),
  ).toContainText('Condição crítica fictícia')
  expect(
    s.calls.filter(
      (c) => c.path.endsWith('/alerts') && c.query.includes('cursor='),
    ),
  ).toHaveLength(1)
  s.more = false
  await page.getByLabel('Estado dos alertas').selectOption('false')
  await expect(
    page.getByText('Nenhum alerta neste filtro', { exact: true }),
  ).toBeVisible()
  expect(
    s.calls.some(
      (c) => c.path.endsWith('/alerts') && c.query === '?active=false',
    ),
  ).toBe(true)
})
test('FE-023: negação de leitura remove identificação/alertas anteriores', async ({
  page,
}) => {
  const s = await setup(page)
  s.readFailure = 404
  await page.goto(`/prontuarios/${patientId}`)
  await page
    .getByRole('button', { name: 'Detalhes dos alertas clínicos', exact: true })
    .click()
  await expect(
    page.getByText('Acesso ao prontuário indisponível'),
  ).toBeVisible()
  await expect(page.getByText('Mariana Fictícia')).toHaveCount(0)
  await expect(
    page.getByText('Dipirona fictícia', { exact: false }),
  ).toHaveCount(0)
})
test('FE-023: falha de renovar resumo mantém texto/editor e avisa estado desatualizado', async ({
  page,
}) => {
  const s = await setup(page)
  await open(page)
  s.headerFailure = true
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Texto em digitação preservado')
  await page
    .getByLabel('Termo do alerta (obrigatório)')
    .fill('Registro confirmado sem resumo atualizado')
  await page
    .getByRole('button', { name: 'Registrar alerta', exact: true })
    .click()
  await expect(
    page.getByText('Não foi possível atualizar o resumo dos alertas.', {
      exact: false,
    }),
  ).toBeVisible()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
    'Texto em digitação preservado',
  )
  await expect(page.getByLabel('Termo do alerta (obrigatório)')).toHaveValue(
    'Registro confirmado sem resumo atualizado',
  )
  s.headerFailure = false
  await page
    .getByRole('button', { name: 'Atualizar alertas', exact: true })
    .click()
  await expect(
    page.getByRole('region', { name: 'Identificação do paciente' }),
  ).toContainText('Registro confirmado sem resumo atualizado')
  expect(actions(s)).toHaveLength(1)
})
test('FE-023: texto/ícone/autoria em escala de cinza e teclado mobile', async ({
  page,
}) => {
  await setup(page)
  await page.setViewportSize({ width: 360, height: 900 })
  await page.addInitScript(() => localStorage.setItem('vp-theme', 'dark'))
  await open(page)
  await page.addStyleTag({ content: 'html { filter: grayscale(1); }' })
  await expect(
    page.getByText('Relatado — não confirmado', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Confirmar relato de Dipirona fictícia' })
    .focus()
  await expect(
    page.getByRole('button', { name: 'Confirmar relato de Dipirona fictícia' }),
  ).toBeFocused()
  await expect(
    page.getByRole('button', { name: 'Confirmar relato de Dipirona fictícia' }),
  ).toBeInViewport()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: '/tmp/vidaplena-fe023-360-grayscale.png',
    fullPage: false,
  })
  await page.evaluate(() => scrollTo(0, 0))
  await page.screenshot({
    path: '/tmp/vidaplena-fe023-header-grayscale.png',
    fullPage: false,
  })
})
