"""Ensaio BE-005 exclusivo/descartável; não lê .env ou bancos existentes."""
import argparse
import datetime
import gzip
import hashlib
import json
import os
import pathlib
import re
import secrets
import shutil
import subprocess
import tempfile
import time
import uuid

REPO = pathlib.Path(__file__).resolve().parents[2]
BACKEND = REPO / 'apps/backend'
WORK = REPO / 'specs/_work'
parser = argparse.ArgumentParser()
parser.add_argument('--attempt', choices=['initial', 'retry', 'regression', 'final'], default='initial')
attempt = parser.parse_args().attempt
prefix = {'initial': '63-principal', 'retry': '65-principal-retry', 'regression': '66-principal-regression',
          'final': '67-principal-final'}[attempt]
REPORT = WORK / (prefix + '-verification.json')
BENCHMARK = WORK / '62-principal-snapshot-benchmark.json'
assert not REPORT.exists(), 'Preservar evidência anterior'
assert (attempt in ['regression', 'final']) == BENCHMARK.exists(), 'Benchmark anterior só é reutilizado na regressão'
owner = str(uuid.uuid4())
name = 'vidaplena-principal-' + owner
root = pathlib.Path(tempfile.mkdtemp(prefix='vidaplena-principal-'))
secret = secrets.token_hex(24)
image = 'sha256:1bea307dfb3ee30541a7acf7de14b58bcd6948da98e5d31a04c627c4d35ec64b'
capacity = 512 * 1024**2 + 16 * 1024**2 + 64 * 1024**2 + 65536
margin = 256 * 1024**2
record = {'spec': 'BE-005', 'started_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
          'owned_container': name, 'owned_directory': str(root), 'commands': [],
          'storage_limit_bytes': 5_000_000_000, 'pg_filesystem_capacity_bytes': capacity,
          'peak_conservative_bytes': capacity + margin, 'measurement_retries': 0}
env = {**os.environ, 'PATH': '/home/yan/.nvm/versions/node/v22.22.0/bin:' + os.environ['PATH'],
       'DOTENV_CONFIG_PATH': '/dev/null', 'TMPDIR': str(root / 'tmp')}
(root / 'tmp').mkdir()
code = 1
created = False


def docker(*args, **kwargs):
    return subprocess.run(['docker', *args], text=True, capture_output=True, check=True, **kwargs)


def measure():
    for attempt in range(3):
        result = subprocess.run(['du', '-s', '-B1', str(root)], capture_output=True, text=True)
        if result.returncode == 0:
            total = int(result.stdout.split()[0]) + capacity + margin
            record['peak_conservative_bytes'] = max(total, record['peak_conservative_bytes'])
            if total > record['storage_limit_bytes']:
                raise RuntimeError('STORAGE_BUDGET_EXCEEDED')
            return
        record['measurement_retries'] += 1
        time.sleep(.025)
    raise RuntimeError('STORAGE_MEASUREMENT_FAILED')


def run(stage, args):
    log = root / (stage + '.log')
    started = time.monotonic()
    with log.open('wb') as target:
        process = subprocess.Popen(args, cwd=BACKEND, env=env, stdout=target, stderr=subprocess.STDOUT)
        try:
            while process.poll() is None:
                measure()
                if time.monotonic() - started > 600:
                    raise RuntimeError('COMMAND_TIMEOUT')
                time.sleep(.5)
        except BaseException:
            process.terminate()
            try:
                process.wait(timeout=15)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
            raise
    raw = log.read_bytes().replace(secret.encode(), b'[REDACTED]')
    archive = WORK / (prefix + '-' + stage + '.log.gz')
    with archive.open('xb') as stream:
        stream.write(gzip.compress(raw, mtime=0))
    lines = raw.decode(errors='replace').splitlines()
    result = {'stage': stage, 'command': [str(a).replace(str(root), '<owned-temp>') for a in args],
              'exit_code': process.returncode, 'elapsed_seconds': time.monotonic() - started,
              'log_sha256': hashlib.sha256(raw).hexdigest(),
              'archive_sha256': hashlib.sha256(archive.read_bytes()).hexdigest(),
              'summary_lines': [line for line in lines if re.match(r'# (tests|pass|fail|skipped|duration_ms) ', line)],
              'failure_names': [line for line in lines if line.startswith('not ok')]}
    record['commands'].append(result)
    print(json.dumps(result), flush=True)
    if process.returncode:
        raise RuntimeError('FAILED_' + stage)


