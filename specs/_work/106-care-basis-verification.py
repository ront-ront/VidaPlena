"""Sondagem/regressão BE-030/P-109 em banco e diretório exclusivos até5GB."""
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
import signal
import subprocess
import tempfile
import time
import uuid

REPO = pathlib.Path(__file__).resolve().parents[2]
BACKEND = REPO / 'apps/backend'
WORK = REPO / 'specs/_work'
parser = argparse.ArgumentParser()
parser.add_argument('--mode', choices=['probe', 'compare', 'regression'], required=True)
parser.add_argument('--attempt', default='first', choices=['first', 'retry', 'final'])
args = parser.parse_args()
mode = args.mode
suffix = '' if args.attempt == 'first' else '-' + args.attempt
REPORT = WORK / ('106-care-basis-' + mode + suffix + '-verification.json')
BENCHMARK = WORK / ('107-care-basis-baseline.json' if mode == 'probe' else '107-care-basis-comparison.json')
assert not REPORT.exists(), 'Preservar evidência anterior'
assert (mode == 'regression') == BENCHMARK.exists(), 'Somente regressão reutiliza benchmark anterior'
owner = str(uuid.uuid4())
name = 'vidaplena-carebasis-' + owner
root = pathlib.Path(tempfile.mkdtemp(prefix='vidaplena-carebasis-', dir='/dev/shm'))
secret = secrets.token_hex(24)
capacity = 512 * 1024**2 + 16 * 1024**2 + 64 * 1024**2 + 65536
margin = 268435456
env = {**os.environ, 'PATH': '/home/yan/.nvm/versions/node/v22.22.0/bin:' + os.environ['PATH'],
       'DOTENV_CONFIG_PATH': '/dev/null', 'TMPDIR': str(root / 'tmp')}
(root / 'tmp').mkdir()
record = {'spec': 'BE-030/P-109', 'mode': mode, 'started_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
          'owned_container': name, 'owned_directory': str(root), 'budget_bytes': 5_000_000_000,
          'postgres_capacity_bytes': capacity, 'margin_bytes': margin,
          'peak_conservative_bytes': capacity + margin, 'measurement_retries': 0, 'commands': []}
groups = []
created = False
code = 1


def docker(*args, **kwargs):
    return subprocess.run(['docker', *args], capture_output=True, text=True, check=True, **kwargs).stdout.strip()


def measure():
    for attempt in range(3):
        result = subprocess.run(['du', '-s', '-B1', str(root)], capture_output=True, text=True)
        if result.returncode == 0:
            total = int(result.stdout.split()[0]) + capacity + margin
            record['peak_conservative_bytes'] = max(total, record['peak_conservative_bytes'])
            assert total <= record['budget_bytes'], 'STORAGE_BUDGET_EXCEEDED'
            return
        record['measurement_retries'] += 1
        time.sleep(.025)
    raise RuntimeError('STORAGE_MEASUREMENT_FAILED')


def members(group):
    result = subprocess.run(['ps', '-eo', 'pgid=,stat='], capture_output=True, text=True, check=True)
    return any(int(parts[0]) == group and not parts[1].startswith(('Z', 'X'))
               for line in result.stdout.splitlines() if len(parts := line.split()) >= 2)


def drain(group):
    if members(group):
        os.killpg(group, signal.SIGTERM)
        for _ in range(50):
            if not members(group):
                break
            time.sleep(.1)
    if members(group):
        os.killpg(group, signal.SIGKILL)
        for _ in range(50):
            if not members(group):
                break
            time.sleep(.1)
    assert not members(group), 'OWN_CHILD_GROUP_ACTIVE'


def run(stage, args):
    log = root / (stage + '.log')
    started = time.monotonic()
    with log.open('wb') as handle:
        process = subprocess.Popen(args, cwd=BACKEND, env=env, stdout=handle, stderr=subprocess.STDOUT, start_new_session=True)
        groups.append(process.pid)
        try:
            while process.poll() is None:
                measure()
                if time.monotonic() - started > 600:
                    raise RuntimeError('TIMEOUT_' + stage)
                time.sleep(.5)
        finally:
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=15)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()
            drain(process.pid)
    raw = log.read_bytes().replace(secret.encode(), b'[REDACTED]')
    archive = WORK / ('106-care-basis-' + mode + suffix + '-' + stage + '.log.gz')
    with archive.open('xb') as stream:
        stream.write(gzip.compress(raw, mtime=0))
    lines = raw.decode(errors='replace').splitlines()
    result = {'stage': stage, 'command': [str(a).replace(str(root), '<owned-temp>') for a in args],
              'exit_code': process.returncode, 'elapsed_seconds': time.monotonic() - started,
              'log_sha256': hashlib.sha256(raw).hexdigest(), 'archive_sha256': hashlib.sha256(archive.read_bytes()).hexdigest(),
              'summary_lines': [line for line in lines if re.match(r'# (tests|pass|fail|skipped|duration_ms) ', line)],
              'failure_names': [line for line in lines if line.startswith('not ok')]}
    record['commands'].append(result)
    print(json.dumps(result), flush=True)
    if process.returncode:
        raise RuntimeError('FAILED_' + stage)


