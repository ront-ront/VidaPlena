# Arthur e Junior — demonstração local de vídeo

## Autorização e dados criados

Em 11/12/2026, o usuário autorizou adicionar Arthur e Junior à base DEV configurada. Foram criadas contas fictícias ativas, identificadas em tela como “Arthur (demonstração)” e “Junior (demonstração)”. E-mails reservados: `arthur.demo@vidaplena.test` e `junior.demo@vidaplena.test`; nenhuma mensagem externa foi enviada. Os dois usuários e o paciente já existentes foram preservados.

Arthur tem perfil de paciente adulto e CPF sintético. Junior tem perfil profissional ativo, modalidade online, vínculo com a especialidade demonstrativa e grade online diária. O registro profissional `DEMOSEMVALIDADE` é fictício. A especialidade sinaliza ausência de uso clínico. O seed inclui aceite fictício de dados apenas para Arthur e registra sua origem demonstrativa na auditoria; não registra aceite de teleconsulta ou gravação.

Consulta `dec78564-7dc4-487d-8679-6d8907bc0aa3`, online, confirmada em 11/12/2026 das **14h01 às 16h01**, America/Fortaleza. Criada como encaixe justificado, com reserva de profissional e vínculo assistencial na mesma transação. As constraints de não sobreposição e de consistência consulta/reserva continuam ativas. O admin existente identifica concessão de perfil, publicação da grade e criação do agendamento pelo operador do seed; os eventos `dev_demo.*` identificam execução local, sem fabricar sessão administrativa.

## Entrar nos dois navegadores

1. Abra `http://localhost:3000/login` em dois navegadores/perfis separados. Use Arthur em um e Junior no outro. As senhas estão somente no arquivo local ignorado `apps/backend/var/video-demo/participants.private.json` (permissão 0600, pasta 0700).
2. O MFA de Junior continua obrigatório. Para esta conta fictícia ele foi provisionado pelo seed, cifrado com o adapter existente. Gere o código atual no terminal da raiz:

   ```bash
   yarn -s workspace vida-plena-backend video:demo mfa
   ```

   Digite o código na etapa MFA do login de Junior. Cada código dura 30 segundos e não pode ser reutilizado após um login bem-sucedido; aguarde o próximo se necessário. Também é possível cadastrar a chave `professional.secret` do arquivo privado em um aplicativo autenticador TOTP (6 dígitos, SHA1, 30 segundos). A chave pertence exclusivamente à conta fictícia Junior.
3. Depois do login, abra **nos dois navegadores**: `http://localhost:3000/teleconsultas/dec78564-7dc4-487d-8679-6d8907bc0aa3/preparo`.
4. Arthur lê e aceita o termo de teleconsulta pela tela. Ambos permitem câmera/microfone, executam o pré-teste e entram na sala. Consentimento de gravação é separado e opcional; não foi antecipado pelo seed.
5. Use fones ou mantenha um microfone/alto-falante silenciado para evitar retorno de áudio no mesmo computador. A disponibilidade da câmera em dois browsers depende do dispositivo/driver; a chamada anterior foi verificada com dispositivos sintéticos, não com a webcam física.

## Comando de preparação e verificação

`yarn workspace vida-plena-backend video:demo setup` cria apenas os registros próprios do manifesto privado. Reexecução preserva senhas, MFA e cadastros existentes e reutiliza a consulta ativa; se não houver consulta ativa, cria uma nova no horário atual, sujeita à restrição de não sobreposição. A URL atual fica no arquivo local `apps/backend/var/video-demo/appointment.json`. Não apagar o manifesto para repetir: ele identifica a propriedade dos registros; colisões com outras contas são recusadas. O comando só funciona em `APP_ENV=development`, com ambiente validado por Zod.

`yarn workspace vida-plena-backend video:demo check` autentica as duas contas por HTTP real, verifica MFA para Junior, `/v1/me` e o preflight da consulta para ambos. As sessões criadas por essa verificação são revogadas ao final, sem atingir outras sessões. Tokens e senhas não são impressos. Esse comando consome o código MFA atual de Junior; aguarde o próximo intervalo antes de entrar na interface.

O check passou para os dois participantes. Uma segunda execução de setup retornou a mesma consulta; conferência independente mostrou 4 usuários (2 anteriores + 2 fictícios), 2 pacientes (1 anterior + Arthur), 1 profissional, 1 consulta demonstrativa, 1 reserva confirmada e 1 vínculo ativo. Zero consentimentos de teleconsulta/gravação antecipados e zero sessões de verificação ainda ativas. Permissões do arquivo/pasta conferidas: 0600/0700. Lint dos arquivos alterados passou, sem executar `tsc`.

A evidência de mídia WebRTC/DTLS em um par isolado está em 118/119. Esta preparação não repete carga nem valida hardware físico ou libera uso clínico/produção. Credenciais, chaves e arquivos locais em `var/` não são versionados.
