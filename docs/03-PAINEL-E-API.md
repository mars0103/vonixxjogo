# 03 · Painel administrativo e API (e como trocar o PHP por outra linguagem)

Arquivos: API em [app/api/index.php](../app/api/index.php) (200 linhas, um arquivo) e painel em [app/admin/index.html](../app/admin/index.html) (página única, JavaScript puro).

## 1. O que o painel faz

Acesso: `https://SEU-DOMINIO/app/admin/`. Entrada com usuário e senha. Abas:

| Aba | Função |
|---|---|
| **Cliques** | Cliques em "Comprar" por produto (total, 7 dias, 30 dias), por fase e por dia (últimos 30 dias) |
| **Produtos** | Lista com contagem de cliques por produto. Editar nome, tipo, imagem (upload), link de compra, diluição, descrição e modo de uso (lista de passos). Ativar/desativar. Criar novo produto |
| **Fases e quiz** | Editar título, problema, observação, cards de lição, perguntas do quiz (alternativas, resposta certa, fonte) e ativar/desativar a fase |
| **Treinamento** | Texto de ajuda para quem opera o painel |
| **Conta** | Trocar senha (mínimo 10 caracteres) e sair |

**O que o painel NÃO edita** (de propósito): a lógica das fases, isto é, quais produtos entram, em que ordem, os motivos de erro (`wrong`, `early`), o modo (`3d`/`bench`) e o carro. Isso fica em `content.seed.json` e no código, porque mexer errado quebra o jogo. Ver [04-CONTEUDO-FASES-E-PRODUTOS.md](04-CONTEUDO-FASES-E-PRODUTOS.md).

## 2. Banco de dados (SQLite)

Arquivo `app/data/vonixx.sqlite`, criado automaticamente. Esquema completo (portável para qualquer SQL):

```sql
CREATE TABLE products(
  id TEXT PRIMARY KEY,            -- 'v-floc' (minúsculas, números, hífen; 2 a 61 caracteres)
  name TEXT NOT NULL,
  kind TEXT,                      -- 'Lava autos super concentrado'
  img TEXT,                       -- 'v-floc.webp' (em assets/prod/) ou 'uploads/xxxx.png'
  slug TEXT,                      -- parte final da URL no site da Vonixx
  buy_url TEXT,                   -- link do botão Comprar (https://www.vonixx.com.br/produto/<slug>/)
  dilution TEXT,
  about TEXT,                     -- descrição (até 800 caracteres)
  how TEXT,                       -- JSON: ["passo 1","passo 2",...]
  sim TEXT,                       -- id da simulação 3D (js/data.js). NÃO editável pelo painel
  active INTEGER NOT NULL DEFAULT 1,
  pos INTEGER NOT NULL DEFAULT 0  -- ordem de exibição
);
CREATE TABLE phases(
  id INTEGER PRIMARY KEY,         -- 1..11
  title TEXT, car TEXT, mode TEXT, model TEXT, problem TEXT,
  lesson TEXT,                    -- JSON: [{"t":"título","b":"texto"}]
  steps TEXT,                     -- JSON: [{"p":"v-floc","text":"...","free":true,"alt":["t-soprador"],"auto":"jet"}]
  wrong TEXT,                     -- JSON: [{"p":"v-lub","why":"motivo"}]
  early TEXT,                     -- JSON: {"izer":"texto quando vem cedo demais"}
  quiz TEXT,                      -- JSON: [{"q":"pergunta","o":["a","b","c"],"a":0,"src":"STRIKE"}]
  note TEXT,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE clicks(id INTEGER PRIMARY KEY AUTOINCREMENT, product_id TEXT NOT NULL, phase_id INTEGER, ts INTEGER NOT NULL, ip TEXT);
CREATE INDEX clicks_ts ON clicks(ts); CREATE INDEX clicks_p ON clicks(product_id);
CREATE TABLE logins(ip TEXT, ts INTEGER, ok INTEGER);
CREATE TABLE admins(id INTEGER PRIMARY KEY, user TEXT UNIQUE NOT NULL, hash TEXT NOT NULL);
-- estatísticas dos jogadores (enviadas pelo jogo via ?r=ping)
CREATE TABLE players(id TEXT PRIMARY KEY, name TEXT, nick TEXT, avatar INTEGER, xp INTEGER, streak INTEGER, medals INTEGER,
  phases TEXT,                    -- JSON: {"1":3,"2":2} = fase concluída -> estrelas
  done INTEGER, stars INTEGER, dev TEXT, created INTEGER, last_seen INTEGER);
CREATE TABLE sessions(sid TEXT PRIMARY KEY, vid TEXT, pid TEXT, dev TEXT, start INTEGER, last INTEGER, secs INTEGER);  -- 1 linha por acesso; secs = tempo ativo
CREATE TABLE plays(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, phase INTEGER, kind TEXT, ts INTEGER, stars INTEGER, errors INTEGER, secs INTEGER, quiz INTEGER);  -- kind: 'start' ou 'done'
CREATE TABLE hits(ip TEXT, ts INTEGER);   -- limite de requisições do ping
```

