"""Executa apenas BE-051/base no runner já validado, com recursos exclusivos."""
import datetime
import gzip
import hashlib
import json
import os
import pathlib
import re
import shutil
import signal
import subprocess
import tarfile
import tempfile
import time
import urllib.parse

REPO = pathlib.Path(__file__).resolve().parents[2]
BACKEND = REPO / 'apps/backend'
WORK = REPO / 'specs/_work'
STATE = WORK / '111-api-care-basis-retest.json'
OUTPUT = BACKEND / 'ops/performance/evidence/local-5gb-after-be030-base-20261211'
assert not STATE.exists() and not OUTPUT.exists(), 'Preservar relatórios anteriores'
root = pathlib.Path(tempfile.mkdtemp(prefix='vidaplena-perf-after-be030-', dir='/dev/shm'))
tools = root / 'tools'
tools.mkdir()
archive = tools / 'k6.tar.gz'
binary = tools / 'k6'
log = root / 'runner.log'
url = 'https://github.com/grafana/k6/releases/download/v1.8.3/k6-v1.8.3-linux-amd64.tar.gz'
expected = 'c4f9525c6fbd544a27e9bd72edbb318627ecdb16a4b9cd0ffd8b6ea1006bd8a3'
record = {'spec': 'BE-051 after BE-030/P-109', 'phase': 'preflight', 'scenario': 'base',
          'started_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
          'source_revision': subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=REPO, capture_output=True, text=True, check=True).stdout.strip(),
          'temporary_parent': str(root), 'report_directory': str(OUTPUT),
          'k6_release': url, 'k6_archive_sha256': expected, 'referenceConformity': False,
          'wrapper_pid': os.getpid(), 'previous_report': 'apps/backend/ops/performance/evidence/local-5gb-after-be010-base-20261211/base.report.json'}
process = None
container = None
owner = None
code = 1


def save():
    STATE.write_text(json.dumps(record, indent=2) + '\n')


def own_processes():
    found = []
    for entry in pathlib.Path('/proc').iterdir():
        if not entry.name.isdigit() or int(entry.name) == os.getpid():
            continue
        try:
            if str(root).encode() in (entry / 'cmdline').read_bytes():
                found.append(int(entry.name))
        except (FileNotFoundError, PermissionError, ProcessLookupError):
            pass
    return found


def docker(*args):
    return subprocess.run(['docker', *args], capture_output=True, text=True, check=True).stdout.strip()


