# Dados fictícios para apresentação

Este seed é independente do seed do admin. Ele preenche o banco de desenvolvimento configurado em `apps/backend/.env`, preservando registros existentes, incluindo Arthur e Junior. Não inicia a aplicação, não cria outro administrador e não altera suas credenciais.

## Executar

Com PostgreSQL disponível, migrations aplicadas e um admin ativo já criado, execute na raiz:

```bash
yarn workspace vida-plena-backend db:seed:demo
```

Ou, dentro de `apps/backend`:

```bash
yarn db:seed:demo
```

Se faltar o administrador, execute antes o comando separado `yarn db:seed` dentro do backend, com as variáveis `ADMIN_SEED_*` já configuradas. O seed demonstrativo exige `APP_ENV=development`, `SIGNATURE_PROVIDER=dev` e `MALWARE_SCANNER=dev`. As configurações passam pelo Zod existente. Não há migration ou dependência nova para este comando.

O terminal informa as contagens e o caminho de `credentials.private.json`. O arquivo fica em `apps/backend/var/presentation-demo/<identificador-do-banco>/`, ignorado pelo Git, com permissão 0600 e pasta 0700. A chave **`password`** contém a senha compartilhada exclusivamente pelas contas fictícias deste lote. A lista **`accounts`** identifica nome, e-mail, papel e ID. O seed gera a senha aleatoriamente e usa bcrypt no banco. Opcionalmente, `DEMO_SEED_PASSWORD` pode definir essa senha na primeira execução. Mudar essa variável depois não redefine contas existentes.

O arquivo `summary.json` da mesma pasta guarda os atalhos e a data-base. Nenhuma senha ou chave MFA é impressa no resumo.

## O que aparece no software

| Dados do lote | Quantidade e uso |
| --- | --- |
| Pacientes | 30 com nomes fictícios, CPF sintético, idades variadas e prontuário. Lucas é dependente menor de Paula, que usa conta própria. |
| Contas | 29 pacientes adultos, 5 profissionais, 1 recepcionista e 1 gestora com permissão DPO. O menor não recebe conta própria. |
| Oferta de atendimento | 3 especialidades, 5 salas unitárias, cadastro profissional completo e grades com atendimento presencial de manhã e online à tarde. A grade demonstrativa inclui todos os dias da semana. |
| Agenda | 215 consultas: 180 históricas no mês anterior e em retorno recente, 30 confirmadas para a semana seguinte e 5 no horário da execução, incluindo atendimento iniciado e espera. |
| Clínica | 120 evoluções finalizadas, 1 rascunho, 5 adendos e 10 alertas fictícios. Conteúdo cifrado, hashes e eventos de retenção conforme a aplicação. |
| Portal | Orientações publicadas, 10 resultados externos em PDFs reais cifrados e 5 declarações com assinatura simulada e PDF, publicadas para os pacientes correspondentes. |
| Operação | 5 entradas na lista de espera, 30 ausências justificadas com revisões e 3 solicitações abertas de privacidade. |
| Gestão | Histórico de consultas para indicadores/relatórios e eventos identificados na auditoria. Grupos pequenos continuam sujeitos à supressão da política. |

Os estados foram distribuídos para demonstrar as telas, sem representar estatísticas de uma clínica real. Os resultados PDF são explicitamente fictícios e não contêm medições de pessoas reais. As declarações usam o fluxo real de emissão do `DevSignatureProvider`, com selo sem validade jurídica. E-mails usam o domínio reservado `.test`; as contas têm preferência de notificação apenas no portal. Não há criação de gravação, chamada concluída ou aceite automático de teleconsulta/gravação.

## Contas para navegar

Use a senha do arquivo privado:

| Área | Conta |
| --- | --- |
| Profissional, com pacientes e atendimento em curso | `helena@presentation.vidaplena.test` |
| Paciente com consulta online atual, orientações e resultado PDF | `paciente01@presentation.vidaplena.test` (Ana Beatriz) |
| Paciente com declaração publicada, orientações e resultado PDF | `paciente06@presentation.vidaplena.test` (Felipe) |
| Responsável com dependente | `paciente29@presentation.vidaplena.test` (Paula, responsável por Lucas) |
| Recepção | `recepcao@presentation.vidaplena.test` |
| Gestão e privacidade/DPO | `gestao@presentation.vidaplena.test` |

