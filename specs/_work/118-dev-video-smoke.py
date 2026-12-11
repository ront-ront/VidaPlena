"""One functional local video pair; no load/reference scenario or real-user records."""
import datetime, gzip, hashlib, json, os, pathlib, re, shlex, shutil, signal, subprocess, tempfile, time, uuid
REPO=pathlib.Path(__file__).resolve().parents[2]
BACKEND=REPO/'apps/backend'
WORK=REPO/'specs/_work'
REPORT=WORK/'118-dev-video-smoke.json'
assert not REPORT.exists()
root=pathlib.Path(tempfile.mkdtemp(prefix='vp-dev-video-smoke-',dir='/dev/shm'))
(root/'tmp').mkdir()
name='vp_dev_video_'+uuid.uuid4().hex+'_test'
env={**os.environ,'PATH':'/home/yan/.nvm/versions/node/v22.22.0/bin:'+os.environ['PATH'],'DOTENV_CONFIG_PATH':'/dev/null','TMPDIR':str(root/'tmp'),'npm_config_cache':str(root/'npm-cache'),'XDG_CACHE_HOME':str(root/'xdg-cache'),'XDG_CONFIG_HOME':str(root/'xdg-config')}
record={'scope':'functional local video, one synthetic pair/5s, no load test','startedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'temporaryRoot':str(root),'ownedControlDatabase':name,'budgetBytes':5000000000,'peakDirectoryBytes':0,'commands':[]}
created=False
code=1
url=None
wrapper=root/'playwright-cli.sh'
wrapper.write_text('#!/bin/sh\nexec '+shlex.quote('/home/yan/.nvm/versions/node/v22.22.0/bin/npx')+' --yes --package @playwright/cli@0.1.25 playwright-cli "$@"\n')
wrapper.chmod(0o700)

def stage(label,args,timeout=180):
 log=root/(label+'.log')
 with log.open('wb') as handle:
  proc=subprocess.Popen(args,cwd=BACKEND,env=env,stdout=handle,stderr=subprocess.STDOUT,start_new_session=True)
  start=time.monotonic()
  try:
   while proc.poll() is None:
    usage=subprocess.run(['du','-s','-B1',str(root)],capture_output=True,text=True)
    if usage.returncode==0:
     allocated=int(usage.stdout.split()[0]);record['peakDirectoryBytes']=max(record['peakDirectoryBytes'],allocated)
     if allocated>5000000000:raise RuntimeError('temporary_storage_budget')
    if time.monotonic()-start>timeout:raise RuntimeError(label+'_timeout')
    time.sleep(.5)
  finally:
   if proc.poll() is None:
    os.killpg(proc.pid,signal.SIGTERM)
    try:proc.wait(timeout=10)
    except subprocess.TimeoutExpired:os.killpg(proc.pid,signal.SIGKILL);proc.wait()
 raw=log.read_bytes()
 if url:raw=raw.replace(url.encode(),b'<isolated-test-database>')
 (WORK/('118-dev-video-'+label+'.log.gz')).write_bytes(gzip.compress(raw,mtime=0))
 summary=[l for l in raw.decode(errors='replace').splitlines() if re.match(r'# (tests|pass|fail|skipped) ',l)]
 record['commands'].append({'stage':label,'exitCode':proc.returncode,'summary':summary})
 print(json.dumps(record['commands'][-1]),flush=True)
 if proc.returncode:raise RuntimeError(label+'_failed')

try:
 stage('cli',[str(wrapper),'--version'],120)
 setup="""const fs=require('node:fs'),dotenv=require('dotenv'),{Client}=require('pg');const e=dotenv.parse(fs.readFileSync('.env','utf8'));const u=new URL(e.DATABASE_URL);const name=process.env.VP_VIDEO_CHECK_DB;if(!/^vp_dev_video_[a-f0-9]{32}_test$/.test(name))throw Error('name');(async()=>{const c=new Client({connectionString:u.toString()});try{await c.connect();await c.query('CREATE DATABASE "'+name+'"');u.pathname='/'+name;process.stdout.write(JSON.stringify({url:u.toString()}));}finally{await c.end();}})().catch(()=>{process.stderr.write('Isolated database setup failed');process.exitCode=1});"""
 env['VP_VIDEO_CHECK_DB']=name
 result=subprocess.run(['node','-e',setup],cwd=BACKEND,env=env,capture_output=True,text=True,check=True)
 url=json.loads(result.stdout)['url'];created=True
 env.update(TEST_DATABASE_URL=url,PERF_PLAYWRIGHT_CLI=str(wrapper),PERF_CHROMIUM_EXECUTABLE='/home/yan/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome',PERF_VIDEO_REPORT_OUTPUT=str(root/'video.result.json'))
 stage('functional',['node','--import','tsx','--test','tests/integration/video-performance.test.ts'],180)
 raw=(root/'video.result.json').read_bytes();data=json.loads(raw)
 assert data['connectedInitially']==1 and data['failedPairs']==0 and data['requestedCapacityMaintained']
 record['result']={k:data[k] for k in ['connectedInitially','failedPairs','requestedCapacityMaintained']}
 record['result']['bothEndpointsReceiveAudio']=all(e['audioReceived'] for e in data['endpoints'])
 record['result']['bothEndpointsReceiveVideo']=all(e['videoFps']['count']>0 for e in data['endpoints'])
 record['result']['dtlsConnected']=all('connected' in e['dtlsStates'] for e in data['endpoints'])
 record['result']['syntheticDevices']=True
 code=0
except Exception as error:
 record['failure']=type(error).__name__+':'+str(error).replace(url or '<absent>','<isolated-test-database>')
finally:
 if created:
  cleanup="""const fs=require('node:fs'),dotenv=require('dotenv'),{Client}=require('pg');const e=dotenv.parse(fs.readFileSync('.env','utf8'));const name=process.env.VP_VIDEO_CHECK_DB;if(!/^vp_dev_video_[a-f0-9]{32}_test$/.test(name))throw Error('name');(async()=>{const c=new Client({connectionString:e.DATABASE_URL});try{await c.connect();await c.query('DROP DATABASE "'+name+'"');const r=await c.query('SELECT count(*)::int AS count FROM pg_database WHERE datname=$1',[name]);if(r.rows[0].count!==0)throw Error('cleanup');}finally{await c.end();}})().catch(()=>{process.stderr.write('Isolated database cleanup failed');process.exitCode=1});"""
  cleanup_result=subprocess.run(['node','-e',cleanup],cwd=BACKEND,env=env,capture_output=True,text=True)
  record['controlDatabaseRemoved']=cleanup_result.returncode==0
  if cleanup_result.returncode:code=1
 shutil.rmtree(root)
 record.update(exitCode=code,temporaryRootRemoved=not root.exists(),finishedAt=datetime.datetime.now(datetime.timezone.utc).isoformat())
 REPORT.write_text(json.dumps(record,indent=2)+'\n')
 print(json.dumps({'exitCode':code,'temporaryRootRemoved':record['temporaryRootRemoved'],'controlDatabaseRemoved':record.get('controlDatabaseRemoved'),'result':record.get('result')}),flush=True)
raise SystemExit(code)
