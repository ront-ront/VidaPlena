import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { RecordingRevocationQueue } from './revocation-queue'

const userA = randomUUID(),
  userB = randomUUID(),
  appointmentId = randomUUID(),
  sessionId = randomUUID()
const intent = { appointmentId, sessionId, retrySeconds: 1 }
const receipt = () => ({
  status: 'revoked' as const,
  revokedAt: new Date().toISOString(),
  deletionJobId: randomUUID(),
})
function storage() {
  const values = new Map<string, string>()
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value)
    },
    removeItem: (key: string) => {
      values.delete(key)
    },
  }
}
async function settled(check: () => boolean) {
  for (let i = 0; i < 100 && !check(); i++)
    await new Promise<void>((resolve) => setImmediate(resolve))
  assert.ok(check(), 'A operação controlada deve convergir.')
}

test('FE-034: intenção offline é deduplicada e sobrevive à nova instância sem mídia/credenciais', async () => {
  const disk = storage()
  let online = false,
    calls = 0
  const queue = new RecordingRevocationQueue(
    () => disk,
    () => online,
    async () => {
      calls++
      return receipt()
    },
  )
  queue.activate(userA)
  queue.enqueue(userA, intent)
  queue.enqueue(userA, intent)
  assert.equal(calls, 0)
  const stored = JSON.parse(
    disk.values.get(`vp-recording-revocations:${userA}`) ?? '[]',
  )
  assert.equal(stored.length, 1)
  assert.deepEqual(Object.keys(stored[0]).sort(), [
    'appointmentId',
    'requestedAt',
    'retrySeconds',
    'sessionId',
  ])
  queue.activate(null)
  const restored = new RecordingRevocationQueue(
    () => disk,
    () => online,
    async () => {
      calls++
      return receipt()
    },
  )
  assert.equal(restored.pending(userA, appointmentId, sessionId), true)
  online = true
  restored.activate(userA)
  await settled(() => !restored.pending(userA, appointmentId, sessionId))
  assert.equal(calls, 1)
  assert.equal(disk.values.size, 0)
  restored.activate(null)
})

test('FE-034: falha transitória mantém intenção até confirmação e repetir não perde a fila', async () => {
  const disk = storage()
  let calls = 0
  const queue = new RecordingRevocationQueue(
    () => disk,
    () => true,
    async () => {
      if (++calls === 1) throw new Error('503')
      return receipt()
    },
  )
  queue.enqueue(userA, intent)
  queue.activate(userA)
  await settled(() => calls === 1)
  assert.equal(queue.pending(userA, appointmentId, sessionId), true)
  await new Promise<void>((resolve) => setImmediate(resolve))
  await queue.flush()
  assert.equal(calls, 2)
  assert.equal(queue.pending(userA, appointmentId, sessionId), false)
  queue.activate(null)
})

test('FE-034: trocar usuário aborta pedido antigo e não confirma retirada da outra pessoa', async () => {
  const disk = storage(),
    called: string[] = []
  let resolveOld: (() => void) | undefined
  const sessionB = randomUUID()
  const queue = new RecordingRevocationQueue(
    () => disk,
    () => true,
    async (_appointment, session, signal) => {
      called.push(session)
      if (session === sessionId)
        await new Promise<void>((resolve) => {
          resolveOld = resolve
        })
      if (signal?.aborted) throw new DOMException('abort', 'AbortError')
      return receipt()
    },
  )
  queue.enqueue(userA, intent)
  queue.enqueue(userB, { ...intent, sessionId: sessionB })
  queue.activate(userA)
  await settled(() => !!resolveOld)
  queue.activate(userB)
  resolveOld?.()
  await settled(() => !queue.pending(userB, appointmentId, sessionB))
  assert.equal(queue.pending(userA, appointmentId, sessionId), true)
  assert.deepEqual(called, [sessionId, sessionB])
  queue.activate(null)
})

test('FE-034: storage bloqueado mantém intenção em RAM e sinaliza a falta de persistência', async () => {
  const queue = new RecordingRevocationQueue(
    () => {
      throw new Error('storage bloqueado')
    },
    () => false,
    async () => receipt(),
  )
  queue.activate(userA)
  queue.enqueue(userA, intent)
  assert.equal(queue.pending(userA, appointmentId, sessionId), true)
  assert.equal(JSON.parse(queue.snapshot(userA)).durable, false)
  queue.reload(userA)
  assert.equal(queue.pending(userA, appointmentId, sessionId), true)
  queue.activate(null)
})

test('FE-034: 401/403/409 não são confirmação e não descartam a intenção de revogar', async () => {
  for (const code of [401, 403, 409]) {
    const disk = storage()
    const queue = new RecordingRevocationQueue(
      () => disk,
      () => true,
      async () => {
        throw new Error(String(code))
      },
    )
    queue.enqueue(userA, intent)
    queue.activate(userA)
    await new Promise<void>((resolve) => setImmediate(resolve))
    assert.equal(queue.pending(userA, appointmentId, sessionId), true)
    assert.equal(disk.values.size, 1)
    queue.activate(null)
  }
})
