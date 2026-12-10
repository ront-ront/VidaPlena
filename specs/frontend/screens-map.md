# Mapa de telas e navegação

**Origem:** DRS §§3.1–3.5; `apps/frontend/docs/VidaPlena_Design_System.md` §§17–18/31–32 e `apps/frontend/AGENTS.md`. **Agenda operacional e Prontuário** são os únicos layouts clínicos explicitamente detalhados nos docs de front. Todas as outras rotas/layouts abaixo são **propostas técnicas de navegação** autorizadas por Q-14, baseadas nos RF e no design system; não são protótipos originais. Rotas são propostas de contrato de frontend, não texto literal das fontes.

## Shell e rotas públicas

`/` redireciona a `/inicio`, que resolve a sessão e a área atribuída; sem sessão, solicita login preservando o destino local permitido. FE-043 complementa FE-003/005 sem alterar autenticação/MFA. Rotas protegidas ficam sob shell por perfil; `/(app)` é grupo de diretório Next sem aparecer na URL. Sidebar operacional cita Agenda, Pacientes, Prontuários, Teleconsulta, Relatórios e Configurações no Design System §17.2; itens só aparecem quando implementados e com permissão, e o servidor revalida cada ação.

## Consolidação por perfil — FE-043–046

Proposta de UX autorizada em04/12/2026: tarefas funcionais na mesma área, com painéis na URL e carregamento sob demanda. As rotas das tabelas M0–M2 abaixo continuam válidas para links antigos; os componentes são compartilhados, sem duas implementações da mesma regra.

| Área / rota | Organização e navegação | Specs |
| --- | --- | --- |
| `/inicio` | Encaminha admin/gestor a `/administracao`, profissional a `/clinico`, recepção a `/agenda` e paciente a `/paciente`. Multipapel alterna somente áreas atribuídas; destino de login local autorizado mantém query. | FE-043 |
| `/administracao?section=...` | Quatro grupos: Equipe e serviços (contas/convites, catálogo, horários); Agenda (dia, espera/encaixe, CSV); Pacientes (cadastro/acesso, CSV, histórico anterior); Configurações (termo, assinaturas). Gestor recebe somente os painéis já permitidos. | FE-044 |
| `/paciente?section=...` | Três grupos: Consultas (lista/agendar/espera), Documentos e exames (histórico, detalhe publicado, envio) e Meus dados e privacidade. CTA de agendar leva ao recibo e às consultas no próprio portal. IDs de paciente/dependente/pedido são revalidados, inclusive no retorno. Termo pendente direciona à conta. | FE-045 |
| `/clinico?section=...`, `/clinico/agenda` | Agenda/fila e horários próprios. Abrir o paciente leva ao atendimento; urgência fica contextual. A rota antiga usa a mesma área clínica. | FE-046 |
| `/prontuarios/[patientId]?appointmentId=...&tool=...` | Identificação/alertas persistentes e ferramentas histórico/evolução, prescrição, exames e documentos no mesmo prontuário. Evolução aberta continua montada e com autosave; demais formulários recuperam buffers em memória após nova autorização. | FE-046 |

Painéis desconhecidos/proibidos não consultam módulos protegidos. Saídas com alterações não salvas pedem confirmação; operações pendentes dos painéis bloqueiam a troca. No prontuário, o autosave da evolução continua em segundo plano ao alternar ferramentas, mantendo o editor montado; início/finalização e operações documentais permanecem bloqueantes. Back/Forward, teclado e reload respeitam os mesmos guards. Sair/trocar usuário ou paciente não reutiliza dados sem validar o novo contexto. Conteúdo clínico não vai para histórico de navegação nem localStorage/sessionStorage. A recepção permanece na agenda operacional; separação de áreas preserva os cinco perfis e não concede acesso clínico a admin/gestor.

