# Prompt para o Gamma — apresentação do VidaPlena

Copie apenas o conteúdo entre “INÍCIO DO PROMPT” e “FIM DO PROMPT” para o Gamma. A proposta é uma apresentação introdutória de 6–8 minutos, antes de demonstrar o sistema. São 10 slides no total, incluindo capa e passagem para a demonstração.

## INÍCIO DO PROMPT

Crie uma apresentação acadêmica em português do Brasil sobre o projeto **VidaPlena Connected Care**, destinada a um professor de desenvolvimento de software. A apresentação antecede uma demonstração ao vivo. Explique primeiro o problema e a experiência do usuário, depois a arquitetura e as decisões técnicas.

Produza exatamente **10 slides, incluindo a capa**, com duração total sugerida de **6–8 minutos**. O conteúdo abaixo é a fonte dos fatos. Preserve os limites informados e não acrescente funcionalidades, resultados ou integrações por conta própria.

### Direção de escrita e design

- Use linguagem direta e didática. Explique termos como prontuário, vínculo assistencial, MFA e sinalização quando aparecerem pela primeira vez.
- Cada slide deve ter uma ideia central, título curto e pouco texto. Prefira diagramas legíveis e frases curtas a parágrafos ou listas extensas de bibliotecas.
- Use formato 16:9, bastante espaço em branco e tipografia grande para projeção. Adote Inter ou outra fonte sem serifa legível de forma consistente.
- Inspire-se na identidade do produto: fundo neutro quente `#F8F5EE`, azul principal `#0C4E80`, detalhes em menta `#4AC3A2`, lilás `#A493CB` para teleconsulta e texto escuro `#1E201F`. Mantenha contraste alto.
- Use formas e conexões editáveis nos diagramas. Separe claramente o desenho de comunicação entre sistemas do desenho de dependências entre camadas.
- Evite fotos genéricas de médicos, elementos decorativos em excesso e interfaces inventadas. A interface real será mostrada na demonstração.
- Para cada slide, prepare uma nota curta de fala com a explicação que o apresentador pode dar. Se houver campo de notas, coloque-a ali. Caso contrário, entregue um roteiro separado, sem colocar o roteiro no corpo dos slides.
- Não invente nome da disciplina, instituição, equipe ou professor. Na capa, use apenas o nome do projeto e o subtítulo indicado.

### Slide 1 — VidaPlena Connected Care

Subtítulo: **Agenda, prontuário e teleconsulta em uma plataforma web**.

Apresente como projeto acadêmico funcional para demonstração local. Use capa simples com uma representação discreta da ligação entre paciente, profissional e atendimento.

Nota de fala: introduzir a proposta de acompanhar o atendimento desde o agendamento até o registro clínico, com áreas e permissões diferentes para cada pessoa.

### Slide 2 — O problema que motivou o projeto

O cenário descrito nos requisitos combina agenda por telefone ou planilhas, prontuários em papel e teleconsultas em aplicativos pessoais. Isso fragmenta as informações e dificulta consultar o histórico e controlar os horários.

Mostre a proposta do VidaPlena: reunir agendamento, histórico clínico e atendimento remoto em um sistema, com acesso controlado.

Visual: comparar os canais separados do cenário original com os módulos conectados da plataforma. Apresente como problema e objetivo do projeto, sem atribuir melhorias quantitativas já medidas em uma clínica.

### Slide 3 — Quem usa e o que pode acessar

Apresente os cinco perfis em uma tabela simples:

- **Paciente:** agenda consultas, acessa documentos publicados para ele e participa da teleconsulta. Responsáveis legais também podem acompanhar dependentes vinculados.
- **Recepção:** cadastra pacientes e opera agenda, check-in e lista de espera. Seu acesso é administrativo.
- **Profissional:** atende os pacientes aos quais possui vínculo, registra evoluções clínicas e emite documentos.
- **Gestor:** configura a oferta de atendimento e acompanha indicadores agregados.
- **Administrador:** administra contas, permissões e recursos de auditoria.

Nota de fala: um perfil administrativo não concede automaticamente acesso ao conteúdo clínico. O encarregado de dados recebe uma permissão específica em uma conta interna existente, sem criar um sexto perfil.

### Slide 4 — Uma jornada de atendimento

Mostre uma sequência com quatro etapas:

1. Cadastro do paciente e consentimento de dados.
2. Consulta de disponibilidade e confirmação do agendamento.
3. Atendimento presencial ou teleconsulta com consentimento específico.
4. Registro clínico e acesso do paciente aos documentos publicados.

