import type { ManageRecordingDeletion } from '../../application/use-cases/manage-recording-deletion'
export function startRecordingDeletionWorker(
  service: ManageRecordingDeletion,
  seconds: number,
  report: (status: 'succeeded' | 'failed', count: number) => void,
  cleanup: () => Promise<number> = async () => 0,
) {
  let stopping = false,
    active: Promise<void> | undefined
  const tick = () => {
    if (stopping || active) return
    active = service
      .runOnce()
      .then(async (count) => count + (await cleanup()))
      .then(
        (count) => report('succeeded', count),
        () => report('failed', 0),
      )
      .finally(() => {
        active = undefined
      })
  }
  tick()
  const timer = setInterval(tick, seconds * 1000)
  timer.unref()
  return {
    close: async () => {
      stopping = true
      clearInterval(timer)
      await active
    },
  }
}
