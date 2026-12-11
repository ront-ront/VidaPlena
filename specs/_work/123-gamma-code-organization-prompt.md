# Prompt para melhorar o slide de organização do código

Copie o conteúdo da seção seguinte para o Gamma junto da apresentação existente. O pedido altera somente o slide sobre organização do código.

## Prompt

Melhore o slide de **organização do código do VidaPlena Connected Care**. Explique visualmente o monorepo, a estrutura de pastas e a separação de responsabilidades do backend e do frontend, usando os fatos abaixo.

Mantenha o estilo visual da apresentação existente. Use um slide 16:9 com título **“Organização do código: monorepo e responsabilidades”**, três colunas bem alinhadas e uma faixa inferior com um exemplo de fluxo. Dê maior largura à coluna do backend, se necessário. Use tipografia legível para projeção, árvores de pastas simplificadas e poucas palavras por responsabilidade. Coloque os detalhes adicionais nas notas de fala, sem transformar o slide em uma captura extensa do explorador de arquivos.

### Coluna 1 — Monorepo

Mostre esta árvore simplificada, preservando os nomes reais:

```text
VidaPlena/
├── apps/
│   ├── backend/       API e regras do sistema
│   └── frontend/      Interface web
├── packages/
│   └── config/        Configurações do Biome
└── specs/            Especificações e contratos
```

Mensagem principal: **um repositório, duas aplicações com responsabilidades próprias**.

Nas notas, explique que cada aplicação tem seu `package.json`. **Yarn workspaces** organiza os pacotes e as dependências. **Turbo** coordena a execução das tarefas, como iniciar as duas aplicações no desenvolvimento. `packages/config` exporta configurações de lint e formatação do Biome. A pasta `specs/shared` documenta contratos de API, modelo de dados e políticas utilizados como referência pelas duas aplicações.

Não apresente `specs/shared` como um pacote de tipos importado em runtime. Não afirme que o backend é importado diretamente pelo frontend. As aplicações se comunicam pela API.

### Coluna 2 — Backend: Clean Architecture

Mostre a estrutura real resumida:

```text
apps/backend/
├── src/
│   ├── domain/rules/
│   ├── application/
│   │   ├── use-cases/
│   │   └── ports/
│   ├── infrastructure/
│   └── shared/
│       ├── composition/
│       ├── config/
│       └── infra/http/
└── prisma/            Schema e migrations
```

Associe cada grupo à sua função:

- **Domínio:** regras centrais, como vínculo assistencial e políticas da agenda.
- **Aplicação:** casos de uso que coordenam ações. As portas definem os serviços e repositórios necessários.
- **Infraestrutura:** implementações concretas com Prisma, arquivos, segurança, notificações e vídeo.
- **HTTP:** rotas Express, contratos de entrada e saída, validação e middleware.
- **Composição:** conecta as interfaces aos adaptadores com TSyringe. A configuração valida o ambiente com Zod.

Nas notas, destaque a regra de dependência: **as camadas externas dependem das internas**. O domínio não importa Express ou Prisma. Os casos de uso trabalham com interfaces, e a infraestrutura implementa essas interfaces. O composition root realiza a conexão entre elas.

Explique também que o nome `shared` neste backend não significa código compartilhado com o frontend. Ele reúne composição, configuração e pontos de entrada da própria API. `prisma/` mantém schema e migrations fora do domínio.

### Coluna 3 — Frontend: rotas, interface e acesso à API

Mostre esta estrutura real:

```text
apps/frontend/src/
├── app/               Rotas e layouts Next.js
├── components/        Interface e fluxos
│   ├── ui/            Componentes reutilizáveis
│   ├── workspaces/    Áreas por perfil
│   └── clinical/      Interface clínica
├── services/          Cliente e serviços de API
└── lib/               Utilitários e lógica de apoio
```

Explique as responsabilidades:

- **app:** define páginas, rotas e layouts com Next.js App Router.
- **components:** reúne componentes React reutilizáveis e componentes dos módulos, como agenda, prontuário e teleconsulta.
- **services:** encapsula chamadas HTTP por recurso. `api-client.ts` centraliza o transporte e a sessão. Os serviços validam respostas com schemas Zod.
- **lib:** concentra funções de apoio, validações de interface e lógica do navegador, incluindo vídeo e gravação.

Nas notas, cite o provider de autenticação em `components/auth-provider.tsx` como exemplo de gerenciamento de estado da sessão. Não invente pastas globais `hooks/`, `providers/`, `domain/` ou `repositories/` no frontend. Há hooks e providers próximos dos componentes que os utilizam.

Apresente essa organização como separação de responsabilidades do frontend. Não afirme que ela replica a Clean Architecture do backend. A interface orienta o usuário e pode validar formulários, mas o servidor mantém a autorização e as regras críticas.

### Faixa inferior — Exemplo de uma consulta ao prontuário

Desenhe um fluxo curto com cinco blocos:

**Tela React → serviço frontend → API HTTP → caso de uso → persistência**

Rotule como **fluxo de execução de uma requisição**, para não confundir essas setas com dependências de código.

Nas notas, use um exemplo real: a página clínica em `app/(app)/clinico/page.tsx` monta `ClinicalWorkspace`. Os componentes clínicos utilizam serviços como `services/clinical-records.ts`, que chamam `api-client.ts`. A API verifica acesso, executa o caso de uso e consulta os adaptadores de persistência. O resultado retorna para a interface apresentar.

Feche com uma frase discreta: **“Cada parte tem uma responsabilidade clara, e as regras críticas ficam no servidor.”**

Não acrescente microserviços, pacotes compartilhados de domínio ou tecnologias ausentes. Não invente melhorias de desempenho ou percentuais de reutilização. O objetivo é explicar a organização existente com clareza. Entregue o slide revisado e uma nota de fala de aproximadamente 1–2 minutos, com os detalhes que não couberem no slide.

## Conferência local — fora do prompt

Estruturas verificadas no disco em11/12/2026: manifests raiz/configuração, Turbo, diretórios das duas aplicações, página clínica, `services/clinical-records.ts` (180 linhas) e `lib/booking-command.ts` (59 linhas), ambos lidos integralmente. O diagrama de requisição descreve execução, não direção de imports. A árvore reduzida omite outros diretórios existentes de propósito, sem declará-los inexistentes. Nenhum arquivo de aplicação foi alterado por este complemento documental.
