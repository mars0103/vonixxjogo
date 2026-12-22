# 01 · Visão geral e arquitetura

## 1. O que o jogo é

Um jogo educativo da Vonixx. O jogador:

1. Entra com nome, apelido e avatar (guardados só no navegador).
2. Vê uma garagem 3D com vagas, a princípio vazias e com cadeado.
3. Escolhe uma fase. Cada fase tem um problema real (sujeira, barro, piche, rodas, vidros, riscos, proteção, interior, motor).
4. Lê uma lição curta, depois escolhe, na prateleira de produtos, **qual produto vem agora**, na ordem correta.
5. Cada produto escolhido é aplicado no carro em 3D (automaticamente, ou com o dedo no modo **Manual**), com espuma, água, sujeira sumindo e brilho.
6. Responde a um mini-quiz, ganha XP, estrelas e medalhas.
7. Cada fase vencida libera um veículo na garagem (fase 1 Corvette, 2 Ram, 3 McLaren, 4 Ferrari, 5 Temerario, 11 Honda Biz).

Os produtos são os reais do site vonixx.com.br (imagem, diluição, modo de uso, botão "Comprar" que leva ao site). Cada clique em "Comprar" é contado para a Vonixx ver, no painel, quais produtos despertam mais interesse.

## 2. As três partes do sistema

```
┌─────────────────────────┐   GET ?r=content    ┌──────────────────────┐
│  JOGO (navegador)       │ ──────────────────► │  API (PHP + SQLite)  │
│  app/index.html + js    │   POST ?r=click     │  app/api/index.php   │
│  three.js (3D)          │ ──────────────────► │  banco: app/data/    │
└─────────────────────────┘                     └──────────┬───────────┘
        ▲  se a API falhar:                                │ usado por
        │  content.seed.json                    ┌──────────▼───────────┐
        └───────────────────────────────────────│  PAINEL (navegador)  │
                                                │  app/admin/index.html│
                                                └──────────────────────┘
```

| Parte | O que é | Linguagem | Onde |
|---|---|---|---|
| **Jogo** | Telas, regras, 3D | HTML, CSS, JavaScript (módulos ES), three.js | `app/index.html`, `app/m.html`, `app/js/`, `app/css/`, `js/car3d.js`, `js/data.js` |
| **API** | Entrega conteúdo, conta cliques, serve o painel | PHP 8 + SQLite (um arquivo) | `app/api/index.php` |
| **Painel** | Editar produtos, lições, quiz, ver cliques, trocar senha | HTML + JavaScript (página única) | `app/admin/index.html` |

O jogo **não depende** da API: se `?r=content` falhar, usa `app/content.seed.json` (cópia do conteúdo). É exatamente assim que a versão de teste na Vercel funciona (só arquivos estáticos).

## 3. Mapa de pastas

```
/
├─ README.md                    como rodar localmente + créditos dos modelos
├─ .gitignore                   NUNCA versionar app/data/* e app/uploads/*
├─ app/
│  ├─ index.html                página do jogo (todas as telas ficam aqui, em <section class="screen">)
│  ├─ m.html                    moldura para celular: abre o jogo num quadro 960x540 em tela cheia, deitado
│  ├─ content.seed.json         conteúdo completo (31 produtos, 11 fases). Fonte da verdade inicial
│  ├─ serve.php                 roteador do servidor de desenvolvimento (php -S)
│  ├─ css/game.css              todo o visual
│  ├─ js/
│  │  ├─ game.js                telas, regras do jogo, estado, quiz, medalhas, garagem (689 linhas)
│  │  ├─ arena.js               cena 3D do jogo: carros, estúdio, garagem, modo automático e manual
│  │  ├─ studio.js              o cenário (paredes, prateleiras, LEDs, piso, símbolo no teto)
│  │  ├─ cabin.js               interior 3D dentro da Ram (fases 8 a 10)
│  │  ├─ detail.js              "bancadas" de foto: interior em foto e motor (fase 11), estados de sujeira
│  │  ├─ manual.js              painel e ferramentas do modo Manual
│  │  ├─ biz.js                 a Honda Biz, modelada por código (sem arquivo .glb)
│  │  └─ protect.js             dissuasão leve contra cópia casual (não é segurança)
│  ├─ img/                      imagens do jogo (miniaturas dos carros, equipamentos, splash)
│  ├─ api/index.php             API
│  ├─ admin/index.html          painel
│  ├─ data/                     BANCO E SEGREDOS (criados automaticamente, nunca no git)
│  └─ uploads/                  imagens enviadas pelo painel (nunca no git)
├─ js/
│  ├─ car3d.js                  MOTOR 3D de sujeira/limpeza (shader, máscaras). O coração técnico
│  ├─ data.js                   catálogo de simulação: o que cada produto "faz" no 3D (window.VX)
│  └─ fx.js                     partículas 2D (espuma, água, brilho)
├─ models/*.glb                 carros 3D (corvette, ram, mclaren, ferrari, temerario)
├─ assets/prod/*.webp           imagens oficiais dos produtos
├─ assets/brand, assets/fonts   logo e fontes
├─ vendor/                      three.js (copiado, sem npm)
└─ docs/                        esta documentação
```

