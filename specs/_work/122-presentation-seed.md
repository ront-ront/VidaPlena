# Seed de apresentação — escopo autorizado

Solicitação do usuário: script separado do seed do admin para preencher o software com dados que simulem uso real na apresentação. Entrega operacional única de dados fictícios sobre módulos já existentes, sem nova funcionalidade clínica, alteração de contratos/schema ou retomada de ensaios M4. O seed não inicia os servidores do projeto.

## Plano

1. Comando `db:seed:demo`, independente de `db:seed`, com configuração Zod e bloqueio fora de desenvolvimento. Exigir admin previamente instalado.
2. Criar namespace próprio: 30 pacientes fictícios (um dependente com responsável), 5 profissionais, gestor/DPO, recepção, 3 especialidades, 5 salas, grades e consultas passadas/atuais/futuras. Dados existentes, incluindo Arthur/Junior, permanecem intactos.
3. Criar prontuários, evoluções cifradas com integridade/retencão e adendo, alertas, orientações publicadas, resultados PDF reais cifrados, documentos emitidos pelo provider dev e fila de privacidade/espera. Consentimentos de teleconsulta/gravação continuam explícitos na tela.
4. Manter identidade e autenticação reais: bcrypt, MFA interno, credenciais geradas em arquivo privado ignorado. E-mails `.test` e preferências no portal. Nenhum envio externo.
5. Idempotência por IDs/manifesto privados e marcadores de auditoria. Preservar alterações posteriores do usuário. Executar testes em base isolada e lint, sem `tsc`, carga ou inicialização dos servidores permanentes.

## Aceites

- Seed do admin permanece independente e nenhuma conta admin adicional é criada.
- Perfil profissional contém cadastro, especialidade e grade, não apenas o papel na conta.
- Datas relativas à execução respeitam o fuso da clínica; histórico não muda em uma reexecução.
- Consultas ativas têm reserva consistente e sem sobreposição. Evoluções/arquivos finalizados preservam integridade.
- Portal e área clínica leem o conteúdo criado pelas mesmas regras da aplicação.
- Reexecução não duplica os registros nem redefine senhas, MFA, evoluções, documentos ou agendamentos alterados após o seed.
- Ambiente implantado é recusado antes de qualquer escrita. Falhas não sobrescrevem dados existentes.
- Comando, contas demonstrativas e roteiro ficam documentados em `apps/backend/ops/demo/README.md`.

## Fontes consultadas

Constituição48, visão47, ordem317, matriz587 e schema1542 linhas, lidos da primeira à última; seed de desempenho121 e foundation182 também consultados integralmente, além do suporte clínico existente. Referências orientam somente os fixtures, sem autorizar implementação de outras specs. A preparação utiliza módulos de identidade/agenda/prontuário/publicação já implementados. Nenhum requisito recebe aprovação produtiva por existir massa de demonstração.

## Resultado verificado — 11/12/2026

Comandos `db:seed:demo` e `test:demo-seed` adicionados ao backend; `db:seed` e a implementação do seed administrativo permanecem intactos. Guia em `apps/backend/ops/demo/README.md`. Nenhuma migration, dependência, rota ou tela foi alterada. Arquivos do seed ficam em `apps/backend/ops/demo/`.

Integração em PostgreSQL isolado: 5/5 testes (quatro subtestes e o agrupador), sem skips, na fonte final. Verificações: produção recusada; admin obrigatório e não criado; contagens e preservação de registros anteriores; PDFs cifrados reais e legíveis; reservas sem sobreposição; login/MFA e leitura HTTP de portal, prontuário, evolução com adendo e indicadores; reexecução preservando alterações; manifesto incompatível recusado. Duas rodadas anteriores localizaram um domínio de cifragem incorreto no adendo do fixture e grupos insuficientes para o indicador. Ambos foram corrigidos no seed/teste, sem alterar lógica de produto. O PostgreSQL/Prisma emitiu aviso de depreciação de consultas do driver, sem falha da execução final.

O mês anterior recebe grupos de pelo menos seis pacientes distintos por profissional/modalidade/estado no cenário padrão. Consulta ao mês histórico retorna as três especialidades, sem supressão, e ocupação maior que zero. O recorte atual pequeno continua suprimido: a regra de privacidade não foi flexibilizada. Não inferir aprovação das metas M4 ou liberação produtiva.

Executado no banco DEV configurado: 30 pacientes, 5 profissionais, 215 consultas, 120 evoluções finalizadas/1 rascunho, 5 adendos, 10 alertas, 10 resultados e 5 declarações emitidas pelo fluxo existente. São 15 arquivos PDF, totalizando70.333bytes. Segunda execução retornou `demo.already_seeded` com as mesmas contagens. Comparação SHA-256 dos registros preexistentes de User/PatientProfile/ProfessionalProfile/Specialty/Room/Appointment/ConsentDocumentVersion permaneceu idêntica. Não há sessão de autenticação do seed ainda ativa. Controles de teste descartáveis removidos. Dados de apresentação e credenciais privadas permanecem intencionalmente disponíveis.

Credenciais em `apps/backend/var/presentation-demo/7ef6f1601e8a/credentials.private.json`, modo0600 e ignoradas pelo Git. Senhas e chaves MFA não foram versionadas ou impressas. O resumo indica os atalhos, as contas e o período de indicadores:01–30/11/2026. Evidência sanitizada em `123-presentation-seed-verification.json`.

Não foram iniciados servidores persistentes. Na conferência final, portas3000/3333 já estavam ocupadas por processos externos a esta execução, iniciados às14h37 de11/12/2026 (PIDs801587/801570). Eles foram preservados. Não declarar que todo o projeto está desligado ou encerrar processos de outra sessão sem necessidade deste seed.
