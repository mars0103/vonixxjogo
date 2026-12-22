# Garagem Vonixx: documento para Jurídico e TI

Situação atual do projeto e o que falta definir para o lançamento oficial.

## 1. O que é

Jogo educativo em 3D, no navegador (celular e computador), em que o jogador lava carros e aprende a usar os produtos Vonixx na ordem certa. Cada fase ensina um tipo de limpeza e desbloqueia um veículo na garagem.

- Endereço de teste: https://garagem-vonixx.vercel.app
- Tecnologia: HTML, CSS e JavaScript, com three.js (3D). O painel administrativo usa PHP e SQLite.

## 2. Domínio e hospedagem

**Hoje:** o jogo está em `garagem-vonixx.vercel.app`, numa conta Vercel de teste (conta pessoal do desenvolvedor). É apenas prova de conceito. O que está publicado é só a parte estática (jogo e conteúdo). O painel e a API não estão no ar.

**Para o lançamento, a TI precisa definir:**
1. Domínio ou subdomínio oficial (exemplo: `garagem.vonixx.com.br`).
2. Hospedagem em conta corporativa, com acessos sob controle da TI.
3. Onde rodará o painel administrativo e a API (PHP 8 com SQLite, ou outro banco).
4. Quem gerencia DNS, certificado HTTPS e backups.

**O que o desenvolvedor entrega à TI:** o pacote do site pronto para publicar, as instruções de deploy e a lista de arquivos que nunca devem ir ao ar (banco, senhas e configurações do painel).

## 3. Titularidade e continuidade

**Estado do código:** está apenas na máquina do desenvolvedor, num repositório git local, sem cópia remota.

**Necessário:**
1. Repositório da Vonixx (GitHub, GitLab ou equivalente) onde o código-fonte e os modelos 3D ficarão guardados.
2. Documentação mínima de continuidade (estrutura do projeto, como rodar, como publicar, como editar fases e produtos). O desenvolvedor entrega.
3. Contrato de cessão de direitos entre desenvolvedor e Vonixx. Redação do Jurídico.

## 4. Licenças dos modelos 3D (ponto crítico)

| Veículo | Autor | Licença | Uso comercial |
|---|---|---|---|
| Corvette Stingray | Harri3D | CC BY 4.0 | Permitido, com crédito |
| Lamborghini Temerario | Anatolian Studios | CC BY 4.0 | Permitido, com crédito |
| McLaren Artura 2023 | Ddiaz Design | CC BY 4.0 | Permitido, com crédito |
| Ferrari 296 GTS 2023 | Ddiaz Design | CC BY-NC-SA 4.0 | **Não permitido** |
| Ram 1500 TRX 2021 | Ddiaz Design | CC BY-NC-SA 4.0 | **Não permitido** |
| Honda Biz | Criada para o projeto | Do projeto | Sim |

**Decisão necessária para o Ferrari e o Ram:** (a) trocar por modelos com licença comercial, (b) comprar licença ou pedir autorização ao autor, ou (c) encomendar modelos próprios. O Ram é usado nas fases de limpeza pesada (fases 2 e 3) e nas de interior (fases 8 a 10).

Os créditos de autoria dos modelos aparecem hoje no rodapé da tela de entrada, com link e licença de cada um. Falta só conferir o texto com o Jurídico (inclusive o aviso sobre o Ferrari e o Ram, se forem mantidos).

Marcas de terceiros (Chevrolet, Lamborghini, McLaren, Ferrari, Ram, Honda): a Vonixx deve avaliar o uso dos nomes e formas dos veículos no jogo.

## 5. Conteúdo da Vonixx dentro do jogo

O jogo usa nomes, imagens de embalagem e textos de uso dos produtos, retirados do site oficial vonixx.com.br, além do logo e símbolo da marca. Precisa de confirmação formal da Vonixx de que está autorizado, e de revisão técnica dos textos de cada produto (diluição, ordem de uso e avisos), já que o jogo ensina o uso.

## 6. Dados pessoais (LGPD)

**O que o jogo coleta hoje**

| Dado | Onde fica | Finalidade |
|---|---|---|
| Nome, apelido e cor do avatar (tela de entrada) | No aparelho do jogador (`localStorage`). **Quando o jogo roda junto com o painel (PHP), também vão para o servidor.** A tela de entrada avisa conforme o caso ("só neste navegador" ou "enviados à Vonixx para o ranking e as estatísticas") | Personalizar a garagem, ranking e estatísticas |
| Progresso do jogo (fases concluídas, estrelas, XP, medalhas) | No aparelho do jogador. Com painel no ar, também no servidor | Continuar de onde parou; ranking e acompanhamento |
| Acessos: id aleatório do aparelho e do acesso, tempo ativo, tipo de aparelho (celular ou computador) | Servidor, só com o painel no ar | Medir acessos, tempo médio, retenção e conclusão |
| Partidas de fase (fase, início, conclusão, estrelas, erros, tempo) | Servidor, só com o painel no ar | Funil por fase |
| Cliques em produtos (ID do produto, fase, data e hora, hash do IP) | Servidor, quando o painel estiver no ar | Estatística de interesse por produto |
| Tentativas de login do painel (IP e hora) | Servidor | Segurança contra tentativas de invasão |
| Usuário e senha criptografada dos administradores | Servidor | Acesso ao painel |

Não há e-mail, telefone nem login de jogador. Nome e apelido são livres, e o jogador pode digitar qualquer coisa. **Com o painel no ar, o nome, o apelido e o progresso passam a ir para o servidor** (abas Jogadores, Ranking e Visão geral). Não é coletado IP em claro (só hash) nem localização. O painel tem o botão **Apagar** por jogador para atender pedidos de exclusão. **Esse envio ainda precisa de base legal, aviso de privacidade revisado pelo Jurídico, prazo de retenção e regra para menores** (itens abaixo).

**Decisões necessárias**
1. Nome, apelido, avatar e progresso agora são enviados ao servidor quando o painel está no ar. É preciso definir onde ficam, por quanto tempo e com que base legal.
2. Haverá ranking ou perfil público?
3. Base legal e texto do aviso de privacidade (redação do Jurídico). O desenvolvedor coloca o aviso na tela de entrada.
4. Menores de idade: o público inclui crianças e adolescentes? Isso muda as exigências da LGPD.
5. Local de armazenamento e prazo de retenção dos dados do servidor (cliques e logins).
6. Banner de cookies, se houver ferramenta de analytics.

## 7. Lista de pendências

| # | Item | Responsável |
|---|---|---|
| 1 | Domínio e hospedagem corporativa | TI Vonixx |
| 2 | Repositório da Vonixx e transferência do código | TI Vonixx e desenvolvedor |
| 3 | Contrato de cessão de direitos | Jurídico |
| 4 | Decisão sobre Ferrari e Ram (licença NC) | Jurídico e Vonixx |
| 5 | Conferir o texto de créditos dos modelos 3D (já no rodapé da entrada) | Jurídico e desenvolvedor |
| 6 | Autorização de uso de imagens, textos e marcas | Jurídico e Marketing |
| 7 | Confirmar o tratamento de nome, apelido e avatar (hoje só no aparelho) | Vonixx e Jurídico |
| 8 | Aviso de privacidade e termos de uso | Jurídico |
| 9 | Revisão técnica dos textos de cada produto | Vonixx (produto) |
| 10 | Publicação do painel e API em ambiente seguro | TI e desenvolvedor |
