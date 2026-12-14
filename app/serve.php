<?php
/* Servidor de desenvolvimento: php -S 127.0.0.1:8080 -t D:/vonixx D:/vonixx/app/serve.php
   Faz o papel do .htaccess (bloqueia app/data) e serve o resto normalmente. */
$p = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('#/app/data(/|$)#', $p) || preg_match('#\.(sqlite|key)$#', $p)) { http_response_code(403); echo 'Forbidden'; return true; }
return false;
