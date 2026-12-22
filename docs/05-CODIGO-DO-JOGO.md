# 05 · Código do jogo: como funciona cada parte

Para quem vai mexer no código. Tudo é JavaScript de navegador (módulos ES), sem build. Cada arquivo é carregado como está.

## 1. Módulos e responsabilidades

| Arquivo | Linhas | Papel |
|---|---|---|
| `app/index.html` | — | Estrutura das telas (`<section class="screen" id="s-...">`), import map do three.js, carrega `js/data.js`, `js/fx.js`, `js/car3d.js` e `app/js/game.js` |
| `app/js/game.js` | ~690 | **Cérebro do jogo.** Estado do jogador, telas, regras das fases, enxágue, estrelas, XP, medalhas, quiz, laboratório, garagem |
| `app/js/arena.js` | ~730 | **Cena 3D do jogo.** Carrega os carros, monta o estúdio e a fileira da garagem, modo automático (carro sendo lavado sozinho), modo manual (dedo/mouse), interior (cabine), qualidade adaptativa |
| `js/car3d.js` | ~620 | **Motor de sujeira e limpeza.** Shader injetado no material do carro + máscaras. Classe `Car3D` |
| `js/data.js` | ~230 | Catálogo `window.VX`: dados e "receita 3D" de cada produto |
| `js/fx.js` | ~80 | Partículas 2D (espuma, água, bolhas, faíscas) num canvas por cima do 3D |
| `app/js/studio.js` | ~270 | Cenário da garagem: paredes, prateleiras com garrafas, LEDs, piso, símbolo no teto, telas com a marca |
| `app/js/cabin.js` | ~80 | Interior 3D dentro da Ram (fases 8 a 10) |
| `app/js/detail.js` | ~100 | `Bench`: bancada de foto (motor) e os estados de sujeira do interior (`BENCH`) |
| `app/js/manual.js` | ~90 | Painel flutuante do modo Manual (barra de progresso, botões, bico da lavadora) |
| `app/js/biz.js` | ~170 | Honda Biz criada só com geometria em código |
| `app/js/protect.js` | ~15 | Dissuasão leve contra cópia (não é segurança) |
| `app/css/game.css` | — | Todo o visual. Breakpoint para celular deitado: `@media (orientation:landscape) and (max-height:560px)` |

`window.__vx` (definido ao fim de `game.js`) expõe `S`, `run`, `C`, `arena`, `choose`, `startPhase`, `startChallenge`, `finish`, `goGarage`, `goPick`, `goLab`, `select`, `labPick`, `answer`, `splash`. É a porta para depurar e para testes automatizados no console do navegador.

## 2. Estado do jogador (`game.js`)

Chave `localStorage`: `vx-garagem-v1`. Objeto `S`:

```js
{ v: 2, player: { name, nick, avatar }, xp: 0, hearts: true,
  progress: { "1": { done:true, stars:3, quizPerfect:true, plays:2 }, ... },
  medals: { first:true, ... }, streak: { last:'AAAA-MM-DD', count:3 },
  car: 'corvette' }                // carro escolhido para as próximas lavagens
```

- `v: 2` — se o formato mudar, aumente `v` (jogadores antigos recomeçam).
- Nível = `floor(xp/100)+1`. Medalhas em `MEDALS` (regras em funções). Streak conta dias seguidos.
- Outras chaves de `localStorage`: `vx.quality` (0, 1 ou 2).

## 3. Fluxo de uma lavagem (`game.js`)

1. `startPhase(i)` abre a lição; `lessonNext` leva a `startChallenge()`.
2. `startChallenge()` monta `run` (`step`, `errors`, `hearts`, `xp`, `shelf`, `busy`, `rinse`, `glove`, `ended`) e a prateleira (embaralhada).
3. `choose(id)`:
   - `__jet` → `rinse()` (enxágue com a lavadora);
   - se `run.rinse` exige enxágue, recusa qualquer outro;
   - produto do passo atual (`st.p` ou `st.alt`) → `correct()`;
   - passo livre alcançável → move o passo para a posição atual e `correct()`;
   - caso contrário: erro (conta, tira coração, mostra o motivo de `wrong`/`early`).
4. `correct(st, pr)` → `applyCar(sim, produto, fase)` (3D) ou `applyPhoto(...)` (interior/motor); depois decide enxágue (`needsRinse`, `RINSE`, `FOAMY`, regra da luva) e, se foi o último passo, `finishWash()` → mini-quiz → resultado.
5. O resultado grava `S.progress[fase]`, XP, medalhas, libera carro (`REWARD`) e salva.

