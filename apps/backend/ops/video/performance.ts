import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { arch, cpus, platform, release, totalmem } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { build } from 'esbuild'
import { sampleResources } from '../performance/samples'
import { videoMeasurementCode } from './performance-driver'
import { createVideoPerformanceFixture } from './performance-fixture'
import { videoPerformancePolicy } from './performance-policy'
import { summarizeVideo } from './performance-report'

const execute = promisify(execFile)
export async function runVideoPerformance(
  environment: Record<string, string | undefined>,
) {
  const policy = videoPerformancePolicy(environment),
    root = resolve(policy.env.PERF_OUTPUT_DIR)
  const existing = await readdir(root).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return []
    throw error
  })
  if (existing.length)
    throw new Error('Use diretório novo/vazio exclusivo para o ensaio.')
  await mkdir(root, { recursive: true, mode: 0o700 })
  const session = `vp-m4-video-${randomUUID()}`,
    output = join(root, 'output', 'playwright')
  await mkdir(output, { recursive: true, mode: 0o700 })
  const cli = (...args: string[]) =>
    execute(policy.env.PERF_PLAYWRIGHT_CLI, ['--session', session, ...args], {
      cwd: root,
      timeout: (policy.warmupSeconds + policy.steadySeconds + 240) * 1000,
      maxBuffer: 16 * 1024 * 1024,
    })
  const version = await execute(policy.env.PERF_PLAYWRIGHT_CLI, ['--version'], {
    timeout: 30000,
  })
  if (version.stdout.trim() !== '0.1.25')
    throw new Error('Ensaio exige PlaywrightCLI0.1.25.')
  let bundle = ''
  const harnessServer = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    if (req.url === '/instrumentation.js') {
      res.setHeader('Content-Type', 'text/javascript')
      res.end(bundle)
      return
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(
      '<!doctype html><html lang="pt-BR"><title>Ensaio sintético de vídeo</title><body><h1>Dispositivos fictícios do ensaio</h1><script src="/instrumentation.js"></script></body></html>',
    )
  })
  let fixture:
    | Awaited<ReturnType<typeof createVideoPerformanceFixture>>
    | undefined
  let opened = false,
    timer: ReturnType<typeof setInterval> | undefined,
    sampling = Promise.resolve()
  const resources: Awaited<ReturnType<typeof sampleResources>>[] = []
  try {
    await new Promise<void>((resolveListen) =>
      harnessServer.listen(0, '127.0.0.1', resolveListen),
    )
    const address = harnessServer.address()
    if (!address || typeof address === 'string')
      throw new Error('Harness indisponível.')
    const origin = `http://127.0.0.1:${address.port}`
    fixture = await createVideoPerformanceFixture(origin, policy.pairs, {
      VIDEO_ICE_URLS: policy.env.PERF_VIDEO_ICE_URLS,
      ...(policy.env.PERF_VIDEO_TURN_SECRET
        ? { VIDEO_TURN_SECRET: policy.env.PERF_VIDEO_TURN_SECRET }
        : {}),
    })
    if (
      policy.warmupSeconds + policy.steadySeconds + 120 >=
      fixture.config.accessTokenMinutes * 60
    )
      throw new Error(
        'Política de token não cobre carga e recuperação; não será ampliada pelo ensaio.',
      )
    const compiled = await build({
      entryPoints: [resolve(__dirname, 'performance-browser-entry.ts')],
      bundle: true,
      write: false,
      format: 'iife',
      platform: 'browser',
      target: 'es2022',
      tsconfig: resolve(__dirname, '../../../frontend/tsconfig.json'),
      define: {
        'process.env': JSON.stringify({ NEXT_PUBLIC_API_ORIGIN: fixture.api }),
      },
      logLevel: 'silent',
    })
    bundle = compiled.outputFiles[0].text
    const browserConfig = join(output, 'browser.config.json')
    await writeFile(
      browserConfig,
      JSON.stringify({
        browser: {
          browserName: 'chromium',
          isolated: true,
          launchOptions: {
            headless: true,
            executablePath: policy.env.PERF_CHROMIUM_EXECUTABLE,
            args: [
              `--use-fake-device-for-media-stream=fps=${policy.targets['perf.video_fps_min']}`,
              '--use-fake-ui-for-media-stream',
              '--autoplay-policy=no-user-gesture-required',
            ],
          },
        },
        outputDir: output,
      }),
      { flag: 'wx', mode: 0o600 },
    )
    const script = join(output, 'measurement.private.js')
    await writeFile(
      script,
      videoMeasurementCode(await fixture.privateManifest(), origin, policy),
      { flag: 'wx', mode: 0o600 },
    )
    await cli('open', 'about:blank', '--config', browserConfig)
    opened = true
    await cli('snapshot')
    const ownDatabase = fixture.db
    const sample = () => {
      sampling = sampling
        .then(async () => {
          resources.push(await sampleResources(ownDatabase, process.pid))
        })
        .catch(() => undefined)
    }
    sample()
    timer = setInterval(sample, 1000)
    const measuredAt = new Date().toISOString()
    let raw: unknown
    try {
      const response = await cli('--raw', 'run-code', '--filename', script)
      raw = JSON.parse(response.stdout.trim())
    } catch (error) {
      const diagnostic = error as { stdout?: string; stderr?: string }
      await writeFile(
        join(output, 'diagnostic.private.log'),
        `${diagnostic.stdout ?? ''}\n${diagnostic.stderr ?? ''}`,
        { flag: 'wx', mode: 0o600 },
      )
      throw new Error(
        'Falha na instrumentação; diagnóstico restrito no diretório próprio.',
      )
    }
    clearInterval(timer)
    timer = undefined
    await sampling
    const [postgres] = await fixture.db.$queryRaw<
      Array<{ version: string }>
    >`SELECT version() AS version`
    const summary = summarizeVideo(raw, policy)
    const serverAuditEvents = await fixture.db.$queryRaw<
      Array<{ action: string; reasonCode: string | null; count: number }>
    >`
      SELECT action, CASE WHEN ("metadataSafe"->>'reasonCode') ~ '^[a-z_]{1,80}$' THEN "metadataSafe"->>'reasonCode' ELSE NULL END AS "reasonCode", count(*)::int AS count
      FROM "AuditEvent" WHERE action LIKE 'video.%' AND "occurredAt" <= ${new Date(summary.steadyEndedAt)}
      GROUP BY action,"reasonCode" ORDER BY action,"reasonCode"`
    const result = {
      ...summary,
      serverAuditEvents,
      measuredAt,
      environment: {
        platform: platform(),
        release: release(),
        arch: arch(),
        node: process.version,
        logicalCpus: cpus().length,
        cpuModel: cpus()[0]?.model ?? null,
        totalMemoryBytes: totalmem(),
        postgres: postgres.version,
        cliVersion: version.stdout.trim(),
        syntheticDevices: true,
        syntheticVideoFps: policy.targets['perf.video_fps_min'],
        apiTopology: 'mesmo processo do orquestrador, loopback',
        sourceHash: createHash('sha256')
          .update(
            await readFile(
              resolve(
                __dirname,
                '../../../frontend/src/lib/video/session-provider.ts',
              ),
            ),
          )
          .digest('hex'),
      },
      resources: {
        scope:
          'orquestrador+sinalizador no mesmo processo; exclui processos Chromium/TURN',
        samples: resources,
        turn: { status: 'pendente de ambiente', cpu: null, memory: null },
      },
    }
    const reportPath = join(root, 'video.report.json')
    await writeFile(reportPath, JSON.stringify(result, null, 2), {
      flag: 'wx',
      mode: 0o600,
    })
    return { result, reportPath }
  } finally {
    if (timer) clearInterval(timer)
    await sampling
    try {
      if (opened) await cli('close')
    } finally {
      try {
        await fixture?.close()
      } finally {
        await new Promise<void>((resolveClose) => {
          harnessServer.close(() => resolveClose())
          harnessServer.closeIdleConnections()
        })
      }
    }
  }
}
