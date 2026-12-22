# 04 · Conteúdo: fases, produtos, lições e quiz

Todo o conteúdo editável do jogo está em um arquivo: [app/content.seed.json](../app/content.seed.json). A API (PHP) copia esse arquivo para o banco na primeira execução, e o painel passa a editar parte dele. Sem API, o jogo lê o arquivo diretamente.

```json
{ "products": [ ... 31 produtos ... ], "phases": [ ... 11 fases ... ] }
```

## 1. Produto (`products[]`)

```json
{
  "id": "v-floc",                    // identificador único: minúsculas, números e hífen
  "name": "V-FLOC",
  "kind": "Lava autos super concentrado",
  "img": "v-floc.webp",              // arquivo em assets/prod/ (embalagem oficial)
  "slug": "v-floc",                  // final da URL em vonixx.com.br/produto/<slug>/
  "dilution": "texto livre",
  "about": "descrição",
  "how": ["passo 1", "passo 2"],     // modo de uso, mostrado na ficha "i"
  "sim": "vfloc"                     // id da simulação 3D (js/data.js) ou null
}
```

- O botão "Comprar" usa `https://www.vonixx.com.br/produto/` + `slug` + `/`.
- `sim` liga o produto ao que acontece no carro 3D (item 4). Produto sem `sim` usa o mapa `SIMMAP` de `app/js/game.js` (ex.: `rexer` → `shiny`, `v-cut` → `vpolish`). Se nenhum existir, o passo é aceito mas o carro recebe um efeito genérico/nenhum.
- Textos devem vir do site oficial da Vonixx. Não inventar diluição ou modo de uso.

## 2. Fase (`phases[]`)

```json
{
  "id": 3,
  "title": "Piche e pontos de ferrugem",
  "car": "Corvette Stingray", "mode": "3d", "model": "fusca",   // campos herdados do protótipo (ver nota)
  "problem": "texto do problema",
  "lesson": [ { "t": "Título do card", "b": "Texto do card" } ],
  "steps": [
    { "p": "v-floc", "text": "o que fazer neste passo" },
    { "p": "strike", "free": true, "text": "..." },
    { "p": "toalha-maxx", "alt": ["t-soprador"], "text": "..." },
    { "p": "v-floc", "auto": "jet", "text": "..." }
  ],
  "wrong": [ { "p": "v-lub", "why": "por que não serve nesta fase" } ],
  "early": { "izer": "texto específico quando este produto vem cedo demais" },
  "quiz": [ { "q": "pergunta", "o": ["a", "b", "c"], "a": 0, "src": "STRIKE" } ],
  "note": "observação ao final"
}
```

### Campos de `steps[]`

| Campo | Significado |
|---|---|
| `p` | id de um produto (`products[].id`) **ou** de uma ferramenta (ids que começam com `t-`, ver item 3) |
| `text` | instrução mostrada ao acertar o passo (e na lição) |
| `free: true` | passo "livre": pode ser feito antes dos seguintes, desde que tudo entre eles também seja livre (ex.: Strike e Izer em qualquer ordem) |
| `alt: [ids]` | alternativas aceitas no mesmo passo (ex.: soprador no lugar da toalha) |
| `auto: "jet"` | depois deste passo o jogo **força o enxágue** com a lavadora |

A **ordem do array é a ordem correta**. O jogo nunca embaralha. Escolher o produto do passo atual acerta; escolher outro conta erro, exceto se o outro for um passo livre alcançável.

### Regras automáticas que não estão no JSON

Definidas em `app/js/game.js`:

- **Enxágue obrigatório** depois de produtos de espuma ou de reação: ferramentas do tipo `foam`, `glove`, `brush` e os produtos `izer`, `strike`, `hydrox`, `hydroxfast` (conjunto `RINSE`). O jogador precisa tocar na **Lavadora**. Exceção: se o passo seguinte for `t-luva`, o enxágue só vem depois da luva.
- **Recomendação da luva:** passo seguido de `t-luva` mostra "Agora pegue a luva".
- **Estrelas:** 3 sem erro, 2 com até 2 erros, 1 com mais. Coração perde 1 por erro (se ligado). Zerou: fase perdida.
- **XP:** +10 por passo certo, +5 por pergunta certa, +30 por fase perfeita.

### Campos herdados (`car`, `mode`, `model`)

- `mode: "3d"` = lavagem no carro 3D; `mode: "bench"` = bancada (interior/motor).
- `model` para `bench` indica o cenário: `leather`, `fabric`, `dash` (interior 3D na Ram) ou `engine` (foto). Para `3d` o valor `fusca` é só resquício do protótipo.
- `car` é texto de exibição. **Quem decide o carro** de uma fase é o código: fases 2 e 3 sempre usam a Ram (`HEAVY` em `game.js`); as outras usam o carro escolhido pelo jogador.

## 3. Ferramentas e equipamentos (ids `t-*`)

