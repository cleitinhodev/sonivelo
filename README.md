<p align="center">
  <img src="assets/icon.png" alt="Logo do Sonivelo" width="160" />
</p>

<h1 align="center">Sonivelo</h1>

<p align="center">
  Estúdio de visualização musical para YouTube e Shorts.<br />
  Criado por <strong>CleitinhoDEV</strong>
</p>

<p align="center">
  <img alt="Versão 1.1.0" src="https://img.shields.io/badge/vers%C3%A3o-1.1.0-8B2BFF" />
  <img alt="Electron" src="https://img.shields.io/badge/Electron-33-5B5BFF" />
  <img alt="Windows" src="https://img.shields.io/badge/Windows-x64-22C8FF" />
  <img alt="Linux" src="https://img.shields.io/badge/Linux-x64-22C8FF" />
  <img alt="macOS" src="https://img.shields.io/badge/macOS-x64%20%7C%20arm64-7C3AED" />
</p>

<p align="center">
  <a href="https://github.com/cleitinhodev/sonivelo">GitHub</a> ·
  <a href="https://www.bugzinho.com/">Site</a> ·
  <a href="https://www.bugzinho.com/donate">Apoiar / Donate</a>
</p>

## Capturas de tela

<p align="center">
  <img src="docs/screenshots/sonivelo-16x9.png" alt="Sonivelo em 16:9" width="820" />
</p>

<p align="center">
  <img src="docs/screenshots/sonivelo-9x16.png" alt="Sonivelo em 9:16" width="320" />
  <img src="docs/screenshots/sonivelo-sobre.png" alt="Sobre o Sonivelo" width="480" />
</p>

<p align="center">
  <img src="docs/screenshots/sonivelo-particulas.png" alt="Controles de reação das partículas" width="480" />
  <img src="docs/screenshots/sonivelo-tremor.png" alt="Controles de reação do tremor" width="480" />
</p>

## Sobre

O **Sonivelo** é um aplicativo desktop em Electron para montar vídeos musicais com espectro reativo, elemento central, texto, marca d'água e exportação MP4. O preview ao vivo usa a Web Audio API; a exportação analisa o áudio quadro a quadro e envia os frames ao FFmpeg embutido.

Repositório oficial: [https://github.com/cleitinhodev/sonivelo](https://github.com/cleitinhodev/sonivelo)

## Recursos

- Upload de áudio `.mp3`, `.wav`, `.ogg`, `.flac` e `.m4a`
- Preview ao vivo com `AnalyserNode` e exportação offline determinística
- Fundo com imagem, GIF ou vídeo em loop, ou degradê personalizado
- Partículas avançadas: círculos, faíscas, estrelas, quadrados e anéis
- Elemento central com máscaras: círculo, quadrado arredondado, hexágono, losango, estrela e livre
- Estilos de espectro, espelhamento, camadas de eco, pontas flutuantes e ondas de choque
- Faixa de reação, efeitos de câmera, barra de progresso e timer
- Partículas e tremor com faixa de frequência própria, inclusive modo personalizado em Hz, sensibilidade, limiar, ataque e release
- Exportação com partículas e efeitos proporcionais à resolução, e tremor que não revela as bordas do quadro
- Texto com fontes integradas ou arquivo `.ttf` / `.otf` / `.woff2`
- Marca d'água PNG/WEBP
- Predefinições de vitrine e projetos JSON compatíveis com versões anteriores
- Interface em português, tema neon Sonivelo e opção para desligar as animações
- Exportação MP4 para YouTube (16:9), Shorts/Reels (9:16) e quadrado (1:1)

## Download

Os instaladores e pacotes oficiais ficam em [GitHub Releases](https://github.com/cleitinhodev/sonivelo/releases):

| Sistema | Arquivos |
| --- | --- |
| Windows x64 | instalador NSIS (`.exe`) e `.zip` |
| Linux x64 | `AppImage` e `.tar.gz` |
| macOS x64 e arm64 | `.dmg` e `.zip` |

Não é necessário instalar Node.js nem FFmpeg para usar os pacotes prontos. O FFmpeg correspondente a cada sistema vai dentro do aplicativo.

## Executar a partir do código

Requisitos: Node.js 20 ou superior e um ambiente gráfico.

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
3. Ajuste a cena no painel esquerdo e o visual nas abas **Centro**, **Espectro**, **Efeitos** e **Texto & Logo**.
4. Use a barra inferior para reproduzir, pausar, buscar e controlar o volume.
5. Abra **Configurações** (⚙) para ligar ou desligar as animações neon da interface.
6. Clique no coração para ver **Sobre o Sonivelo**, a versão e os links oficiais.
7. Clique em **Exportar vídeo**, escolha resolução, FPS, qualidade e o intervalo.

Atalho: `Espaço` reproduz ou pausa.

## Build a partir do código

```bash
npm ci
npm test
npm run build:win
npm run build:linux
npm run build:mac
```

Os pacotes saem em `dist/`. O workflow `.github/workflows/release.yml` gera os builds de Windows, Linux e macOS quando uma tag `v*` é enviada.

No Windows, o resolvedor procura `resources/ffmpeg/ffmpeg.exe` e também `app.asar.unpacked`. No Linux e no macOS, o binário nativo vem de `ffmpeg-static` descompactado do asar.

## Testes

```bash
npm test
npm run test:e2e
```

`npm test` cobre FFT, formas, predefinições, ícones, About, tema neon, resolução do FFmpeg, partículas em qualquer resolução e o pipeline de exportação, sem abrir a janela do Electron.

`npm run test:e2e` abre o Electron, confere partículas e cantos do tremor no canvas e exporta clipes 16:9 e 9:16.

## Estrutura do projeto

- `electron/`: janela, diálogos, IPC e FFmpeg
- `src/`: interface do estúdio, motor de canvas e exportação
- `assets/`: ícones oficiais, arte e faixa de demonstração
- `docs/screenshots/`: capturas usadas neste README
- `scripts/`: fixtures, FFmpeg do Windows e testes E2E
- `.github/workflows/release.yml`: release multiplataforma

## Links

- Projeto: [https://github.com/cleitinhodev/sonivelo](https://github.com/cleitinhodev/sonivelo)
- Site: [https://www.bugzinho.com/](https://www.bugzinho.com/)
- Apoiar / Donate: [https://www.bugzinho.com/donate](https://www.bugzinho.com/donate)

## Créditos

**Sonivelo** foi criado por **CleitinhoDEV**.

## Novidades da versão 1.1.0

- Partículas e demais efeitos passam a acompanhar a resolução de exportação, inclusive 1920×1080 e 1080×1920.
- O tremor do beat não deixa mais as bordas ou a vinheta vazarem.
- Partículas e tremor ganharam reação por faixa de frequência, com modo personalizado.
- As predefinições usam nomes originais do Sonivelo.

Licença MIT.
