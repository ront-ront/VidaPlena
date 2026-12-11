# Roteiro de fala por slide — VidaPlena Connected Care

Base: PDF `/home/yan/Downloads/VidaPlena-Connected-Care.pdf`, com 10 páginas. Texto integral extraído e todas as páginas renderizadas e conferidas visualmente. O PDF original não foi alterado. As falas seguem sua ordem e explicam os diagramas sem tratar ilustrações simplificadas como descrição completa do sistema.

Tempo sugerido: aproximadamente 8–10 minutos, com mais tempo no slide 6. Use as falas como guia para ensaio, ajustando o ritmo e as palavras ao seu jeito de apresentar.

## Slide 1 — VidaPlena Connected Care

“Boa tarde. Vou apresentar o VidaPlena Connected Care, uma plataforma web que reúne agenda, prontuário e teleconsulta.

A proposta é acompanhar o atendimento desde a marcação da consulta até o registro clínico, mantendo as informações conectadas e respeitando as permissões de cada usuário.

Antes de mostrar o sistema funcionando, vou explicar o problema que motivou o projeto, os principais fluxos e como organizei a arquitetura e o código.”

## Slide 2 — Informação fragmentada dificulta o atendimento

“O cenário considerado no projeto é o de uma clínica que utiliza ferramentas separadas: telefone ou planilha para a agenda, papel para o prontuário e aplicativos pessoais para a teleconsulta.

Com as informações espalhadas, fica mais difícil acompanhar o histórico do paciente e controlar a disponibilidade de profissionais e salas. Também existe o risco de duas pessoas tentarem reservar o mesmo horário.

O objetivo do VidaPlena é reunir essas etapas em uma plataforma, preservando a continuidade do atendimento e controlando quem pode acessar cada informação.”

## Slide 3 — Cada perfil acessa o que precisa

“O sistema trabalha com cinco perfis, porque cada pessoa participa do atendimento de uma forma.

O paciente pode agendar consultas, consultar documentos publicados para ele e participar da teleconsulta. A recepção cuida do cadastro e da operação da agenda, incluindo chegada do paciente e lista de espera.

O profissional acessa os pacientes autorizados, registra a evolução do atendimento e emite documentos. O gestor configura a oferta de atendimento e acompanha indicadores agregados. Já o administrador cuida das contas, permissões e auditoria.

Ter um perfil administrativo não libera automaticamente o prontuário. As permissões procuram acompanhar a responsabilidade de cada função.”

## Slide 4 — O atendimento evolui em quatro etapas

“Aqui está o fluxo principal do sistema.

Primeiro, ocorre o cadastro do paciente e o registro do consentimento de dados. Depois, o paciente ou a recepção consulta os horários disponíveis e confirma o agendamento.

Na etapa de atendimento, a consulta pode ser presencial ou online. A teleconsulta exige um consentimento específico, separado daquele registrado no cadastro.

Por fim, o profissional registra a evolução no prontuário e pode publicar documentos para o paciente consultar.

A diferença entre os dois registros é importante: o agendamento reserva um horário. A evolução descreve o atendimento clínico que aconteceu.”

## Slide 5 — Uma aplicação web, dois canais de comunicação

“Na parte técnica, o frontend utiliza Next.js e React para construir a interface. O backend utiliza Node.js, TypeScript e Express para receber requisições e executar as regras do sistema.

As operações de negócio, como buscar horários, agendar e consultar o prontuário, passam pela API REST, com dados em JSON. O backend acessa o PostgreSQL por meio do Prisma.

A teleconsulta também utiliza WebSocket para a sinalização. Nesse canal, os dois navegadores se conectam ao backend para trocar as informações necessárias à conexão. O áudio e o vídeo seguem pelo WebRTC, que vou detalhar adiante.

Frontend e backend ficam no mesmo repositório, mas são aplicações separadas.”

## Slide 6 — Organização do código: monorepo e responsabilidades

“Este slide mostra como essa separação aparece nas pastas do projeto.

À esquerda está o monorepo. Dentro de `apps`, ficam o backend e o frontend, cada um com suas dependências e configurações. O Yarn workspaces organiza esses pacotes, e o Turbo coordena tarefas como iniciar as duas aplicações no desenvolvimento.

Em `packages/config`, ficam configurações compartilhadas de lint e formatação. Em `specs`, ficam as especificações, os contratos de API e as políticas usadas como referência durante a implementação.

