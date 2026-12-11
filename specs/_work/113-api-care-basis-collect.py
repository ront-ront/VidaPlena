"""Coleta BE-051 após terminal; nunca reinicia carga nem remove recursos alheios."""
import datetime
import gzip
import hashlib
import json
import os
import pathlib
import subprocess

REPO = pathlib.Path(__file__).resolve().parents[2]
WORK = REPO / 'specs/_work'
state_path = WORK / '111-api-care-basis-retest.json'
tracking_path = WORK / '112-api-care-basis-tracking.json'
state = json.loads(state_path.read_text())
tracking = json.loads(tracking_path.read_text())
assert state['phase'] == 'terminal' and state['exit_code'] == 0, 'Aguardar o mesmo runner'
assert all(c['cleanupVerified'] and c['validReport'] for c in state['runner_cleanup'])
output = pathlib.Path(state['report_directory'])
result_path = WORK / '113-api-care-basis-results.md'
assert not result_path.exists() and not (output / 'comparison.json').exists(), 'Não sobrescrever coleta'
root = pathlib.Path(state['temporary_parent'])
listing = subprocess.run(['docker', 'ps', '-a', '--filter', 'name=^/' + state['owned_container'] + '$', '--format', '{{.ID}}'], capture_output=True, text=True, check=True)
ancestors = {os.getpid()}
pid = os.getppid()
while pid > 1 and pid not in ancestors:
    ancestors.add(pid)
    try:
        pid = int(pathlib.Path(f'/proc/{pid}/stat').read_text().split(') ')[1].split()[1])
    except FileNotFoundError:
        break
found = []
for entry in pathlib.Path('/proc').iterdir():
    if not entry.name.isdigit() or int(entry.name) in ancestors:
        continue
    try:
        command = (entry / 'cmdline').read_bytes()
        if str(root).encode() in command or b'110-api-care-basis-retest.py' in command:
            found.append(int(entry.name))
    except (FileNotFoundError, PermissionError, ProcessLookupError):
        pass
original_members = []
for marker in tracking['own_process_markers']['members']:
    try:
        fields = pathlib.Path(f"/proc/{marker['pid']}/stat").read_text().split(') ')[1].split()
        if fields[19] == marker['start_ticks']:
            original_members.append({'pid': marker['pid'], 'state': fields[0]})
    except FileNotFoundError:
        pass
assert not original_members, original_members
proof = {'docker_command_success': True, 'exact_container_absent': not listing.stdout.strip(),
         'inner_directory_absent': not pathlib.Path(state['owned_inner_directory']).exists(),
         'outer_directory_absent': not root.exists(), 'own_processes_absent': not found,
         'recorded_original_processes_absent': not original_members,
         'temporary_binary_absent': not (root / 'tools/k6').exists()}
assert all(proof.values()), proof
before = json.loads((REPO / state['previous_report']).read_text())
after = json.loads((output / 'base.report.json').read_text())
assert before['dataset'] == after['dataset'] and before['policy'] == after['policy']
for key in ['profile', 'users', 'warmupSeconds', 'steadySeconds', 'distinctSimulatedIdentities']:
    assert before[key] == after[key], key
changed = subprocess.run(['git', 'diff', 'a1636ec..4f65e8c', '--name-only', '--', 'apps/backend/ops/performance/*.ts', 'apps/backend/ops/performance/workload.js'], capture_output=True, text=True, check=True).stdout
assert not changed, changed
subprocess.run(['git', 'diff', '--exit-code', '4f65e8c', '--', 'apps/backend/src', 'apps/backend/prisma', 'apps/backend/ops/performance/*.ts', 'apps/backend/ops/performance/workload.js'], cwd=REPO, capture_output=True, check=True)
comparison = {'format': 1, 'before': state['previous_report'],
              'after': str((output / 'base.report.json').relative_to(REPO)),
              'sameDatasetAndPolicy': True, 'unchangedPerformanceTypeScriptSources': True,
              'referenceConformity': False,
              'limitation': 'One run per revision; neither run has an auxiliary SQL observer. No isolated causal attribution or statistical stability.',
              'operations': []}
