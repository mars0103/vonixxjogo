# 02 · Infraestrutura, hospedagem e deploy

## 1. Três formas de colocar no ar

| Modo | O que sobe | Painel e cliques | Quando usar |
|---|---|---|---|
| **A. Só estático** | `app/` (sem `api`, `admin`, `data`, `uploads`, `serve.php`), `assets/prod`, `js/`, `vendor/`, `models/` | Não há. Conteúdo vem de `content.seed.json` | Teste, demonstração. É o que roda hoje em `garagem-vonixx.vercel.app` |
| **B. Estático + API PHP** | Tudo, num servidor com PHP 8 | Sim | Lançamento simples, tudo no mesmo servidor |
| **C. Estático + API em outra linguagem** | Estático no CDN/servidor web, API própria (Node, Python, .NET, Java...) | Sim | Se a TI não usa PHP. Ver [03-PAINEL-E-API.md](03-PAINEL-E-API.md) |

A API, o painel e o jogo devem ficar **no mesmo domínio** (ex.: `https://garagem.vonixx.com.br/app/`, `/app/api/`, `/app/admin/`). Isso evita CORS e permite o cookie de sessão do painel com `SameSite=Strict`.

## 2. Requisitos para o modo B (PHP)

- PHP 8.1 ou superior com as extensões: `pdo_sqlite`, `fileinfo`, `mbstring`, `json`.
- Servidor web Apache (já traz `.htaccess` prontos) ou Nginx (ver regras abaixo).
- HTTPS obrigatório em produção (o cookie de sessão usa `secure` quando há HTTPS).
- Pastas graváveis pelo usuário do servidor web: `app/data/` e `app/uploads/`.
- Espaço: cerca de 100 MB (modelos 3D ocupam ~78 MB; o resto é pequeno).

### Primeira execução

Na primeira chamada à API, ela cria sozinha:

- `app/data/vonixx.sqlite` com as tabelas e o conteúdo copiado de `content.seed.json`.
- `app/data/secret.key` (chave aleatória usada para o hash dos IPs).
- um usuário `admin` com senha aleatória, gravada em `app/data/primeiro-acesso.txt`.

Passos: abrir `https://SEU-DOMINIO/app/`, ler `primeiro-acesso.txt` no servidor, entrar em `/app/admin/`, **trocar a senha** (menu Conta, mínimo 10 caracteres) e **apagar** `primeiro-acesso.txt`.

### Proteger `app/data/` e `app/uploads/`

**Apache:** os arquivos `app/data/.htaccess` (negar tudo) e `app/uploads/.htaccess` (não executar scripts) já estão no repositório. Confirme que `AllowOverride All` está ativo.

**Nginx:** `.htaccess` não funciona. Adicione:

```nginx
location ^~ /app/data/    { deny all; return 403; }
location ^~ /app/uploads/ { location ~ \.(php|phtml|phar)$ { deny all; } }
location ~* \.(sqlite|key)$ { deny all; }
location /app/api/ { try_files $uri /app/api/index.php$is_args$args; }
```

e entregue `index.php` ao PHP-FPM normalmente.

**Teste obrigatório depois de publicar** (todos devem dar 403 ou 404):

```
https://SEU-DOMINIO/app/data/vonixx.sqlite
https://SEU-DOMINIO/app/data/secret.key
https://SEU-DOMINIO/app/data/primeiro-acesso.txt
```

### Desenvolvimento local

```
php -S 127.0.0.1:8080 app/serve.php
```

Abrir `http://127.0.0.1:8080/app/` (jogo) e `/app/admin/` (painel). `serve.php` reproduz o bloqueio de `app/data`.

## 3. Modo A: só estático (como está na Vercel)

Monte uma pasta de publicação **sem** os itens abaixo e suba essa pasta. **Nunca publique a raiz do repositório.**

Subir:

```
app/index.html  app/m.html  app/content.seed.json
app/css/  app/js/  app/img/
assets/prod/*.webp
js/car3d.js  js/data.js  js/fx.js
vendor/
models/corvette.glb ram.glb mclaren.glb ferrari.glb temerario.glb
vercel.json   (apenas { "redirects": [{ "source": "/", "destination": "/app/" }] })
```