No centro está o backend, organizado com Clean Architecture. Em `domain`, ficam regras centrais. Em `application`, ficam os casos de uso e as portas, que são interfaces para os serviços de que a aplicação precisa.

Em `infrastructure`, ficam implementações concretas, como acesso ao banco com Prisma, arquivos e segurança. Dentro de `shared`, ficam a configuração, a composição das dependências e a entrada HTTP. Essa pasta pertence ao backend. Ela não representa código importado pelo frontend.

A regra é que as partes externas dependam das internas. Assim, as regras de domínio não precisam importar Express ou Prisma.

À direita está o frontend. A pasta `app` define rotas e layouts. `components` organiza a interface e os fluxos de cada módulo. `services` encapsula o acesso à API, e `lib` reúne funções de apoio.

O fluxo de baixo resume uma requisição: a tela chama um serviço frontend, que acessa a API. O backend executa o caso de uso e consulta a persistência quando necessário.”

## Slide 7 — Regras críticas são verificadas no servidor

“Além da organização do código, o projeto precisa preservar algumas regras do atendimento.

Na agenda, a reserva é transacional. Se duas pessoas tentarem ocupar um intervalo que se sobrepõe para o mesmo profissional ou a mesma sala, o banco impede o conflito.

No prontuário, a autorização é específica por paciente. O vínculo assistencial relaciona o profissional ao paciente por um período e delimita seu acesso.

Uma evolução finalizada preserva o registro original. Se houver uma correção, o profissional cria um adendo com justificativa.

As contas internas também utilizam MFA, uma segunda verificação além da senha, e as operações sensíveis geram auditoria. Esses controles ficam no servidor, mesmo que alguém tente acessar a API diretamente.”

## Slide 8 — Na teleconsulta, sinalização e mídia seguem caminhos distintos

“Na teleconsulta, existem duas comunicações diferentes.

A sinalização utiliza WebSocket e passa pelo backend. Ela permite negociar a conexão e verificar se os participantes continuam autorizados a acessar aquela consulta.

Já o áudio e o vídeo utilizam WebRTC. No cenário local da demonstração, a mídia segue entre os navegadores, com proteção em trânsito por DTLS-SRTP. O backend de sinalização não processa esse áudio e vídeo.

Antes da entrada, o paciente aceita o termo específico e os participantes fazem o pré-teste de câmera, microfone e conexão.

A gravação é opcional e exige outro consentimento. Ela é capturada no navegador e enviada ao armazenamento local, separada do prontuário. A demonstração local não comprova qualidade ou capacidade em todas as redes e dispositivos.”

## Slide 9 — A entrega evolui por milestones e mantém limites claros

“Para organizar o desenvolvimento, o projeto foi dividido em cinco milestones.

A M0 reúne a fundação técnica, a identidade e a segurança. A M1 trata da agenda e da operação do atendimento. A M2 acrescenta prontuário e documentos. A M3 integra a teleconsulta e a gravação consentida. A M4 reúne indicadores, auditoria e ensaios.

O processo utiliza Spec-Driven Development: os requisitos são detalhados em especificações menores, com dependências, contratos e critérios de aceite. Uma matriz relaciona os requisitos às especificações que os atendem.

O resultado apresentado é uma demonstração acadêmica local. Existem recursos de desenvolvimento, como assinatura simulada sem validade jurídica. O uso clínico em produção ainda exige validações jurídicas, operacionais e de desempenho.”

## Slide 10 — Agora, vamos para o sistema

“Com essa visão do projeto, vou mostrar como os fluxos aparecem na interface.

Vou começar pela agenda, mostrando a relação entre paciente, profissional e consulta. Depois, vou abrir a área clínica para apresentar o prontuário e a evolução. Por fim, vou demonstrar o preparo e a chamada de vídeo com participantes fictícios em duas sessões de navegador.

Vamos acompanhar esse fluxo no sistema.”

## Apoio para ensaio — não precisa ser lido

- No slide 6, aponte primeiro para a árvore do monorepo, depois para backend e frontend. A faixa inferior representa execução da requisição, não direção de imports.
- Nos slides 5 e 8, explique que o WebSocket de sinalização passa pelo backend. Os desenhos simplificados não significam que a sinalização se comunica diretamente entre os navegadores.
- No slide 7, a proibição de sobreposição vale para o mesmo profissional ou sala. Consultas de profissionais e salas diferentes podem ocorrer simultaneamente.
- O roteiro final é uma sequência proposta para a demonstração. Ajuste a ordem caso prefira começar pelo portal do paciente. O roteiro não atesta uma chamada manual já concluída.