old = {x['operation']: x for x in before['operations']}
for row in after['operations']:
    previous = old[row['operation']]
    assert (row['targetKey'], row['targetP95Ms']) == (previous['targetKey'], previous['targetP95Ms'])
    comparison['operations'].append({
        'operation': row['operation'], 'targetKey': row['targetKey'], 'targetP95Ms': row['targetP95Ms'],
        'beforeP95Ms': previous['p95Ms'], 'afterP95Ms': row['p95Ms'],
        'observedReductionPercent': (previous['p95Ms'] - row['p95Ms']) / previous['p95Ms'] * 100,
        'targetMet': row['targetMet'], 'beforeCount': previous['count'], 'afterCount': row['count']})
(output / 'comparison.json').write_text(json.dumps(comparison, indent=2) + '\n')
artifacts = []
for path in sorted(output.glob('*.json')):
    raw = path.read_bytes()
    archive = path.with_suffix(path.suffix + '.raw.gz')
    assert not archive.exists()
    archive.write_bytes(gzip.compress(raw, mtime=0))
    artifacts.append({'file': path.name, 'original_sha256': hashlib.sha256(raw).hexdigest()})
subprocess.run(['yarn', 'workspace', 'vida-plena-backend', 'format', str(output)], cwd=REPO, check=True)
subprocess.run(['yarn', 'workspace', 'vida-plena-backend', 'lint', str(output)], cwd=REPO, check=True)
for artifact in artifacts:
    path = output / artifact['file']
    raw = gzip.decompress(path.with_suffix(path.suffix + '.raw.gz').read_bytes())
    assert json.loads(raw) == json.loads(path.read_bytes())
    artifact.update(current_sha256=hashlib.sha256(path.read_bytes()).hexdigest(), semantic_equality_after_formatting=True)
cleanup = state['runner_cleanup'][0]
upper = cleanup['conservativePeakBytes'] + tracking['outer_overhead_sample']['bytes_including_already_counted_k6'] + 268435456
assert upper < 5000000000
rows = ['# BE-051 — repetição base após BE-030/P-109', '',
        'Revisão 4f65e8c; mesma massa/fingerprint/schema/política/seed/data e fontes TypeScript do workload da baseline pós-BE-010.50 identidades distintas,120s de aquecimento e600s estáveis. Prontuário continua medindo cabeçalho e todas as páginas; P-107 sem resposta.', '',
        '| Operação | Chave | Meta p95(ms) | Antes(ms) | Depois(ms) | Redução observada | Atingiu? |',
        '| --- | --- | --- | --- | --- | --- | --- |']
for row in comparison['operations']:
    rows.append(f"| {row['operation']} | `{row['targetKey']}` | {row['targetP95Ms']} | {row['beforeP95Ms']:.2f} | {row['afterP95Ms']:.2f} | {row['observedReductionPercent']:.2f}% | {'sim' if row['targetMet'] else 'não'} |")
failed = [r['operation'] for r in comparison['operations'] if not r['targetMet']]
rows += ['', f"Erro inesperado {after['errorRatePercent']}%; k6 exit{after['k6ExitCode']}. {len(failed)} latências ainda excedem metas: {', '.join(failed) if failed else 'nenhuma neste cenário'}. Ganhos observados não demonstram causalidade isolada nem estabilidade estatística; uma execução por revisão, com ruído do laboratório.", '',
         '## Recursos e limpeza', '',
         f"Pico observado {cleanup['peakObservedBytes']}bytes; teto conservador do runner {cleanup['conservativePeakBytes']}bytes. Somando integralmente o overhead amostrado (inclui novamente o k6 já contado) e mais margem268.435.456bytes: {upper}bytes <5.000.000.000. Overhead amostrado não é telemetria contínua extra. Conferência independente confirmou ausência do container/banco, diretórios interno/pai, k6 e processos próprios. Apenas relatórios/fontes auxiliares/logs compactados permanecem; nenhum recurso preexistente apagado.", '',
         '## Proveniência e limites', '',
         'Plano109,wrapper110,estado/prova111,tracking112. Relatórios/originais comprimidos com hashes em apps/backend/ops/performance/evidence/local-5gb-after-be030-base-20261211/. Mesma massa/política/identidades/workload. Nenhuma das duas execuções recebeu observador SQL auxiliar. Uma medição por revisão e ruído do laboratório não comprovam causalidade isolada ou estabilidade estatística.', '',
         'BE-051 oficial e BE-052 continuam parciais: massa/rede/infra de referência e vídeo não comprovados; pico/3x não repetidos aqui. LCP real local já existe em83 e não substitui a operação HTTP integral. Sem código de produto novo nesta medição. Verificação funcional de 4f65e8c:165 integrações distintas em lotes,73 Node e lint549/escopo6; não repetir testes por mudança somente documental.']
