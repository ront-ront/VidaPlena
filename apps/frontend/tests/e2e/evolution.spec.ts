import { expect, type Page, test } from '@playwright/test'
import { id, row } from '../support/agenda-data'

const patientId = id(11),
  encounterId = id(200),
  evolutionId = id(201)
const stamp = '2030-05-12T12:10:00.000Z',
  hash = 'a'.repeat(64)
function draft() {
  return {
    evolutionId,
    encounterId,
    patientId,
    authorProfessionalId: id(21),
    status: 'draft' as const,
    draftVersion: 1,
    savedAt: stamp,
    complaint: 'Queixa persistida fictícia',
    history: '',
    physicalExam: '',
    diagnosticHypotheses: '',
    conduct: 'Conduta persistida fictícia',
    diagnosisCodes: [] as {
      code: string
      version: string
      description: string
      source: string
      demo: boolean
    }[],
  }
}
function finalized(value: Omit<ReturnType<typeof draft>, 'status'> = draft()) {
  return {
    ...value,
    status: 'finalized' as const,
    patient: {
      id: patientId,
      name: 'Mariana Fictícia',
      birthDate: '1990-06-15',
    },
    author: { id: id(21), name: 'Dra. Fictícia' },
    finalizedAt: stamp,
    contentHash: hash,
    integrityVersion: 1,
    attachments: [],
    addenda: [] as {
      addendumId: string
      originalEvolutionId: string
      authorProfessionalId: string
      author: { id: string; name: string }
      reason: string
      correctionText: string
      createdAt: string
      contentHash: string
    }[],
    legalSignatureStatus: 'not_provided',
  }
}
async function setup(page: Page) {
  const state = {
    value: draft() as ReturnType<typeof draft> | ReturnType<typeof finalized>,
    role: 'professional',
    userId: id(90),
    professionalId: id(21),
    current: true,
    recordDenied: false,
    lookupWrong: false,
    missing: false,
    sessionExpired: false,
    failure: '' as '' | 'network' | 'lost' | 'conflict' | 'invalid' | 'session',
    finalizeLost: false,
    hold: null as Promise<void> | null,
    calls: [] as {
      method: string
      path: string
      body: Record<string, unknown>
      nonce?: string
    }[],
    updates: 0,
  }
  const replays = new Map<string, unknown>()
  await page
    .context()
    .addCookies([
      { name: 'vp_csrf', value: 'test-only', url: 'http://127.0.0.1:3400' },
    ])
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname,
      method = req.method()
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-request-id,x-csrf-token,idempotency-key',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
    }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ headers, status, json: body })
    if (method === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    const body = req.postData()
      ? (req.postDataJSON() as Record<string, unknown>)
      : {}
    state.calls.push({
      method,
      path,
      body,
      nonce: req.headers()['idempotency-key'],
    })
    if (path === '/v1/auth/refresh')
      return state.sessionExpired
        ? json({ error: { code: 'UNAUTHENTICATED' } }, 401)
        : json({
            accessToken: 'test-only',
            expiresAt: new Date(Date.now() + 3600000).toISOString(),
          })
    if (path === '/v1/auth/login') {
      state.sessionExpired = false
      return json({
        status: 'authenticated',
        accessToken: 'test-only',
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      })
    }
    if (path === '/v1/me')
      return json({
        id: state.userId,
        patientId: null,
        roles: [state.role],
        permissions: [],
        profile: {
          fullName: 'Dra. Fictícia',
          email: 'prof@example.test',
          phone: null,
        },
        consentState: 'active',
      })
    if (path === '/v1/professionals/me/profile')
      return json({
        id: state.professionalId,
        displayName: 'Dra. Fictícia',
        modalities: ['onsite'],
      })
    if (path === '/v1/scheduling/context')
      return json({
        clinicTimeZone: 'America/Fortaleza',
        serverNow: stamp,
        localDate: '2030-05-12',
      })
    if (path === '/v1/clinical/evolution-policy')
      return json({ requiredFields: ['complaint', 'conduct'] })
    if (path === `/v1/clinical/records/${patientId}`)
      return state.recordDenied
        ? json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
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
            alerts: [],
            currentEncounter: state.current
              ? {
                  id: encounterId,
                  appointmentId: id(1),
                  status: 'in_progress',
                  startedAt: stamp,
                  endedAt: null,
                }
              : null,
            linkBasis: {
              id: id(101),
              kind: 'care_link',
              scope: 'during',
              expiresAt: new Date(Date.parse(stamp) + 3600000).toISOString(),
            },
          })
    if (path === `/v1/clinical/records/${patientId}/timeline`)
      return json({ items: [], nextCursor: null, restricted: false })
    if (path === '/v1/catalog/specialties')
      return json({ items: [], nextCursor: null })
    if (path === '/v1/agenda/day')
      return json({
        items: [row(1)],
        nextCursor: null,
        localDate: '2030-05-12',
        clinicTimeZone: 'America/Fortaleza',
        serverNow: stamp,
        totals: { all: 1, confirmed: 1, noShow: 0 },
      })
    if (path === '/v1/clinical/encounters' && method === 'POST') {
      state.current = true
      return json(
        {
          encounter: {
            id: encounterId,
            appointmentId: id(1),
            status: 'in_progress',
            startedAt: stamp,
            endedAt: null,
          },
        },
        201,
      )
    }
    if (
      path === `/v1/clinical/encounters/${encounterId}/evolutions/draft` &&
      method === 'GET'
    ) {
      if (state.value.status === 'finalized')
        return json(
          {
            error: {
              code: 'CONFLICT',
              draftConflict: {
                evolutionId,
                currentDraftVersion: state.value.draftVersion,
                savedAt: stamp,
                status: 'finalized',
              },
            },
          },
          409,
        )
      return json({
        evolution: state.missing
          ? null
          : {
              ...state.value,
              ...(state.lookupWrong ? { patientId: id(12) } : {}),
            },
      })
    }
    const receipt = () => ({
      evolutionId,
      draftVersion: state.value.draftVersion,
      savedAt: stamp,
      status: 'draft',
    })
    if (
      (path === `/v1/clinical/evolutions/${evolutionId}/draft` &&
        method === 'PATCH') ||
      (path === `/v1/clinical/encounters/${encounterId}/evolutions/draft` &&
        method === 'POST')
    ) {
      if (state.hold) await state.hold
      const nonce = req.headers()['idempotency-key']
      if (nonce && replays.has(nonce)) return json(replays.get(nonce))
      if (state.failure === 'session') {
        state.sessionExpired = true
        state.failure = ''
        return json({ error: { code: 'UNAUTHENTICATED' } }, 401)
      }
      if (state.failure === 'network') return route.abort('failed')
      if (state.failure === 'invalid')
        return json({ error: { code: 'VALIDATION_ERROR' } }, 400)
      if (state.failure === 'conflict') {
        state.failure = ''
        state.value = {
          ...draft(),
          draftVersion: 2,
          conduct: 'Conduta de outra aba',
        }
        return json(
          {
            error: {
              code: 'CONFLICT',
              draftConflict: {
                evolutionId,
                currentDraftVersion: 2,
                savedAt: stamp,
                status: 'draft',
              },
            },
          },
          409,
        )
      }
      if (
        method === 'PATCH' &&
        body.expectedDraftVersion !== state.value.draftVersion
      )
        return json({ error: { code: 'CONFLICT' } }, 409)
      const { expectedDraftVersion: _version, diagnosisCodes, ...texts } = body
      state.value = {
        ...state.value,
        ...texts,
        draftVersion: method === 'POST' ? 1 : state.value.draftVersion + 1,
        diagnosisCodes: diagnosisCodes
          ? (diagnosisCodes as { code: string; version: string }[]).map(
              (c) => ({
                ...c,
                description: 'Diagnóstico sintético de teste',
                source: 'Catálogo fictício',
                demo: true,
              }),
            )
          : state.value.diagnosisCodes,
      }
      state.missing = false
      state.updates++
      const saved = receipt()
      if (nonce) replays.set(nonce, saved)
      if (state.failure === 'lost') {
        state.failure = ''
        return route.abort('failed')
      }
      return json(saved, method === 'POST' ? 201 : 200)
    }
    if (path === `/v1/clinical/evolutions/${evolutionId}/finalize`) {
      if (body.expectedDraftVersion !== state.value.draftVersion)
        return json({ error: { code: 'CONFLICT' } }, 409)
      state.value = finalized(state.value)
      if (state.finalizeLost) {
        state.finalizeLost = false
        return route.abort('failed')
      }
      return json({
        evolutionId,
        status: 'finalized',
        finalizedAt: stamp,
        contentHash: hash,
        integrityVersion: 1,
        legalSignatureStatus: 'not_provided',
      })
    }
    if (path === `/v1/clinical/evolutions/${evolutionId}` && method === 'GET')
      return json(state.value)
    if (path === `/v1/clinical/evolutions/${evolutionId}/addenda`) {
      if (state.value.status !== 'finalized')
        return json({ error: { code: 'CONFLICT' } }, 409)
      const result = {
        addendumId: id(300 + state.value.addenda.length),
        originalEvolutionId: evolutionId,
        authorProfessionalId: id(21),
        author: { id: id(21), name: 'Dra. Fictícia' },
        reason: String(body.reason),
        correctionText: String(body.correctionText),
        createdAt: stamp,
        contentHash: 'b'.repeat(64),
      }
      state.value.addenda.push(result)
      return json(result, 201)
    }
    if (path === '/v1/clinical/evolutions/mine')
      return json({
        items: [
          {
            evolutionId,
            encounterId,
            patientId,
            finalizedAt: stamp,
            summary: 'Evolução de autoria própria',
          },
        ],
        nextCursor: null,
      })
    if (path === '/v1/terminologies/cid10')
      return json({
        items: [
          {
            code: 'DEV-CID-001',
            description: 'Diagnóstico sintético de teste',
            version: 'dev-1',
            source: 'Catálogo fictício',
            demo: true,
          },
        ],
        nextCursor: null,
        catalogVersion: 'dev-1',
        demo: true,
      })
    return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
  })
  return state
}
async function openEditor(page: Page) {
  await page.goto(`/prontuarios/${patientId}?appointmentId=${id(1)}`)
  await expect(page.getByLabel('Queixa', { exact: false })).toBeVisible()
}
const patches = (s: Awaited<ReturnType<typeof setup>>) =>
  s.calls.filter((c) => c.method === 'PATCH')
