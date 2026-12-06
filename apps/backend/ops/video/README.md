# Vídeo P2P de desenvolvimento — BE-045

O backend sinaliza JSON por `ws`; os browsers usam WebRTC/DTLS-SRTP. Não há mídia no Express/WebSocket, SFU ou provedor externo. O coturn próprio pode retransmitir pacotes WebRTC cifrados quando conexão direta não funciona. RNF-014 permanece parcial/P-04. Uma instância da API detém os sockets; não distribuir chamadas entre réplicas sem um adaptador distribuído futuro.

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
