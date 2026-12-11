# BE-051 — próxima medição LCP do aplicativo

Estado atual: roteiro executado em 11/12/2026, depois do término e limpeza dos ensaios HTTP. Seis coletas reais e validação em73–83; ambiente temporário removido. As seções abaixo preservam o plano de preparação, sem representar processos atualmente ativos.

## Evidência atual e lacuna

O harness `browser-lcp.ts` (156 linhas lidas integralmente) mede LCP com web-vitals e CDP, exige estado autenticado, aguarda conteúdo pronto e recusa redirecionamento para login. Até aqui, o teste existente comprova a instrumentação, não a tela clínica real. Não substituir essa lacuna por HTML sintético.

`fixture-access.ts` cria três contas fictícias com senha aleatória privada; a entrada da conta profissional pode usar login e MFA normais. `foundation.ts` (182 linhas) e `runtime.ts` (232, blocos1–200/201–232) foram lidos integralmente. Não usar sessão forjada, conta clínica real ou arquivo .env do usuário.

## Roteiro proposto

1. Criar nova fixture reduzida, PostgreSQL e diretórios próprios, respeitando o orçamento total de5GB com reserva de capacidade do banco e margem. Não reutilizar a base já exercitada pelo k6. Não modificar políticas/metas.
2. Usar porta livre e CORS/Origin somente para o frontend descartável. Adaptar apenas a configuração privada da fixture antes de iniciar o servidor de ensaio.
3. Criar cópia temporária dos fontes frontend, verificando hashes de src/public contra o checkout. Configuração/cache e arquivos Next gerados ficam nessa cópia; não alterar nem limpar caches preexistentes do usuário. Validar o isolamento antes de executar. Próprios src/public somam aproximadamente3MB; dependências serão reutilizadas por resolução local, sem cópia massiva.
4. Executar Next em development para observar o produto, com compilação aquecida antes de navegar para a medição. Registrar explicitamente development, cache aquecido e limites; essa evidência não equivale a frontend de produção. Sem build/tsc para verificação.
5. Usar Playwright CLI0.1.25 em sessão isolada, com snapshots antes de refs. `npx` está disponível; CLI global não está instalado. Se necessário, instalar ferramentas em cache temporário próprio e remover ao terminar. Não usar perfil real do navegador.
6. Entrar pela UI com a conta profissional fictícia e MFA normal, salvar estado privado da sessão e observar no DOM a rota de prontuário e o seletor de conteúdo realmente pronto. Não medir login, loading, erro ou página vazia como prontuário. Não publicar senha, chave TOTP, cookies, snapshots clínicos ou estado autenticado.
7. Executar o harness existente com scope=application, web-vitals6.2.3, viewport1365×768 e rede50Mbps/40ms conforme configuração compartilhada. Registrar versão do browser, massa, modo, janela e condições de carga. Não inventar meta de LCP não definida nem inferir tempo do servidor do valor LCP.
8. Encerrar CLI e processos próprios, remover banco, arquivos, cópia/cache frontend, ferramentas e estado privado. Conferir ausência dos recursos exatos. Preservar apenas métricas e relatório sanitizado.

## Referências lidas e limites

`apps/frontend/AGENTS.md`76linhas, `specs/frontend/design-system.md`83linhas e `screens-map.md`99linhas lidos da primeira à última. Prontuário real mantém cabeçalho/alertas/timeline; não redesenhar a tela para facilitar o teste. Next instalado: documentação local de `distDir` lida; ela proíbe sair do diretório do projeto. A estratégia de cópia/cache próprio ainda precisa ser validada; não adicionar distDir externo à configuração de produção.

Skill Playwright e referência CLI lidos integralmente. Preferir comandos nativos de navegação/interação; run-code é necessário apenas para a instrumentação de desempenho já implementada. Não iniciar testes de vídeo, outra spec ou compilação concorrente durante a medição HTTP atual.
