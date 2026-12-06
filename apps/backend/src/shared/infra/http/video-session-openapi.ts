import { z } from 'zod'
import { errorResponse } from './contracts/m0'
import { teleconsultParams } from './contracts/teleconsult-consent'
import {
  createVideoBody,
  endVideoBody,
  videoParams,
  videoPolicyResponse,
  videoPreflightResponse,
  videoSessionCreatedResponse,
  videoSessionResponse,
} from './contracts/video-sessions'

const response = (schema: z.ZodType) => ({
  description: 'Sessão de teleconsulta',
  content: { 'application/json': { schema } },
})
const errors = Object.fromEntries(
  ['400', '401', '403', '404', '409', '410', '429', '503'].map((code) => [
    code,
    response(errorResponse),
  ]),
)
const common = {
  tags: ['Teleconsulta'],
  security: [{ bearerAuth: [] }],
  requestParams: { path: teleconsultParams },
}
const probeCommon = { tags: ['Teleconsulta'], security: [{ bearerAuth: [] }] }
const syntheticProbeResponse = {
  description: 'Bytes sintéticos nulos; tamanho video.probe_bytes',
  content: { 'application/octet-stream': { schema: z.string() } },
}
export const videoSessionOpenApiPaths = {
  '/teleconsultations/device-check': {
    get: {
      ...probeCommon,
      operationId: 'videoDeviceCheck',
      responses: {
        '200': response(z.object({ policy: videoPolicyResponse })),
        ...errors,
      },
    },
  },
  '/teleconsultations/network-probe': {
    get: {
      ...probeCommon,
      operationId: 'videoPrebookingDownloadProbe',
      responses: { '200': syntheticProbeResponse, ...errors },
    },
    post: {
      ...probeCommon,
      operationId: 'videoPrebookingUploadProbe',
      requestBody: {
        required: true,
        content: { 'application/octet-stream': { schema: z.string() } },
      },
      responses: {
        '200': response(z.object({ bytes: z.number().int() })),
        ...errors,
      },
    },
  },
  '/teleconsultations/{appointmentId}/preflight': {
    get: {
      ...common,
      operationId: 'videoPreflight',
      responses: { '200': response(videoPreflightResponse), ...errors },
    },
  },
  '/teleconsultations/{appointmentId}/network-probe': {
    get: {
      ...common,
      operationId: 'videoDownloadProbe',
      responses: {
        '200': {
          description: 'Bytes sintéticos nulos; tamanho video.probe_bytes',
          content: { 'application/octet-stream': { schema: z.string() } },
        },
        ...errors,
      },
    },
    post: {
      ...common,
      operationId: 'videoUploadProbe',
      requestBody: {
        required: true,
        content: { 'application/octet-stream': { schema: z.string() } },
      },
      responses: {
        '200': response(z.object({ bytes: z.number().int() })),
        ...errors,
      },
    },
  },
  '/teleconsultations/{appointmentId}/sessions': {
    post: {
      ...common,
      operationId: 'createVideoSession',
      requestBody: {
        content: { 'application/json': { schema: createVideoBody } },
      },
      responses: { '201': response(videoSessionCreatedResponse), ...errors },
    },
  },
  '/teleconsultations/{appointmentId}/sessions/{id}': {
    get: {
      ...common,
      requestParams: { path: videoParams },
      operationId: 'readVideoSession',
      responses: { '200': response(videoSessionResponse), ...errors },
    },
  },
  '/teleconsultations/{appointmentId}/sessions/{id}/end': {
    post: {
      ...common,
      requestParams: { path: videoParams },
      operationId: 'endVideoSession',
      requestBody: {
        content: { 'application/json': { schema: endVideoBody } },
      },
      responses: {
        '200': response(
          z.object({ status: z.literal('ended'), endedAt: z.iso.datetime() }),
        ),
        ...errors,
      },
    },
  },
}