Constantes de balanceamento no topo: `XP_STEP=10`, `XP_QUIZ=5`, `XP_PERFECT=30`. Estrelas em `finish()` (3 sem erros, 2 com até 2, senão 1).

## 4. Carros 3D (`arena.js`)

### 4.1 Cadastro dos carros

```js
export const CARS = {
  ferrari: { name:'Ferrari 296 GTS', short:'Ferrari', url:'../models/ferrari.glb', logo:[-1.38, .46] }, ...
};
```

`logo` = `[posição z no capô, largura]` do símbolo Vonixx pintado no capô. A Honda Biz não está em `CARS` (é só coleção) e vem de `biz.js`.

### 4.2 Requisitos de um modelo `.glb`

- Escala qualquer: o motor normaliza para 4,07 m de comprimento e centraliza no chão.
- **Nomes de material** definem a zona (`ZONES` em `arena.js`): `material` = pintura; `Tire/Rubber/Border` = borracha e plástico; `material_14, Calipers, BrakePades, Mirror...` = metal; `Glass, TintedGlass...` = vidro; o resto = "outro". O que vem depois de `#` no nome é ignorado (só separa variações visuais).
- Atributo por vértice **`_EXTERIOR`** (0 a 1): marca o que é parte externa visível. Pontos de amostra e a sujeira só usam `>= 0,6`. Sem ele, tudo é considerado externo.
- Pneu separado da roda e eixos coerentes com a cena (`findWheels` acha as rodas pelo material `Tyre/Tire`).
- Peso: o ideal é menos de 5 MB por carro e menos de 150 mil vértices (hoje o Corvette tem 14 MB e é o mais pesado).

### 4.3 Adicionar um carro novo
1. `.glb` em `models/` com materiais nomeados como acima.
2. Entrada em `CARS` (`arena.js`) com `logo`.
3. Posição na garagem: `BAY` (x, z, altura) e `BAY_PHASE`; recompensa: `REWARD` (`game.js`).
4. Miniatura `app/img/car-<id>.webp` (ou gerar pelo método `thumb`).
5. Conferir `findWheels` (rodas) e ajustar a escala do logo.

### 4.4 Garagem (fileira de carros)
`buildLineup` cria 6 vagas (3 na frente, 3 num palco atrás) com cadeado nas vagas sem carro. `lineup(true, id, have, fresh)` mostra a fileira; `sway` balança a câmera; `carAt(x,y)` faz o toque escolher o carro.

### 4.5 Modo automático e modo manual
- **Automático:** `sweep/tour/leg` percorrem o carro em passadas (`stops(target)` define as caixas por peça) aplicando `stamp` (item 5) enquanto partículas sobem. Termina com espuma removida se foi jato.
- **Manual:** `manual(...)` pinta onde o dedo/mouse passa. `TARGET`, `R`, `NEED`, `WHERE`, `HERE` (tabelas no começo do método) definem para cada alvo (`wash`, `paint`, `tar`, `rims`, `wheels`, `glass`, `plastic`...) o raio, quanto precisa cobrir e as mensagens. O círculo no cursor tem o tamanho exato da área pintada. A Lavadora tem controle de bico (`Bico −/+`).
- Erro de lugar: se o dedo está numa zona que não combina com o produto (`fits(target, ponto, zona)`), aparece "lugar errado" e nada é pintado.

## 5. Motor de sujeira (`js/car3d.js`)

### 5.1 Ideia
O carro tem **5 texturas de máscara** (RGBA, 8 bits cada) em volume: o carro é dividido numa grade 3D de 48×44×128 voxels, "desenrolada" numa textura de 1024×288. Cada voxel guarda quanto de cada tipo de sujeira ou efeito existe ali. O shader injetado no `MeshPhysicalMaterial` lê as máscaras e pinta o carro. Aplicar um produto = "carimbar" (`stamp`) uma esfera, caixa ou cilindro nas máscaras somando ou subtraindo valores.

### 5.2 Canais (R, G, B, A de cada máscara)

| Máscara | R | G | B | A |
|---|---|---|---|---|
| M0 | película/poeira (film) | barro (mud) | piche (tar) | ferro (iron) |
| M1 | grit | swirls (riscos) | espuma (foam) | suds (espuma de luva/shampoo) |
| M2 | ferro reagido (roxo) | molhado (wet) | lubrificante | sujeira do vidro |
| M3 | cera (wax) | selante (seal) | hidrofobia (hyd) | sujeira do pneu |
| M4 | brilho do pneu / limpeza do interior | plástico | tratamento do vidro | polimento |

