"""Comandos nativos Playwright CLI na fixture75; saída sem credenciais/MFA."""
import json
import os
import pathlib
import re
import subprocess
import sys
import time

REPO = pathlib.Path(__file__).resolve().parents[2]
STATE = REPO / 'specs/_work/75-lcp-environment.json'
s = json.loads(STATE.read_text())
assert s['phase'] == 'ready', 'Aguardar ambiente pronto'
root = pathlib.Path(s['owned_root'])
output = root / 'output/playwright'
session = 'vp-lcp-' + s['owner'][:8] + '-auth'
env = {**os.environ, 'PATH': '/home/yan/.nvm/versions/node/v22.22.0/bin:' + os.environ['PATH'],
       'TMPDIR': str(root), 'DOTENV_CONFIG_PATH': '/dev/null',
       'XDG_CACHE_HOME': str(root / 'xdg-cache'), 'XDG_CONFIG_HOME': str(root / 'xdg-config'),
       'XDG_RUNTIME_DIR': str(root / 'xdg-runtime'), 'PLAYWRIGHT_BROWSERS_PATH': '/home/yan/.cache/ms-playwright'}
account = next(a for a in json.loads((pathlib.Path(s['dataset_directory']) / 'fixture-access.json').read_text())['accounts'] if a['purpose'] == 'professional')
hidden = [account['password']]
secret_path = output / 'mfa-secret'
if secret_path.exists():
    hidden.append(secret_path.read_text().strip())


def sanitise(text):
    for value in hidden:
        text = text.replace(value, '[REDACTED]')
    return re.sub(r'\b[A-Z2-7]{26,}\b', '[MFA_SECRET]', text)


def cli(*args):
    result = subprocess.run([s['cli'], '--session', session, *args], cwd=root, env=env,
                            capture_output=True, text=True, timeout=90)
    (output / 'last-command.txt').write_text(result.stdout + result.stderr)
    # Snapshot files are private and discarded with the fixture.
    inline = re.search(r'```yaml\n([\s\S]*?)```', result.stdout)
    snapshots = list(output.glob('*.yml')) + list(output.glob('*.yaml'))
    raw = inline[1] if inline else None
    if raw is None and snapshots:
        latest = max(snapshots, key=lambda p: p.stat().st_mtime_ns)
        raw = latest.read_text()
    if raw is not None:
        (output / 'latest-snapshot.txt').write_text(raw)
        matches = re.findall(r'\b[A-Z2-7]{26,}\b', raw)
        if len(set(matches)) == 1:
            secret_path.write_text(matches[0])
            secret_path.chmod(0o600)
            hidden.append(matches[0])
    if result.returncode:
        print(sanitise(result.stdout + result.stderr))
        raise RuntimeError('CLI_COMMAND_FAILED')
    return result.stdout


def snapshot_ref(role, label):
    text = cli('snapshot')
    match = re.search(re.escape(role + ' "' + label + '"') + r'[^\n]*\[ref=((?:f\d+)?e\d+)\]', text)
    assert match, 'Elemento não observado no snapshot atual: ' + label
    return match[1]


def totp():
    assert secret_path.exists(), 'Inscrição MFA inicial deve ocorrer pela UI'
    step = int(time.time()) // 30
    used = output / 'last-totp-step'
    if used.exists() and int(used.read_text()) >= step:
        time.sleep(31 - int(time.time()) % 30)
        step = int(time.time()) // 30
    secret = secret_path.read_text().strip()
    code = subprocess.run(['node', '-e', "const fs=require('node:fs');const OTP=require('otpauth');const secret=fs.readFileSync(0,'utf8').trim();process.stdout.write(new OTP.TOTP({secret:OTP.Secret.fromBase32(secret),digits:6,period:30,algorithm:'SHA1'}).generate())"],
                          input=secret, cwd=REPO / 'apps/backend', env=env, capture_output=True, text=True, check=True).stdout
    hidden.extend([secret, code])
    used.write_text(str(step))
    return code


