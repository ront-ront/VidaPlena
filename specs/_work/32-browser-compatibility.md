# BE-052 — compatibilidade em navegadores distribuídos pelos fabricantes

## Plano registrado antes da execução

Escopo: complementar a evidência RNF-023 de FE-031/FE-032, sem alterar o produto, contratos ou metas. Executar os testes existentes de preparo, sala de paciente e sala profissional em Google Chrome Stable e nas duas versões major Stable mais recentes disponíveis no índice oficial de Microsoft Edge. Pacotes extraídos em diretório temporário próprio; verificar tamanho/SHA-256 do índice oficial e versão reportada pelo executável. Não instalar globalmente nem usar perfis reais.

Configuração temporária de Playwright usa os executáveis explícitos, perfis descartáveis, um worker, Next dev/webpack e APIs/consentimentos/sinalização simulados pelos testes existentes. A identidade do produto é a do pacote e do executável; Chromium/Firefox patched/WebKit anteriores não são renomeados para Chrome/Firefox/Safari distribuídos ao público. Testes incluem peers WebRTC nativos nos casos já existentes, mas dispositivos locais são sintéticos.

Não comprova capacidade de quarenta sessões, qualidade/banda/latência de referência, integração real API/TURN/NAT nem duas versões de Safari. Não reduzir metas nem fechar os três aceites pendentes de BE-052 por estes testes. Google mantém apenas uma versão neste índice; não chamar beta de stable anterior. Safari depende de ambiente macOS. Se não houver evidência das demais células, mantê-las pendentes.

Fontes: https://playwright.dev/docs/browsers ; índices https://dl.google.com/linux/chrome/deb/dists/stable/main/binary-amd64/Packages.gz e https://packages.microsoft.com/repos/edge/dists/stable/main/binary-amd64/Packages.gz .

## Resultado

Em 10/12/2026, a execução 79254 terminou com código 0: **99/99**, sem falhas, retries ou skips, em 4,9 min. Por navegador: 13 testes FE-030, 10 FE-031 e 10 FE-032. Google Chrome 159.0.8154.58, Microsoft Edge 157.0.4341.60 e 158.0.4370.61; executáveis dos pacotes Stable oficiais, com tamanho/SHA-256 e versão conferidos. Não houve alteração de código de produto nem dependência.

Dados, configuração temporária integral, identidade dos pacotes/binários e hashes em [33-vendor-browser-verification.json](33-vendor-browser-verification.json). Resultados por caso e relatórios/logs completos compactados em `apps/backend/ops/video/evidence/local-vendor-browser-*`. Os JSON/arquivos compactados foram lidos integralmente pelo verificador, com round-trip e hashes conferidos; não contêm mídia/SDP/ICE nem dados reais. Os testes de sala incluem conexão peer nativa, revogação simulada, reconexão, controles e adaptação instrumentada.

RNF-023 recebe evidência funcional para uma versão de Chrome e duas de Edge. Continuam pendentes a segunda versão de Chrome e duas versões de Firefox distribuído/Safari; Firefox 161.0.1 instalado foi apenas inventariado por `--version`, não ensaiado. A matriz completa não está aprovada. Não fecha os três aceites de referência da BE-052 nem substitui API/rede reais, ensaio humano de dispositivos ou capacidade/qualidade.

Para repetir a mesma configuração: extrair os pacotes indicados e verificar seus hashes; adaptar somente `temporary_config` do JSON às raízes locais dos executáveis/repositório; escrever esse objeto em um arquivo `.cjs` com prefixo `module.exports = `; executar o comando registrado no JSON usando Node 22. Perfis são descartáveis e os testes interceptam as APIs. A configuração e seus artefatos ficam fora das pastas de implementação. A limpeza final remove os pacotes/raízes temporários próprios após preservar evidências, sem alterar os navegadores do sistema.
