# Diagnóstico de inicialização pelo .env — 11/12/2026

Solicitação: analisar o erro “Não foi possível iniciar a aplicação. Unsupported state or unable to authenticate data”. Somente leitura; nenhum servidor/job foi iniciado, banco acessado, configuração alterada ou controle cifrado removido.

## Leituras e proteção de segredos

- apps/backend/.env:135 linhas, lido integralmente e parseado com dotenv; valores secretos não foram impressos nem copiados neste relatório.
- apps/backend/.env.example:132 linhas, leitura integral para comparar nomes/validação.
- apps/frontend/.env e .env.example:13 linhas cada, lidos integralmente; não são a origem deste erro do backend.
- ops/backup/file-snapshots.ts:545 linhas, lidas da primeira à última em blocos1–200/201–400/401–545. Server de entrada, adapter de supressão e seções pertinentes de configuração/composição consultados no disco.

## Evidência observada

loadConfig aceita a configuração atual. APP_ENV=development; FILE_STORAGE_PATH=var/files. VIDEO_ENABLED não está definido e o padrão de desenvolvimento ativa vídeo. BACKUP_FILE_KEY não está definido: recordingPurge.key é derivada de FILE_ENCRYPTION_KEY por HKDF (contexto recording-suppression-dev), com32 bytes. Não houve override das chaves relevantes por process.env na sessão diagnóstica.

Na composição, vídeo habilitado inicializa LocalRecordingSuppression antes de registrar o restante da aplicação. Esse adapter lê os controles primário e réplica:

- apps/backend/var/files.suppression/revoked-ledger.enc
- apps/backend/var/files.recording-backups/revoked-ledger.enc

Ambos existem, têm58 bytes, prefixo VPB1 válido e última modificação em06/12/2026. A chamada somente leitura suppressedStorageKeys, com a chave efetiva atual, reproduziu exatamente “Unsupported state or unable to authenticate data” nos dois arquivos. Nenhum conteúdo descriptografado ou segredo foi exibido. Não executar initializeSuppression como diagnóstico: essa função também escreve.

## Conclusão e alternativas

A falha é a autenticação AES-GCM dos controles cifrados existentes com a chave atual. Isso demonstra incompatibilidade arquivo/chave (ou corrupção); não prova quem criou os arquivos nem que o usuário necessariamente alterou a chave. O .env tem formato válido, mas uma chave válida em formato não garante compatibilidade com arquivos antigos.

Para conservar dados cifrados, restaurar a chave original usada nesses controles, incluindo BACKUP_FILE_KEY caso ela fosse definida anteriormente. Gerar outra chave não recupera conteúdo antigo.

Para demonstração local sem teleconsulta, VIDEO_ENABLED=false evita essa inicialização e o worker de gravação (root.ts condiciona ambos à configuração). Essa alternativa desativa vídeo; não recupera os arquivos antigos nem comprova que outras partes da inicialização passarão, pois o servidor não foi iniciado no diagnóstico. Se vídeo for necessário e os dados forem inteiramente descartáveis, recriar controles seria uma alteração separada e explícita; nada foi apagado/recriado nesta análise.
