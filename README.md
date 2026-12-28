# Visualizador Musical

Aplicativo desktop em Electron para criar vídeos de música no estilo **NCS / Trap Nation**. O preview em tempo real usa a Web Audio API e um motor de canvas; a exportação analisa o áudio quadro a quadro e envia os frames ao FFmpeg embutido (`ffmpeg-static`), sem instalação manual no Windows ou no Linux.

## Recursos

- Upload de áudio `.mp3`, `.wav`, `.ogg`, `.flac` e `.m4a`
- Preview ao vivo com `AnalyserNode` e exportação offline determinística (FFT por quadro)
- Fundo com imagem, GIF ou vídeo em loop, ou degradê personalizado
- Controles de enquadramento, desfoque, brilho, saturação, vinheta, zoom e tremor no beat
- Partículas avançadas: círculos, faíscas, estrelas, quadrados e anéis, com explosão 360°, subida, queda, flutuação ou órbita
- Elemento central com máscaras: Círculo, Quadrado Arredondado, Hexágono, Losango, Estrela e Livre
- Estilos de espectro: Barras Circulares, Onda Circular, Área Suave Circular, Barras Espelhadas, Pontos, Barras Lineares, Barras Lineares Centrais e Anel Duplo
- Espelhamento independente: sem espelho, simétrico, radial (dentro + fora) e 4 quadrantes
- Camadas / eco (até 3), pontas flutuantes e ondas de choque no beat
- Faixa de reação: graves, médios, agudos ou geral
- Efeitos de câmera: aberração cromática, flash, glitch/VHS sutil e vinheta pulsante
- Barra de progresso e timer `MM:SS / MM:SS`
- Texto com fontes integradas ou arquivo `.ttf` / `.otf` / `.woff2`, contorno, sombra e posição
- Marca d'água PNG/WEBP em qualquer canto ou posição livre
- Predefinições de vitrine, incluindo Trap Nation Multi-Camada, NCS Shockwave, Cyberpunk Glitch, Lo-Fi Minimal, Synthwave Retrô, Shorts Explosão 9:16 e Neon Espelhado 4X
- Salvar e abrir projetos em JSON, com compatibilidade com arquivos da versão 1.0
- Exportação MP4 para YouTube (16:9), Shorts/Reels (9:16) e quadrado (1:1), em 30 ou 60 FPS

## Requisitos

- Node.js 18 ou superior
- Windows 10/11 ou Linux com ambiente gráfico

O FFmpeg já vem com a dependência `ffmpeg-static`. Não é necessário instalar o FFmpeg no sistema para usar o aplicativo.

## Instalação

```bash
npm install
npm start
```

Na primeira execução, se quiser a faixa e a arte de demonstração:

```bash
npm run fixtures
npm start
```

## Como usar

1. Clique em **Carregar áudio** ou em **Usar faixa de demonstração**.
2. Escolha a proporção do preview: **16:9**, **9:16** ou **1:1**.
3. Ajuste a cena no painel esquerdo (seções recolhíveis) e o visual nas abas **Centro**, **Espectro**, **Efeitos** e **Texto & Logo**. Os painéis podem ser recolhidos.
4. Use a barra inferior para reproduzir, pausar, buscar na linha do tempo e controlar o volume.
5. Troque o visual com as predefinições ou salve o projeto em JSON.
6. Clique em **Exportar vídeo**, escolha resolução, FPS, qualidade e o intervalo (faixa inteira ou clipe de prévia).

A exportação renderiza cada quadro com análise FFT determinística, canaliza os pixels para o FFmpeg (`libx264`, `yuv420p`, `aac`, `-movflags +faststart`) e gera um `.mp4` pronto para upload. O botão **Cancelar** encerra o FFmpeg com segurança.

## Atalhos

- `Espaço`: reproduzir / pausar

## Testes

```bash
npm test
npm run test:e2e
```

`npm test` cobre o motor de FFT/espectro, a matemática das formas e predefinições, e o pipeline de exportação FFmpeg.

`npm run test:e2e` abre o Electron, exporta clipes 16:9 e 9:16 e confere codec, resolução e duração com `ffprobe`.

## Build para Windows

```bash
npm run build:win
```

O script baixa o `ffmpeg.exe` oficial do Windows x64 e o `electron-builder` gera um `.zip` portátil em `dist/`. Extraia o zip e execute `Visualizador Musical.exe`. Não é necessário instalar Node.js nem FFmpeg.

O FFmpeg do Windows fica em `resources/ffmpeg/ffmpeg.exe`. No aplicativo empacotado, o resolvedor também procura `resources/app.asar.unpacked`.

Build Linux (AppImage):

```bash
npm run build:linux
```

## Arquitetura

- `electron/main.cjs`: janela, diálogos e IPC
- `electron/preload.cjs`: ponte segura com `contextIsolation: true`
- `electron/ffmpeg-service.cjs`: decodificação de áudio/GIF e sessão de exportação
- `src/js/engine/`: FFT, analisador, formas, partículas, predefinições e renderizador
- `src/js/export/exporter.js`: linha do tempo offline e envio de quadros
- `src/js/app.js`: interface do estúdio

## Formatos de exportação

| Destino | Resolução |
| --- | --- |
| YouTube Horizontal | 1920×1080 e 1280×720 |
| YouTube Shorts / Reels | 1080×1920 e 720×1280 |
| Quadrado | 1080×1080 |

Qualidade: **Alta**, **Média** ou **Rápida**.
