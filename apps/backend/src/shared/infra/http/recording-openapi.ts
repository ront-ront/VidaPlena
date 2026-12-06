import type { z } from 'zod'
import { errorResponse } from './contracts/m0'
import {
  recordingListResponse,
  recordingReceipt,
  recordingRevokeBody,
  recordingRevoked,
} from './contracts/recordings'
import { videoParams } from './contracts/video-sessions'

const response = (schema: z.ZodType) => ({
  description: 'Gravação auxiliar',
  content: { 'application/json': { schema } },
})
const errors = Object.fromEntries(
  ['400', '401', '403', '404', '409', '410', '422', '503'].map((code) => [
    code,
    response(errorResponse),
  ]),
)
const common = {
  tags: ['Teleconsulta'],
  security: [{ bearerAuth: [] }],
  requestParams: { path: videoParams },
}
export const recordingOpenApiPaths = {
  '/teleconsultations/{appointmentId}/sessions/{id}/recordings/revoke': {
    post: {
      ...common,
      operationId: 'revokeRecordings',
      requestBody: {
        required: false,
        content: { 'application/json': { schema: recordingRevokeBody } },
      },
      responses: { '200': response(recordingRevoked), ...errors },
    },
  },
  '/teleconsultations/{appointmentId}/sessions/{id}/recordings': {
    get: {
      ...common,
      operationId: 'listRecordings',
      responses: { '200': response(recordingListResponse), ...errors },
    },
    post: {
      ...common,
      operationId: 'uploadRecording',
      description:
        'Multipart data JSON {consentEventId,startedAt,stoppedAt,sha256} antes de file WebM; limites file.recording_max_mb/minutes e recording.*.',
      responses: { '201': response(recordingReceipt), ...errors },
    },
  },
}
