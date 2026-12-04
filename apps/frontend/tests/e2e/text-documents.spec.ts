import { expect, type Page, test } from '@playwright/test'
import {
  type TextDocumentCode,
  textDocumentCodes,
  textDocumentLabels,
} from '../../src/services/text-documents'
import { id } from '../support/agenda-data'
import {
  fixtureText,
  issuedText,
  setupTextDocumentsApi,
  textEncounterId,
  textPatientId,
} from '../support/text-documents-api'

const url = (code: TextDocumentCode = 'certificate', documentId?: string) =>
  `/prontuarios/${textPatientId}/documentos?typeCode=${code}${documentId ? `&documentId=${documentId}` : ''}`
async function open(
  page: Page,
  code: TextDocumentCode = 'certificate',
  documentId?: string,
) {
  await page.goto(url(code, documentId))
  await expect(
    page.getByRole('heading', { name: 'Documentos clínicos', exact: true }),
  ).toBeVisible()
}
async function selectEncounter(page: Page) {
  await page
    .getByLabel('Atendimento do documento', { exact: true })
    .selectOption(textEncounterId)
  await expect(
    page.getByLabel('Conteúdo do documento', { exact: true }),
  ).toBeVisible()
}
async function issue(page: Page) {
  await page
    .getByRole('button', { name: 'Revisar e emitir documento', exact: true })
    .click()
  await page
    .getByRole('dialog', {
      name: 'Confirmar emissão do documento?',
      exact: true,
    })
    .getByRole('button', { name: 'Confirmar emissão', exact: true })
    .click()
}
for (const code of textDocumentCodes)
  test(`FE-026: ${code} seleciona encontro explicitamente, modelo vazio, catálogo/preview/dev e emissão`, async ({
    page,
  }) => {
    const state = await setupTextDocumentsApi(page)
    await open(page, code)
    expect(state.calls.some((c) => c.path.endsWith('/document-context'))).toBe(
      false,
    )
    expect(
      state.calls.some(
        (c) => c.method === 'POST' && c.path.endsWith('/documents/drafts'),
      ),
    ).toBe(false)
    await selectEncounter(page)
    await expect(
      page.getByLabel('Conteúdo do documento', { exact: true }),
    ).toHaveValue('')
    const editor = page.getByRole('region', {
      name: 'Editor do documento clínico',
      exact: true,
    })
    await expect(editor).toContainText(textDocumentLabels[code])
    await expect(editor).toContainText(
      code === 'declaration' ? 'assinatura simples' : 'assinatura qualificada',
    )
    await page
      .getByLabel('Conteúdo do documento', { exact: true })
      .fill('  Texto clínico fictício preservado.\nSegunda linha.  ')
    await page
      .getByRole('button', { name: 'Prévia do conteúdo', exact: true })
      .click()
    const preview = page.getByRole('dialog', {
      name: 'Prévia do conteúdo do documento',
      exact: true,
    })
    await expect(preview).toContainText('sem validade jurídica')
    await expect(preview).toContainText('Mariana Fictícia')
    await preview
      .getByRole('button', { name: 'Fechar prévia do conteúdo', exact: true })
      .click()
    await page
      .getByRole('button', {
        name: 'Salvar rascunho do documento',
        exact: true,
      })
      .click()
    await expect(page).toHaveURL(/documentId=/)
    await expect(
      page.getByText('Rascunho salvo', { exact: true }),
    ).toBeVisible()
    expect(state.docs.get(id(201))?.payload.body).toBe(
      '  Texto clínico fictício preservado.\nSegunda linha.  ',
    )
    await issue(page)
    await expect(
      page.getByText('Documento arquivado e imutável', { exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('list', { name: 'Documentos registrados', exact: true }),
    ).toContainText('Sem validade jurídica')
    await expect(
      page.getByLabel('Conteúdo do documento', { exact: true }),
    ).toHaveCount(0)
  })
test('FE-026: rascunho vazio pode ser salvo e retomado, mas não emitido', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page)
  await open(page)
  await selectEncounter(page)
  await page
    .getByRole('button', { name: 'Salvar rascunho do documento', exact: true })
    .click()
  await expect(page).toHaveURL(/documentId=/)
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('button', {
      name: 'Revisar e emitir documento',
      exact: true,
    }),
  ).toBeDisabled()
  expect(state.docs.get(id(201))?.payload.body).toBe('')
  await page.reload()
  await expect(
    page.getByLabel('Conteúdo do documento', { exact: true }),
  ).toHaveValue('')
  expect(state.calls.filter((c) => c.path.endsWith('/issue'))).toHaveLength(0)
})
test('FE-026: período valida ordem e serializa no fuso da clínica sem perder o texto', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page)
  await open(page)
  await selectEncounter(page)
  await page
    .getByLabel('Conteúdo do documento', { exact: true })
    .fill('Texto fictício com período')
  await page.getByLabel('Incluir período (opcional)').check()
  await page
    .getByLabel('Início do período', { exact: true })
    .fill('2030-05-12T09:00')
  await page
    .getByLabel('Fim do período', { exact: true })
    .fill('2030-05-12T08:00')
  await page
    .getByRole('button', { name: 'Salvar rascunho do documento', exact: true })
    .click()
  await expect(
    page.getByText('Informe início e fim válidos', { exact: false }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Conteúdo do documento', { exact: true }),
  ).toHaveValue('Texto fictício com período')
  expect(state.docs.size).toBe(0)
  await page
    .getByLabel('Fim do período', { exact: true })
    .fill('2030-05-12T10:00')
  await page
    .getByRole('button', { name: 'Salvar rascunho do documento', exact: true })
    .click()
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  const period = state.docs.get(id(201))?.payload.period
  expect(Date.parse(period?.startsAt ?? '')).toBe(
    Date.parse('2030-05-12T12:00:00Z'),
  )
  expect(Date.parse(period?.endsAt ?? '')).toBe(
    Date.parse('2030-05-12T13:00:00Z'),
  )
})
test('FE-026: atendimento concluído admite emissão com contexto pós-consulta', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page, fixtureText('declaration'))
  state.completed = true
  state.base.scope = 'post'
  state.base.current = false
  await open(page, 'declaration', id(201))
  await expect(
    page.getByRole('region', {
      name: 'Editor do documento clínico',
      exact: true,
    }),
  ).toContainText('Concluído')
  await issue(page)
  await expect(
    page.getByText('Documento arquivado e imutável', { exact: true }),
  ).toBeVisible()
  expect(
    state.calls.some(
      (c) => c.method === 'POST' && c.path === '/v1/clinical/encounters',
    ),
  ).toBe(false)
})
test('FE-026: provider503 mantém draft; resposta de emissão perdida é reconciliada sem repetir POST', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page, fixtureText())
  state.providerMissing = true
  await open(page, 'certificate', id(201))
  await issue(page)
  await expect(
    page.getByText('Emissão indisponível neste ambiente.', { exact: false }),
  ).toBeVisible()
  expect(state.docs.get(id(201))?.status).toBe('draft')
  await expect(
    page.getByLabel('Conteúdo do documento', { exact: true }),
  ).toHaveValue('Conteúdo clínico fictício do documento.')
  state.providerMissing = false
  state.issueLost = true
  await issue(page)
  await expect(
    page.getByText('Documento arquivado e imutável', { exact: true }),
  ).toBeVisible()
  expect(state.calls.filter((c) => c.path.endsWith('/issue'))).toHaveLength(2)
})
test('FE-026: conflito conserva texto, compara versão do servidor e exige escolha explícita', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page, fixtureText())
  state.patchConflict = true
  await open(page, 'certificate', id(201))
  await page
    .getByLabel('Conteúdo do documento', { exact: true })
    .fill('Texto local para preservar')
  await page
    .getByRole('button', { name: 'Salvar rascunho do documento', exact: true })
    .click()
  await expect(
    page.getByRole('region', { name: 'Comparação do documento', exact: true }),
  ).toContainText('Conteúdo salvo por outra aba.')
  await expect(
    page.getByLabel('Conteúdo do documento', { exact: true }),
  ).toHaveValue('Texto local para preservar')
  await page
    .getByRole('button', {
      name: 'Manter formulário local para revisão',
      exact: true,
    })
    .click()
  await page
    .getByRole('button', { name: 'Salvar rascunho do documento', exact: true })
    .click()
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  expect(
    state.calls
      .filter((c) => c.method === 'PATCH')
      .map((c) => c.body.expectedVersion),
  ).toEqual([1, 2])
})
test('FE-026: PDF autenticado com selo e anulação exigem motivo sem apagar conteúdo/código', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page, issuedText())
  await open(page, 'certificate', id(201))
  const original = structuredClone(state.docs.get(id(201)))
  await page
    .getByRole('button', { name: 'Visualizar PDF', exact: true })
    .click()
  await expect(
    page.getByRole('dialog', { name: 'Prévia do PDF arquivado', exact: true }),
  ).toContainText('Sem validade jurídica')
  await expect(
    page.getByTitle('PDF do documento clínico arquivado'),
  ).toHaveAttribute('src', /^blob:/)
  await page.getByRole('button', { name: 'Fechar prévia', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PDF', exact: true }).click()
  expect((await download).suggestedFilename()).toBe(
    'certificate-sem-validade-juridica.pdf',
  )
  await page
    .getByRole('button', { name: 'Anular atestado', exact: true })
    .click()
  const dialog = page.getByRole('dialog', {
    name: 'Anular atestado?',
    exact: true,
  })
  await dialog
    .getByRole('button', { name: 'Confirmar anulação', exact: true })
    .click()
  await expect(dialog).toContainText('Informe a justificativa da anulação.')
  await dialog
    .getByLabel('Justificativa da anulação (obrigatória)')
    .fill('Correção fictícia justificada')
  await dialog
    .getByRole('button', { name: 'Confirmar anulação', exact: true })
    .click()
  await expect(
    page.getByText('Documento anulado', { exact: true }),
  ).toBeVisible()
  expect(state.docs.get(id(201))?.verificationCode).toBe(
    original?.verificationCode,
  )
  expect(state.docs.get(id(201))?.payload).toEqual(original?.payload)
  expect(
    state.calls
      .filter((c) => c.path.startsWith('/v1/file-download/'))
      .every((c) => c.authorization === 'Bearer test-only'),
  ).toBe(true)
})
test('FE-026: cópia cria nova emissão e substituição explícita preserva original', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page, issuedText())
  await open(page, 'certificate', id(201))
  const original = structuredClone(state.docs.get(id(201)))
  await page
    .getByLabel('Atendimento para o novo rascunho')
    .selectOption(textEncounterId)
  await page
    .getByRole('button', {
      name: 'Criar cópia como novo rascunho',
      exact: true,
    })
    .click()
  await expect(page).toHaveURL(
    /documentId=60000000-0000-4000-8000-000000000202/,
  )
  await page
    .getByLabel('Conteúdo do documento', { exact: true })
    .fill('Nova emissão com correção fictícia')
  await page
    .getByRole('button', { name: 'Salvar rascunho do documento', exact: true })
    .click()
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  expect(state.docs.get(id(201))).toEqual(original)
  await issue(page)
  await page
    .getByRole('button', {
      name: 'Conferir original para correção',
      exact: true,
    })
    .click()
  await page
    .getByLabel('Justificativa da correção (obrigatória)')
    .fill('Correção com nova emissão revisada')
  await page
    .getByRole('button', {
      name: 'Confirmar correção do original',
      exact: true,
    })
    .click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    page.getByRole('main').getByRole('alert').filter({
      hasText: 'Original anulado com a nova emissão vinculada',
    }),
  ).toBeVisible()
  expect(state.docs.get(id(201))?.voidEvent?.replacementDocumentId).toBe(
    id(202),
  )
  expect(state.docs.get(id(201))?.payload).toEqual(original?.payload)
})
test('FE-026: mudança do catálogo exige salvar para adotar novo nível e modelo ausente preserva rascunho', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page, fixtureText('declaration'))
  state.typeVersion = 2
  state.declarationQualified = true
  await open(page, 'declaration', id(201))
  await expect(
    page.getByText('A versão do catálogo difere do rascunho.', {
      exact: false,
    }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', {
      name: 'Revisar e emitir documento',
      exact: true,
    }),
  ).toBeDisabled()
  await page
    .getByRole('button', { name: 'Salvar rascunho do documento', exact: true })
    .click()
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  expect(state.docs.get(id(201))?.requiredSignatureLevel).toBe('qualified')
  state.modelMissing = true
  await page
    .getByRole('button', {
      name: 'Atualizar modelos e documentos',
      exact: true,
    })
    .click()
  await expect(
    page.getByText('Modelo indisponível neste ambiente', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('region', {
      name: 'Conteúdo arquivado do documento',
      exact: true,
    }),
  ).toContainText('Conteúdo clínico fictício do documento.')
})
test('FE-026: pré-consulta não consulta documentos e urgência apenas lê emitidos', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page, issuedText())
  state.base.scope = 'pre'
  await page.goto(url('certificate', id(201)))
  await expect(
    page.getByText('Documentos restritos na pré-consulta', { exact: true }),
  ).toBeVisible()
  expect(
    state.calls.some((c) =>
      /document-types|document-encounters|document-context|\/documents/.test(
        c.path,
      ),
    ),
  ).toBe(false)
  state.base.scope = 'emergency'
  state.base.current = false
  await page.reload()
  await expect(
    page.getByText('Documento arquivado e imutável', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Anular atestado', exact: true }),
  ).toHaveCount(0)
  expect(state.calls.some((c) => c.path.endsWith('/document-context'))).toBe(
    false,
  )
})
test('FE-026: URL sem vínculo e contexto de outro paciente não revelam conteúdo', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page)
  state.headerDenied = true
  await page.goto(url())
  await expect(
    page.getByText('Acesso ao prontuário indisponível', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText('Mariana Fictícia', { exact: true })).toHaveCount(
    0,
  )
  state.headerDenied = false
  state.wrongContext = true
  await page.reload()
  await page
    .getByLabel('Atendimento do documento', { exact: true })
    .selectOption(textEncounterId)
  await expect(
    page.getByText('Não foi possível abrir o prontuário', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Conteúdo do documento', { exact: true }),
  ).toHaveCount(0)
})
test('FE-026: texto não salvo retorna da navegação após autorização e sem persistência local', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page, fixtureText())
  await open(page, 'certificate', id(201))
  await page
    .getByLabel('Conteúdo do documento', { exact: true })
    .fill('Texto não sincronizado desta aba')
  page.once('dialog', (dialog) => dialog.accept())
  const navigation = page.getByRole('navigation', {
    name: 'Áreas do prontuário',
  })
  await navigation
    .getByRole('link', { name: 'Histórico e evolução', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Histórico clínico', exact: true }),
  ).toBeVisible()
  await page.goBack()
  await expect(
    page.getByLabel('Conteúdo do documento', { exact: true }),
  ).toHaveValue('Texto não sincronizado desta aba')
  await expect(
    page.getByRole('region', { name: 'Comparação do documento', exact: true }),
  ).toBeVisible()
  expect(
    state.calls.filter((c) => c.path.endsWith('/document-context')).length,
  ).toBeGreaterThan(1)
  expect(
    await page.evaluate(
      () =>
        Object.values(localStorage).join('') +
        Object.values(sessionStorage).join(''),
    ),
  ).not.toContain('Texto não sincronizado desta aba')
})
test('FE-026: paginação oferece atendimento próprio anterior sem criar rascunho na seleção', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page)
  state.moreEncounters = true
  await open(page)
  await page
    .getByRole('button', {
      name: 'Carregar atendimentos anteriores',
      exact: true,
    })
    .click()
  await expect(
    page
      .getByLabel('Atendimento do documento', { exact: true })
      .getByRole('option'),
  ).toHaveCount(3)
  await page
    .getByLabel('Atendimento do documento', { exact: true })
    .selectOption(id(202))
  await expect(
    page.getByLabel('Conteúdo do documento', { exact: true }),
  ).toHaveValue('')
  expect(
    state.calls.some((c) => c.query.includes(`cursor=${textEncounterId}`)),
  ).toBe(true)
  expect(
    state.calls.some(
      (c) => c.path === `/v1/clinical/encounters/${id(202)}/document-context`,
    ),
  ).toBe(true)
  expect(state.docs.size).toBe(0)
})
test('FE-026: texto em memória não reaparece quando o vínculo é negado no retorno', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page, fixtureText())
  await open(page, 'certificate', id(201))
  await page
    .getByLabel('Conteúdo do documento', { exact: true })
    .fill('Texto privado ainda não salvo')
  page.once('dialog', (dialog) => dialog.accept())
  await page
    .getByRole('navigation', { name: 'Áreas do prontuário' })
    .getByRole('link', { name: 'Histórico e evolução', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Histórico clínico', exact: true }),
  ).toBeVisible()
  state.headerDenied = true
  await page.goBack()
  await expect(
    page.getByText('Acesso ao prontuário indisponível', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Conteúdo do documento', { exact: true }),
  ).toHaveCount(0)
})
test('FE-026: correção com substituto independe do modelo atual e preserva o original', async ({
  page,
}) => {
  const original = await issuedText()
  const replacement = await issuedText({
    ...fixtureText('certificate', 202),
    copiedFromDocumentId: original.documentId,
  })
  const state = await setupTextDocumentsApi(page, replacement)
  state.docs.set(original.documentId, original)
  state.modelMissing = true
  await open(page, 'certificate', replacement.documentId)
  await expect(
    page.getByText('Modelo indisponível neste ambiente', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', {
      name: 'Conferir original para correção',
      exact: true,
    })
    .click()
  await page
    .getByLabel('Justificativa da correção (obrigatória)')
    .fill('Correção independente do novo modelo')
  await page
    .getByRole('button', {
      name: 'Confirmar correção do original',
      exact: true,
    })
    .click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    page.getByRole('main').getByRole('alert').filter({
      hasText: 'Original anulado com a nova emissão vinculada',
    }),
  ).toBeVisible()
  expect(
    state.docs.get(original.documentId)?.voidEvent?.replacementDocumentId,
  ).toBe(replacement.documentId)
  expect(state.docs.get(original.documentId)?.payload).toEqual(original.payload)
  expect(state.docs.get(original.documentId)?.verificationCode).toBe(
    original.verificationCode,
  )
})
test('FE-026: anulação de original antigo confere páginas restantes quando o modelo atual falha', async ({
  page,
}) => {
  const original = await issuedText()
  original.encounterId = id(202)
  const state = await setupTextDocumentsApi(page, original)
  state.moreEncounters = true
  state.modelMissing = true
  await open(page, 'certificate', id(201))
  await page
    .getByRole('button', { name: 'Anular atestado', exact: true })
    .click()
  expect(
    state.calls.some(
      (c) =>
        c.path.endsWith('/document-encounters') && c.query.includes('cursor='),
    ),
  ).toBe(true)
  await page
    .getByLabel('Justificativa da anulação (obrigatória)')
    .fill('Anulação do original de atendimento anterior')
  await page
    .getByRole('button', { name: 'Confirmar anulação', exact: true })
    .click()
  await expect(
    page.getByText('Documento anulado', { exact: true }),
  ).toBeVisible()
  expect(state.docs.get(id(201))?.verificationCode).toBe(
    original.verificationCode,
  )
})
test('FE-026: cópia em outro atendimento carrega o contexto de destino antes de editar', async ({
  page,
}) => {
  const state = await setupTextDocumentsApi(page, issuedText())
  state.moreEncounters = true
  await open(page, 'certificate', id(201))
  await page
    .getByRole('button', {
      name: 'Carregar atendimentos anteriores',
      exact: true,
    })
    .click()
  await page
    .getByLabel('Atendimento para o novo rascunho')
    .selectOption(id(202))
  await page
    .getByRole('button', {
      name: 'Criar cópia como novo rascunho',
      exact: true,
    })
    .click()
  await expect(page).toHaveURL(
    /documentId=60000000-0000-4000-8000-000000000202/,
  )
  const editor = page.getByRole('region', {
    name: 'Editor do documento clínico',
    exact: true,
  })
  await expect(editor).toContainText('11/05/2030')
  expect(state.docs.get(id(202))?.encounterId).toBe(id(202))
  await page
    .getByLabel('Conteúdo do documento', { exact: true })
    .fill('Conteúdo do atendimento de destino')
  await page
    .getByRole('button', { name: 'Salvar rascunho do documento', exact: true })
    .click()
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  expect(state.docs.get(id(201))?.payload.body).toBe(
    'Conteúdo clínico fictício do documento.',
  )
})
test('FE-026: tablet/mobile mantêm contexto, campos, período e ações acessíveis sem overflow', async ({
  page,
}) => {
  await setupTextDocumentsApi(page)
  for (const width of [820, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page)
    await selectEncounter(page)
    await page
      .getByLabel('Conteúdo do documento', { exact: true })
      .fill('Conteúdo fictício para conferir layout')
    await page.getByLabel('Incluir período (opcional)').check()
    await page.getByLabel('Conteúdo do documento', { exact: true }).focus()
    await expect(
      page.getByLabel('Conteúdo do documento', { exact: true }),
    ).toBeFocused()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
    await page.evaluate(() => scrollTo(0, 0))
    await page.screenshot({
      path: `/tmp/vidaplena-fe026-${width}.png`,
      fullPage: true,
    })
    if (width === 820) {
      page.once('dialog', (dialog) => dialog.accept())
      await page.reload()
    }
  }
})