| Rota proposta / tela | Objetivo, seções e componentes | Fluxo principal / estados | Origem / FE |
| --- | --- | --- | --- |
| `/login` | Marca, introdução breve, e-mail/CPF, senha, link recuperar, botão entrar, desafio MFA interno. | Após login, painel do papel; erro genérico, bloqueio e loading. Layout atual serve de base, corrigindo simulação. | RF-002, Q-15; FE-005 |
| `/recuperar-acesso`, `/redefinir-senha`, `/convite` | Identificador, mensagem genérica, token de link, senha/confirmar. | Solicitar → e-mail → redefinir/ativar; estados expirado/usado. | RF-003/029; FE-006 |
| `/cadastro` | Dados do paciente, identificação de responsável/dependente, senha, termo versionado, aceite. | Autocadastro adulto ou dependente; falha CPF, validações e recusa. | RF-001/004, Q-05; FE-007 |
| `/minha-conta` | Dados/contatos, dependentes, consentimentos, pedidos de titular. | Editar contato → confirmação; revogar → portal restrito. | RF-004/005; FE-008 |
| `/admin/usuarios` | Lista, perfis/status/último acesso, convite, bloqueio, concessão `privacy.dpo`. | Criar/alterar/inativar; impedir último admin; alertar DPO ausente. | RF-029, Q-20; FE-009 |
| `/admin/termos` | Admin consulta termo vigente e publica versão/texto com vigência imediata; revisão antes de confirmar. | Sem termo → publicar → cadastro pode carregar; erro/retry e versões imutáveis. | RF-004/RNF-016, P-12/P-52; FE-042 |
| `/recepcao/pacientes/novo` | Dados de paciente/responsável, versão do termo e upload obrigatório do termo assinado; busca exata por CPF para cadastro existente e reenvio de convite elegível. | Admin/recepção cadastram ou reenviam convite sem recriar cadastro; loading, erro/motivo, prazo e sucesso; dev indica caixa local. | RF-001/004, Q-05/P-67; FE-039 |
| `/recepcao/pacientes/[id]/consentimento` | Versão vigente, dados do consentinte e novo termo assinado para paciente existente. | Recepção registra aceite posterior sem alterar cadastro nem apagar o termo anterior. | RF-004, Q-05; FE-039 |

## M1 — agenda

| Rota proposta / tela | Objetivo, seções e componentes | Fluxo principal / estados | Origem / FE |
| --- | --- | --- | --- |
| `/gestao/catalogo` | Especialidades, profissionais, duração/modalidades, salas ativas/inativas. | Gestor/admin cadastra e revê impacto de inativação. | RF-028, Q-07; FE-010 |
| `/agenda/grade` | Grade por profissional, faixas, férias, bloqueios e consultas afetadas. | Alterar → revisão de conflito/impacto → publicar. | RF-011; FE-011 |
| `/agendar` | Busca por especialidade, profissional, modalidade/período, dias e slots. | Escolher → confirmar em até quatro interações; vazio oferece próxima data/espera. | RF-006, Design System §17.1 (paciente mais espaçoso); FE-012/013 |
| `/minhas-consultas` | Futuras/passadas, detalhes, reagendar/cancelar, aviso de prazo. | Selecionar → ação → confirmação; conflito preserva original. | RF-009/010; FE-014 |
| `/agenda` (opcional `?date=YYYY-MM-DD`, P-55) | **Layout de origem:** sidebar, topbar título/data/busca, cards total/confirmadas/no-show, grade hora/especialidade/status. | Recepção abre ações em até dois cliques; loading, vazio, conflito, atraso; grade scroll próprio em estreito. | Design System §§17/31; FE-015/016/018 |
| `/agenda/espera` | Fila ordenada, ofertas/TTL, faixa disponível, justificativa de encaixe. | Paciente entra/sai; recepção oferta/encaixa em intervalo livre. | RF-012, Q-06; FE-017 |
| `/importacoes/pacientes`, `/importacoes/agenda` | Upload CSV, preview de linhas, erros/duplicatas, confirmação e relatório. | Arquivo inválido não grava; reimportar não duplica. | Q-19; FE-019/020 |

## M2 — prontuário