Arquivos antigos na raiz (`index.html`, `js/app.js`, `js/garage.js`, `css/style.css`) são o **simulador conceito original** com o Fusca. Não fazem parte do jogo atual. Podem ser mantidos como referência ou removidos.

## 4. Fluxo das telas

`signup` → `pick` (garagem com os carros) → `garage` (lista das fases) → `lesson` (cards de lição) → `play` (prateleira de produtos + carro 3D) → `quiz` → `result`.

Telas extras: `car` (ver um carro da coleção de perto) e `lab` (laboratório: escolha uma superfície e veja quais produtos servem).

Cada tela é uma `<section class="screen" id="s-NOME">` em `app/index.html`. A função `show('nome')` em `game.js` liga a tela e liga/desliga a cena 3D (classe `g3d` no `<body>`).

## 5. Como uma fase funciona (visão geral)

Cada fase vem do conteúdo (`phases`), com:

- `steps`: lista **ordenada** de produtos/ferramentas, cada um com um texto explicativo.
- `wrong`: produtos "errados" da fase, com o motivo (aparece quando o jogador escolhe errado).
- `early`: motivo específico quando um produto certo é escolhido cedo demais.
- `lesson`: cards de lição antes de jogar. `quiz`: perguntas depois.

Durante o jogo (`play`):

1. A prateleira mostra produtos certos, errados e ferramentas (lavadora, luva, toalha...).
2. Ao escolher o produto do passo atual: acerto (+10 XP), o carro recebe o efeito 3D, e avança.
3. Escolha errada ou cedo demais: perde coração (se ligados), conta erro, mostra o motivo.
4. Alguns produtos exigem enxágue com a Lavadora antes de seguir (espuma, Izer, Strike, Hydrox).
5. Passos marcados `free` podem ser feitos em qualquer ordem entre si (ex.: Strike e Izer).
6. A luva de microfibra é recomendada depois de V-Floc, V-Mol ou Hydrox Wash.
7. Estrelas: 3 sem erros, 2 com até 2 erros, 1 com mais.

Detalhes e formato dos dados em [04-CONTEUDO-FASES-E-PRODUTOS.md](04-CONTEUDO-FASES-E-PRODUTOS.md). Detalhes de código em [05-CODIGO-DO-JOGO.md](05-CODIGO-DO-JOGO.md).

## 6. As 11 fases

| # | Fase | Carro | Tipo |
|---|---|---|---|
| 1 | Sujeira da cidade | Corvette | 3D externo |
| 2 | Barro da estrada | Ram | 3D externo (limpeza pesada) |
| 3 | Piche e pontos de ferrugem | Ram | 3D externo (limpeza pesada) |
| 4 | Rodas com fuligem de freio | Corvette | 3D externo (só rodas) |
| 5 | Vidros com marcas d'água | Corvette | 3D externo (só vidros) |
| 6 | Swirls e vitrificação | Corvette | 3D externo (riscos e polimento) |
| 7 | Proteção rápida com a linha Hydrox | Corvette | 3D externo |
| 8 | Interior: banco de couro | Ram (interior 3D) | interior |
| 9 | Interior: banco de tecido | Ram (interior 3D) | interior |
| 10 | Interior: painel e plásticos | Ram (interior 3D) | interior |
| 11 | Cofre do motor | foto | bancada de foto |

(O campo `car` e `model` no conteúdo guardam nomes herdados do protótipo; quem decide o carro de verdade é `carFor` e `HEAVY` em `game.js`.)

## 7. Tecnologias e dependências

- **three.js r160** copiado em `vendor/`, sem npm. Importado por import map em `app/index.html`. Usa `OrbitControls`, `GLTFLoader`, `RoomEnvironment` e `BufferGeometryUtils` (em `vendor/addons/`).
- **GLTFLoader** para ler os `.glb`.
- Fontes: Barlow e Barlow Condensed, **carregadas do Google Fonts** (`app/index.html`, precisa de internet; sem elas o jogo usa fontes do sistema). General Sans fica em `assets/fonts/` (usada no simulador antigo da raiz). Para operar sem depender do Google, baixe as fontes e troque o `<link>` por `@font-face` local.
- Nenhum framework (React, Vue etc.), nenhum bundler. Os arquivos são servidos como estão.
- Navegadores: Chrome, Safari (iOS), Edge e Firefox atuais com **WebGL2**.

## 8. Qualidade gráfica adaptativa

Ao abrir, o jogo estima o nível do aparelho (memória, núcleos, GPU, celular) e escolhe uma entre 3 qualidades (baixa, média, alta: resolução, reflexo no chão, antisserrilhado). Se o desempenho ficar abaixo de ~30 quadros por segundo, ele desce de nível sozinho e guarda a escolha em `localStorage` (`vx.quality`). Para forçar: `localStorage.setItem('vx.quality','0'|'1'|'2')` e recarregar. O código está no início de `app/js/arena.js` (`detectTier`, `TIERS`, método `watch`).

Os shaders dos carros são pré-compilados em segundo plano (método `warm`) para a primeira troca de carro não travar.
