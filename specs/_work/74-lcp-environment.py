"""Fixture/servidores exclusivos BE-051; mantém vida até marcador CLOSE."""
import datetime
import gzip
import hashlib
import json
import os
import pathlib
import re
import secrets
import shlex
import shutil
import signal
import socket
import subprocess
import tempfile
import time
import urllib.request
import uuid

REPO = pathlib.Path(__file__).resolve().parents[2]
BACKEND = REPO / 'apps/backend'
WORK = REPO / 'specs/_work'
STATE = WORK / '75-lcp-environment.json'
assert not STATE.exists(), 'Não sobrescrever evidência anterior'
owner = str(uuid.uuid4())
root = pathlib.Path(tempfile.mkdtemp(prefix='vidaplena-lcp-', dir='/dev/shm'))
source = WORK / ('.lcp-source-' + owner)
source.mkdir(mode=0o700)
container = 'vidaplena-lcp-' + owner
password = secrets.token_hex(24)
capacity = 1_157_693_440
margin = 268_435_456
limit = 5_000_000_000
env = {**os.environ, 'PATH': '/home/yan/.nvm/versions/node/v22.22.0/bin:' + os.environ['PATH'],
       'TMPDIR': str(root), 'DOTENV_CONFIG_PATH': '/dev/null', 'NEXT_TELEMETRY_DISABLED': '1',
       'XDG_CACHE_HOME': str(root / 'xdg-cache'), 'XDG_CONFIG_HOME': str(root / 'xdg-config'),
       'XDG_RUNTIME_DIR': str(root / 'xdg-runtime'), 'PLAYWRIGHT_BROWSERS_PATH': '/home/yan/.cache/ms-playwright',
       'npm_config_cache': str(root / 'npm-cache'), 'npm_config_userconfig': '/dev/null',
       'npm_config_registry': 'https://registry.npmjs.org'}
for name in ['xdg-cache', 'xdg-config', 'xdg-runtime', 'logs', 'output/playwright', 'next-cache']:
    (root / name).mkdir(parents=True, mode=0o700)
processes = []
created = False
record = {'spec': 'BE-051 application LCP', 'phase': 'preflight', 'owner': owner,
          'source_revision': subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=REPO, capture_output=True, text=True, check=True).stdout.strip(),
          'started_at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'owned_root': str(root),
          'owned_source_copy': str(source), 'owned_container': container, 'wrapper_pid': os.getpid(),
          'budget_bytes': limit, 'postgres_capacity_bytes': capacity, 'margin_bytes': margin,
          'peak_conservative_bytes': capacity + margin, 'measurement_retries': 0,
          'referenceConformity': False, 'commands': []}
code = 1


def save():
    STATE.write_text(json.dumps(record, indent=2) + '\n')


def docker(*args, **kwargs):
    return subprocess.run(['docker', *args], text=True, capture_output=True, check=True, **kwargs).stdout.strip()


def measure():
    for attempt in range(3):
        result = subprocess.run(['du', '-s', '-B1', str(root), str(source)], capture_output=True, text=True)
        if result.returncode == 0:
            total = sum(int(line.split()[0]) for line in result.stdout.splitlines()) + capacity + margin
            record['peak_conservative_bytes'] = max(record['peak_conservative_bytes'], total)
            if total > limit:
                raise RuntimeError('STORAGE_BUDGET_EXCEEDED')
            return
        record['measurement_retries'] += 1
        time.sleep(.025)
    raise RuntimeError('STORAGE_MEASUREMENT_FAILED')


def start(stage, args, cwd=BACKEND):
    log = root / 'logs' / (stage + '.log')
    handle = log.open('wb')
    process = subprocess.Popen(args, cwd=cwd, env=env, stdout=handle, stderr=subprocess.STDOUT, start_new_session=True)
    handle.close()
    processes.append((stage, process, log))
    record['commands'].append({'stage': stage, 'pid': process.pid})
    return process


def run(stage, args, cwd=BACKEND):
    record['phase'] = stage
    save()
    process = start(stage, args, cwd)
    deadline = time.monotonic() + 600
    while process.poll() is None:
        measure()
        save()
        if time.monotonic() > deadline:
            raise RuntimeError('TIMEOUT_' + stage)
        time.sleep(1)
    record['commands'][-1]['exit_code'] = process.returncode
    if process.returncode:
        raise RuntimeError('FAILED_' + stage)


def owned_runtime():
    found = []
    for proc in pathlib.Path('/proc').iterdir():
        if not proc.name.isdigit() or int(proc.name) == os.getpid():
            continue
        try:
            cmd = (proc / 'cmdline').read_bytes()
            cwd = str((proc / 'cwd').resolve())
            if str(root).encode() in cmd or str(source).encode() in cmd or cwd.startswith(str(root)) or cwd.startswith(str(source)):
                found.append(int(proc.name))
        except (FileNotFoundError, PermissionError, ProcessLookupError):
            pass
    return found


