# Documentação da Garagem Vonixx

Jogo educativo em 3D (navegador, celular e computador) em que o jogador lava carros na ordem certa usando os produtos Vonixx. Desenvolvido por MARS Marketing Empresarial.

Esta pasta é a documentação completa para a TI da Vonixx e para quem for dar continuidade ao projeto (pessoa ou IA).

## Por onde começar

| Quero... | Leia |
|---|---|
| Entender o que é o projeto e como as peças se encaixam | [01-VISAO-GERAL.md](01-VISAO-GERAL.md) |
| Colocar no ar (domínio, hospedagem, servidor) | [02-INFRAESTRUTURA-E-DEPLOY.md](02-INFRAESTRUTURA-E-DEPLOY.md) |
| Entender o painel e a API, ou trocar o PHP por outra linguagem | [03-PAINEL-E-API.md](03-PAINEL-E-API.md) |
| Editar fases, produtos, textos, quiz | [04-CONTEUDO-FASES-E-PRODUTOS.md](04-CONTEUDO-FASES-E-PRODUTOS.md) |
| Mexer no código do jogo (telas, 3D, sujeira, carros) | [05-CODIGO-DO-JOGO.md](05-CODIGO-DO-JOGO.md) |
| Passar tudo para uma IA e pedir uma alteração | [PARA-IA.md](PARA-IA.md) |
| Questões de contrato, licenças e LGPD | [Garagem-Vonixx-Juridico-e-TI.md](Garagem-Vonixx-Juridico-e-TI.md) |

Também há `Vonixx-produtos-e-fases.pdf` (resumo de produtos e fases) e o [README.md](../README.md) da raiz (como rodar localmente e créditos dos modelos 3D).

## Resumo em 10 linhas

- Site estático (HTML, CSS, JavaScript, three.js). Não precisa de build nem de Node para rodar.
- O conteúdo (produtos, fases, lições, quiz) vem de uma API. Se a API não existir, o jogo usa `app/content.seed.json`.
- A API incluída é PHP 8 + SQLite (`app/api/index.php`, um arquivo só), e o painel é `app/admin/index.html` (página única).
- A API faz 3 coisas: entregar o conteúdo, contar cliques nos botões de compra e dar acesso ao painel (login, editar, estatísticas).
- O progresso fica no navegador (`localStorage`). Com a API ativa, cadastro (nome, apelido, faixa etária, e-mail, telefone ou responsável) e progresso também vão para o servidor. "Apagar meus dados" remove dos dois (rota `forget`); backups do servidor precisam de rotina própria.
- O servidor guarda: jogadores, acessos, partidas, conteúdo editável, cliques (com hash do IP), tentativas de login e usuários do painel.
- 11 fases: 7 de lavagem externa, 3 de interior (dentro da Ram em 3D) e 1 de motor (foto).
- 6 veículos na garagem (5 em 3D lavável, mais uma Honda Biz só de coleção). Cada fase vencida libera um.
- Trocar o PHP por outra linguagem é simples: basta reproduzir os endpoints descritos em [03-PAINEL-E-API.md](03-PAINEL-E-API.md).
- Sem API nenhuma, o jogo funciona do mesmo jeito (só perde o painel e a contagem de cliques).