try:
    image = 'sha256:1bea307dfb3ee30541a7acf7de14b58bcd6948da98e5d31a04c627c4d35ec64b'
    docker('run', '-d', '--pull=never', '--name', name, '--label', 'vidaplena.carebasis=' + owner,
           '--read-only', '--log-driver=none', '--tmpfs', '/var/lib/postgresql/data:rw,size=512m',
           '--tmpfs', '/var/run/postgresql:rw,size=64k', '--tmpfs', '/tmp:rw,size=16m', '--shm-size=67108864',
           '--memory=1073741824', '--memory-swap=1073741824', '--cpus=2',
           '-p', '127.0.0.1::5432', '-e', 'POSTGRES_PASSWORD', '-e', 'POSTGRES_DB=carebasis_control_test',
           image, 'postgres', '-c', 'max_wal_size=128MB', '-c', 'min_wal_size=32MB',
           env={**os.environ, 'POSTGRES_PASSWORD': secret})
    created = True
    for _ in range(100):
        if subprocess.run(['docker', 'exec', name, 'pg_isready', '-U', 'postgres'], capture_output=True).returncode == 0:
            break
        time.sleep(.2)
    else:
        raise RuntimeError('POSTGRES_NOT_READY')
    port = docker('port', name, '5432/tcp').rsplit(':', 1)[1]
    url = 'postgresql://postgres:' + secret + '@127.0.0.1:' + port + '/carebasis_control_test'
    env.update(TEST_DATABASE_URL=url, DATABASE_URL=url)
    source = BACKEND / 'src/application/use-cases/manage-care-links.ts'
    legacy = subprocess.run(['git', 'show', 'a1636ec:apps/backend/src/application/use-cases/manage-care-links.ts'], cwd=REPO, capture_output=True, text=True, check=True).stdout
    record['legacy_revision'] = 'a1636ec'
    record['legacy_original_sha256'] = hashlib.sha256(legacy.encode()).hexdigest()
    domain_path = BACKEND / 'src/domain/rules/care-link.ts'
    domain = subprocess.run(['git', 'show', 'a1636ec:apps/backend/src/domain/rules/care-link.ts'], cwd=REPO, capture_output=True, text=True, check=True).stdout
    record['legacy_domain_original_sha256'] = hashlib.sha256(domain.encode()).hexdigest()
    temporal = subprocess.run(['node', '-p', "require.resolve('@js-temporal/polyfill')"], cwd=BACKEND, env=env, capture_output=True, text=True, check=True).stdout.strip()
    frozen_domain = root / 'legacy-care-link.ts'
    frozen_domain.write_text(domain.replace("'@js-temporal/polyfill'", "'" + temporal + "'"))
    def legacy_import(match):
        name = match[1]
        if name == '../../domain/rules/care-link':
            return "from '" + str(frozen_domain) + "'"
        return "from '" + str((source.parent / name).resolve()) + "'" if name.startswith('.') else match[0]
    legacy = re.sub(r"from '([^']+)'", legacy_import, legacy)
    frozen = root / 'legacy-manage-care-links.ts'
    frozen.write_text(legacy)
    run('migrations', ['yarn', 'prisma', 'migrate', 'deploy'])
    if mode != 'regression':
        run('benchmark', ['node', '--import', 'tsx', 'tests/benchmarks/care-basis.ts', str(BENCHMARK), str(frozen)])
    else:
        record['earlier_benchmark_sha256'] = hashlib.sha256(BENCHMARK.read_bytes()).hexdigest()
    if mode in ['compare', 'regression']:
        files = ['care-links', 'clinical-records', 'emergency-access', 'imported-history',
                 'clinical-evolutions', 'evolution-drafts', 'clinical-alerts', 'clinical-documents',
                 'prescriptions', 'exam-orders', 'exam-results', 'patient-publications', 'session-files', 'video-sessions']
        if mode == 'regression':
            files = ['evolution-drafts']
        run('integration', ['node', '--import', 'tsx', '--test', '--test-concurrency=1',
                            *['tests/integration/' + f + '.test.ts' for f in files]])
        run('node', ['yarn', 'test'])
        run('lint', ['yarn', 'lint', 'src', 'tests', 'prisma', 'ops/performance', 'ops/video', '--formatter-enabled=false'])
        run('scope-lint', ['yarn', 'lint', 'src/domain/rules/care-link.ts',
                           'src/application/use-cases/manage-care-links.ts', 'tests/care-basis.test.ts',
                           'tests/support/care-basis.ts', 'tests/benchmarks/care-basis.ts',
                           'tests/integration/evolution-drafts.test.ts'])
    measure()
    code = 0
except BaseException as error:
    record['failure'] = (type(error).__name__ + ':' + str(error)).replace(secret, '[REDACTED]')
finally:
    for group in groups:
        drain(group)
    if created:
        assert docker('inspect', '--format', '{{index .Config.Labels "vidaplena.carebasis"}}', name) == owner
        docker('rm', '-f', '-v', name)
    shutil.rmtree(root)
    assert not docker('ps', '-a', '--filter', 'name=^/' + name + '$', '--format', '{{.ID}}')
    record.update(exit_code=code, cleanup_verified=not root.exists(), own_groups_drained=True,
                  finished_at=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                  product_source_sha256=hashlib.sha256((BACKEND / 'src/application/use-cases/manage-care-links.ts').read_bytes()).hexdigest())
    REPORT.write_text(json.dumps(record, indent=2) + '\n')
    print(json.dumps({'mode': mode, 'exit_code': code, 'cleanup_verified': record['cleanup_verified'],
                      'peak_conservative_bytes': record['peak_conservative_bytes']}), flush=True)
raise SystemExit(code)
