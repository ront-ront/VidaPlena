# Consultas ativas de hoje no portal — 11/12/2026

## Pedido e causa

O usuário cancelou a solicitação de acesso pela rede local e pediu verificar por que consultas de hoje desapareciam da lista do paciente quando atrasadas. As alterações não commitadas do trabalho LAN foram removidas; servidores e navegador temporários encerrados.

O filtro P-41 usava `startsAt >= serverNow` em `upcoming` e `startsAt < serverNow` em `history`. Assim, a consulta mudava de aba assim que passava seu início, mesmo ainda confirmada, aguardando ou em atendimento. A interface apenas exibia a classificação da API.

## Comportamento corrigido

- `upcoming`: estados `confirmed`, `waiting` e `in_service` desde o início do dia civil atual no `clinicTimeZone`.
- `history`: consultas de dias anteriores ou estados `completed`, `no_show` e `cancelled`, inclusive cancelamentos futuros.
- Classificação complementar no SQL antes de paginação/cursor; permissões próprias/dependentes, consentimento e auditoria preservados.
- Atraso não registra falta nem conclusão automaticamente. RN-004 segue limitando cancelamento/remarcação no portal.
- Aba “Hoje e próximas” e estado vazio coerente, compartilhados por `/minhas-consultas` e pelo portal consolidado.
- Contrato P-41 atualizado na fonte compartilhada; complementos nas specs BE-022/FE-014 e matriz.

## Verificação

- PostgreSQL isolado: **7/7**, arquivos `own-appointment-policy.test.ts` e `booking-display.test.ts`. Incluem três estados ativos atrasados, dia UTC diferente do dia da clínica, meia-noite local, estados encerrados, filtro de período, isolamento entre pacientes, prazo RN-004 e projeção administrativa.
- Firefox com API simulada: **20 cenários aprovados** nos arquivos `my-appointments.spec.ts` e `patient-workspace.spec.ts`. Primeira execução:19/20; o cenário novo usava papel ARIA `link`, mas o componente existente expõe `button`. Locator corrigido; repetição isolada1/1. Inclui preparo de teleconsulta atrasada, ausência de mutações fora do prazo, dependentes, cancelamento, paginação, navegação e responsividade.
- Lint backend `src tests`:472 arquivos aprovados; frontend `src tests`:275 aprovados. Checagem ampliada do backend encontrou quatro JSONs antigos em `ops/video/evidence` com formatação divergente; não foram alterados neste escopo.
- Fixture inicial de estados encerrados ajustada para liberar a reserva na mesma transação, respeitando a restrição existente do banco. Execução final7/7.
- Sem `tsc`, migração, alteração de `.env` ou alteração de dados da base de desenvolvimento. Bancos temporários de teste removidos; servidor de interface isolado encerrado pelo runner.

## Dúvida sobre agendamento no mesmo dia

Verificação do código existente: RN-003 exige duas horas de antecedência no portal do paciente; a recepção pode agendar minutos antes do início em intervalo disponível, respeitando grade/encaixe e recursos. A regra existe na busca e na confirmação; este trabalho não a altera.
