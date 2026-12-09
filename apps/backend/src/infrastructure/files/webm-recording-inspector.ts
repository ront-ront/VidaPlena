import { createHash } from 'node:crypto'
import type { Readable } from 'node:stream'
import { Decoder, tools } from 'ts-ebml'
import { ApplicationError } from '../../application/errors/application-error'
import type { FileRecord } from '../../application/ports/files'
import type {
  RecordingInspectionPolicy,
  RecordingInspector,
  RecordingMetadata,
  RecordingStorage,
} from '../../application/ports/recordings'

type Track = {
  number: number
  type: number
  codec: string
  defaultNs: number
  last: number | null
  delta: number
  end: number
}
const invalid = () =>
  new ApplicationError('UNPROCESSABLE_FILE', [
    {
      field: 'file',
      reason:
        'Gravação WebM inválida, incompleta ou fora dos limites permitidos.',
    },
  ])

/** Inspects EBML headers/timecodes only. Never decodes frames or writes plaintext. */
export class WebmRecordingInspector implements RecordingInspector {
  constructor(
    private readonly storage: RecordingStorage,
    private readonly policy: RecordingInspectionPolicy,
  ) {}
  async inspect(file: FileRecord) {
    if (
      file.category !== 'recording' ||
      file.contentTypeDetected !== 'video/webm' ||
      file.size <= 0 ||
      file.size > this.policy.maxBytes
    )
      throw invalid()
    const source = await this.storage.read(file)
    try {
      return await inspectWebm(source, this.policy, {
        size: file.size,
        sha256: file.sha256,
      })
    } catch {
      throw invalid()
    } finally {
      source.destroy()
    }
  }
}

export async function inspectWebm(
  source: Readable,
  policy: RecordingInspectionPolicy,
  expected?: { size: number; sha256: string },
): Promise<RecordingMetadata> {
  const decoder = new Decoder(),
    hash = createHash('sha256'),
    tracks = new Map<number, Track>(),
    finiteEnds = new Set<number>()
  let bytes = 0,
    consumed = 0,
    elements = 0,
    depth = 0,
    docType = '',
    segment = false,
    scale = 1000000,
    declared = 0,
    cluster = 0,
    clusterSeen = false,
    clusterBlocks = 0,
    currentTrack: Track | null = null,
    lastBlock: Track | null = null
  const codecs = new Set(['V_VP8', 'V_VP9', 'V_AV1', 'A_OPUS', 'A_VORBIS'])
  try {
    for await (const input of source) {
      const incoming = Buffer.from(input)
      hash.update(incoming)
      for (let offset = 0; offset < incoming.length; offset += 65536) {
        const chunk = incoming.subarray(offset, offset + 65536)
        bytes += chunk.length
        if (
          bytes > policy.maxBytes ||
          bytes - consumed > policy.maxBufferMb * 1024 * 1024
        )
          throw invalid()
        const data = new Uint8Array(chunk).buffer
        for (const element of decoder.decode(data)) {
          if (++elements > policy.maxElements || element.name === 'unknown')
            throw invalid()
          if (element.type === 'm') {
            if (!element.isEnd) {
              if (
                element.unknownSize &&
                !['Segment', 'Cluster'].includes(element.name)
              )
                throw invalid()
              consumed = Math.max(consumed, element.dataStart)
              // Unknown-size Segment/Cluster are legal MediaRecorder output.
              if (!element.unknownSize) {
                if (++depth > policy.maxDepth) throw invalid()
                finiteEnds.add(element.dataEnd)
              }
              if (element.name === 'Segment') {
                if (segment) throw invalid()
                segment = true
              }
              if (element.name === 'Cluster') {
                if (clusterSeen && !clusterBlocks) throw invalid()
                clusterSeen = true
                clusterBlocks = 0
                cluster = 0
              }
              if (element.name === 'TrackEntry')
                currentTrack = {
                  number: 0,
                  type: 0,
                  codec: '',
                  defaultNs: 0,
                  last: null,
                  delta: 0,
                  end: 0,
                }
            } else {
              consumed = Math.max(consumed, element.dataEnd)
              depth = Math.max(0, depth - 1)
              finiteEnds.delete(element.dataEnd)
              if (element.name === 'TrackEntry' && currentTrack) {
                if (
                  !Number.isSafeInteger(currentTrack.number) ||
                  currentTrack.number <= 0 ||
                  ![1, 2].includes(currentTrack.type) ||
                  !codecs.has(currentTrack.codec) ||
                  tracks.has(currentTrack.number)
                )
                  throw invalid()
                tracks.set(currentTrack.number, currentTrack)
                currentTrack = null
              }
            }
            continue
          }
          if (element.dataSize < 0 || !Number.isSafeInteger(element.dataEnd))
            throw invalid()
          consumed = Math.max(consumed, element.dataEnd)
          if (element.name === 'DocType' && element.type === 's')
            docType = element.value
          if (
            ['TimecodeScale', 'TimestampScale'].includes(element.name) &&
            element.type === 'u'
          ) {
            if (!Number.isSafeInteger(element.value) || element.value <= 0)
              throw invalid()
            scale = element.value
          }
          if (element.name === 'Duration' && element.type === 'f') {
            if (!Number.isFinite(element.value) || element.value <= 0)
              throw invalid()
            declared = element.value
          }
          if (currentTrack) {
            if (element.name === 'TrackNumber' && element.type === 'u')
              currentTrack.number = element.value
            if (element.name === 'TrackType' && element.type === 'u')
              currentTrack.type = element.value
            if (element.name === 'CodecID' && element.type === 's')
              currentTrack.codec = element.value
            if (element.name === 'DefaultDuration' && element.type === 'u')
              currentTrack.defaultNs = element.value
          }
          if (
            ['Timecode', 'Timestamp'].includes(element.name) &&
            element.type === 'u'
          )
            cluster = element.value
          if (
            ['SimpleBlock', 'Block'].includes(element.name) &&
            element.type === 'b'
          ) {
            const block = tools.ebmlBlock(element.data),
              track = tracks.get(block.trackNumber),
              at = cluster + block.timecode
            if (!clusterSeen) throw invalid()
            clusterBlocks++
            if (
              !track ||
              !block.frames.length ||
              block.frames.some((frame) => !frame.length) ||
              !Number.isSafeInteger(at) ||
              at < 0 ||
              (track.last !== null && at < track.last)
            )
              throw invalid()
            if (track.last !== null && at > track.last)
              track.delta = at - track.last
            track.last = at
            track.end =
              at +
              Math.max(
                (track.defaultNs / scale) * block.frames.length,
                track.delta,
              )
            lastBlock = track
          }
          if (
            element.name === 'BlockDuration' &&
            element.type === 'u' &&
            lastBlock &&
            lastBlock.last !== null
          )
            lastBlock.end = Math.max(
              lastBlock.end,
              lastBlock.last + element.value,
            )
        }
      }
    }
    const durationMs = Math.ceil(
      (Math.max(declared, ...[...tracks.values()].map((track) => track.end)) *
        scale) /
        1000000,
    )
    if (
      docType !== 'webm' ||
      !segment ||
      !tracks.size ||
      ![...tracks.values()].some((track) => track.last !== null) ||
      bytes !== consumed ||
      [...finiteEnds].some((end) => end > bytes) ||
      !Number.isFinite(durationMs) ||
      durationMs <= 0 ||
      durationMs > policy.maxMinutes * 60000 ||
      (expected &&
        (expected.size !== bytes || expected.sha256 !== hash.digest('hex')))
    )
      throw invalid()
    return { durationMs, tracks: tracks.size }
  } catch {
    throw invalid()
  }
}
