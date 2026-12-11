"""Uma amostra pelo harness existente; requer login/MFA UI novo e privado."""
import datetime
import hashlib
import json
import os
import pathlib
import subprocess
import sys

REPO = pathlib.Path(__file__).resolve().parents[2]
s = json.loads((REPO / 'specs/_work/75-lcp-environment.json').read_text())
assert s['phase'] == 'ready'
kind, number = sys.argv[1:]
assert kind in ['medium', 'heavy'] and number in ['1', '2', '3']
root = pathlib.Path(s['owned_root'])
data = pathlib.Path(s['dataset_directory'])
state = root / 'output/playwright/auth-state.json'
assert state.exists()
out = REPO / 'apps/backend/ops/performance/evidence/application-lcp-20261211'
out.mkdir(exist_ok=True)
target = out / (kind + '-' + number + '.json')
assert not target.exists(), 'Não sobrescrever amostra anterior'
selector = 'div[data-clinical-workspace] section[aria-labelledby="timeline-title"] ol > li:first-child'
env = {**os.environ, 'PATH': '/home/yan/.nvm/versions/node/v22.22.0/bin:' + os.environ['PATH'],
       'DOTENV_CONFIG_PATH': '/dev/null', 'TMPDIR': str(root),
       'XDG_CACHE_HOME': str(root / 'xdg-cache'), 'XDG_CONFIG_HOME': str(root / 'xdg-config'),
       'XDG_RUNTIME_DIR': str(root / 'xdg-runtime'), 'PLAYWRIGHT_BROWSERS_PATH': '/home/yan/.cache/ms-playwright',
       'PERF_OUTPUT_DIR': str(data), 'PERF_PLAYWRIGHT_CLI': s['cli'],
       'PERF_CHROMIUM_EXECUTABLE': s['browser_executable'],
       'PERF_FRONT_URL': s['front_origin'] + '/prontuarios/' + s['subjects'][kind + 'PatientId'],
       'PERF_FRONT_READY_SELECTOR': selector, 'PERF_BROWSER_STORAGE_STATE': str(state),
       'PERF_BROWSER_SCOPE': 'application', 'PERF_BROWSER_SETTLE_MS': '1500',
       'PERF_NETWORK_MBPS': '50', 'PERF_NETWORK_LATENCY_MS': '40'}
p = subprocess.run(['node', '--import', 'tsx', 'ops/performance/cli.ts', 'browser'],
                   cwd=REPO / 'apps/backend', env=env, capture_output=True, text=True, timeout=180)
(root / 'logs' / ('sample-' + kind + '-' + number + '.log')).write_text(p.stdout + p.stderr)
if p.returncode:
    print(json.dumps({'sample': kind + '-' + number, 'exit_code': p.returncode, 'private_log_saved': True}))
    raise SystemExit(p.returncode)
event = next(json.loads(line) for line in p.stdout.splitlines() if line.startswith('{'))
report_path = pathlib.Path(event['reportPath'])
assert report_path.is_relative_to(data)
result = json.loads(report_path.read_text())
assert result['scope'] == 'application' and result['networkApplied'] and result['supported']
result.update(sourceRevision=s['source_revision'], dataset=s['dataset'],
              frontendMode='development', bundler='Turbopack', compilationCache='warmed',
              browserCache='fresh isolated context', concurrentBrowserUsers=1,
              authentication='normal UI login, TOTP MFA and refresh bootstrap; fresh state per sample',
              readySelector=selector, chartKind=kind, sample=int(number),
              sourceCopy=s['source_copy'], sourceLibrarySha256=hashlib.sha256((REPO / 'apps/backend/ops/performance/browser-lcp.ts').read_bytes()).hexdigest())
target.write_text(json.dumps(result, indent=2) + '\n')
# Do not reuse a rotated refresh cookie for the next browser context.
state.unlink()
print(json.dumps({'sample': kind + '-' + number, 'valueMs': result['valueMs'],
                  'fcpMs': result['fcpMs'], 'ttfbMs': result['ttfbMs'],
                  'scope': result['scope'], 'referenceConformity': False}))
