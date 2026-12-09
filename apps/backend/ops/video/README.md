# Teleconsulta de desenvolvimento — M3

O backend sinaliza JSON por `ws`; os browsers usam WebRTC/DTLS-SRTP. O WebSocket não recebe mídia; o HTTP recebe apenas arquivos enviados pelo cliente, sem decode/transcode. Não há SFU ou provedor externo. O coturn próprio pode retransmitir pacotes WebRTC cifrados quando conexão direta não funciona. RNF-014 permanece parcial/P-04. Uma instância da API detém os sockets; não distribuir chamadas entre réplicas sem um adaptador distribuído futuro.

## Preparação local (Linux)

1. Gere um segredo local aleatório (`openssl rand -hex 32`), sem commitá-lo. Defina `VIDEO_TURN_SECRET` no ambiente da API e do Compose com o mesmo valor. O Compose exige segredo; a API o valida com Zod. Não publique o segredo em logs nem no frontend.
2. Na API, configure `VIDEO_ENABLED=true` e `VIDEO_ICE_URLS='["stun:SEU_IP_LAN:3478","turn:SEU_IP_LAN:3478?transport=udp","turn:SEU_IP_LAN:3478?transport=tcp"]'`. Substitua SEU_IP_LAN por endereço alcançável pelos dois browsers; localhost só serve quando ambos estão na mesma máquina.
3. Execute da raiz `docker compose -f apps/backend/ops/video/compose.dev.yaml up -d`. Este projeto Compose é separado de PostgreSQL/Redis; não altera os volumes da aplicação. Usa rede host no Linux. Portas padrão 3478 UDP/TCP e 49160–49200 UDP precisam estar disponíveis no firewall da máquina de testes. Elas podem ser alteradas pelos parâmetros `VIDEO_TURN_PORT`, `VIDEO_TURN_RELAY_MIN_PORT` e `VIDEO_TURN_RELAY_MAX_PORT`; ajuste ICE_URLS junto.
4. Inicie a API normalmente. Publique um termo de teleconsulta por admin/MFA, agende consulta online, registre aceite do paciente/responsável e use os endpoints descritos em `specs/shared/api-contracts.md` e Scalar. Não existe termo jurídico fictício automático.
5. POST sessions retorna credenciais TURN temporárias e `wsTicket`; não armazene/logue esse retorno. Conecte com Origin autorizado e cookie `vp_csrf` da sessão que pediu o ticket. O refresh continua HttpOnly/Path=/v1/auth. Cada reconexão pede ticket novo; refresh rotacionado exige novo ticket. O cliente deve encerrar tracks ao receber leave/fechar o socket.
6. Para encerrar apenas o TURN de testes: `docker compose -f apps/backend/ops/video/compose.dev.yaml down`.

Este Compose é local e não habilita TLS do TURN. Acesso remoto à câmera/microfone exige contexto seguro do navegador (HTTPS; localhost é exceção). Para homologação real atrás de NAT, configurar endereço público/relay, certificados `turns:`, ACL de peers, firewall e limites operacionais; o arquivo dev não é runbook de produção. Sem segredo/TURN válido, vídeo fica desabilitado por padrão nos ambientes implantados.

## Operação e limites

`video.*` e o mapeamento das variáveis estão em `specs/shared/parameters.md`. GET preflight é autorizado antes do aceite remoto. GET/POST network-probe transferem somente bytes sintéticos nulos; o browser mede banda com a API, não conectividade P2P. Pré-teste de câmera/microfone, teste ICE, controles/áudio/720p são responsabilidades das specs FE/BE-052 posteriores; não estão garantidos apenas pela sinalização.

Tickets são armazenados como hash e consumidos uma vez; autorização de sessão, vínculo/representação e consentimento é reavaliada em cada sinal e periodicamente. Encerramento é idempotente; perda de transporte admite reconexão pelo parâmetro da política. Revogação invalida tickets pendentes, fecha sinalização e exige que os clientes oficiais parem a mídia. Um cliente P2P modificado pode ignorar esse comando; o servidor não intercepta mídia para prometer revogação criptográfica retroativa. SDP/ICE nunca são auditados nem persistidos. Dados binários são recusados.

## Referências primárias

