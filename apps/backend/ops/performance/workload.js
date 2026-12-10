import { sleep } from 'k6'
import crypto from 'k6/crypto'
import exec from 'k6/execution'
import http from 'k6/http'
import { Counter, Rate, Trend } from 'k6/metrics'

// This file runs in k6, not Node. The Node harness validates this private manifest with Zod.
const run = JSON.parse(open(__ENV.PERF_RUN_MANIFEST))
const operations = {
  chart: 'perf.chart_p95_ms',
  heavy_chart: 'perf.heavy_chart_p95_ms',
  patient_search: 'perf.patient_search_p95_ms',
  availability: 'perf.availability_p95_ms',
  booking: 'perf.booking_p95_ms',
  agenda: 'perf.read_p95_ms',
  report_request: 'perf.write_p95_ms',
}
const durations = Object.fromEntries(
  Object.keys(operations).map((name) => [
    name,
    new Trend(`perf_${name}_ms`, true),
  ]),
)
const samples = Object.fromEntries(
  Object.keys(operations).map((name) => [
    name,
    new Counter(`perf_${name}_samples`),
  ]),
)
const errors = new Rate('perf_unexpected_errors')
const clientWaiting = new Trend('perf_http_waiting_ms', true)
const thresholds = {
  'perf_unexpected_errors{phase:steady}': [
    `rate<=${run.policy['perf.error_rate_percent_max'] / 100}`,
  ],
}
for (const [name, key] of Object.entries(operations)) {
  thresholds[`perf_${name}_ms{phase:steady}`] = [`p(95)<=${run.policy[key]}`]
  thresholds[`perf_${name}_samples{phase:steady}`] = ['count>0']
}
export const options = {
  scenarios: {
    ...(run.warmupSeconds
      ? {
          warmup: {
            executor: 'constant-vus',
            vus: run.users,
            duration: `${run.warmupSeconds}s`,
            gracefulStop: '0s',
          },
        }
      : {}),
    steady: {
      executor: 'constant-vus',
      vus: run.users,
      startTime: `${run.warmupSeconds}s`,
      duration: `${run.steadySeconds}s`,
      gracefulStop: '5s',
    },
  },
  summaryTrendStats: ['med', 'p(50)', 'p(95)', 'p(99)', 'min', 'max', 'avg'],
  thresholds,
}
const phase = () => exec.scenario.name
function actor(role) {
  return run.credentials[(exec.vu.idInTest - 1) % run.credentials.length][role]
}
function call(role, method, path, body, name) {
  const headers = {
    Authorization: actor(role),
    Origin: run.origin,
    'Content-Type': 'application/json',
  }
  if (method === 'POST') {
    const hex = crypto.sha256(
      `${run.runId}:${phase()}:${exec.scenario.iterationInTest}:${name}`,
      'hex',
    )
    headers['Idempotency-Key'] =
      `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`
  }
  const response = http.request(
    method,
    `${run.api}${path}`,
    body ? JSON.stringify(body) : null,
    {
      headers,
      timeout: '30s',
      tags: { name, phase: phase() },
      responseType: 'text',
    },
  )
  clientWaiting.add(response.timings.waiting, {
    phase: phase(),
    operation: name,
  })
  return response
}
function timed(name, work) {
  const start = Date.now()
  let success = false
  try {
    success = work()
  } catch {
    success = false
  }
  durations[name].add(Date.now() - start, { phase: phase() })
  samples[name].add(1, { phase: phase() })
  errors.add(!success, { phase: phase(), operation: name })
}
function chart(patientId) {
  const header = call(
    'professional',
    'GET',
    `/v1/clinical/records/${patientId}`,
    null,
    'clinical.header',
  )
  if (header.status !== 200) return false
  let cursor = null,
    pages = 0
  do {
    const response = call(
      'professional',
      'GET',
      `/v1/clinical/records/${patientId}/timeline${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
      null,
      'clinical.timeline',
    )
    if (response.status !== 200) return false
    cursor = response.json('nextCursor')
    pages++
    if (pages > 1024) return false // Fail instead of presenting a truncated chart as complete.
  } while (cursor)
  return true
}
export default function () {
  const kind =
    run.credentials[(exec.vu.idInTest - 1) % run.credentials.length].kind
  if (kind !== 'operational') {
    timed('chart', () => chart(run.subjects.mediumPatientId))
    timed('heavy_chart', () => chart(run.subjects.heavyPatientId))
  }
  if (kind !== 'professional') {
    timed(
      'patient_search',
      () =>
        call(
          'reception',
          'GET',
          `/v1/onsite-patients?cpf=${run.subjects.sampleCpf}`,
          null,
          'patient.search',
        ).status === 200,
    )
    const availability = `/v1/availability?specialtyId=${run.subjects.specialtyId}&modality=onsite&visitType=return&from=${run.freeDate}&to=${run.freeDate}`
    timed(
      'availability',
      () =>
        call('reception', 'GET', availability, null, 'availability').status ===
        200,
    )
    timed(
      'agenda',
      () =>
        call(
          'reception',
          'GET',
          `/v1/agenda/day?localDate=${run.baseDate}`,
          null,
          'agenda.day',
        ).status === 200,
    )
    timed('booking', () => {
      // Even/odd indices separate warmup and steady writes; each iteration reserves a distinct real slot.
      const index =
        exec.scenario.iterationInTest * 2 + (phase() === 'steady' ? 1 : 0)
      const person = index % run.patientIds.length,
        professional = index % run.professionalIds.length
      const slot = Math.floor(index / run.professionalIds.length)
      const startsAt = new Date(
        Date.parse(`${run.freeDate}T11:00:00Z`) +
          Math.floor(slot / 40) * 86400000 +
          (slot % 40) * 15 * 60000,
      ).toISOString()
      return (
        call(
          'reception',
          'POST',
          '/v1/appointments',
          {
            patientId: run.patientIds[person],
            professionalId: run.professionalIds[professional],
            specialtyId: run.subjects.specialtyId,
            modality: 'onsite',
            visitType: 'return',
            roomId: run.roomIds[professional],
            startsAt,
            confirmDuplicateSpecialty: true,
          },
          'appointment.book',
        ).status === 201
      )
    })
    timed('report_request', () => {
      const response = call(
        'manager',
        'POST',
        '/v1/management/reports',
        {
          type: 'indicators',
          filters: { from: run.historyFrom, to: run.baseDate },
          format: 'csv',
        },
        'report.request',
      )
      return response.status === 200 || response.status === 202
    })
  }
  sleep(0.1)
}
export function handleSummary(data) {
  return {
    [run.summaryPath]: JSON.stringify(
      {
        format: 'vidaplena.k6.v1',
        runId: run.runId,
        scenario: run.scenario,
        profile: run.profile,
        reference: run.reference,
        users: run.users,
        warmupSeconds: run.warmupSeconds,
        steadySeconds: run.steadySeconds,
        startedAt: run.startedAt,
        policy: run.policy,
        metrics: data.metrics,
        state: data.state,
      },
      null,
      2,
    ),
    stdout: 'Ensaio finalizado; consulte o relatório sanitizado do harness.\n',
  }
}