result_path.write_text('\n'.join(rows) + '\n')
summary = (f"**BE-051 — base após BE-030/P-109 (11/12/2026):** revisão 4f65e8c, mesma massa/fingerprint/política/workload,50 identidades,120s+600s. Erro {after['errorRatePercent']}%; {len(failed)} metas de latência ainda falham; k6 exit{after['k6ExitCode']}. Pico observado {cleanup['peakObservedBytes']}bytes; teto conservador com overhead/margem {upper}bytes <5GB. Dados/container/diretórios/k6/processos próprios removidos e ausência conferida independentemente. Plano/provas109–112 e resultado LINK. Comparação sem observador SQL auxiliar em ambas as execuções; não inferir causalidade isolada. BE-051/052 oficiais e P-107 permanecem parciais.")
for name, link in [('specs/02-traceability-matrix.md', '`_work/113-api-care-basis-results.md`'),
                   ('specs/03-implementation-order.md', '`_work/113-api-care-basis-results.md`'),
                   ('specs/_work/21-m4-completion-audit.md', '`113-api-care-basis-results.md`'),
                   ('specs/backend/BE-051-ensaios-carga.md', '`../_work/113-api-care-basis-results.md`')]:
    path = REPO / name
    path.write_text(path.read_text() + '\n\n' + summary.replace('LINK', link) + '\n')
readme = REPO / 'apps/backend/ops/performance/evidence/README.md'
readme.write_text(readme.read_text() + '\n\n## Base após BE-030/P-109 —11/12/2026\n\nRelatório, comparação e limpeza em local-5gb-after-be030-base-20261211/. Resultados/limites em [113-api-care-basis-results.md](../../../../../specs/_work/113-api-care-basis-results.md). Não equivale a homologação oficial BE-051/052.\n')
structure_result = subprocess.run(['python3', 'specs/_work/check-structure.py'], cwd=REPO, capture_output=True, text=True, check=True)
structure = json.loads(structure_result.stdout)
state.update(workload_js_sha256=hashlib.sha256((REPO / 'apps/backend/ops/performance/workload.js').read_bytes()).hexdigest(), unchanged_workload_js=True, independent_cleanup=proof, independent_cleanup_at=datetime.datetime.now(datetime.timezone.utc).isoformat(),
             same_dataset_and_policy=True, unchanged_performance_typescript_sources=True, preserved_reports=artifacts,
             structure={key: structure[key] for key in ['result', 'spec_count', 'requirement_count', 'errors']})
state_path.write_text(json.dumps(state, indent=2) + '\n')
tracking.update(state='completed', runner_exit_code=0, k6_exit_code=after['k6ExitCode'], cleanup_verified=True,
                independent_cleanup=proof, reference_acceptance_closed=False, failed_latency_targets=failed)
tracking_path.write_text(json.dumps(tracking, indent=2) + '\n')
print(json.dumps({'cleanup': proof, 'failed_latency_targets': failed, 'errorRatePercent': after['errorRatePercent'], 'conservativeUpperBytes': upper, 'structure': state['structure']}))