Notas:

- `ts` = segundos desde 1970 (Unix, UTC).
- `ip` em `clicks` e `logins` **não é o IP**: é `SHA-256(IP + secret.key)` cortado em 16 caracteres. Não é possível voltar ao IP (dado pseudonimizado, relevante para a LGPD).
- Campos JSON ficam como texto. Em Postgres/MySQL use colunas JSON/JSONB.
- `hash` da senha: `password_hash` do PHP (bcrypt). Qualquer algoritmo forte serve (bcrypt, argon2id).
- O usuário `admin` e a senha inicial são criados quando a tabela `admins` está vazia. Não há tela para criar outros usuários (inserir direto no banco, ou estender a API).

## 3. Contrato da API (o que qualquer linguagem precisa reproduzir)

Base: `/app/api/index.php?r=<rota>` (o jogo usa o caminho relativo `api/index.php`). Todas as respostas são JSON UTF-8. Erros: `{"error":"mensagem"}` com o código HTTP adequado.

### 3.1 Rotas públicas (usadas pelo jogo)

#### `GET ?r=content`
Cabeçalho `Cache-Control: no-cache`. Retorna só itens com `active=1`, ordenados (`products` por `pos,name`; `phases` por `id`):

```json
{
  "products": [
    { "id":"v-floc", "name":"V-FLOC", "kind":"...", "img":"../assets/prod/v-floc.webp",
      "buy":"https://www.vonixx.com.br/produto/v-floc/", "dilution":"...", "about":"...",
      "how":["passo 1","passo 2"], "sim":"vfloc" }
  ],
  "phases": [
    { "id":3, "title":"...", "car":"...", "mode":"3d", "model":"fusca", "problem":"...",
      "lesson":[{"t":"...","b":"..."}],
      "steps":[{"p":"v-floc","text":"..."},{"p":"strike","free":true,"text":"..."}],
      "wrong":[{"p":"v-lub","why":"..."}],
      "early":{"izer":"..."},
      "quiz":[{"q":"...","o":["a","b"],"a":0,"src":"STRIKE"}],
      "note":"..." }
  ]
}
```

Regra da imagem (`imgUrl`): se `img` começa com `uploads/`, devolve igual (relativo a `app/`); senão devolve `../assets/prod/` + `img`. `how`, `lesson`, `steps`, `wrong`, `quiz` são JSON **já decodificado** (objetos, não strings). `early` vira `{}` se vazio.

O jogo valida só que existam `products` e `phases`; se faltarem, cai no `content.seed.json`.

#### `POST ?r=click`
Corpo: `{"product":"v-floc","phase":3}` (`phase` opcional). Regras:
- produto inexistente: `404`;
- limite de 40 cliques por IP (hash) por minuto: acima disso responde `{"ok":true,"throttled":true}` sem gravar;
- grava `(product_id, phase_id, ts, ip_hash)` e responde `{"ok":true}`.

O jogo chama esta rota (com `keepalive`) quando o jogador toca no botão de compra, e ignora qualquer falha.