Explique que cada etapa alimenta a seguinte. Diferencie **agendamento**, que reserva o horário, de **evolução**, que registra o atendimento clínico no prontuário.

Visual: uma linha de processo, identificando paciente, recepção e profissional nas etapas em que atuam. Use um exemplo fictício simples, sem detalhar todos os menus.

### Slide 5 — Arquitetura geral do sistema

Explique o monorepo: frontend e backend no mesmo repositório, com aplicações separadas e organização por Yarn workspaces e Turbo.

Desenhe estes componentes e conexões:

- Navegador com frontend **Next.js 16 e React 19**.
- Comunicação de negócio por **API REST/JSON**.
- Backend **Node.js, TypeScript e Express 5**.
- Persistência no **PostgreSQL 17**, acessado pelo **Prisma 7**.
- Armazenamento local de arquivos, atrás de interfaces de infraestrutura.

Mostre a sinalização de vídeo por WebSocket como canal distinto das operações REST. O caminho de áudio e vídeo será explicado no slide 8.

Nota de fala: o frontend usa Tailwind CSS 4 e componentes Shadcn/Base UI. O backend concentra autorização e regras de negócio. O desenho representa uma aplicação de backend organizada em camadas. Não desenhe uma arquitetura de microserviços, Kubernetes ou serviços de nuvem que não fazem parte desta demonstração.

### Slide 6 — Como o backend separa responsabilidades

Explique a aplicação de **Clean Architecture** com um diagrama simples:

- **Domínio:** regras centrais, como vínculo assistencial e políticas de acesso.
- **Aplicação:** casos de uso e interfaces necessárias para executar ações do sistema.
- **Infraestrutura:** implementações de banco, arquivos, segurança, notificações e vídeo.
- **Borda HTTP e composição:** recebe requisições e conecta os casos de uso aos adaptadores.

As setas de dependência devem apontar das partes externas para as internas. O domínio não depende de Express ou Prisma. As implementações de infraestrutura atendem interfaces definidas nas camadas internas.

Inclua uma faixa técnica discreta: **Zod valida entradas e ambiente. TSyringe conecta dependências. Schemas Zod também alimentam OpenAPI/Scalar.**

Nota de fala: separar responsabilidades permite testar regras sem depender de uma chamada HTTP e substituir adaptadores de infraestrutura com menor impacto nos casos de uso. Esse é um objetivo da organização do código, não uma promessa de substituição sem trabalho.

### Slide 7 — Regras importantes para o atendimento

Use quatro exemplos concretos:

- **Agenda:** a confirmação reserva profissional e sala, quando presencial, de forma transacional. Encaixe também respeita a proibição de sobreposição.
- **Prontuário:** a autorização é específica por paciente. O vínculo assistencial delimita o acesso do profissional por um período, com acesso de urgência justificado e auditado em fluxo próprio.
- **Registro clínico:** uma evolução finalizada preserva o original. Correções geram adendos vinculados, com justificativa.
- **Identidade e rastreabilidade:** contas internas usam MFA, uma segunda etapa de autenticação. Operações sensíveis relevantes geram auditoria.

Nota de fala: essas regras são verificadas no servidor e, no caso das reservas, também por restrições no banco. A interface ajuda o usuário, mas a proteção não depende apenas de esconder botões. Apresente como mecanismos implementados, sem afirmar certificação ou conformidade jurídica integral.

### Slide 8 — Como funciona a teleconsulta

Mostre dois navegadores: paciente e profissional.

- A API autoriza os participantes da consulta. O paciente ou responsável registra o consentimento específico.
- O pré-teste verifica câmera, microfone e conexão.
- O **WebSocket** troca os sinais necessários para estabelecer a chamada. Explique “sinalização” como a negociação da conexão.
- O **WebRTC** transporta áudio e vídeo entre os participantes, com proteção de transporte **DTLS-SRTP**. O backend de sinalização não processa a mídia.

No diagrama, diferencie as conexões de sinalização com a API do caminho de mídia entre os navegadores. A configuração admite STUN/TURN próprio para auxiliar conectividade. Para a demonstração no mesmo computador, o cenário preparado usa conexão direta local.

Nota de fala: gravação é opcional, exige consentimento separado e usa MediaRecorder no cliente, com envio posterior ao armazenamento local. Ela é material auxiliar e não integra o prontuário. O teste funcional local usou dispositivos sintéticos. Qualidade e capacidade em redes reais continuam exigindo validação. Não apresente a proteção em trânsito como comprovação de toda a exigência de criptografia fim a fim do projeto.

