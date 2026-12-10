import assert from 'node:assert/strict'
import { test } from 'node:test'
import { videoPerformancePolicy } from '../ops/video/performance-policy'
import { summarizeVideo } from '../ops/video/performance-report'

const policy = () =>
  videoPerformancePolicy({
    PERF_OUTPUT_DIR: '/tmp/own-fixture',
    PERF_CHROMIUM_EXECUTABLE: '/own/chromium',
  })
const statistic = (value: number | null) => ({
  count: value === null ? 0 : 1,
  p50: value,
  p95: value,
  p99: value,
  min: value,
  max: value,
})
function measurement() {
  return {
    browserVersion: 'synthetic-unit',
    requestedPairs: 1,
    connectedInitially: 1,
    failedPairs: 0,
    failureRatePercent: 0,
    simultaneousPairs: { min: 1, max: 1 },
    observedSteadySamples: 1,
    steadyEndedAt: '2026-12-10T00:00:00Z',
    endpoints: ['patient', 'professional'].map((role) => ({
      pair: 0,
      role,
      pretest: null,
      connectedSamples: 1,
      totalSamples: 1,
      connectionMs: statistic(10),
      iceRttMs: statistic(1),
      videoFps: statistic(null),
      width: statistic(1280),
      height: statistic(720),
      videoJitterMs: statistic(0),
      audioJitterMs: statistic(0),
      packetsLost: statistic(0),
      audioReceived: true,
      dtlsStates: ['connected'],
      candidateTypes: ['host'],
      audioPrioritySamples: 0,
    })),
    adaptation: {
      scope: 'instrumented_estimate',
      state: 'verified',
      audioPreserved: true,
      videoPaused: true,
    },
    recovery: {
      scope: 'browser_offline',
      state: 'verified',
      observedOfflinePhase: 'reconnecting',
      recoveredMs: 2500,
      deadlineSeconds: 60,
    },
  }
}
test('BE-052: ausência de fps/latência/rede/capacidade permanece pendente; RTT não vira E2E', () => {
  const result = summarizeVideo(measurement(), policy())
  assert.equal(result.referenceConformity, false)
  assert.equal(result.capacity.localTargetMet, false)
  assert.equal(result.capacity.targetKey, 'perf.video_concurrent_sessions_min')
  assert.equal(result.endToEndLatency.valueMs, null)
  assert.equal(result.mediaNetwork.applied, false)
  assert.equal(result.security.RNF014, 'parcial')
  assert.equal(result.comparisons[0].fps.met, null)
  assert.equal(result.comparisons[0].width.met, true)
  const interrupted = {
    ...measurement(),
    simultaneousPairs: { min: 0, max: 1 },
    disconnectedPairSamples: 1,
  }
  const interruptedResult = summarizeVideo(interrupted, policy())
  assert.equal(interruptedResult.requestedCapacityMaintained, false)
  assert.equal(interruptedResult.steadyFailureRatePercent, 100)
  const slow = measurement()
  slow.endpoints[0].videoFps = statistic(15)
  assert.equal(summarizeVideo(slow, policy()).comparisons[0].fps.met, false)
})
test('BE-052: relatório recusa payload livre/participante duplicado e ambiente inválido', () => {
  for (const fps of ['0', '4', '61', 'NaN'])
    assert.throws(() =>
      videoPerformancePolicy({
        PERF_OUTPUT_DIR: '/tmp/own',
        PERF_CHROMIUM_EXECUTABLE: '/own/chromium',
        PERF_VIDEO_FPS_MIN: fps,
      }),
    )
  assert.throws(() =>
    summarizeVideo({ ...measurement(), sdp: 'never-export' }, policy()),
  )
  const duplicated = measurement()
  duplicated.endpoints[1] = duplicated.endpoints[0]
  assert.throws(() => summarizeVideo(duplicated, policy()))
  assert.throws(() =>
    videoPerformancePolicy({
      PERF_OUTPUT_DIR: '/tmp/own',
      PERF_CHROMIUM_EXECUTABLE: '/own',
      PERF_VIDEO_MODE: 'reference',
      PERF_VIDEO_PAIRS: '1',
    }),
  )
  assert.throws(() =>
    videoPerformancePolicy({
      PERF_OUTPUT_DIR: '/tmp/own',
      PERF_CHROMIUM_EXECUTABLE: '/own',
      PERF_VIDEO_FORCE_RELAY: 'true',
    }),
  )
})
