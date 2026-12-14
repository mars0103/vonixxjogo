# Garagem Vonixx

Jogo educativo da Vonixx com simulador de lavagem 3D. Desenvolvido por MARS Marketing Empresarial.

## Pastas
- `app/` jogo, painel (`app/admin/`) e API (`app/api/`, PHP 8 + SQLite)
- `js/`, `css/`, `index.html` simulador 3D
- `models/`, `assets/`, `vendor/` modelos, imagens e bibliotecas

## Rodar localmente
    php -S 127.0.0.1:8080 app/serve.php

Abra http://127.0.0.1:8080/app/ (painel em `/app/admin/`). Na primeira execução a API cria o banco em `app/data/` e grava a senha inicial em `app/data/primeiro-acesso.txt`. Troque a senha e apague o arquivo.

## Créditos
Modelo 3D "2019 Porsche 911 Carrera S Cabriolet (992)", de Ddiaz Design, CC BY 4.0, otimizado para o jogo.