Contas internas continuam exigindo MFA. Ele é provisionado somente para as contas fictícias do lote. Para gerar o código atual de Helena, execute na raiz:

```bash
yarn -s workspace vida-plena-backend db:seed:demo mfa helena@presentation.vidaplena.test
```

Dentro do backend, use `yarn -s db:seed:demo mfa helena@presentation.vidaplena.test`. Troque o e-mail para gerar o código de outra conta interna deste seed. A chave em `mfa[ID-da-conta]` também pode ser cadastrada em um aplicativo autenticador TOTP de 6 dígitos/SHA1/30 segundos. Esse helper não funciona para o administrador ou outras contas existentes.

Cada código só pode ser utilizado uma vez. A emissão dos documentos durante o seed autentica os profissionais por senha/MFA e encerra apenas essas sessões ao terminar. Aguarde o próximo intervalo de 30 segundos antes de usar o código de um profissional no navegador. O seed não desativa MFA, cria JWT manual nem modifica sessões preexistentes.

## Roteiro sugerido

1. Entre com o admin existente ou recepção para ver oferta, grade e agenda do dia. Existem horários livres na semana seguinte para demonstrar novo agendamento.
2. Entre como Helena para abrir a fila/agenda, consultar Ana Beatriz e o prontuário com histórico, alertas, original/adendo e rascunho de atendimento em curso.
3. Entre como Ana Beatriz no portal para consultar agendamentos, orientações e PDF de resultado. Felipe também possui uma declaração publicada. Paula apresenta o fluxo de responsável e dependente.
4. A conta gestora pode abrir indicadores, gerar relatórios e consultar a fila de privacidade. **Selecione o mês anterior à data-base**, indicado em `indicatorsPeriod` no resumo: esse período tem grupos suficientes para exibir os gráficos com a política padrão. O mês atual contém atendimentos em curso com poucos pacientes por grupo e pode ficar protegido. O seed preserva essa regra, inclusive ao filtrar por especialidade/profissional.
5. Para vídeo, use o atalho `videoPreparationPath` do resumo com Helena e Ana Beatriz em navegadores diferentes. O paciente aceita o termo na tela e ambos fazem o pré-teste. O cenário Arthur/Junior anterior permanece independente.

Depois do seed, inicie o projeto normalmente com `yarn dev`, quando desejar. Este comando de dados não o deixa rodando.

## Reexecutar e preservar o histórico

Reexecute o mesmo comando com o mesmo banco e arquivo privado. Um lock no PostgreSQL impede dois seeds simultâneos. IDs são estáveis e marcadores imutáveis na auditoria identificam as etapas. Após a conclusão, o script retorna as contagens atuais e não recria registros nem redefine senha, MFA, horários ou conteúdo alterado pelo usuário.

A primeira execução fixa a data-base no fuso da clínica. Reexecuções preservam essa data e o histórico, mesmo em outro dia. O seed não move consultas ou reabre atendimentos automaticamente. Se interrompido após a etapa principal, retoma apenas os resultados/documentos ainda pendentes. Preserve `credentials.private.json`: se o banco já tiver outro manifesto, o script recusa sobrescrever os registros. Não há comando de limpeza destrutiva ou reset do banco.

## Verificação em banco isolado

```bash
# TEST_DATABASE_URL deve apontar para banco de teste com nome terminado em _test.
yarn workspace vida-plena-backend test:demo-seed
yarn workspace vida-plena-backend lint ops/demo tests/integration/presentation-seed.test.ts
```

O teste usa fixtures PostgreSQL descartáveis para conferir restrição de ambiente, ausência de criação de admin, preservação de registros anteriores, contagens, PDFs cifrados legíveis, ausência de sobreposição, login/MFA, leituras HTTP do portal/prontuário/indicadores e reexecução idempotente. Não usa `tsc`, carga ou ensaios de desempenho.
