import type { z } from 'zod'
import { errorResponse } from './contracts/m0'
import {
  recordingConsentBody,
  recordingConsentReceipt,
  recordingConsentResponse,
  recordingControlBody,
  recordingControlResponse,
} from './contracts/recording-consent'
import { videoParams } from './contracts/video-sessions'

const response = (schema: z.ZodType) => ({
  description: 'Consentimento específico de gravação',
  content: { 'application/json': { schema } },
})
const errors = Object.fromEntries(
  ['400', '401', '403', '404', '409', '410', '503'].map((code) => [
    code,
    response(errorResponse),
  ]),
)
const common = {
  tags: ['Teleconsulta'],
  security: [{ bearerAuth: [] }],
  requestParams: { path: videoParams },
}
export const recordingConsentOpenApiPaths = {
  '/teleconsultations/{appointmentId}/sessions/{id}/recording-control': {
    post: {
      ...common,
      operationId: 'controlRecordingCapture',
      requestBody: {
        content: { 'application/json': { schema: recordingControlBody } },
      },
      responses: { '200': response(recordingControlResponse), ...errors },
    },
  },
  '/teleconsultations/{appointmentId}/sessions/{id}/recording-consent': {
    get: {
      ...common,
      operationId: 'readRecordingConsent',
      responses: { '200': response(recordingConsentResponse), ...errors },
    },
    post: {
      ...common,
      operationId: 'recordRecordingConsent',
      requestBody: {
        content: { 'application/json': { schema: recordingConsentBody } },
      },
      responses: { '201': response(recordingConsentReceipt), ...errors },
    },
  },
}