save()
try:
    assert os.statvfs('/dev/shm').f_bavail * os.statvfs('/dev/shm').f_frsize > limit
    files = subprocess.run(['git', 'ls-files', '-z', 'apps/frontend/src', 'apps/frontend/public'], cwd=REPO, capture_output=True, check=True).stdout.split(b'\0')
    hashes = []
    for raw in files:
        if not raw:
            continue
        path = pathlib.Path(os.fsdecode(raw))
        original = REPO / path
        assert original.is_file() and not original.is_symlink()
        relative = path.relative_to('apps/frontend')
        target = source / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(original, target)
        digest = hashlib.sha256(original.read_bytes()).hexdigest()
        assert hashlib.sha256(target.read_bytes()).hexdigest() == digest
        hashes.append(str(relative) + '\0' + digest)
    for name in ['package.json', 'next.config.ts', 'tsconfig.json', 'postcss.config.mjs', 'AGENTS.md']:
        shutil.copyfile(REPO / 'apps/frontend' / name, source / name)
    (source / '.next').symlink_to(root / 'next-cache', target_is_directory=True)
    # Generated workers resolve modules from the physical cache location.
    (root / 'next-cache/node_modules').symlink_to(REPO / 'node_modules', target_is_directory=True)
    assert (source / '.next').resolve() == root / 'next-cache'
    record['source_copy'] = {'files': len(hashes), 'sha256': hashlib.sha256('\n'.join(hashes).encode()).hexdigest(), 'src_public_identical': True, 'cache_isolated': True}
    run('tools', ['npm', 'install', '--prefix', str(root / 'tools'), '--no-audit', '--no-fund', '--ignore-scripts', '--package-lock=false', '@playwright/cli@0.1.25'], cwd=root)
    package = root / 'tools/node_modules/@playwright/cli/package.json'
    metadata = json.loads(package.read_text())
    assert metadata['version'] == '0.1.25'
    entry = package.parent / metadata['bin']['playwright-cli']
    shim = root / 'playwright-cli'
    shim.write_text('#!/bin/sh\nexec /home/yan/.nvm/versions/node/v22.22.0/bin/node ' + shlex.quote(str(entry)) + ' "$@"\n')
    shim.chmod(0o700)
    record['cli'] = str(shim)
    record['cli_version'] = metadata['version']
    image = 'sha256:1bea307dfb3ee30541a7acf7de14b58bcd6948da98e5d31a04c627c4d35ec64b'
    docker('run', '-d', '--pull=never', '--name', container, '--label', 'vidaplena.lcp=' + owner,
           '--read-only', '--log-driver=none', '--memory=2147483648', '--memory-swap=2147483648', '--cpus=2',
           '--shm-size=67108864', '--tmpfs', '/var/lib/postgresql/data:rw,size=1073741824',
           '--tmpfs', '/var/run/postgresql:rw,size=65536', '--tmpfs', '/tmp:rw,size=16777216',
           '-p', '127.0.0.1::5432', '-e', 'POSTGRES_PASSWORD', '-e', 'POSTGRES_DB=lcp_control_test', image,
           'postgres', '-c', 'max_wal_size=128MB', '-c', 'min_wal_size=32MB', env={**os.environ, 'POSTGRES_PASSWORD': password})
    created = True
    for _ in range(100):
        if subprocess.run(['docker', 'exec', container, 'pg_isready', '-U', 'postgres'], capture_output=True).returncode == 0:
            break
        time.sleep(.2)
    else:
        raise RuntimeError('POSTGRES_NOT_READY')
    port = docker('port', container, '5432/tcp').rsplit(':', 1)[1]
    database_url = 'postgresql://postgres:' + password + '@127.0.0.1:' + port + '/lcp_control_test'
    data = root / 'dataset'
    env.update(DATABASE_URL=database_url, PERF_DATABASE_URL=database_url, PERF_OUTPUT_DIR=str(data), PERF_PROFILE='local-5gb-base', PERF_REDUCED_DATASET='true', PERF_BASE_DATE=(datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=1)).date().isoformat())
    run('migrations', ['yarn', 'prisma', 'migrate', 'deploy'])
    run('seed', ['node', '--import', 'tsx', 'ops/performance/cli.ts', 'seed'])
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        front_port = sock.getsockname()[1]
    origin = 'http://127.0.0.1:' + str(front_port)
    private = data / 'private-config.json'
    config = json.loads(private.read_text())
    config['CORS_ORIGINS'] = origin
    private.write_text(json.dumps(config))
    api = start('api', ['node', '--import', 'tsx', 'ops/performance/server.ts'])
    api_log = root / 'logs/api.log'
    api_port = None
    for _ in range(120):
        if api.poll() is not None:
            raise RuntimeError('API_EXITED')
        for line in api_log.read_text().splitlines():
            try:
                event = json.loads(line)
                if event.get('event') == 'performance.server_ready':
                    api_port = event['port']
            except json.JSONDecodeError:
                pass
        if api_port:
            break
        measure()
        time.sleep(.5)
    assert api_port, 'API_NOT_READY'
    env['NEXT_PUBLIC_API_ORIGIN'] = 'http://127.0.0.1:' + str(api_port)
    frontend = start('frontend', ['node', str(REPO / 'node_modules/next/dist/bin/next'), 'dev', '--hostname', '127.0.0.1', '--port', str(front_port)], cwd=source)
    record.update(phase='frontend-starting', front_origin=origin, api_origin=env['NEXT_PUBLIC_API_ORIGIN'], dataset_directory=str(data), browser_executable='/home/yan/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome')
    save()
    for _ in range(180):
        if frontend.poll() is not None:
            raise RuntimeError('FRONTEND_EXITED')
        try:
            response = urllib.request.urlopen(origin + '/login', timeout=2)
            if response.status == 200:
                break
        except (OSError, TimeoutError):
            pass
        measure()
        time.sleep(.5)
    else:
        raise RuntimeError('FRONTEND_NOT_READY')
    manifest = json.loads((data / 'dataset.json').read_text())
    record['dataset'] = {k: manifest[k] for k in ['profile', 'seed', 'baseDate', 'fingerprint', 'schema', 'counts']}
    record['subjects'] = {k: manifest['subjects'][k] for k in ['heavyPatientId', 'mediumPatientId']}
    record.update(phase='ready', frontend_mode='development', cache_condition='compilation warmed by normal requests')
    save()
    print(json.dumps({'phase': 'ready', 'front_origin': origin, 'api_origin': record['api_origin']}), flush=True)
    deadline = time.monotonic() + 1800
    while not (root / 'CLOSE').exists():
        measure()
        save()
        assert api.poll() is None and frontend.poll() is None, 'SERVER_EXITED'
        if time.monotonic() > deadline:
            raise RuntimeError('UI_PREPARATION_TIMEOUT')
        time.sleep(2)
    code = 0