save()
try:
    subprocess.run(['curl', '-fLsS', '--max-time', '120', url, '-o', str(archive)], check=True)
    assert hashlib.sha256(archive.read_bytes()).hexdigest() == expected, 'K6_CHECKSUM_MISMATCH'
    with tarfile.open(archive) as tar:
        member = tar.extractfile('k6-v1.8.3-linux-amd64/k6')
        assert member is not None
        with binary.open('xb') as target:
            shutil.copyfileobj(member, target)
    binary.chmod(0o700)
    archive.unlink()
    env = {**os.environ, 'PATH': '/home/yan/.nvm/versions/node/v22.22.0/bin:' + os.environ['PATH'],
           'DOTENV_CONFIG_PATH': '/dev/null', 'TMPDIR': str(root), 'PERF_K6_BIN': str(binary),
           'PERF_LOCAL_REPORT_DIR': str(OUTPUT), 'PERF_LOCAL_SCENARIOS': 'base'}
    with log.open('wb') as target:
        process = subprocess.Popen(['node', '--import', 'tsx', 'ops/performance/local-run.ts'],
                                   cwd=BACKEND, env=env, stdout=target, stderr=subprocess.STDOUT,
                                   start_new_session=True)
        record.update(phase='running', runner_pid=process.pid)
        save()
        deadline = time.monotonic() + 1500
        stage = None
        while process.poll() is None:
            if container is None:
                for config in root.glob('vidaplena-perf5gb-*/dataset/private-config.json'):
                    try:
                        data = json.loads(config.read_text())
                        database = urllib.parse.urlparse(data['DATABASE_URL']).path
                        match = re.fullmatch(r'/perf_([a-f0-9]{32})_test', database)
                        assert match
                        raw = match[1]
                        owner = '-'.join([raw[:8], raw[8:12], raw[12:16], raw[16:20], raw[20:]])
                        container = 'vidaplena-perf5gb-' + owner
                        assert docker('inspect', '--format', '{{index .Config.Labels "vidaplena.perf5gb"}}', container) == owner
                        record.update(owned_container=container, owned_inner_directory=str(config.parent.parent))
                    except (json.JSONDecodeError, FileNotFoundError):
                        pass
            latest_stage = stage
            for line in log.read_text(errors='replace').splitlines():
                try:
                    event = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if event.get('event') == 'performance.local_stage':
                    latest_stage = event['stage']
            if latest_stage != stage:
                stage = latest_stage
                record['stage'] = stage
                print(json.dumps({'stage': stage, 'runner_pid': process.pid}), flush=True)
            save()
            if time.monotonic() > deadline:
                process.send_signal(signal.SIGTERM)
                raise RuntimeError('RUNNER_TIMEOUT')
            time.sleep(2)
        record['runner_exit_code'] = process.returncode
    cleanup = json.loads((OUTPUT / 'cleanup.json').read_text())
    record['runner_cleanup'] = cleanup
    assert process.returncode == 0 and all(x['cleanupVerified'] and x['validReport'] for x in cleanup), 'RUNNER_FAILED'
    current = json.loads((OUTPUT / 'base.report.json').read_text())
    before = json.loads((REPO / record['previous_report']).read_text())
    record['current_report_sha256'] = hashlib.sha256((OUTPUT / 'base.report.json').read_bytes()).hexdigest()
    record['previous_report_sha256'] = hashlib.sha256((REPO / record['previous_report']).read_bytes()).hexdigest()
    # Full reports remain the source of truth; comparison is performed after cleanup.
    record['result_recorded'] = True
    code = 0
except BaseException as error:
    record['failure'] = type(error).__name__ + ':' + str(error)
finally:
    if process is not None and process.poll() is None:
        process.send_signal(signal.SIGTERM)
        try:
            process.wait(timeout=30)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
    # Only exact exclusive path identifies these runtime processes; wait for child cleanup.
    for _ in range(50):
        if not own_processes():
            break
        time.sleep(.2)
    for pid in own_processes():
        try:
            os.kill(pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
    for _ in range(50):
        if not own_processes():
            break
        time.sleep(.2)
    assert not own_processes(), 'OWN_RUNTIME_STILL_ACTIVE'
    if container:
        remaining = docker('ps', '-a', '--filter', 'name=^/' + container + '$', '--format', '{{.ID}}')
        if remaining:
            assert docker('inspect', '--format', '{{index .Config.Labels "vidaplena.perf5gb"}}', container) == owner
            docker('rm', '-f', '-v', container)
        assert not docker('ps', '-a', '--filter', 'name=^/' + container + '$', '--format', '{{.ID}}')
    if log.exists():
        raw = log.read_bytes()
        (WORK / '111-api-care-basis-runner.log.gz').write_bytes(gzip.compress(raw, mtime=0))
        record['runner_log_sha256'] = hashlib.sha256(raw).hexdigest()
    shutil.rmtree(root)
    record.update(phase='terminal', exit_code=code, own_directory_absent=not root.exists(),
                  own_runtime_processes_absent=True, temporary_binary_removed=not binary.exists(),
                  exact_docker_listing_empty=bool(container),
                  finished_at=datetime.datetime.now(datetime.timezone.utc).isoformat())
    save()
    print(json.dumps({'exit_code': code, 'result_recorded': record.get('result_recorded'),
                      'own_directory_absent': record['own_directory_absent']}), flush=True)
raise SystemExit(code)
