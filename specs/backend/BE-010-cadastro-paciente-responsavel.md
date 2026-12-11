# BE-010 - Cadastro de paciente, responsável e dependentes

- **Software:** back
- **Milestone:** M0 Fundação
- **Status:** implementada localmente (cadastro digital e assistido publicado com aceite transacional em BE-011)
- **Depende de:** BE-002, BE-003, BE-006
- **Requisitos cobertos:** RF-001, RNF-016

## 1. Objetivo
Criar perfis únicos de paciente e vínculos de responsável legal para autocadastro e cadastro assistido. Preparar transação conjunta com consentimento de BE-011.

## 2. Escopo
- Inclui: CPF único, dados obrigatórios/formatos, conta adulta ou paciente sem login, GuardianLink e convite de ativação assistida.
- NÃO inclui: aceite/revogação do termo (BE-011), sessão/login, histórico clínico ou importação CSV (BE-028).

## 3. Contexto necessário
Ler `specs/shared/data-model.md` (`PatientProfile`/`GuardianLink`), `specs/shared/api-contracts.md` (cadastro), `specs/shared/access-policy.md`, DRS §3.1.1 e Q-05.

## 4. Detalhamento
- Validar nome, nascimento, CPF, telefone, e-mail; normalizar CPF e barrar duplicidade inclusive concorrente. Autocadastro adulto cria conta e perfil; responsável autenticado pode criar dependente e relação individual. Recepção cadastra paciente menor com responsável identificado e evidência de aceite presencial via BE-011.
- Cadastro assistido adulto cria perfil sem senha e envia link de uso único para definir acesso quando houver e-mail, como interpretação segura de “credencial provisória” do DRS. Sem e-mail, perfil administrativo existe, mas portal não é habilitado.
- **Não publicar endpoint de registro completo sem BE-011:** BE-010 fornece porta/use case de preparação de paciente; BE-011 fecha cadastro+consentimento em transação. Isso evita criar paciente digital “consentido” sem evidência.

## 5. Critérios de aceite
- [x] Dado CPF válido novo, quando preparar cadastro, então cria um único PatientProfile; CPF duplicado retorna 409 sem duplicação.
- [x] Dado responsável com dois dependentes, quando listar, então vê ambos; outro usuário não os vê.
- [x] Dado menor sem responsável, quando tentar cadastro digital, então validação impede conclusão.
- [ ] Dado cadastro pela recepção, quando ativar portal, então senha não é enviada em claro e consentimento vigente é exigido.
- [x] Dado convite de paciente expirado, quando admin/recepção com MFA solicitar reenvio, então novo convite é enfileirado, todos os anteriores são invalidados e o cadastro permanece idêntico; conta já ativada/sem conta própria/consentimento indisponível recebe409.

## 6. Testes esperados
Validação/normalização CPF e contatos, concorrência de CPF, vínculos múltiplos, IDOR por dependente e transação preparada para BE-011. Lint.

## 7. Definition of Done
- [x] Schema/porta/use case limitados a cadastro/vínculo; sem endpoint público incompleto.
- [x] BE-011 identificado como fechamento obrigatório; testes/lint passam, sem `tsc`.
- [x] Nenhuma conta de menor ganha acesso sem política/consentimento.

## 8. Suposições e pontos em aberto
Documentos de prova de responsabilidade e exceções de sigilo do menor dependem de validação P-01. Idade legal/critério de menor não é hardcoded sem fonte normativa aprovada.

## Evidência de integração presencial

Em P-21, foi removida a exigência indevida de telefone próprio no modo presencial; ela permanece no autocadastro adulto. Um menor sem contato próprio, com responsável legal vinculado, termo assinado e consentimento registrado passou no navegador com API/banco reais. O teste PostgreSQL de consentimento agora cobre menor sem telefone, e a suíte de integração M0 passou 24/24. A interpretação jurídica de contato do menor continua P-01.

### Correção P-67 —25/11/2026

Reenvio aprovado pelo usuário em POST `/v1/patients/{id}/invitation`, com resolução do destinatário no servidor, consentimento vigente, MFA e RBAC administrativo presencial. Reaproveita lock de identidade, invalidação de tokens/outbox, prazo auth.invite_link_hours e auditoria; sem migration ou criação de paciente/conta.6/6 específicos HTTP/PostgreSQL incluindo e-mail dev, ativação e login, mais regressão do convite interno1/1; regressão consentimento/cadastro/auth7/7, Node31/31 e lint aprovados. Evidências em `_work/13-patient-invitation-resend.md`; sem envio SMTP real.


**Complemento BE-010/P-108 — 11/12/2026:** consulta de elegibilidade do convite usa porta estreita e lock775001 compartilhado, mantendo sessão/MFA/papéis/status/consentimento frescos. Escritas/reenvio seguem exclusivos e revalidam regras; sem mudança HTTP/schema/política.14 cenários iguais ao adapter766f754; nove testes novos de barreira PostgreSQL. Regressão final31/31 integrações,66/66 Node,lint542 e escopo7 aprovados. Microensaio sequencial18,285→16,853ms e lote8atores128,133→45,938ms; não é p95 HTTP. Duas tentativas anteriores preservam falhas do script/fixture, corrigidas; três ambientes próprios removidos com prova independente, teto máximo896.286.720bytes <5GB. Plano/provas95–97 e resultado `../_work/98-invitation-status-results.md`. BE-051/052 oficiais continuam parciais, aguardando nova medição equivalente.
