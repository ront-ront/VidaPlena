# WebM sintético

`synthetic.webm` é um segundo de vídeo preto160x120/10fps e áudio silencioso mono48kHz, criado localmente para testes de parsing/limites BE-053; sem pacientes, câmera ou conversa real. Não é benchmark720p nem ensaio WebRTC.

Geração (somente preparação do fixture, nunca no backend):

```sh
ffmpeg -hide_banner -loglevel error -f lavfi -i color=c=black:s=160x120:r=10 -f lavfi -i anullsrc=r=48000:cl=mono -t 1 -c:v libvpx -b:v 20k -c:a libopus -f webm synthetic.webm
```

O arquivo é versionado para que executar os testes não exija ffmpeg. A aplicação usa ts-ebml apenas para metadados/timecodes em stream; não decodifica nem transcodifica mídia.

`firefox-mediarecorder.webm` foi produzido em07/12/2026 no Firefox do Playwright1555, pelo BrowserRecorder FE-034: duas imagens de canvas sintéticas e osciladores de áudio, compostos/misturados no cliente, sem câmera/microfone reais. Duração aproximada2,5s, VP8/Opus e vários clusters; metadados normalizados com @fix-webm-duration/fix/parser1.0.1. Preserva Timestamp/TimestampScale atuais que o parser precisa ler, além de testar escala não padrão sem transcodificação. É fixture de estrutura/compatibilidade, não prova de qualidade/capacidade ou homologação de Firefox/Safari/Edge de produção.
