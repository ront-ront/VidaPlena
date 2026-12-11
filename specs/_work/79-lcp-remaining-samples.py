"""Repetições sequenciais; cada contexto recebe login/MFA UI novo."""
import datetime
import json
import pathlib
import subprocess

REPO = pathlib.Path(__file__).resolve().parents[2]
PROGRESS = REPO / 'specs/_work/80-lcp-samples-progress.json'
assert not PROGRESS.exists(), 'Não reiniciar uma coleta existente'
record = {'spec': 'BE-051 application LCP', 'state': 'running', 'completed': []}


def save():
    record['at'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    PROGRESS.write_text(json.dumps(record, indent=2) + '\n')


try:
    for kind, number in [('medium', '2'), ('heavy', '2'), ('medium', '3'), ('heavy', '3')]:
        record.update(stage='ui-login', sample=kind + '-' + number)
        save()
        subprocess.run(['python3', 'specs/_work/76-lcp-cli.py', 'login-state'], cwd=REPO, check=True)
        record['stage'] = 'measurement'
        save()
        subprocess.run(['python3', 'specs/_work/78-lcp-sample.py', kind, number], cwd=REPO, check=True)
        record['completed'].append(kind + '-' + number)
        save()
    record['state'] = 'completed'
except BaseException as error:
    record.update(state='failed', errorType=type(error).__name__)
    raise
finally:
    save()