test('FE-022: autosave não adia prazo com digitação contínua; Salvo só após recibo, edição durante request é preservada', async ({
  page,
}) => {
  const s = await setup(page)
  await page.clock.install()
  await openEditor(page)
  let release = () => {}
  s.hold = new Promise<void>((resolve) => {
    release = resolve
  })
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Texto aos zero segundos')
  await page.clock.fastForward(10000)
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Texto aos dez segundos')
  await page.clock.fastForward(10000)
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Texto aos vinte segundos')
  await page.clock.fastForward(10000)
  await expect.poll(() => patches(s).length).toBe(1)
  await expect(page.getByText('Salvando…', { exact: true })).toBeVisible()
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Texto editado enquanto salvava')
  s.hold = null
  release()
  await expect(page.getByText('Rascunho', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
    'Texto editado enquanto salvava',
  )
  await page
    .getByRole('button', { name: 'Salvar rascunho', exact: true })
    .click()
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible()
  expect(s.value.complaint).toBe('Texto editado enquanto salvava')
  expect(patches(s).map((c) => c.body.expectedDraftVersion)).toEqual([1, 2])
})
test('FE-022: resposta perdida usa mesmo nonce e payload no retry sem avançar duas versões', async ({
  page,
}) => {
  const s = await setup(page)
  await openEditor(page)
  s.failure = 'lost'
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Texto preservado após queda')
  await page
    .getByRole('button', { name: 'Salvar rascunho', exact: true })
    .click()
  await expect(page.getByText('Erro ao salvar', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
    'Texto preservado após queda',
  )
  await page
    .getByRole('button', { name: 'Salvar rascunho', exact: true })
    .click()
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible()
  expect(s.updates).toBe(1)
  expect(patches(s)[0].nonce).toBe(patches(s)[1].nonce)
  expect(patches(s)[0].body).toEqual(patches(s)[1].body)
})
test('FE-022: conflito compara servidor e local, exige escolha explícita e salva contra versão revisada', async ({
  page,
}) => {
  const s = await setup(page)
  await page.clock.install()
  await openEditor(page)
  s.failure = 'conflict'
  await page.getByLabel('Conduta', { exact: false }).fill('Minha conduta local')
  await page
    .getByRole('button', { name: 'Salvar rascunho', exact: true })
    .click()
  await expect(
    page.getByRole('region', { name: 'Comparação do rascunho' }),
  ).toContainText('Conduta de outra aba')
  await expect(page.getByLabel('Conduta', { exact: false })).toHaveValue(
    'Minha conduta local',
  )
  await page
    .getByRole('button', { name: 'Manter texto local para revisão' })
    .click()
  await page.clock.fastForward(30000)
  expect(patches(s)).toHaveLength(1)
  await page
    .getByRole('button', { name: 'Salvar rascunho', exact: true })
    .click()
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible()
  expect(patches(s)[1].body.expectedDraftVersion).toBe(2)
  expect(s.value.conduct).toBe('Minha conduta local')
})
test('FE-022: finalização valida política, confirma ato e mantém original/adendo juntos sem edição', async ({
  page,
}) => {
  const s = await setup(page)
  await openEditor(page)
  await page.getByLabel('Conduta', { exact: false }).fill('')
  await page
    .getByRole('button', { name: 'Finalizar evolução', exact: true })
    .click()
  await expect(
    page.getByText('Preencha os campos obrigatórios: Conduta.'),
  ).toBeVisible()
  await page
    .getByLabel('Conduta', { exact: false })
    .fill('Conduta definitiva fictícia')
  await page
    .getByRole('button', { name: 'Finalizar evolução', exact: true })
    .click()
  await page.getByRole('button', { name: 'Continuar editando' }).click()
  expect(s.calls.filter((c) => c.path.endsWith('/finalize'))).toHaveLength(0)
  await page
    .getByRole('button', { name: 'Finalizar evolução', exact: true })
    .click()
  await page.getByRole('button', { name: 'Confirmar finalização' }).click()
  await expect(
    page.getByRole('heading', { name: 'Evolução finalizada', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Original imutável', { exact: true }),
  ).toBeVisible()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveCount(0)
  await expect(
    page.getByText('Conduta definitiva fictícia', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Corrigir por adendo' }).click()
  await page.getByRole('button', { name: 'Revisar adendo' }).click()
  await expect(
    page.getByText('Informe a justificativa e o texto da correção.'),
  ).toBeVisible()
  await page
    .getByLabel('Justificativa (obrigatória)')
    .fill('Correção de transcrição fictícia')
  await page
    .getByLabel('Texto da retificação (obrigatório)')
    .fill('Complemento sem substituir o original')
  await page.getByRole('button', { name: 'Revisar adendo' }).click()
  await page
    .getByRole('button', { name: 'Confirmar adendo', exact: true })
    .click()
  await expect(
    page.getByRole('region', { name: 'Adendos vinculados' }),
  ).toContainText('Complemento sem substituir o original')
  await expect(page.getByText(`Hash SHA-256: ${hash}`)).toBeVisible()
  expect(s.value.status).toBe('finalized')
})
test('FE-022: finalização com resposta perdida é reconciliada sem repetir POST', async ({
  page,
}) => {
  const s = await setup(page)
  await openEditor(page)
  s.finalizeLost = true
  await page
    .getByRole('button', { name: 'Finalizar evolução', exact: true })
    .click()
  await page.getByRole('button', { name: 'Confirmar finalização' }).click()
  await expect(
    page.getByRole('heading', { name: 'Evolução finalizada', exact: true }),
  ).toBeVisible()
  expect(s.calls.filter((c) => c.path.endsWith('/finalize'))).toHaveLength(1)
})
test('FE-022: navegação avisa antes de sair e retorno recupera buffer para comparação, sem storage clínico', async ({
  page,
}) => {
  await setup(page)
  await openEditor(page)
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Conteúdo local sensível de recuperação')
  page.once('dialog', (dialog) => dialog.dismiss())
  await page
    .getByRole('link', { name: 'Agenda clínica', exact: true })
    .last()
    .click()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
    'Conteúdo local sensível de recuperação',
  )
  page.once('dialog', (dialog) => dialog.accept())
  await page
    .getByRole('link', { name: 'Agenda clínica', exact: true })
    .last()
    .click()
  await expect(page).toHaveURL(/\/clinico\/agenda$/)
  await page
    .getByRole('link', { name: 'Abrir prontuário de Paciente Fictício 1' })
    .click()
  await expect(
    page.getByRole('region', { name: 'Comparação do rascunho' }),
  ).toBeVisible()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
    'Conteúdo local sensível de recuperação',
  )
  const storage = await page.evaluate(() =>
    JSON.stringify({
      local: { ...localStorage },
      session: { ...sessionStorage },
    }),
  )
  expect(storage).not.toContain('Conteúdo local sensível')
  expect(storage).not.toContain('Queixa persistida')
})
test('FE-022: sessão expirada avisa no login e mesma conta recupera texto não sincronizado', async ({
  page,
}) => {
  const s = await setup(page)
  await openEditor(page)
  s.failure = 'session'
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Texto antes da expiração fictícia')
  await page
    .getByRole('button', { name: 'Salvar rascunho', exact: true })
    .click()
  await expect(page).toHaveURL(/\/login\?next=/)
  await expect(
    page.getByText('Sua sessão terminou e há texto clínico', { exact: false }),
  ).toBeVisible()
  await page.getByLabel('E-mail ou CPF').fill('prof@example.test')
  await page.getByLabel('Senha', { exact: true }).fill('senha-ficticia-teste')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(
    page.getByRole('region', { name: 'Comparação do rascunho' }),
  ).toBeVisible()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
    'Texto antes da expiração fictícia',
  )
})
test('FE-022: CID demonstrativo é explícito, payload não forja snapshot e erro mantém seleção', async ({
  page,
}) => {
  const s = await setup(page)
  await openEditor(page)
  await page.getByLabel('Buscar código ou descrição').fill('DEV-CID')
  await page.getByRole('button', { name: 'Buscar CID-10', exact: true }).click()
  await expect(
    page.getByText('Catálogo demonstrativo para testes', { exact: false }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Associar DEV-CID-001' }).click()
  s.failure = 'invalid'
  await page
    .getByRole('button', { name: 'Salvar rascunho', exact: true })
    .click()
  await expect(page.getByText('Erro ao salvar', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Diagnósticos associados' }),
  ).toContainText('DEV-CID-001')
  expect(patches(s)[0].body.diagnosisCodes).toEqual([
    { code: 'DEV-CID-001', version: 'dev-1' },
  ])
  s.failure = ''
  await page.getByRole('button', { name: 'Remover DEV-CID-001' }).click()
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Texto corrigido após erro definitivo')
  await page
    .getByRole('button', { name: 'Salvar rascunho', exact: true })
    .click()
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible()
  expect(patches(s)[1].nonce).not.toBe(patches(s)[0].nonce)
  expect(s.value.complaint).toBe('Texto corrigido após erro definitivo')
})
test('FE-022: início explícito resolve dica de URL na agenda do paciente e não inicia por GET', async ({
  page,
}) => {
  const s = await setup(page)
  s.current = false
  s.missing = true
  await page.goto(`/prontuarios/${patientId}?appointmentId=${id(999)}`)
  await expect(
    page.getByRole('button', { name: 'Iniciar atendimento e evolução' }),
  ).toBeVisible()
  expect(
    s.calls.filter(
      (c) => c.method === 'POST' && c.path === '/v1/clinical/encounters',
    ),
  ).toHaveLength(0)
  await page
    .getByRole('button', { name: 'Iniciar atendimento e evolução' })
    .click()
  await page.getByRole('button', { name: 'Confirmar início' }).click()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue('')
  expect(
    s.calls.find(
      (c) => c.method === 'POST' && c.path === '/v1/clinical/encounters',
    )?.body,
  ).toEqual({ appointmentId: id(1) })
})
test('FE-022: autoria própria continua acessível após vínculo expirar sem abrir prontuário completo', async ({
  page,
}) => {
  const s = await setup(page)
  s.value = finalized()
  s.recordDenied = true
  await page.goto(`/prontuarios/${patientId}`)
  await page
    .getByRole('link', { name: 'Consultar evoluções de minha autoria' })
    .click()
  await page.getByRole('link', { name: 'Abrir original e adendos' }).click()
  await expect(
    page.getByRole('heading', { name: 'Evolução finalizada', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Corrigir por adendo' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Mariana Fictícia', exact: true }),
  ).toHaveCount(0)
})
test('FE-022: leitor autorizado de outro autor não recebe ação de adendo', async ({
  page,
}) => {
  const s = await setup(page)
  s.value = finalized()
  s.professionalId = id(22)
  await page.goto(`/clinico/evolucoes/${evolutionId}`)
  await expect(
    page.getByRole('heading', { name: 'Evolução finalizada', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Corrigir por adendo' }),
  ).toHaveCount(0)
})
test('FE-022: resposta de outro paciente não revela texto nem habilita edição', async ({
  page,
}) => {
  const s = await setup(page)
  s.lookupWrong = true
  await page.goto(`/prontuarios/${patientId}`)
  await expect(
    page.getByText('Não foi possível recuperar o rascunho', { exact: true }),
  ).toBeVisible()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveCount(0)
  await expect(page.getByText('Queixa persistida fictícia')).toHaveCount(0)
})
test('FE-022: formulário amplo, teclado e tablet/mobile escuros sem overflow', async ({
  page,
}) => {
  await setup(page)
  await page.addInitScript(() => localStorage.setItem('vp-theme', 'dark'))
  for (const width of [820, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await openEditor(page)
    await page.getByLabel('Conduta', { exact: false }).focus()
    await expect(page.getByLabel('Conduta', { exact: false })).toBeFocused()
    expect(
      await page
        .getByLabel('Conduta', { exact: false })
        .evaluate((e) => e.getBoundingClientRect().height),
    ).toBeGreaterThanOrEqual(160)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
    await page.evaluate(() => scrollTo(0, 0))
    await page.screenshot({
      path: `/tmp/vidaplena-fe022-${width}-dark.png`,
      fullPage: true,
    })
  }
})

test('FE-022: primeiro rascunho é criado após edição e recuperado do servidor ao recarregar', async ({
  page,
}) => {
  const s = await setup(page)
  s.missing = true
  await page.clock.install()
  await openEditor(page)
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Primeiro texto salvo fictício')
  await page.clock.fastForward(30000)
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible()
  expect(
    s.calls.filter(
      (c) => c.method === 'POST' && c.path.endsWith('/evolutions/draft'),
    ),
  ).toHaveLength(1)
  await page.reload()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
    'Primeiro texto salvo fictício',
  )
  expect(s.updates).toBe(1)
})

test('FE-022: autenticar outra pessoa elimina buffer da conta anterior', async ({
  page,
}) => {
  const s = await setup(page)
  await openEditor(page)
  s.failure = 'session'
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('SEGREDO DA CONTA ANTERIOR')
  await page
    .getByRole('button', { name: 'Salvar rascunho', exact: true })
    .click()
  await expect(page).toHaveURL(/\/login\?next=/)
  s.userId = id(91)
  s.professionalId = id(22)
  s.value = {
    ...draft(),
    authorProfessionalId: id(22),
    complaint: 'Rascunho da nova conta',
  }
  await page.getByLabel('E-mail ou CPF').fill('outro@example.test')
  await page.getByLabel('Senha', { exact: true }).fill('senha-ficticia-teste')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
    'Rascunho da nova conta',
  )
  await expect(page.getByText('SEGREDO DA CONTA ANTERIOR')).toHaveCount(0)
  await expect(
    page.getByRole('region', { name: 'Comparação do rascunho' }),
  ).toHaveCount(0)
})

test('FE-022: adendo não enviado avisa ao sair e é recuperado somente depois de reler original autorizado', async ({
  page,
}) => {
  const s = await setup(page)
  s.value = finalized()
  await page.goto(`/clinico/evolucoes/${evolutionId}`)
  await page.getByRole('button', { name: 'Corrigir por adendo' }).click()
  await page
    .getByLabel('Texto da retificação (obrigatório)')
    .fill('Adendo local ainda não enviado')
  page.once('dialog', (dialog) => dialog.dismiss())
  await page
    .getByRole('link', { name: 'Voltar à agenda clínica', exact: true })
    .click()
  await expect(
    page.getByLabel('Texto da retificação (obrigatório)'),
  ).toHaveValue('Adendo local ainda não enviado')
  page.once('dialog', (dialog) => dialog.accept())
  await page
    .getByRole('link', { name: 'Voltar à agenda clínica', exact: true })
    .click()
  await page
    .getByRole('link', {
      name: 'Evoluções de minha autoria de Paciente Fictício 1',
    })
    .click()
  await page.getByRole('link', { name: 'Abrir original e adendos' }).click()
  await expect(
    page.getByLabel('Texto da retificação (obrigatório)'),
  ).toHaveValue('Adendo local ainda não enviado')
  expect(
    s.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/addenda')),
  ).toHaveLength(0)
})
