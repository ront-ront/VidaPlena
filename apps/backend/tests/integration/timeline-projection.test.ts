import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { TimelineItem } from '../../src/application/ports/clinical-records'
import { createTimelineProjectionFixture } from '../support/timeline-projection'

let f: Awaited<ReturnType<typeof createTimelineProjectionFixture>>
before(async () => {
  f = await createTimelineProjectionFixture()
})
after(async () => {
  if (f) await f.close()
})
const read = (
  query = {} as import('../../src/application/ports/clinical-records').TimelineQuery,
) => f.store(f.db).transaction((tx) => tx.timeline(f.record, query))
async function all() {
  const items: TimelineItem[] = []
  let cursor: string | undefined,
    pages = 0
  do {
    const page = await read(cursor ? { cursor } : {})
    assert.ok(page.items.length <= 30)
    items.push(...page.items)
    cursor = page.nextCursor ?? undefined
    pages++
  } while (cursor)
  return { items, pages }
}
test('BE-032 projeção mantém ordem, empates por tipo/ID e páginas sem duplicação', async () => {
  const { items, pages } = await all()
  assert.equal(pages, 3)
  assert.equal(items.length, 70)
  assert.equal(new Set(items.map((i) => `${i.type}:${i.id}`)).size, 70)
  for (let i = 1; i < items.length; i++) {
    const a = items[i - 1],
      b = items[i]
    assert.ok(
      a.date > b.date ||
        (a.date === b.date &&
          (a.id > b.id || (a.id === b.id && a.type > b.type))),
    )
  }
  const tied = items.filter((i) => i.id === f.entries[0].id)
  assert.deepEqual(
    tied.map((i) => i.type),
    ['imported_history', 'encounter'],
  )
  assert.equal(tied[0].date, tied[1].date)
})
test('BE-032 projeção preserva autoria inativa, nomes, valores nulos e origem cifrada', async () => {
  const { items } = await all()
  for (const item of items) {
    if (item.professional) {
      const index = f.professionalIds.indexOf(item.professional.id)
      assert.notEqual(index, -1)
      assert.equal(
        item.professional.name,
        `Profissional Sintético Árvore ${index}`,
      )
    }
    if (item.specialty)
      assert.equal(
        item.specialty.name,
        item.specialty.id === f.otherSpecialty.id
          ? 'Especialidade Sintética Árvore'
          : 'Especialidade Fictícia',
      )
  }
  assert.ok(items.some((i) => i.professional?.id === f.professionalIds[1]))
  assert.ok(items.some((i) => i.professional === null))
  assert.ok(items.some((i) => i.specialty === null))
  const imported = items.find((i) => i.summary === 'Resumo sintético 1')
  assert.ok(imported)
  assert.equal(imported.importedOrigin?.origin, 'fonte_sintetica')
  assert.equal(imported.importedOrigin?.importedBy, f.admin.user.id)
  const encounter = items.find((i) => i.type === 'encounter')
  assert.equal(encounter?.importedOrigin?.origin, 'agenda_importada')
  assert.ok(items.some((i) => i.summary === 'Consulta de retorno'))
})
test('BE-032 projeção aplica filtros antes do limite e recusa cursor fora do paciente/filtro', async () => {
  const first = await read()
  assert.ok(first.nextCursor)
  assert.equal((await read({ type: 'encounter' })).items.length, 3)
  const bySpecialty = await read({ specialtyId: f.otherSpecialty.id })
  assert.equal(bySpecialty.items.length, 30)
  assert.ok(
    bySpecialty.items.every((i) => i.specialty?.id === f.otherSpecialty.id),
  )
  const range = await read({
    from: new Date(+f.base - 120_000).toISOString(),
    to: f.base.toISOString(),
  })
  assert.equal(range.items.length, 8)
  assert.deepEqual(await read({ type: 'document' }), {
    items: [],
    nextCursor: null,
  })
  for (const query of [
    { cursor: `imported_history:${f.peerEntry.id}` },
    { cursor: first.nextCursor, type: 'document' as const },
  ])
    await assert.rejects(
      read(query),
      (error: unknown) =>
        error instanceof Error &&
        'code' in error &&
        error.code === 'NOT_FOUND_OR_FORBIDDEN',
    )
})