| Rota proposta / tela | Objetivo, seções e componentes | Fluxo principal / estados | Origem / FE |
| --- | --- | --- | --- |
| `/clinico/agenda`, `/prontuarios/[patientId]` | **Layout de origem:** identificação/alerta, timeline, área de evolução com badge de salvamento e ações. | Agenda/fila → paciente vinculado → histórico; sem vínculo, negar/urgência. | Design System §§18/32; FE-021/022/023 |
| `/clinico/evolucoes?patientId=...`, `/clinico/evolucoes/[evolutionId]` | Evoluções próprias finalizadas e leitura de original/adendos com identificação mínima, autoria/data/hash. | Autoria preserva leitura após vínculo expirar, sem abrir restante do prontuário; correção justificada só pelo autor. | RF-017/RN-008/Q-21, P-71; FE-022 |
| `/prontuarios/[patientId]/prescricao` | Busca de fármaco, posologia, alerta de alergia, selo de assinatura. | Rascunho → alerta → emissão; dev sem validade jurídica. | RF-019; FE-024 |
| `/prontuarios/[patientId]/exames` | Solicitação, pedido, resultados/anexos e alertas pendentes. | Prescrever exame → anexar resultado → notificar. | RF-020; FE-025 |
| `/prontuarios/[patientId]/documentos` | Tipo, modelo, conteúdo, assinatura/verificação. | Criar rascunho → assinar/emitir; anular com novo documento. | RF-021; FE-026 |
| `/meu-historico` | Linha do tempo e filtros, documentos/resultados/orientações liberados. | Paciente/dependente vê projeção própria; vazio e erro sem vazamento. | RF-022, Q-03; FE-027 |
| `/prontuarios/acesso-urgente` | Justificativa, prazo, aviso de auditoria e encerramento. | Solicitar → acesso limitado → expirar/revisar. | RF-023; FE-028 |
| `/importacoes/historico`, `/prontuarios/[patientId]/historico-importado/[historyId]` | Origem, data, autor anterior, arquivo e conferência. | Lançar histórico → identificar como importado → profissional confere. | Q-19; FE-029; entrada cega P-11 aprovada/P-77 |
| `/meu-historico/exames/enviar`, `/recepcao/exames/enviar` | Identificação do exame, paciente/pedido, arquivo e recibo, sem leitura clínica pela recepção. | Selecionar → validar conteúdo/tamanho → enviar → profissional recebe aviso. | RF-020, Q-17; FE-040 |
| `/admin/documentos/tipos` | Catálogo de tipos, nível de assinatura exigido e estado da configuração. | Admin ajusta nível → salva com auditoria; validação jurídica pré-produção. | RN-009, Q-10; FE-041 |

## M3/M4 — teleconsulta e gestão

| Rota proposta / tela | Objetivo, seções e componentes | Fluxo principal / estados | Origem / FE |
| --- | --- | --- | --- |
| `/teleconsultas/[id]/preparo` | Termo, teste câmera/mic/banda e orientação. | Consentir → testar na confirmação e entrada; recusa oferece presencial. | RF-024/025, RNF-025; FE-030 |
| `/teleconsultas/[id]/sala` | Espera, status conexão, vídeo/áudio, documentos e aviso gravação. | Paciente espera; profissional inicia com prontuário ao lado; reconectar até limite. | RF-025–027; FE-031–034 |
| `/gestao/indicadores` | Cards agregados, filtros período/especialidade/profissional, estado de dados insuficientes. | Filtrar → recalcular; sem dados clínicos identificáveis. | RF-030; FE-035 |
| `/gestao/relatorios` | Tipo/filtros, preview, exportação e job assíncrono. | Solicitar → aguardar/notificar → baixar com auditoria. | RF-031; FE-036 |
| `/admin/auditoria` | Filtros período/ator/paciente/evento, tabela, destaque urgência/permissão, exportar. | Consulta também auditada; sem edição. | RF-032; FE-037 |
| `/privacidade/solicitacoes` | Fila de pedidos, consentimentos, prazos e decisão. | DPO/admin revisa → resolve; sem conteúdo clínico. | RF-005, Q-20; FE-038 |

## Estados e cobertura transversal

Toda tela proposta usa tokens e componentes de `design-system.md`, `lang=pt-BR`, navegação por teclado, labels explícitos e erro acionável. Telas do paciente funcionam desde 360 px sem rolagem horizontal do viewport; grade da recepção pode ter scroll horizontal próprio. Route guard no front indica acesso, mas a API decide permissão. FE de fundação: FE-001 tokens/tema, FE-002 componentes/estados, FE-003 shell/rotas, FE-004 cliente HTTP.

**Cobertura das duas telas explicitamente desenhadas:** Agenda → FE-015/016/018; Prontuário → FE-021/022/023. O hero do Design System §16 e o botão copiar CSS §28 são exemplos da documentação, não telas clínicas obrigatórias.

**M3/FE-030 implementada localmente em06/12/2026:** `/teleconsultas/[id]/preparo` tem termo/versionamento, manifestação explícita e componente de câmera/mic/rede reutilizado na confirmação online. Recibo e consultas futuras ativas oferecem “Preparar teleconsulta”. Medição é estimativa com a API, por bytes sintéticos; sem gravação/transmissão de mídia local. Negação/recusa/rede insuficiente levam a orientação presencial, sem alterar reserva. Resultado não persiste entre entradas, não há entrada de sala simulada. Layout Q-14, tokens existentes e responsividade360px verificados; sala real FE-031/032 será integrada depois.

