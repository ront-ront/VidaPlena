import type { z } from 'zod'
import { errorResponse } from './contracts/m0'
import {
  teleconsultConsentBody,
  teleconsultConsentResponse,
  teleconsultParams,
  teleconsultRevokeBody,
  teleconsultTermsResponse,
} from './contracts/teleconsult-consent'

const response = (schema: z.ZodType) => ({
  description: 'Consentimento de teleconsulta',
  content: { 'application/json': { schema } },
})
const errors = Object.fromEntries(
  ['400', '401', '403', '404', '409'].map((code) => [
    code,
    response(errorResponse),
  ]),
)
const common = {
  tags: ['Teleconsulta'],
  security: [{ bearerAuth: [] }],
  requestParams: { path: teleconsultParams },
}
export const teleconsultConsentOpenApiPaths = {
  '/teleconsultations/{appointmentId}/terms': {
    get: {
      ...common,
      operationId: 'readTeleconsultTerms',
      responses: { '200': response(teleconsultTermsResponse), ...errors },
    },
  },
  '/teleconsultations/{appointmentId}/consent': {
    post: {
      ...common,
      operationId: 'recordTeleconsultConsent',
      requestBody: {
        content: { 'application/json': { schema: teleconsultConsentBody } },
      },
      responses: { '201': response(teleconsultConsentResponse), ...errors },
    },
  },
  '/teleconsultations/{appointmentId}/consent/revoke': {
    post: {
      ...common,
      operationId: 'revokeTeleconsultConsent',
      requestBody: {
        content: { 'application/json': { schema: teleconsultRevokeBody } },
      },
      responses: { '201': response(teleconsultConsentResponse), ...errors },
    },
  },
}
