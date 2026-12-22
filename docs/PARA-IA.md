# PARA-IA.md · Contexto compacto para assistentes de IA

> Cole este arquivo inteiro no início da conversa com a IA (Claude, ChatGPT, Copilot, Gemini...) e anexe o repositório ou os arquivos citados. Depois descreva a tarefa. Os modelos de pedido estão no fim.

## O projeto em 12 linhas

- **Garagem Vonixx**: jogo educativo de lavagem de carros em 3D, no navegador. O jogador escolhe, na ordem correta, os produtos Vonixx para cada fase.
- Front-end: HTML + CSS + JavaScript (módulos ES), **three.js r160** em `vendor/`. Sem npm, sem bundler, sem framework.
- Back-end opcional: `app/api/index.php` (PHP 8 + SQLite, 1 arquivo) e painel `app/admin/index.html`. O jogo funciona sem back-end lendo `app/content.seed.json`.
- Progresso do jogador só em `localStorage` (`vx-garagem-v1`). O servidor guarda conteúdo, cliques (IP em hash), logins e admins.
- Raiz do projeto: `d:\vonixx` (Windows) / repositório `mars0103/vonixxsimulator`.
- Idioma de textos e comentários: **português do Brasil**.
- Documentação detalhada em `docs/` (ver índice em `docs/README.md`).

## Mapa mínimo

```
app/index.html          telas (<section id="s-NOME">), import map, <script type=module src=js/game.js?v=NN>
app/js/game.js          regras, estado, telas, fases, quiz, TOOLS, SIMMAP, DIRT, PAINT, REWARD, MEDALS
app/js/arena.js         cena 3D: CARS, ZONES, BAY, garagem, modo automático/manual, cabine, qualidade (TIERS)
js/car3d.js             motor de sujeira: shader + 5 máscaras (M0..M4), stamp(), clearMasks()
js/data.js              window.VX: receita 3D de cada produto (tool, fx, act)
app/content.seed.json   products[] e phases[] (conteúdo)
app/api/index.php       API; rotas por ?r=
app/admin/index.html    painel
models/*.glb            carros; assets/prod/*.webp  embalagens; app/img/*.webp  ícones e miniaturas
```

## Contratos que não podem quebrar

1. **JSON de conteúdo** (`GET ?r=content` e `content.seed.json`): `{products:[{id,name,kind,img,buy,dilution,about,how[],sim}], phases:[{id,title,car,mode,model,problem,lesson[{t,b}],steps[{p,text,free?,alt?,auto?}],wrong[{p,why}],early{},quiz[{q,o[],a,src}],note}]}`. A **ordem de `steps` é a ordem correta**. `steps[].p` e `wrong[].p` têm de existir em `products[].id` ou em `TOOLS` (ids `t-*`).
2. **API:** rotas `content`, `click` (públicas) e `login, me, logout, products, product, phases, phase, stats, password, upload` (painel, com cookie de sessão e cabeçalho `X-CSRF` nas gravações). Contrato completo em `docs/03-PAINEL-E-API.md`.
3. **Cache:** após alterar `.js` ou `.css`, aumente `?v=NN` em `app/index.html`.
4. **Segurança:** nunca versionar nem publicar `app/data/*` (banco, chave, senha inicial) nem `app/uploads/*`. Em publicação estática, nunca subir `app/api`, `app/admin`, `app/data`, `serve.php`.
5. **Seed x banco:** `content.seed.json` só alimenta um banco **vazio**. Mudar o arquivo não muda um banco existente.
6. **Licenças:** Ferrari e Ram são CC BY-NC-SA (não comercial). Não promover uso comercial sem resolver.
7. **Dados pessoais:** nome/apelido/avatar ficam só no navegador. Não enviar ao servidor sem decisão do Jurídico (LGPD).

## Convenções do código