Não são produtos à venda; ficam em `TOOLS` no início de `app/js/game.js`, não no JSON:

`t-luva`, `t-soprador`, `t-escova-ppt`, `t-extratora`, `t-protecao`, `t-lavadora`, `t-aspirador`, `t-escova`, `t-microfibra` e o especial `__jet` (a Lavadora de enxágue, sempre presente na prateleira das fases 3D).

Para criar uma nova ferramenta: adicionar em `TOOLS` (nome, tipo, imagem em `app/img/`, texto) e, se precisar de efeito no 3D, uma entrada em `SIMMAP`.

## 4. O que cada produto faz no 3D (`js/data.js`)

`window.VX.P` é a lista de **simulações**. O `sim` de um produto aponta para uma delas:

```js
{ id:'vfloc', slug:'v-floc', name:'V-FLOC', ...,        // dados do produto (usados no simulador antigo)
  tool:'foam',            // tipo de ferramenta: foam, jet, spray, glove, clay, towel, polish, applicator, brush
  fx:'foam',              // partículas 2D: foam, jet, spray, purple, suds, lube, wipe, polish, wax, dirtfoam
  r:0.075,                // raio do efeito
  act:[ {t:1, d:[0,0,0,1.6]}, {t:0, d:[-1,-1,0,0]} ],   // o que muda nas máscaras do carro (item 5 de 05-CODIGO)
  coverZone:'body', step:1 }
```

`act` é a receita: lista de `{t, d, m}` em que `t` é a máscara (0 a 4), `d` é a variação por segundo dos canais R, G, B, A (valor **negativo apaga**) e `m` (opcional) condiciona o efeito a outro canal. Detalhes em [05-CODIGO-DO-JOGO.md](05-CODIGO-DO-JOGO.md).

Sims existentes: `vfloc`, `jet`, `strike`, `izer`, `vmol`, `vlub`, `towel`, `vpolish`, `native`, `v80`, `hydrox`, `glazy`, `delet`, `shiny`, `restaurax`, `luva`, `sinergy`, `hydroxwash`, `hydroxfast`.

## 5. Como fazer cada alteração

### 5.1 Corrigir um texto (produto, lição, quiz)
Pelo painel (modo B/C) ou direto no `content.seed.json` (modo A). Lembre: o banco existente **não** relê o seed.

### 5.2 Adicionar um produto
1. Pôr a imagem oficial em `assets/prod/<id>.webp` (fundo transparente ou escuro, ~600 px).
2. Pelo painel: **Produtos → Novo** (id, nome, tipo, imagem, link, diluição, descrição, modo de uso). Ou acrescentar em `products[]` do seed.
3. Opcional: definir `sim` (item 4) se quiser efeito próprio. Sem `sim`, mapear em `SIMMAP` (`game.js`) para um parecido.
4. Se for aparecer em alguma fase: item 5.4. Se for aparecer no Laboratório: adicioná-lo em `SURF[...].ok` (`game.js`).

### 5.3 Remover/desativar um produto
Painel: desmarcar "ativo". Cuidado: se ele for passo de uma fase, a fase quebra (o id não será encontrado). Troque o passo antes.

### 5.4 Mudar a ordem dos passos ou os produtos de uma fase
Editar `steps`, `wrong`, `early` da fase no `content.seed.json` (o painel não edita). Depois:
- Modo A: aumentar `?v=` e publicar.
- Modo B: aplicar no banco (ver [02](02-INFRAESTRUTURA-E-DEPLOY.md), item 5).
Teste a fase inteira. Qualquer `p` de `steps` ou `wrong` precisa existir em `products` ou `TOOLS`. A prateleira é formada por: produtos dos passos + alternativas (`alt`) + os de `wrong` (iscas), **embaralhada** a cada partida (`startChallenge` em `game.js`), mais a Lavadora fixa na frente nas fases 3D.

### 5.5 Criar uma fase nova
1. Acrescentar o objeto em `phases[]` (id novo, em sequência).
2. Em `app/js/game.js`, configurar para o id novo: `DIRT` (sujeira inicial, item 6 de 05), `PAINT`, `VIEW` (câmera), `DIAG` (barras da garagem) e `tierOf` (nível B a S+). Para interior, `CABIN` (`cabin.js`) e `BENCH` (`detail.js`).
3. Se a fase libera um carro, incluir em `REWARD` (`game.js`) e em `BAY`/`BAY_PHASE` (`arena.js`).
4. Rodar a fase e conferir: sujeira visível, ordem aceita, enxágue, estrelas, quiz.

### 5.6 Trocar o link de compra
Painel (campo link) ou `slug` no seed. O padrão é `https://www.vonixx.com.br/produto/<slug>/`.

## 6. Anexo: estado atual do conteúdo

### Fases e passos (gerado de `content.seed.json`)

