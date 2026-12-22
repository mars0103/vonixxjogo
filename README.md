# Garagem Vonixx

Jogo educativo da Vonixx com simulador de lavagem 3D. Desenvolvido por MARS Marketing Empresarial.

## Documentação
Tudo para a TI e para quem der continuidade está em [`docs/`](docs/README.md): visão geral, infraestrutura e deploy, painel e API (inclusive como trocar o PHP por outra linguagem), conteúdo, código do jogo e um guia para passar a uma IA ([`docs/PARA-IA.md`](docs/PARA-IA.md)).

## Pastas
- `app/` jogo, painel (`app/admin/`) e API (`app/api/`, PHP 8 + SQLite)
- `js/`, `css/`, `index.html` simulador 3D
- `models/`, `assets/`, `vendor/` modelos, imagens e bibliotecas

## Rodar localmente
    php -S 127.0.0.1:8080 app/serve.php

Abra http://127.0.0.1:8080/app/ (painel em `/app/admin/`). Na primeira execução a API cria o banco em `app/data/` e grava a senha inicial em `app/data/primeiro-acesso.txt`. Troque a senha e apague o arquivo.

## Créditos
Modelos 3D adaptados para o jogo (pneu separado da roda, parte externa marcada, texturas comprimidas):
- "Corvette Stingray", de Harri3D, CC BY 4.0
- "Lamborghini Temerario", de Anatolian Studios, CC BY 4.0
- "2023 McLaren Artura", de Ddiaz Design, CC BY 4.0
- "2023 Ferrari 296 GTS", de Ddiaz Design, CC BY-NC-SA 4.0 (**não permite uso comercial**)
- "2021 Ram 1500 TRX", de Ddiaz Design, CC BY-NC-SA 4.0 (**não permite uso comercial**)