action, *args = sys.argv[1:]
if action in ['open', 'login-state']:
    config = output / 'auth.config.json'
    config.write_text(json.dumps({'browser': {'browserName': 'chromium', 'isolated': True,
                                            'launchOptions': {'headless': True, 'executablePath': s['browser_executable']},
                                            'contextOptions': {'viewport': {'width': 1365, 'height': 768}}}, 'outputDir': str(output)}))
    opened = cli('open', s['front_origin'] + '/login', '--config', str(config))
    if action == 'open':
        print(sanitise(opened))
    else:
        assert not (output / 'auth-state.json').exists(), 'Estado anterior deve ter sido consumido/removido'
        try:
            cli('fill', snapshot_ref('textbox', 'E-mail ou CPF'), account['email'])
            cli('fill', snapshot_ref('textbox', 'Senha'), account['password'])
            cli('click', snapshot_ref('button', 'Entrar'))
            for _ in range(30):
                snapshot = cli('snapshot')
                if 'textbox "Código do autenticador"' in snapshot:
                    break
                time.sleep(.2)
            else:
                raise RuntimeError('MFA_FORM_NOT_READY')
            code = totp()
            cli('fill', snapshot_ref('textbox', 'Código do autenticador'), code)
            cli('click', snapshot_ref('button', 'Confirmar código'))
            for _ in range(30):
                snapshot = cli('snapshot')
                if 'Page URL: ' + s['front_origin'] + '/clinico' in snapshot:
                    break
                time.sleep(.2)
            else:
                raise RuntimeError('NORMAL_UI_LOGIN_NOT_COMPLETED')
            path = output / 'auth-state.json'
            cli('state-save', str(path))
            path.chmod(0o600)
            print('Novo login UI/MFA concluído; estado privado salvo para uma única amostra.')
        finally:
            cli('close')
elif action == 'snapshot':
    text = cli('snapshot')
    print(sanitise(text))
    path = output / 'latest-snapshot.txt'
    if path.exists() and '```yaml' not in text:
        print(sanitise(path.read_text()))
elif action == 'fill-account':
    assert len(args) == 2 and all(re.fullmatch(r'(?:f\d+)?e\d+', a) for a in args)
    cli('fill', args[0], account['email'])
    cli('fill', args[1], account['password'])
    print('Credenciais fictícias preenchidas; valores omitidos.')
elif action == 'mfa-code':
    assert len(args) == 1 and re.fullmatch(r'e\d+', args[0])
    assert secret_path.exists(), 'Snapshot de inscrição MFA ainda não capturado'
    step = int(time.time()) // 30
    used = output / 'last-totp-step'
    if used.exists() and int(used.read_text()) >= step:
        print(json.dumps({'wait_for_next_totp_seconds': 31 - int(time.time()) % 30}))
        raise SystemExit(0)
    secret = secret_path.read_text().strip()
    code = subprocess.run(['node', '-e', "const fs=require('node:fs');const OTP=require('otpauth');const secret=fs.readFileSync(0,'utf8').trim();process.stdout.write(new OTP.TOTP({secret:OTP.Secret.fromBase32(secret),digits:6,period:30,algorithm:'SHA1'}).generate())"],
                          input=secret, cwd=REPO / 'apps/backend', env=env, capture_output=True, text=True, check=True).stdout
    hidden.extend([secret, code])
    cli('fill', args[0], code)
    used.write_text(str(step))
    print('Código TOTP da fixture preenchido; valor omitido.')
elif action == 'save-state':
    path = output / 'auth-state.json'
    cli('state-save', str(path))
    path.chmod(0o600)
    print('Estado autenticado privado salvo.')
elif action in ['click', 'press', 'goto', 'close', 'requests', 'console']:
    print(sanitise(cli(action, *args)))
else:
    raise RuntimeError('Ação não permitida; run-code somente pelo harness de desempenho')