| Fase | Título | Passos (ordem) | Errados (`wrong`) |
|---|---|---|---|
| 1 | Sujeira da cidade | delet (livre) → v-floc → t-luva → toalha-maxx/t-soprador → rexer | v-cut, v-paint, v-mol |
| 2 | Barro da estrada | delet (livre) → v-floc → t-luva → v-mol → toalha-maxx/t-soprador | native-paste-wax, v-cut, rexer |
| 3 | Piche e pontos de ferrugem | v-floc → strike (livre) → izer (livre) → hydrox-fast | v-lub, acidus-fast, v-paint, glazy |
| 4 | Rodas com fuligem de freio | izer (livre) → delet (livre) → rexer → sinergy-wheel | native-paste-wax, v-floc, focus |
| 5 | Vidros com marcas d'água | focus → glazy | prizm, v-cut, rexer |
| 6 | Swirls e vitrificação | v-cut → v-polish → revelax → v-paint | blend-cleaner-wax, impact, native-paste-wax |
| 7 | Proteção rápida com a linha Hydrox | hydrox-wash → t-luva → hydrox-fast → toalha-maxx/t-soprador | restaurax, v-paint, native-paste-wax |
| 8 | Interior: banco de couro | higicouro → t-escova → t-microfibra → hidracouro | vertex, restaurax, v-paint |
| 9 | Interior: banco de tecido | t-aspirador → vertex → t-escova-ppt → t-extratora | higicouro, hidracouro, v-floc, t-microfibra |
| 10 | Interior: painel e plásticos | t-aspirador → sintra → t-microfibra → intense | restaurax, impact, rexer, glazy |
| 11 | Cofre do motor | t-protecao → impact → t-escova → t-lavadora → verom | v-energy, native-paste-wax, glazy |

### Produtos (gerado)

| id | Nome | Tipo | `sim` (3D) |
|---|---|---|---|
| v-mol | V-MOL | Lava autos desincrustante | vmol |
| v-floc | V-FLOC | Lava autos de pH neutro | vfloc |
| toalha-maxx | Toalha de Secagem Maxx | Toalha de microfibra · 600 GSM | towel |
| native-paste-wax | NATIVE PASTE WAX | Cera de carnaúba em pasta | native |
| v-cut | V-CUT | Polidor de corte | (sem sim próprio: ver SIMMAP) |
| rexer | REXER | Restaurador de pneus pigmentado | (sem sim próprio: ver SIMMAP) |
| strike | STRIKE | Removedor de piche e resíduos de cola | strike |
| izer | IZER | Descontaminante ferroso de pH neutro | izer |
| v-lub | V-LUB | Lubrificante para barra descontaminante | vlub |
| acidus-fast | ACIDUS FAST | Limpador ácido automotivo | (sem sim próprio: ver SIMMAP) |
| v-paint | V-PAINT | Ceramic coating para pintura | (sem sim próprio: ver SIMMAP) |
| glazy | GLAZY | Produto 4 em 1 para vidros | glazy |
| delet | DELET | Limpador para pneus e borrachas | delet |
| sinergy-wheel | SINERGY WHEEL | Coating spray para rodas | sinergy |
| focus | FOCUS | Removedor de marcas d'água | (sem sim próprio: ver SIMMAP) |
| prizm | PRIZM | Restaurador de vidros (uso profissional) | (sem sim próprio: ver SIMMAP) |
| v-polish | V-POLISH | Polidor de refino | vpolish |
| revelax | REVELAX | Revelador de hologramas | (sem sim próprio: ver SIMMAP) |
| blend-cleaner-wax | BLEND CLEANER WAX | Cera limpadora 3 em 1 | (sem sim próprio: ver SIMMAP) |
| impact | IMPACT | Multilimpador para limpeza pesada | (sem sim próprio: ver SIMMAP) |
| hydrox-pro | HYDROX PRO | Coating cerâmico hidro-reativo | hydrox |
| restaurax | RESTAURAX | Restaurador de plásticos | restaurax |
| vertex | VERTEX | Limpador de estofados | (sem sim próprio: ver SIMMAP) |
| higicouro | HIGICOURO | Limpador de couro | (sem sim próprio: ver SIMMAP) |
| hidracouro | HIDRACOURO | Hidratante e protetor de couro | (sem sim próprio: ver SIMMAP) |
| v-energy | V-ENERGY PRO | Coating para motores | (sem sim próprio: ver SIMMAP) |
| verom | VEROM | Verniz de motor à base d'água | (sem sim próprio: ver SIMMAP) |
| hydrox-wash | HYDROX WASH | Lava autos 2 em 1 com proteção SiO2 | hydroxwash |
| hydrox-fast | HYDROX FAST | Coating cerâmico hidrorreativo, pronto uso | hydroxfast |
| sintra | SINTRA FAST | Limpador bactericida para interior | (sem sim próprio: ver SIMMAP) |
| intense | INTENSE | Renovador de plásticos internos | (sem sim próprio: ver SIMMAP) |