**M3/FE-031 implementada localmente:** `/teleconsultas/[id]/sala` oferece ao paciente espera, vídeo remoto/self-view, mic/câmera/saída, reconexão e falha com retorno ao preparo. Entrada direta/reload exige teste novo; handoff é em memória por usuário/consulta, sem mídia/ticket em storage.360px/teclado e três engines verificados localmente. Sala profissional FE-032 e painéis de arquivos/gravação FE-033/034 permanecem pendentes.

**M3/FE-032 implementada localmente:** `/teleconsultas/[id]/sala` resolve papel autorizado no preflight. Profissional usa vídeo, self-view/controles e painel FE-021/022 com cabeçalho/alertas/timeline/editor da consulta. Pode alternar vídeo/prontuário/ambos preservando mídia e rascunho; contexto clínico vem do grant, com nova autorização própria. Baixa banda conhecida pausa vídeo, mantendo opção de áudio/câmera. Agenda clínica liga ao preparo, que permite verificar aceite do paciente sem consentir por ele. Ensaios de qualidade/produtos reais permanecem pendentes.

**M3/FE-033 implementada localmente:** salas paciente/profissional incluem painel recolhível de arquivos quando ambos estão na sessão ativa. Seleção, limites atuais, envio/progresso, autoria/data, lista, download e estados de negativa/encerramento integrados. Profissional incorpora com justificativa no próprio atendimento; timeline resolve o arquivo em `/prontuarios/[patientId]/arquivos-sessao/[id]`, com nova autorização e conferência do prontuário.360px/três engines verificados; nenhum item é publicado automaticamente ao paciente.


**M3/FE-034 implementada localmente09/12/2026:** na sala, profissional solicita aceite específico e inicia/para/envia; paciente/responsável lê termo separado e aceita/recusa/revoga. Aviso textual/ícone de captura permanece visível, inclusive no modo só prontuário. Estados sem suporte, permissão negada, limite, envio falho/retry, revogação pendente/confirmada e lista exclusiva do autor integrados. Só intenção offline de retirada persiste por usuário; mídia e tokens ficam fora do storage do browser. Gravação é auxiliar e não entra na timeline clínica.360px/teclado conferidos; WebKit WPE sem MediaRecorder mantém a chamada sem gravar. M3 fecha11/11 localmente; M4 e homologações permanecem pendentes.


**M4/FE-035 implementada localmente:** /gestao/indicadores disponível no shell administrativo para gestor/admin. Período inicial usa calendário/fuso do servidor; filtros de data/especialidade/profissional, cards com denominadores, barras+tabelas de especialidade/modalidade e produtividade. Supressão de família oculta valores/listas; vazio não inventa percentuais, erro/retry e negativa retiram resultados antigos. Viewports360/820/1440px e teclado verificados. Exportação permanece FE-036; P-14 produtiva pendente.


**M4/FE-036 implementada localmente:** /gestao/relatorios no shell admin/gestor. Novo pedido por tipo/período/especialidade/profissional, ciência para dados pessoais, aviso de preparação/pronto, histórico próprio paginado e abertura por jobId UUID na URL. Prévia paginada por chave configurável, escopo original separado do formulário atual e download autenticado/revalidado, sem tokens em URL/DOM/storage. Retry de pedido incerto conserva nonce; arquivo expirado pede nova geração explícita. Estados erro/negação/contrato inválido removem conteúdo anterior. Viewports360/820/1440 e teclado verificados.


**M4/FE-037 implementada localmente:** /admin/auditoria acessível ao admin ou gestor+privacy.dpo, com navegação/guard por papel e permissão. Período mensal/fuso, ator/paciente UUID e código exato de evento, fotografia aplicada separada dos campos em edição, cursor e reinício de pesquisa. Tabela cronológica de metadados/origem com destaques textuais urgência/permissão; sem links clínicos ou edição/exclusão. Motivo obrigatório para exportar, acompanhamento por jobId na URL, repetição incerta com nonce original e download autenticado/revalidado, sem prévia/token no DOM. Viewports360/820/1440 e teclado verificados; tabela mantém largura legível e scroll local.


**M4/FE-038 implementada/verificada localmente10/12/2026:** /privacidade/solicitacoes no shell administrativo para DPO ou admin de fallback autorizado pela API. Resumo integral de pendentes/vencidos, filtros/cursor, revisão por protocolo, metadados de manifestações por versão/ator/origem e decisão com explicação. Admin sem grant não consulta consentimentos; com DPO designado perde fallback. Conflito/resposta incerta reconcilia fila sem nova decisão automática. Pacote mínimo e preservação legal explícitos, sem links clínicos. Lista/decisão em360/1440 e viewport820/teclado verificados. Quatro telas M4 concluídas; desempenho/vídeo e portões jurídicos continuam parciais.
