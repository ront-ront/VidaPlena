# WebM sintético

`synthetic.webm` é um segundo de vídeo preto160x120/10fps e áudio silencioso mono48kHz, criado localmente para testes de parsing/limites BE-053; sem pacientes, câmera ou conversa real. Não é benchmark720p nem ensaio WebRTC.

Geração (somente preparação do fixture, nunca no backend):

```sh
ffmpeg -hide_banner -loglevel error -f lavfi -i color=c=black:s=160x120:r=10 -f lavfi -i anullsrc=r=48000:cl=mono -t 1 -c:v libvpx -b:v 20k -c:a libopus -f webm synthetic.webm
```

O arquivo é versionado para que executar os testes não exija ffmpeg. A aplicação usa ts-ebml apenas para metadados/timecodes em stream; não decodifica nem transcodifica mídia.
