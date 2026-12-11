# BE-010/P-67 — leitura concorrente da elegibilidade de convite

Após concluir a medição BE-051 no commit766f754, trabalhar somente no complemento de cadastro presencial BE-010/P-67. BE-007 foi lida como dependência do adapter compartilhado; seu provisionamento interno não muda.

O GET de busca exata de paciente consulta elegibilidade por ProvisionAccounts.patientInvitationStatus. Hoje a leitura adquire lock775001 exclusivo e lock de destinatário, como um reenvio. Na carga houve espera por esse lock global, sem atribuição causal por rota (94).

Criar porta estreita PatientInvitationReader, com apenas principal/patientAccount, e readPatientInvitation no store. Somente essa leitura adquire lock775001 compartilhado; mantém transação/fresh principal/MFA/papéis/status/consentimento e não adquire lock de destinatário. Publicação/revogação de consentimento, alteração de conta/papel, aceite e reenvio usam lock775001 exclusivo e continuam coordenados. Não declarar transação PostgreSQL READ ONLY: readPrincipal pode atualizar a atividade da sessão. Sem cache entre requests ou ampliação de resposta.

Reaproveitar o mesmo helper de conta/paciente na leitura e escrita; escrita mantém lock de destinatário e todos os mutadores. Não alterar política, rotas, schema, migrations, token, outbox ou auditoria. Reenvio nunca confia no resultado anterior do GET.

Verificar respostas idênticas à classe congelada766f754 para conta invited/active/inactive/locked, papel alterado, sem conta, consentimento pending/revoked/novo termo e sessão/papel/MFA inválidos. Benchmark sintético sequencial/concorrente separado de p95 HTTP. Testes PostgreSQL com barreiras reais provam leitores compatíveis com lock compartilhado, escritas/reenvio bloqueados até o fim da leitura, e leitura posterior negando estado revogado. Regressões de convite, consentimento, cadastro, auth/RBAC; Node/lint, nunca tsc. Ambiente UUID exclusivo limitado a5GB, finally e prova independente de limpeza.

Atualizar matriz/arquitetura/spec somente após verificar. Não fechar BE-051/052 ou inferir ganho HTTP sem outra medição equivalente.

## Leituras integrais deste complemento

BE-010 (48 linhas antes do registro final), BE-007 (44), política de acesso (46), ProvisionAccounts (276 antes da alteração), porta ProvisioningStore (57), adapter Prisma (250), ConsentStore (251), AccessStore (207), fixture m1-database (98), teste patient-registration (294 antes da correção) e patient-invitations (309): lidos da primeira à última linha; arquivos maiores percorridos em blocos sequenciais. As seções M0 do contrato/modelo e P-67 foram consultadas como contexto específico. A ordem (297) e matriz (567 antes do novo registro) foram lidas integralmente na medição anterior desta continuação; constituição48/overview47 lidas primeiro. Resultado final e verificações em98.
