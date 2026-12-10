import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'

const execute = promisify(execFile)
export const browserLcpEnvironment = z
  .object({
    PERF_OUTPUT_DIR: z.string().min(1),
    PERF_PLAYWRIGHT_CLI: z.string().min(1).default('playwright-cli'),
    PERF_CHROMIUM_EXECUTABLE: z.string().min(1).optional(),
    PERF_FRONT_URL: z.url().refine((value) => {
      const url = new URL(value)
      return (
        ['127.0.0.1', 'localhost'].includes(url.hostname) &&
        !url.search &&
        !url.hash
      )
    }),
    PERF_FRONT_READY_SELECTOR: z.string().min(1).max(500),
    PERF_BROWSER_STORAGE_STATE: z.string().min(1).optional(),
    PERF_BROWSER_SCOPE: z
      .enum(['application', 'instrumentation'])
      .default('application'),
    PERF_BROWSER_SETTLE_MS: z.coerce
      .number()
      .int()
      .min(500)
      .max(10000)
      .default(1500),
    PERF_NETWORK_MBPS: z.coerce.number().positive().max(100000).default(50),
    PERF_NETWORK_LATENCY_MS: z.coerce
      .number()
      .nonnegative()
      .max(10000)
      .default(40),
  })
  .refine(
    (value) =>
      value.PERF_BROWSER_SCOPE === 'instrumentation' ||
      !!value.PERF_BROWSER_STORAGE_STATE,
    {
      path: ['PERF_BROWSER_STORAGE_STATE'],
      message: 'A medição do aplicativo exige estado autenticado da fixture.',
    },
  )
const browserResult = z.object({
  supported: z.literal(true),
  valueMs: z.number().nonnegative(),
  fcpMs: z.number().nullable(),
  ttfbMs: z.number().nonnegative(),
  browserVersion: z.string(),
  networkApplied: z.literal(true),
})
export async function measureBrowserLcp(
  environment: Record<string, string | undefined>,
) {
  const env = browserLcpEnvironment.parse(environment),
    root = resolve(env.PERF_OUTPUT_DIR)
  const output = join(root, 'output', 'playwright'),
    session = `vp-m4-lcp-${randomUUID()}`
  await mkdir(output, { recursive: true, mode: 0o700 })
  const version = await execute(env.PERF_PLAYWRIGHT_CLI, ['--version'], {
    cwd: root,
    timeout: 30000,
  })
  if (version.stdout.trim() !== '0.1.25')
    throw new Error('Medição reproduzível exige PlaywrightCLI0.1.25.')
  const configPath = join(output, `${session}.config.json`)
  await writeFile(
    configPath,
    JSON.stringify({
      browser: {
        browserName: 'chromium',
        isolated: true,
        launchOptions: {
          headless: true,
          ...(env.PERF_CHROMIUM_EXECUTABLE
            ? { executablePath: env.PERF_CHROMIUM_EXECUTABLE }
            : { channel: 'chrome' }),
        },
        contextOptions: { viewport: { width: 1365, height: 768 } },
      },
      outputDir: output,
    }),
    { flag: 'wx', mode: 0o600 },
  )
  const cli = (...args: string[]) =>
    execute(env.PERF_PLAYWRIGHT_CLI, ['--session', session, ...args], {
      cwd: root,
      timeout: 60000,
      maxBuffer: 8 * 1024 * 1024,
    })
  const bundle = await readFile(
    join(dirname(require.resolve('web-vitals')), 'web-vitals.iife.js'),
    'utf8',
  )
  const init = `${bundle}\n;globalThis.__vpLcp = null;webVitals.onLCP(metric => { globalThis.__vpLcp = metric.value; },{ reportAllChanges:true });`
  let opened = false
  try {
    await cli('open', 'about:blank', '--config', configPath)
    opened = true
    if (env.PERF_BROWSER_STORAGE_STATE)
      await cli('state-load', resolve(env.PERF_BROWSER_STORAGE_STATE))
    await cli('snapshot') // Fresh snapshot before the required performance API code; no element refs are guessed.
    const code = `async (page) => {
      await page.addInitScript({ content: ${JSON.stringify(init)} });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions',{ offline:false,latency:${env.PERF_NETWORK_LATENCY_MS},
        downloadThroughput:${(env.PERF_NETWORK_MBPS * 1000000) / 8},uploadThroughput:${(env.PERF_NETWORK_MBPS * 1000000) / 8} });
      const target = new URL(${JSON.stringify(env.PERF_FRONT_URL)});
      await page.goto(target.href,{ waitUntil:'domcontentloaded' });
      await page.locator(${JSON.stringify(env.PERF_FRONT_READY_SELECTOR)}).waitFor({ state:'visible',timeout:15000 });
      if (new URL(page.url()).pathname !== target.pathname) throw new Error('Target redirected; no authenticated chart measurement.');
      await page.waitForFunction(() => typeof globalThis.__vpLcp === 'number',{},{ timeout:15000 });
      await page.waitForTimeout(${env.PERF_BROWSER_SETTLE_MS});
      const result = await page.evaluate(() => ({ supported:PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint'),
        valueMs:globalThis.__vpLcp,fcpMs:performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
        ttfbMs:performance.getEntriesByType('navigation')[0].responseStart }));
      return { ...result,browserVersion:page.context().browser().version(),networkApplied:true };
    }`
    const response = await cli('--raw', 'run-code', code)
    const measurement = browserResult.parse(JSON.parse(response.stdout.trim()))
    const result = {
      format: 'vidaplena.browser-lcp.v1',
      status: 'parcial',
      referenceConformity: false,
      scope: env.PERF_BROWSER_SCOPE,
      measuredAt: new Date().toISOString(),
      path: new URL(env.PERF_FRONT_URL).pathname,
      cliVersion: version.stdout.trim(),
      library: 'web-vitals6.2.3',
      viewport: { width: 1365, height: 768 },
      network: {
        emulated: true,
        mbps: env.PERF_NETWORK_MBPS,
        latencyMs: env.PERF_NETWORK_LATENCY_MS,
      },
      observationAfterReadyMs: env.PERF_BROWSER_SETTLE_MS,
      ...measurement,
      limitation:
        'LCP observado em laboratório; validar alvo autenticado, infraestrutura e distribuição antes de homologação. Não mede tempo do servidor.',
    }
    const reportPath = join(output, `${session}.lcp.json`)
    await writeFile(reportPath, JSON.stringify(result, null, 2), {
      flag: 'wx',
      mode: 0o600,
    })
    return { reportPath, result }
  } finally {
    if (opened) await cli('close')
  }
}
