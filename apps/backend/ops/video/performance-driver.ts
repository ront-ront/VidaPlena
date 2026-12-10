import type { createVideoPerformanceFixture } from './performance-fixture'
import type { videoPerformancePolicy } from './performance-policy'

type Policy = ReturnType<typeof videoPerformancePolicy>
type Manifest = Awaited<
  ReturnType<
    Awaited<ReturnType<typeof createVideoPerformanceFixture>>['privateManifest']
  >
>
/** Private CLI script. Tokens remain in a0600 file, never in process arguments or returned telemetry. */
export function videoMeasurementCode(
  manifest: Manifest,
  origin: string,
  policy: Policy,
) {
  return `async (page) => {
    const browser = page.context().browser();
    const cases = ${JSON.stringify(manifest)};
    const origin = ${JSON.stringify(origin)};
    const timeoutMs = ${policy.targets['perf.video_connect_timeout_seconds'] * 1000};
    const intervalMs = ${policy.targets['perf.video_sample_interval_ms']};
    const participants = [], samples = [], capacity = [];
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const sample = async member => {
      if (!member.page) return { phase:'error',connectionState:null,streams:[] };
      return member.page.evaluate(() => globalThis.vpVideoHarness.sample()).catch(() => ({ phase:'error',connectionState:null,streams:[] }));
    };
    const quantiles = values => {
      const ordered = values.filter(Number.isFinite).sort((a,b) => a-b);
      const p = q => ordered.length ? ordered[Math.max(0,Math.ceil(ordered.length*q)-1)] : null;
      return { count:ordered.length,p50:p(.5),p95:p(.95),p99:p(.99),min:p(0),max:p(1) };
    };
    try {
      await Promise.all(cases.flatMap(item => item.actors.map(async actor => {
        const context = await browser.newContext({ permissions:['camera','microphone'],viewport:{width:1365,height:768} });
        const member = { pair:item.index,role:actor.role,context,page:null,pretest:null };
        participants.push(member);
        await context.addCookies([{ name:'vp_csrf',value:actor.csrf,url:origin,sameSite:'Lax' }]);
        const target = await context.newPage(); member.page = target;
        await target.goto(origin,{waitUntil:'domcontentloaded'});
        await target.waitForFunction(() => !!globalThis.vpVideoHarness);
        member.pretest = await target.evaluate(input => globalThis.vpVideoHarness.start(input),{
          ...actor,appointmentId:item.appointmentId,termVersion:item.termVersion,relay:${policy.env.PERF_VIDEO_FORCE_RELAY === 'true'}
        }).catch(() => null);
      })));
      const connectingUntil = Date.now()+timeoutMs;
      let current = [];
      do {
        current = await Promise.all(participants.map(sample));
        if (current.every(s => s.phase === 'connected')) break;
        await sleep(500);
      } while (Date.now()<connectingUntil);
      const connectedInitially = cases.filter(item => participants.filter(p => p.pair === item.index)
        .every(member => current[participants.indexOf(member)].phase === 'connected')).length;
      const started = Date.now();
      const warmupMs = ${policy.warmupSeconds * 1000}, steadyMs = ${policy.steadySeconds * 1000};
      do {
        const tick = Date.now();
        const rows = await Promise.all(participants.map(sample));
        if (tick-started >= warmupMs) {
          rows.forEach((value,index) => samples.push({pair:participants[index].pair,role:participants[index].role,...value}));
          capacity.push(cases.filter(item => participants.filter(p => p.pair === item.index)
            .every(member => rows[participants.indexOf(member)].phase === 'connected')).length);
        }
        await sleep(Math.max(1,intervalMs-(Date.now()-tick)));
      } while (Date.now()-started < warmupMs+steadyMs);
      const steadyEndedAt = new Date().toISOString();
      let adaptation = { scope:'instrumented_estimate',state:'not_run',audioPreserved:null,videoPaused:null };
      let recovery = { scope:'browser_offline',state:'not_run',observedOfflinePhase:null,recoveredMs:null,deadlineSeconds:null };
      if (${policy.env.PERF_VIDEO_EXERCISE_RECOVERY === 'true'} && connectedInitially === cases.length) {
        const heartbeat = Math.max(...participants.map(p => p.pretest?.heartbeatSeconds ?? 10));
        await Promise.all(participants.map(p => p.page.evaluate(() => globalThis.vpVideoHarness.forceLowEstimate())));
        await sleep(heartbeat*1000+500);
        const reduced = await Promise.all(participants.map(sample));
        const audio = reduced.every(s => s.microphoneEnabled && s.audioPriority);
        const paused = reduced.every(s => !s.cameraEnabled);
        adaptation = { scope:'instrumented_estimate',state:audio&&paused?'verified':'failed',audioPreserved:audio,videoPaused:paused };
        await Promise.all(participants.map(p => p.page.evaluate(() => globalThis.vpVideoHarness.restoreEstimate())));
        const member = participants[0], interrupted = Date.now();
        const deadline = member.pretest?.reconnectSeconds ?? 60;
        await member.context.setOffline(true); await sleep(2000);
        const offline = await sample(member);
        await member.context.setOffline(false);
        let restored = false;
        do {
          const rows = await Promise.all(participants.filter(p => p.pair===member.pair).map(sample));
          restored = rows.every(s => s.phase==='connected');
          if (restored) break;
          await sleep(500);
        } while (Date.now()-interrupted < deadline*1000);
        recovery = { scope:'browser_offline',state:restored?'verified':'failed',observedOfflinePhase:offline.phase,
          recoveredMs:restored?Date.now()-interrupted:null,deadlineSeconds:deadline };
      }
      const endpoints = participants.map(member => {
        const rows = samples.filter(s => s.pair===member.pair && s.role===member.role);
        const inbound = rows.flatMap(s => s.streams.filter(r=>r.direction==='inbound'&&r.kind==='video'));
        const audio = rows.flatMap(s => s.streams.filter(r=>r.direction==='inbound'&&r.kind==='audio'));
        return { pair:member.pair,role:member.role,pretest:member.pretest,
          connectedSamples:rows.filter(s=>s.phase==='connected').length,totalSamples:rows.length,
          connectionMs:quantiles(rows.map(s=>s.connectedMs)),iceRttMs:quantiles(rows.map(s=>s.iceRttMs)),
          videoFps:quantiles(inbound.map(s=>s.fps)),width:quantiles(inbound.map(s=>s.width)),height:quantiles(inbound.map(s=>s.height)),
          videoJitterMs:quantiles(inbound.map(s=>s.jitterMs)),audioJitterMs:quantiles(audio.map(s=>s.jitterMs)),
          packetsLost:quantiles(inbound.map(s=>s.packetsLost)),
          audioReceived:audio.some(s=>s.packets>0),
          phases:[...new Set(rows.map(s=>s.phase))],
          mediaErrors:[...new Set(rows.map(s=>s.mediaError).filter(Boolean))],
          httpFailureStatuses:[...new Set(rows.map(s=>s.httpFailureStatus).filter(value=>value!==null&&value!==undefined))],
          dtlsStates:[...new Set(rows.map(s=>s.dtlsState).filter(Boolean))],
          candidateTypes:[...new Set(rows.flatMap(s=>s.candidateTypes ?? []))],
          audioPrioritySamples:rows.filter(s=>s.audioPriority).length };
      });
      return { browserVersion:browser.version(),requestedPairs:cases.length,connectedInitially,
        failedPairs:cases.length-connectedInitially,failureRatePercent:(cases.length-connectedInitially)/cases.length*100,
        simultaneousPairs:{min:capacity.length?Math.min(...capacity):null,max:capacity.length?Math.max(...capacity):null},
        observedSteadySamples:capacity.length,disconnectedPairSamples:capacity.reduce((sum,count)=>sum+cases.length-count,0),steadyEndedAt,endpoints,adaptation,recovery };
    } finally {
      await Promise.all(participants.map(async member => {
        await member.page?.evaluate(() => globalThis.vpVideoHarness.stop()).catch(()=>undefined);
        await member.context.close();
      }));
    }
  }`
}