### Slide 9 — Organização da entrega e limites atuais

Mostre uma linha de evolução em cinco milestones:

- **M0:** fundação técnica, identidade e segurança.
- **M1:** agenda e operação do atendimento.
- **M2:** prontuário e documentos clínicos.
- **M3:** teleconsulta e gravação consentida.
- **M4:** indicadores, relatórios, auditoria e ensaios.

Explique nas notas o processo de **Spec-Driven Development**: requisitos dão origem a specs pequenas, com dependências, contratos compartilhados e critérios de aceite. Uma matriz mantém a rastreabilidade entre requisitos e specs.

Inclua no slide a ressalva legível: **Demonstração acadêmica local. Uso clínico em produção exige validações adicionais.**

Nas notas, esclareça: a assinatura de desenvolvimento é simulada e sem validade jurídica. E-mails usam caixa local de desenvolvimento. Há adaptadores e catálogos demonstrativos. Metas de desempenho e capacidade de vídeo permanecem parcialmente atendidas ou não comprovadas. A implementação de funcionalidades e a conclusão da demonstração não equivalem à homologação para produção.

### Slide 10 — Demonstração do sistema

Termine com uma passagem direta para o software, sem um slide genérico de agradecimento.

Apresente este roteiro proposto:

1. Mostrar a agenda e como uma consulta se relaciona ao profissional e ao paciente.
2. Abrir a área clínica para mostrar o prontuário e a evolução.
3. Acessar o preparo da consulta online com **Arthur, paciente fictício**, e **Junior, profissional fictício**, em sessões de navegador separadas, e demonstrar a chamada.

Frase final: **Vamos acompanhar esse fluxo no sistema.**

Nota de fala: os dois participantes e uma consulta online foram preparados no ambiente local. O paciente ainda precisa aceitar o termo de teleconsulta na tela. Trate o roteiro como sequência de apresentação, sem afirmar que a demonstração manual já foi concluída ou que a webcam física já foi validada.

### Fidelidade obrigatória

- Não invente resultados de uso real, economia de tempo, satisfação, número de pacientes atendidos, certificações ou percentuais de conclusão.
- Não acrescente diagnóstico por IA, transcrição automática, pagamentos, integração operacional com laboratórios, FHIR/TISS, SMS/WhatsApp ou assinatura ICP-Brasil. Essas funcionalidades não fazem parte da entrega demonstrada.
- Não apresente conformidade integral com LGPD, WCAG ou requisitos de produção como fato comprovado.
- Não use dados reais de pacientes, credenciais, tokens, chaves, endereços privados de banco ou códigos de autenticação nos slides.
- Não transforme adaptação de desenvolvimento em integração comercial operacional. Preserve as distinções entre recurso implementado, teste local e validação ainda pendente.
- Não invente capturas do sistema nem fontes externas. Use os fatos fornecidos e mantenha as explicações técnicas coerentes entre os diagramas.

Entregue os 10 slides nessa ordem, acompanhados das notas de fala. Priorize clareza para quem vai assistir à demonstração pela primeira vez.

## FIM DO PROMPT

## Base factual conferida no repositório — fora do prompt

Leitura integral, da primeira à última linha: `00-constitution.md` (48 linhas), `01-overview.md` (47), `backend/architecture.md` (99), `frontend/design-system.md` (83), `_work/21-m4-completion-audit.md` (111), `_work/115-local-demo-closeout.md` (21), `_work/118-dev-video-smoke.json` (42) e `_work/120-dev-video-participants.md` (33). Os manifests das duas aplicações foram consultados integralmente, assim como o inventário de rotas atuais para confrontar a descrição dos módulos com os arquivos existentes.

A arquitetura contém descrições históricas do esqueleto inicial. O prompt usa as camadas adotadas, os manifests atuais e a presença dos módulos implementados, sem tratar aquelas descrições iniciais como estado atual. A auditoria M4 e seu encerramento local prevalecem sobre qualquer interpretação de aprovação integral dos aceites. O roteiro de demonstração é uma proposta editorial baseada nas funcionalidades e nos participantes preparados, sem novo teste de câmera física.

Esta tarefa produziu somente documentação. Não iniciou o projeto, não alterou código ou dados e não criou nem publicou uma apresentação no Gamma.
