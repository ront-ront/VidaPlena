# BE-051 — execução LCP real com até 5 GB

Continuação do roteiro48 após commits1073266/0c82d82 e limpeza integral do ensaio HTTP70–72. Não há carga, vídeo ou profiler simultâneo. Escopo: medir o produto em Chromium, mantendo aceites oficiais de BE-051/052 parciais.

## Preparação e fidelidade

- Nova base/diretório local-5gb-base:250 pacientes,5000 evoluções,1000 anexos reais, prontuário pesado300; seed/data e contagens registradas. Usar conta profissional com senha sintética de fixture-access.json e fluxo UI/MFA normal, sem interceptar API ou fabricar sessão.
- Cópia exclusiva dos arquivos versionados src/public e configuração frontend dentro de specs/_work/.lcp-source-UUID. Hashes de src/public devem coincidir com o checkout; nenhum arquivo .env é copiado. Dependências resolvidas da instalação existente. A .next dessa cópia aponta somente para cache próprio em /dev/shm; validar esse isolamento antes de navegar. Fonte/copias/cache próprios removidos ao final.
- Next16.3.6 dev, compilação aquecida. Consultados docs instalados de next dev/distDir/allowedDevOrigins; não alterar configuração do produto. Se o isolamento não funcionar, corrigir somente preparação de laboratório e preservar a tentativa negativa.
- PlaywrightCLI0.1.25 instalado em ferramentas/cache npm novos e privados; navegador já disponível Chrome for Testing156.0.8078.4, binário existente somente para leitura. Não instalar/apagar perfis ou caches do usuário. Skill Playwright CLI e referência lidas; snapshots antes de refs, comandos nativos para UI e run-code apenas para a instrumentação de desempenho existente.

## Medição

Abrir prontuário médio e pesado por URL realmente observada/validada. Aguardar identificação e histórico carregados, sem estado de login/loading/erro. Gravar estado autenticado privado, executar browser-lcp.ts com scope=application, web-vitals6.2.3, viewport1365×768, rede CDP50Mbps/40ms e janela pós-ready explícita. Registrar repetições, valores e limitações. Não inventar meta LCP ou inferir tempo de API. LCP da primeira tela não substitui a operação HTTP integral, que permanece inalterada enquanto P-107 não for respondida.

## Orçamento e limpeza

Somar arquivos de todos os diretórios próprios, npm/CLI, browserstate/perfis, cópia/cache frontend e logs; reservar capacidade dos tmpfs PostgreSQL1.157.693.440bytes e margem268.435.456 dentro de5.000.000.000. Interromper em excesso/falha de amostragem persistente. Banco limitado1GiB/2CPUs/2GiB de memória; log Docker desativado. Diretórios novos, não reaproveitados.

Harness de preparação permanece vivo somente enquanto os servidores são necessários. Finally fecha sessões CLI identificadas, drena grupos/processos próprios, remove container por nome/label e somente depois os diretórios/cópia. Conferir ausência por comandos bem-sucedidos. Preservar apenas hashes, métricas/relatório sanitizado e evidências de limpeza; excluir senha, chave MFA, QR/snapshots clínicos, cookies e estado autenticado. Nunca tsc/build para verificação.