except BaseException as error:
    record['failure'] = (type(error).__name__ + ':' + str(error)).replace(password, '[REDACTED]')
finally:
    record['phase'] = 'cleaning'
    save()
    if record.get('cli'):
        sessions = {'vp-lcp-' + owner[:8] + '-auth'}
        for config in root.glob('**/vp-m4-lcp-*.config.json'):
            sessions.add(config.name.removesuffix('.config.json'))
        for session in sessions:
            subprocess.run([record['cli'], '--session', session, 'close'], cwd=root, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
    for stage, process, log in reversed(processes):
        if process.poll() is None:
            try:
                os.killpg(process.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
            try:
                process.wait(timeout=15)
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGKILL)
                process.wait()
    for pid in owned_runtime():
        try:
            os.kill(pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
    for _ in range(50):
        if not owned_runtime():
            break
        time.sleep(.2)
    assert not owned_runtime(), 'OWN_RUNTIME_STILL_ACTIVE'
    if created:
        assert docker('inspect', '--format', '{{index .Config.Labels "vidaplena.lcp"}}', container) == owner
        docker('rm', '-f', '-v', container)
    assert not docker('ps', '-a', '--filter', 'name=^/' + container + '$', '--format', '{{.ID}}')
    # No snapshots, storage state, secrets or UI traces are preserved.
    for name in ['tools', 'migrations', 'seed', 'api', 'frontend']:
        log = root / 'logs' / (name + '.log')
        if log.exists():
            raw = log.read_bytes().replace(password.encode(), b'[REDACTED]')
            (WORK / ('75-lcp-' + name + '.log.gz')).write_bytes(gzip.compress(raw, mtime=0))
    shutil.rmtree(source)
    shutil.rmtree(root)
    record.update(phase='terminal', exit_code=code, own_source_absent=not source.exists(), own_root_absent=not root.exists(), exact_container_absent=True, own_runtime_absent=True, finished_at=datetime.datetime.now(datetime.timezone.utc).isoformat())
    save()
    print(json.dumps({'phase': 'terminal', 'exit_code': code, 'cleanup_verified': record['own_root_absent'] and record['own_source_absent']}), flush=True)
raise SystemExit(code)