### 5.3 Sujeira inicial por fase
`DIRT[fase]` em `game.js` = 5 vetores `[r,g,b,a]`, os valores iniciais de M0 a M4. Opções extras no mesmo objeto: `onlyWheels` (carro limpo, só rodas sujas), `swirls` (efeito de riscos), `dusty` (poeira fosca), `ironWheels` (ferro só nas rodas). `soil(dirt)` em `arena.js` aplica tudo. Para criar um tipo novo de sujeira: usar um canal livre, adicionar o desenho no shader (`VX_HEAD`/bloco de pintura) e as receitas `act` que o apagam.

### 5.4 Receitas (`act`)
`act: [{ t:0, d:[-2.4,-2.2,0,0] }]` = na máscara 0, subtrair 2,4/s do canal R e 2,2/s do G (apaga película e barro). Positivo adiciona. `m:[texFonte, canal, inverter]` multiplica o efeito por outro canal (ex.: só limpar onde há espuma). Escala: caixas de passada usam `AMOUNT=3.6`; manual usa escala 1,4; `RATE=10`.

### 5.5 Cuidados conhecidos
- `clearMasks` grava a cor de limpeza direto no estado do GL (`state.buffers.color.setClear`) porque `setClearColor(cor, alpha)` multiplica RGB pelo alpha e zerava a sujeira quando alpha era 0.
- Espuma da Delet fica restrita aos pneus pelo uniform `uWh[4]` (cilindros das rodas).
- `unload()` **não** faz `dispose()` dos materiais, de propósito: mantém o shader compilado em cache. Ao trocar de carro, a segunda vez é instantânea.
- Reflexo do chão: a cena é desenhada de novo, espelhada, numa textura de meia resolução. Na qualidade baixa isso é desligado (`noRefl`).

## 6. Interior e motor

- **Interior (fases 8–10):** `Cabin` (`cabin.js`) coloca a câmera dentro da Ram (`CABIN[tipo]` guarda câmera, alvo e campo de visão) e usa o shader com `uCabA/uCabB/uCabF` para mostrar o estado antes/depois (poeira, sujeira, mancha, ressecado, espuma). O que o jogador esfrega é descoberto por um mapa de posição renderizado na GPU (`cabinMap/cabinHit`), nunca por raios contra a malha (isso travava).
- **Estados:** `BENCH[tipo].start` e `.steps[]` em `detail.js` descrevem como cada passo muda os 5 parâmetros.
- **Motor (fase 11):** só foto (`app/img/engine.webp`), com os mesmos estados em `BENCH.engine`.

## 7. Qualidade e desempenho (`arena.js`)

`detectTier()` escolhe 0/1/2 (chute por memória, núcleos, GPU, celular); `TIERS` define resolução máxima, divisor do reflexo e se há reflexo; `watch()` mede quadros contínuos e desce de nível; `warm()` pré-compila em segundo plano os shaders dos outros carros nas telas parada. O motor 3D só redesenha quando algo mudou (`dirty`).

## 8. Celular

`app/m.html` é uma moldura: no celular (ponteiro "coarse" e menor lado < 900 px), `index.html` redireciona para `m.html`, que abre o jogo num `iframe` de 960×540 escalado para a tela, e exige o aparelho deitado (mostra "gire o celular"). Detalhes de layout para telas baixas ficam no `@media` de `game.css`.

## 9. Testar

- **Manual:** `php -S 127.0.0.1:8080 app/serve.php` e abrir `/app/`. No console: `__vx.startPhase(2)` abre a fase 3; `__vx.choose('v-floc')` escolhe um produto.
- **Automatizado (sugestão):** Puppeteer com Chrome. Roteiro: abrir `/app/`, limpar `localStorage`, preencher a tela de entrada, abrir a fase, chamar `__vx.choose(id)` para cada passo (e `__vx.choose('__jet')` quando `__vx.run.rinse` for verdadeiro) e conferir `__vx.run.ended === true` e `__vx.run.errors === 0`. Tire capturas de tela a cada passo para revisão visual. Para ignorar o painel e usar o seed, bloqueie as requisições que contêm `r=content`.
- Depois de qualquer mudança em `.js`/`.css`, aumentar o `?v=` (ver [02](02-INFRAESTRUTURA-E-DEPLOY.md)).

## 10. Dívidas técnicas e ideias

- `game.js` e `arena.js` concentram muita coisa; dividir em módulos facilitaria.
- Os modelos 3D são pesados; reduzir geometria e textura melhora muito o celular.
- O painel não edita a lógica das fases; um editor de passos seria um bom próximo passo.
- O seed não atualiza um banco existente; falta um mecanismo de migração.
- Fontes vêm do Google Fonts; hospedar localmente evita dependência externa.
- Um usuário só no painel, sem 2FA nem recuperação de senha.