#### `POST ?r=ping` (estatísticas do jogo)
Corpo: `{"sid","vid","secs","dev":"m|d","player":{"id","name","nick","avatar","xp","streak","medals","phases":{"1":3}},"play":{"phase":1,"kind":"start|done","stars","errors","secs","quiz"}}`.
- `sid` = id do acesso (gerado a cada abertura do jogo), `vid` = id do aparelho (guardado no `localStorage`), `secs` = tempo ativo acumulado do acesso (só conta com a aba visível). `player` e `play` são opcionais (sem cadastro só vai o acesso).
- `sid`, `vid` e `player.id` aceitam só `[A-Za-z0-9-]`, de 6 a 40 caracteres. Limite de 90 chamadas por IP (hash) por minuto.
- Faz *upsert* em `sessions` (mantém o maior `secs`) e em `players`; `play` vira linha em `plays`.
- O jogo só envia quando a API de conteúdo responde (`offline` falso) e para de tentar se receber `404` ou `405`. Sem servidor PHP (ex.: hospedagem estática), nada sai do aparelho.
- O jogo manda o ping ao abrir, a cada 30 s de aba visível, ao sair da aba, ao cadastrar, ao iniciar e ao concluir uma fase.

### 3.2 Rotas do painel (exigem sessão)

Sessão por cookie `vxadm` (`HttpOnly`, `SameSite=Strict`, `Secure` em HTTPS, de sessão). **Toda rota que grava** exige o cabeçalho `X-CSRF` com o token devolvido no login; sem ele: `403 Token invalido`. Sem sessão: `401 Nao autenticado`.

| Rota | Método | Entrada | Saída e regras |
|---|---|---|---|
| `login` | POST | `{"user","pass"}` | Máximo 5 falhas por IP (hash) em 15 min, depois `429`. Atraso de 0,4 s em falha. Em sucesso, regenera a sessão e responde `{"user","csrf"}` |
| `me` | GET | — | `{"user","csrf"}` ou `401` (o painel usa para saber se já está logado) |
| `logout` | POST | — | Destrói a sessão. `{"ok":true}` |
| `products` | GET | — | Todos os produtos (inclusive inativos), com `how` decodificado, `imgUrl` e `clicks` (mapa produto→total) |
| `product` | POST | `{id,name,kind,img,slug,buy_url,dilution,about,how[],active}` | Cria ou atualiza. Validações abaixo |
| `phases` | GET | — | Fases com `id,title,car,mode,problem,note,active,lesson,quiz` |
| `phase` | POST | `{id,title,problem,note,lesson[],quiz[],active}` | Atualiza só esses campos. Validações abaixo |
| `stats` | GET | — | `{total,d7,d30,byProduct[{id,name,total,d7,d30}],byPhase[{phase,n}],days{"AAAA-MM-DD":n}}` |
| `overview` | GET | — | KPIs: acessos (total, 7 e 30 dias), visitantes únicos, cadastros, ativos em 7 dias, quem concluiu a 1ª fase e todas as fases, tempo médio por acesso e por jogador, retornantes (2 ou mais dias diferentes), estrelas médias, cliques de compra, celular x computador, `days` (acessos e únicos por dia) e `funnel` por fase (iniciaram, concluíram, estrelas, erros e tempo médios) |
| `players` | GET | — | Até 2000 jogadores ordenados por XP, com fases (mapa fase→estrelas), tempo total e nº de acessos |
| `player_delete` | POST | `{"id"}` | Apaga o jogador e suas partidas e desvincula os acessos (atende pedido de exclusão da LGPD) |
| `password` | POST | `{"old","new"}` | `new` com ao menos 10 caracteres; confere a senha atual |
| `upload` | POST | multipart, campo `file` | PNG, JPG ou WebP até 2 MB, tipo conferido pelo conteúdo (não pela extensão). Salva com nome aleatório em `app/uploads/` e responde `{"img":"uploads/<nome>"}` |

Validações de `product`: `id` com `^[a-z0-9][a-z0-9\-]{1,60}$`; `name` obrigatório (120); `buy_url` vazio ou começando com `http://` ou `https://`; `img` só `uploads/<nome>` ou `<nome>.(webp|png|jpg|jpeg)`; cada passo de `how` com até 400 caracteres, vazios descartados; `about` até 800. O campo `sim` nunca é alterado pelo painel (novo produto fica `sim = NULL`).

Validações de `phase`: precisa de ao menos 1 card de lição e 1 pergunta; cada pergunta com 2 ou mais alternativas e `a` (índice da correta) dentro delas; textos truncados (título 120, problema 400, nota 400, lição `t` 120 e `b` 600, pergunta 240, alternativa 160, fonte 80).

### 3.3 Fora do contrato (mas já no código)