Não subir: `app/api/`, `app/admin/`, `app/data/`, `app/uploads/`, `app/serve.php`, `docs/`, `.git/`, os `.glb` soltos na raiz, o simulador antigo da raiz (`index.html`, `js/app.js`, `js/garage.js`, `css/`).

Verificação rápida antes de publicar (deve retornar 0):

```
find PASTA_DE_PUBLICACAO -type f | grep -ciE 'sqlite|secret|\.php|primeiro'
```

Publicar na Vercel: `vercel deploy --prod --yes` dentro da pasta de publicação.

### Cache do navegador

Os scripts e estilos são chamados com `?v=NN` em `app/index.html` (ex.: `game.js?v=67`). **Ao alterar qualquer `.js` ou `.css`, aumente o número** em todas as referências, senão quem já visitou continua com a versão antiga.

## 4. Pontos de atenção de infraestrutura

- **Domínio e HTTPS:** a TI define o domínio. Atualizar `<link rel="canonical">`, `og:` e `theme-color` em `app/index.html` se existirem.
- **Cabeçalhos úteis:** `Content-Security-Policy` (o jogo usa módulos ES, importmap e carrega fontes do Google), `X-Content-Type-Options: nosniff`, `Referrer-Policy`. A API já envia `nosniff`.
- **Tipos MIME:** `.glb` como `model/gltf-binary` e `.webp` como `image/webp`. `.js` como `text/javascript` (módulos exigem).
- **Compressão e cache:** ative gzip/brotli para `.js`, `.css`, `.json`. Os `.glb` já são comprimidos internamente. Dê `Cache-Control` longo para `models/`, `assets/`, `app/img/` e `vendor/` (mudam raramente).
- **Peso do primeiro carregamento:** os 5 carros somam ~36 MB e são baixados juntos na abertura. Um CDN reduz muito o tempo. Reduzir os modelos (menos polígonos, textura menor) é a melhor otimização futura, mas exige cuidado: os modelos têm um atributo `_EXTERIOR` por vértice e nomes de material usados pelo jogo (ver [05-CODIGO-DO-JOGO.md](05-CODIGO-DO-JOGO.md)).
- **Backup (modo B):** copiar `app/data/vonixx.sqlite` (e `secret.key`) e `app/uploads/`. O SQLite está em modo WAL: copie também `-wal` e `-shm`, ou use `sqlite3 vonixx.sqlite ".backup arquivo"`.
- **Logs:** erros da API vão para `error_log` do PHP com o prefixo `[vonixx-api]`.
- **Monitoramento:** nenhum analytics é carregado pelo jogo. Se a Vonixx quiser Google Analytics ou similar, é necessário aviso de cookies (LGPD).

## 5. Atualizar o conteúdo depois de no ar

- **Modo B/C:** pelo painel (produtos, lições e quiz). A lógica das fases (produtos e ordem) **não** é editável pelo painel: está em `content.seed.json` e `game.js`.
- **Importante:** `content.seed.json` só é lido pela API **quando o banco está vazio**. Alterar o arquivo não muda um banco que já existe. Para reaplicar, escolha:
  1. apagar `app/data/vonixx.sqlite` (perde cliques, usuários e edições do painel); ou
  2. escrever um script de migração que atualize as colunas `steps`, `wrong`, `early` etc. a partir do JSON; ou
  3. editar direto no SQLite.
- **Modo A:** editar `content.seed.json`, aumentar o `?v=` e publicar de novo.

## 6. Checklist de lançamento

- [ ] Domínio e HTTPS configurados
- [ ] `app/data/` bloqueado (3 testes de 403 acima)
- [ ] Senha do `admin` trocada e `primeiro-acesso.txt` apagado
- [ ] Backup agendado do banco e dos uploads
- [ ] Modelos Ferrari e Ram: licença comercial resolvida (ver documento jurídico)
- [ ] Créditos dos modelos visíveis no rodapé da tela de entrada
- [ ] Aviso de privacidade e termos escritos pelo Jurídico e exibidos na entrada
- [ ] Testado no iPhone (Safari) e Android (Chrome), deitado
- [ ] `?v=` atualizado
- [ ] Autorização da Vonixx para imagens, textos e marcas
