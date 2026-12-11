# Vídeo em DEV — recuperação e preparo local

## Escopo solicitado

Após o diagnóstico116, o usuário pediu vídeo em desenvolvimento para apresentar em dois navegadores no mesmo computador. Não retomar testes pesados/otimizações M4. A verificação realizada foi uma chamada curta, um par,5s e dispositivos sintéticos, sem teste de carga.

## Recuperação realizada

O .env mantém APP_ENV=development e VIDEO_ENABLED=true, definido pelo usuário. Nenhuma chave ou senha foi alterada. A chave operacional em ops/backup/.env.local também não autenticou os controles antigos; nenhum segredo foi exibido ou versionado. Esse arquivo de5 linhas foi lido integralmente.

Consultas READ ONLY confirmaram zero Recording/RecordingConsentEvent/RecordingDeletionJob/RecordingDerivative e zero FileObject de categoria recording. Não havia diretórios de mídia de gravação, objetos ou snapshots de backup. A recuperação foi recusável se qualquer contagem deixasse de ser zero e foi limitada a development.

Os dois revoked-ledger.enc antigos foram movidos, sem perda de bytes (hash conferido), para a pasta privada indicada em117-local-video-recovery.json. Foram criados controles vazios novos com a chave atual pelos helpers existentes. Ambos autenticaram corretamente; em falha, o script restauraria os antigos. Não houve alteração de linhas do banco ou do .env nessa recuperação. Arquivos antigos continuam preservados. Nenhuma lógica de fail-closed/validação de produção foi modificada.

## Aplicação e termos

Aplicações iniciadas com Node22/yarn dev, sessão de execução39812. Frontend em http://localhost:3000 e API em http://localhost:3333; /login retornou200 e /health/ready retornou ready, sem erro de descriptografia. API tem vídeo habilitado e zero ICE_URLS, apropriado à conexão direta local testada; o frontend aponta para a porta3333 e CORS aceita localhost:3000.

O banco tinha apenas termo de dados. Foram publicados, pelo adapter administrativo existente e somente em development, os termos dev-teleconsulta-local-1 e dev-gravacao-local-1, com textos demonstrativos já descritos em ops/video/README.md. O administrador ativo existente foi identificado como publicador, com evento de auditoria normal. Nenhuma sessão/MFA foi fabricada, nenhum aceite do paciente foi criado e nenhum termo anterior foi substituído. O aceite explícito no portal continua obrigatório. Nenhum e-mail foi enviado por esta preparação.

## Chamada curta verificada

PlaywrightCLI0.1.25/Chromium existente, cliente WebRTC de produto, API/WS reais e dados fictícios em base isolada descartável. Um par conectado, sem falha, áudio e vídeo recebidos nos dois lados e DTLS conectado. Teste funcional existente1/1 passou, sem skip; adaptation/recovery também foram verificados pelas asserções existentes. Não houve webcam/microfone físicos ou validação de rede entre computadores. Evidência118, logs compactados e wrapper reproduzível. Fontes performance.ts/fixture/policy e o teste de61 linhas foram consultados integralmente para reutilização.

O diretório temporário, npm cache/ferramenta temporária e banco de controle próprio foram removidos; ausência do diretório/banco conferida independentemente. O fixture remove sua base filha no encerramento. Pico de72.290.304bytes medido somente nos arquivos temporários do wrapper; não equivale a pico total de PostgreSQL/memória do navegador. O aplicativo de DEV permanece disponível para a demonstração, separado do teste.

## Participantes escolhidos e pendência

O usuário escolheu usar cadastros existentes: paciente Arthur e profissional Junior. Busca pelos nomes, por aproximação e sem acentos não encontrou esses participantes na base configurada: vida-plena em localhost:15435. Contagens atuais:1 PatientProfile,0 ProfessionalProfile,2 User; sem profissional remoto ativo e sem consulta remota futura ativa. Não foram criados participantes substitutos, alterados perfis ou agendadas consultas arbitrárias.

Pergunta pendente ao usuário: confirmar em qual banco/computador estão Arthur e Junior. A configuração/chamada local já funciona; a preparação do agendamento com esses cadastros depende dessa informação. Não imprimir DATABASE_URL, dados pessoais completos, senhas, tokens, MFA ou chaves neste documento.

## Operação nos dois navegadores

Após confirmar a base/participantes: habilitar modalidade/grade online do profissional, reservar consulta online sem sobreposição e abrir o mesmo agendamento em sessões de navegador distintas. Paciente: Consultas → Preparar teleconsulta → aceitar termo → testar dispositivos → entrar. Profissional: agenda clínica → preparo → entrar. Usar localhost:3000 nos dois navegadores e permitir câmera/microfone; consentimento de gravação é separado e opcional. Não compartilhar cookies de login entre participantes.
