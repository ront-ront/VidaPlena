import { fixParsedWebmDuration } from '@fix-webm-duration/fix'
import { WebmFile, WebmUint } from '@fix-webm-duration/parser'

/** Native recordings may omit TimestampScale (default 1 ms) and leave Duration=0.
 * Normalize metadata in the browser; frames/audio are preserved, never transcoded. */
export async function normalizeRecordedWebm(blob: Blob, durationMs: number) {
  const file = new WebmFile(new Uint8Array(await blob.arrayBuffer()))
  const segment = file.getSectionById(0x8538067)
  const info = segment?.getSectionById(0x549a966)
  if (!segment || !info) throw new Error('Metadados WebM indisponíveis.')
  const timeScale = info.getSectionById(0xad7b1)
  if (timeScale && timeScale.getValue() !== 1000000)
    throw new Error('Escala de tempo da gravação não suportada.')
  if (!timeScale) {
    const defaultScale = new WebmUint('TimecodeScale')
    defaultScale.setValue(1000000)
    info.data.push({ id: 0xad7b1, data: defaultScale })
  }
  return fixParsedWebmDuration(file, durationMs, { logger: false })
    ? file.toBlob('video/webm')
    : blob
}