try:
    docker('run', '-d', '--name', name, '--label', 'vidaplena.principal=' + owner,
           '--read-only', '--tmpfs', '/var/lib/postgresql/data:rw,size=512m',
           '--tmpfs', '/var/run/postgresql:rw,size=64k', '--tmpfs', '/tmp:rw,size=16m',
           '--memory', '1g', '--memory-swap', '1g', '--cpus', '2',
           '-p', '127.0.0.1::5432', '-e', 'POSTGRES_PASSWORD=' + secret,
           '-e', 'POSTGRES_DB=principal_control_test', image,
           '-c', 'max_wal_size=128MB', '-c', 'min_wal_size=32MB')
    created = True
    port = docker('port', name, '5432/tcp').stdout.strip().rsplit(':', 1)[1]
    url = 'postgresql://postgres:' + secret + '@127.0.0.1:' + port + '/principal_control_test'
    env.update(TEST_DATABASE_URL=url, DATABASE_URL=url)
    for _ in range(120):
        if subprocess.run(['docker', 'exec', name, 'pg_isready', '-U', 'postgres'], capture_output=True).returncode == 0:
            break
        time.sleep(.25)
    else:
        raise RuntimeError('POSTGRES_NOT_READY')
    source = BACKEND / 'src/infrastructure/persistence/prisma/access-store.ts'
    legacy = subprocess.run(['git', 'show', 'ff2f7cb:apps/backend/src/infrastructure/persistence/prisma/access-store.ts'],
                            cwd=REPO, check=True, capture_output=True, text=True).stdout
    record['legacy_git_revision'] = subprocess.run(['git', 'rev-parse', 'ff2f7cb'], cwd=REPO, check=True, capture_output=True, text=True).stdout.strip()
    record['legacy_original_sha256'] = hashlib.sha256(legacy.encode()).hexdigest()
    legacy = re.sub(r"from '([^']+)'", lambda match: "from '" + str((source.parent / match[1]).resolve()) + "'" if match[1].startswith('.') else match[0], legacy)
    frozen = root / 'legacy-access-store.ts'
    frozen.write_text(legacy)
    run('migrations', ['yarn', 'prisma', 'migrate', 'deploy'])
    if attempt != 'final':
        run('snapshot', ['node', '--import', 'tsx', '--test', 'tests/integration/principal-snapshot.test.ts'])
    if attempt not in ['regression', 'final']:
        run('benchmark', ['node', '--import', 'tsx', 'tests/benchmarks/principal-snapshot.ts', str(BENCHMARK), str(frozen)])
    else:
        record['earlier_benchmark_sha256'] = hashlib.sha256(BENCHMARK.read_bytes()).hexdigest()
    files = ['identity', 'access', 'auth', 'audit', 'consent', 'consent-publication', 'reservations', 'booking',
             'care-links', 'clinical-records', 'clinical-evolutions', 'emergency-access',
             'management-indicators', 'management-reports', 'audit-queries', 'video-sessions',
             'recording-consent']
    if attempt == 'final':
        files = ['video-sessions']
    run('integration', ['node', '--import', 'tsx', '--test', '--test-concurrency=1',
                        *['tests/integration/' + file + '.test.ts' for file in files]])
    run('node', ['yarn', 'test'])
    run('lint', ['yarn', 'lint', 'src', 'tests', 'prisma', 'ops/performance', 'ops/video', '--formatter-enabled=false'])
    run('scope-lint', ['yarn', 'lint', 'src/infrastructure/persistence/prisma/access-store.ts',
                       'tests/integration/principal-snapshot.test.ts', 'tests/benchmarks/principal-snapshot.ts',
                       'tests/integration/care-links.test.ts', 'tests/integration/clinical-records.test.ts',
                       'tests/integration/emergency-access.test.ts', 'tests/integration/video-sessions.test.ts'])
    measure()
    code = 0
except BaseException as error:
    record['failure'] = type(error).__name__ + ':' + str(error).replace(secret, '[REDACTED]')
    print(record['failure'], flush=True)
finally:
    if created:
        label = docker('inspect', '--format', '{{ index .Config.Labels "vidaplena.principal" }}', name).stdout.strip()
        assert label == owner, 'Ownership mismatch'
        docker('rm', '-f', name)
    shutil.rmtree(root)
    absent = not docker('ps', '-a', '--filter', 'name=^/' + name + '$', '--format', '{{.ID}}').stdout.strip()
    record.update(exit_code=code, finished_at=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                  cleanup_verified=absent and not root.exists())
    record['source_sha256'] = hashlib.sha256((BACKEND / 'src/infrastructure/persistence/prisma/access-store.ts').read_bytes()).hexdigest()
    REPORT.write_text(json.dumps(record, indent=2) + '\n')
    print(json.dumps({'report': str(REPORT.relative_to(REPO)), 'exit_code': code,
                      'cleanup_verified': record['cleanup_verified'], 'peak_conservative_bytes': record['peak_conservative_bytes']}), flush=True)
raise SystemExit(code)