- Estilo: JS moderno, sem ponto-e-vírgula obrigatório mas usado, aspas simples, funções curtas, comentários `/* ... */` em português explicando o porquê.
- Mudar o 3D: o carro é desenhado por um shader injetado (`patchMaterial` em `car3d.js`); sujeira = canais das máscaras (`docs/05`, item 5.2). Não criar materiais novos por fora do `load()`.
- Não chamar `dispose()` dos materiais dos carros ao trocar de modelo (mantém o shader compilado).
- Não reusar o nome `arena.pick` (é a flag da garagem). O mapa de posição da cabine é `arena.cmap`.
- Raycast contra a malha inteira da Ram é lento (segundos); use `cabinMap/cabinHit`.
- Teste visual/funcional antes de entregar: rodar a fase pelo console (`__vx.startPhase`, `__vx.choose`) e olhar o resultado.

## Receitas rápidas

| Tarefa | Onde mexer |
|---|---|
| Mudar texto de produto/lição/quiz | Painel, ou `content.seed.json` |
| Trocar a ordem dos passos de uma fase | `phases[].steps` no seed (+ aplicar no banco) |
| Novo produto | imagem em `assets/prod/`, entrada em `products[]`, opcional `sim` em `js/data.js` |
| Nova fase | `phases[]` + `DIRT`, `PAINT`, `VIEW`, `DIAG`, `tierOf` em `game.js` (+ `REWARD`/`BAY` se liberar carro) |
| Novo carro | `.glb` (materiais nomeados, atributo `_EXTERIOR`), `CARS`, `BAY`, `BAY_PHASE`, `REWARD`, miniatura |
| Nova sujeira | canal livre das máscaras + shader em `car3d.js` + receitas `act` + `DIRT` |
| Trocar PHP por outra linguagem | reimplementar o contrato do item 2; ver `docs/03` item 5 |
| Mudar o que o painel edita | `app/admin/index.html` + rota correspondente da API |
| Qualidade gráfica | `TIERS`, `detectTier`, `watch` em `arena.js` |

## Modelos de pedido (copie e preencha)

**Alterar conteúdo**
> Contexto: `docs/PARA-IA.md` e `docs/04-CONTEUDO-FASES-E-PRODUTOS.md`. Na fase N, quero que a ordem seja X → Y → Z e que o produto W seja uma opção errada com o motivo "...". Atualize `content.seed.json`, diga o que mais precisa mudar (`game.js`, banco) e como testar.

**Trocar o back-end**
> Contexto: `docs/PARA-IA.md` e `docs/03-PAINEL-E-API.md`. Reimplemente a API em [Node/Express | Python/FastAPI | C#/ASP.NET | Java/Spring] usando [Postgres | MySQL | SQL Server] mantendo o contrato idêntico (rotas, JSON, sessão, CSRF, limites de login e de cliques, validações de upload e de campos). Entregue: código, esquema SQL, script que importa `app/content.seed.json`, variáveis de ambiente, Dockerfile e instruções de deploy. O painel (`app/admin/index.html`) deve funcionar sem alterações, ou liste exatamente o que alterar.

**Corrigir bug**
> Contexto: `docs/PARA-IA.md` e `docs/05-CODIGO-DO-JOGO.md`. Bug: [descreva, em que fase/passo, em que aparelho]. Esperado: [...]. Investigue a causa, proponha a correção mínima, aplique e explique como validar no navegador (`__vx`).

**Adicionar fase, produto ou carro**
> Contexto: `docs/PARA-IA.md`, `docs/04-...` e `docs/05-...`. Adicione [fase|produto|carro] [dados]. Liste todos os arquivos tocados, mantenha o contrato do JSON e atualize o `?v=`.

**Revisar segurança**
> Contexto: `docs/PARA-IA.md` e `docs/03-PAINEL-E-API.md`. Faça uma revisão de segurança de `app/api/index.php` e do painel: autenticação, sessão, CSRF, injeção, upload, exposição de `app/data`, LGPD. Liste achados por gravidade, com o trecho e a correção.

## Perguntas que a IA deve fazer antes de começar (se não estiverem claras)

1. A mudança é só de conteúdo ou de regra/código?
2. O ambiente é só estático (sem API) ou tem back-end? Qual linguagem e banco?
3. Precisa funcionar no celular (iPhone/Android deitado)? Qual aparelho para teste?
4. Há decisão jurídica pendente que bloqueia (modelos 3D não comerciais, dados pessoais)?