- `seed()`: copia `content.seed.json` para o banco quando `products` está vazio. O link de compra é montado como `https://www.vonixx.com.br/produto/` + `slug` + `/`.
- Cabeçalhos: `X-Content-Type-Options: nosniff` em todas as respostas.
- Erros inesperados: log no servidor e resposta `500 {"error":"Erro interno"}`.

## 4. Como o painel conversa com a API

`app/admin/index.html` tem uma constante `API='../api/index.php'` e uma função de chamada (`fetch(API+'?r='+rota, ...)`) que anexa `X-CSRF` nas gravações. Para trocar de backend:

- se o novo backend mantiver `?r=rota`, nada muda no painel;
- se usar rotas REST diferentes, altere só essa função e a constante `API` (linha 35 e 42 do arquivo).

Do lado do jogo, a API é usada em dois lugares de `app/js/game.js`: `loadContent()` (constante `API` na linha 7) e `track()` (clique de compra).

## 5. Trocando o PHP por outra linguagem

O front-end só enxerga **JSON sobre HTTP**. A migração é reimplementar os endpoints do item 3, mantendo as respostas idênticas. Roteiro:

1. **Banco:** crie o esquema do item 2 (SQLite, Postgres, MySQL, SQL Server). Carregue o conteúdo inicial a partir de `app/content.seed.json` (campos de `products` e `phases`; arrays/objetos viram JSON).
2. **Rotas públicas:** `content` e `click`. Dá para começar só por `content` (o jogo já funciona) e deixar `click` para depois.
3. **Sessão e CSRF:** cookie de sessão `HttpOnly` + `SameSite=Strict` + `Secure`; token CSRF por sessão comparado em tempo constante.
4. **Senhas:** bcrypt ou argon2id. Nunca guardar em texto.
5. **Proteções que existem hoje e devem ser mantidas:** limite de 5 falhas de login por IP em 15 min; limite de 40 cliques por minuto; hash do IP com segredo; validação de upload pelo conteúdo; nome de arquivo aleatório; pasta de upload sem execução de scripts.
6. **Painel:** servir `app/admin/index.html` como arquivo estático.
7. **Teste de aceitação:** abrir o jogo (deve carregar o conteúdo da nova API, não do seed), clicar em Comprar (linha nova em `clicks`), entrar no painel, editar um texto e ver a mudança no jogo.

### Esqueletos de referência

**Node.js (Express):**

```js
import express from 'express'; import session from 'express-session';
const app = express(); app.use(express.json());
app.get('/app/api/index.php', async (req, res) => {           // manter o mesmo caminho evita mexer no front
  switch (req.query.r) {
    case 'content': return res.set('Cache-Control','no-cache').json({ products: await listActiveProducts(), phases: await listActivePhases() });
    case 'click':   /* validar produto, throttle 40/min por hash de IP, inserir */ break;
    // login, me, logout, products, product, phases, phase, stats, password, upload ...
  }
});
```

(Na prática prefira rotas separadas e ajuste a constante `API` e as chamadas, como no item 4.)

**Python (FastAPI), ideia:** um endpoint `GET /api` com parâmetro `r`, ou um router por rota; `passlib` (bcrypt) para senha; `starlette.middleware.sessions` ou JWT em cookie `HttpOnly`; `python-multipart` para upload.

**.NET / Java:** mesmo contrato; use o gerenciador de sessão/antiforgery do framework no lugar do CSRF manual.

**Sem backend (só estático):** não precisa fazer nada; o jogo usa o seed. Para contar cliques, pode-se trocar o `track()` por um evento do analytics da empresa.

## 6. Segurança: pontos já tratados e pontos a observar

Tratados: sessão `HttpOnly`/`SameSite=Strict`; CSRF em toda gravação; limite de login; senha com hash; upload validado pelo conteúdo; SQL sempre com parâmetros (`prepare`); IP pseudonimizado; `app/data` bloqueado; saída HTML do painel escapada (`esc()`).

A observar na TI: manter HTTPS; trocar a senha inicial; rodar a API com usuário de poucos privilégios; limitar o tamanho de corpo na borda; considerar um segundo usuário com perfil de leitura (hoje só existe `admin`); sem 2FA hoje; sem recuperação de senha (se perder, atualizar o hash direto no banco).

`app/js/protect.js` bloqueia clique direito, F12 e atalhos no site publicado. É só dissuasão contra cópia casual, **não é segurança**: o navegador precisa receber o código para executá-lo.