- [ws: upgrade autenticado, payload, heartbeat](https://github.com/websockets/ws).
- [coturn: REST credentials e auth-secret](https://github.com/coturn/coturn/blob/master/README.turnserver).
- [Imagem oficial e tags versionadas](https://github.com/coturn/coturn/blob/master/docker/coturn/README.md). Tag usada neste Compose: `4.19.2-r0-alpine`; atualizar exige nova validação.

## Testar as salas e a gravação

1. Use um admin autenticado com MFA para publicar **dois termos independentes**, um de teleconsulta e um de gravação. A tela M0 de termos mantém seu escopo de dados; a publicação destes dois tipos usa a API/Scalar. Exemplo exclusivamente fictício para desenvolvimento (ADMIN_TOKEN é o accessToken, sem o prefixo Bearer):

```bash
API=http://127.0.0.1:3333
ORIGIN=http://localhost:3000
curl --fail-with-body "$API/v1/admin/consent-documents" \
  -H "Origin: $ORIGIN" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  --data-binary '{"kind":"teleconsultation","version":"dev-teleconsulta-1","bodyReference":"Termo fictício para demonstração acadêmica de teleconsulta. Sem uso clínico real."}'
curl --fail-with-body "$API/v1/admin/consent-documents" \
  -H "Origin: $ORIGIN" -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  --data-binary '{"kind":"recording","version":"dev-gravacao-1","bodyReference":"Termo fictício de gravação para demonstração acadêmica. Gravação opcional e auxiliar; recusar mantém a chamada. Revogar bloqueia o arquivo e seus derivados. Sem uso clínico real."}'
```

A versão é única e imutável. Para publicar outro texto, use nova versão; os aceites antigos deixam de autorizar o recurso correspondente. Texto jurídico real continua dependendo da clínica/P-03.

2. Confirme consulta **online** com profissional e paciente/responsável válidos. Abra contas diferentes em dois perfis/janelas privadas de navegador, com dispositivos/contexto seguro disponíveis. Pelo paciente: Consultas → Preparar teleconsulta → ler/aceitar termo remoto → testar → entrar. Pelo profissional: agenda → preparo → verificar aceite/testar → entrar. Fim de vídeo e finalização da evolução são atos separados.
3. O profissional escolhe “Solicitar consentimento de gravação”. O paciente/responsável lê o termo específico e pode aceitar ou recusar; recusar preserva vídeo e prontuário. O profissional só consegue iniciar após aceite e conexão de ambos. O aviso textual/ícone identifica captura ativa; o painel permanece visível ao alternar para o prontuário.
4. “Parar e enviar gravação” finaliza WebM e aguarda confirmação de recebimento. Somente o autor vê os arquivos recebidos e obtém download autenticado. Não há publicação de gravação ao paciente nem integração ao prontuário. Espere o envio antes de encerrar. Em falha, o buffer existe somente nesta página; retry consulta hash/metadados para não reenviar arquivo já confirmado, e descarte limpa a memória.
5. O paciente pode “Revogar gravação”, inclusive durante uma queda. A captura/arquivo em processamento no cliente é descartada ao receber a retirada ou perder autorização/conexão; a API bloqueia upload/download e agenda expurgo. Intenção offline persiste **somente** por UUIDs/instante de retirada, sem mídia/termo/token, e é repetida no retorno da rede/mesmo usuário. “Pendente” não significa confirmação; o aviso de sucesso só aparece após resposta válida. Evolução escrita assinada permanece.

O cliente detecta suporte WebM/MediaRecorder; se não houver, a chamada continua e gravar fica indisponível. Captura nativa foi exercitada nos engines Chromium e Firefox locais; o WebKit WPE deste ambiente não oferece MediaRecorder e foi verificado pelo fallback. Isso não substitui homologação de Safari/Edge/Chrome/Firefox instalados, dispositivos reais e redes/NAT (RNF-023/BE-052). Limites vêm das chaves file.recording_* e recording.*; não há transcrição/resumo. A normalização de duração acontece no navegador com @fix-webm-duration/fix/parser, sem alterar áudio/vídeo e sem logs da biblioteca.

Validações jurídicas, prazos definitivos, scanner real, infraestrutura e E2E pleno continuam nos portões P-03/P-04/P-07/P-09. Os defaults de expurgo7dias/backup30dias foram aprovados somente para desenvolvimento/testes; não representam liberação de uso clínico em produção.
