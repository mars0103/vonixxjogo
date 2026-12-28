<?php
declare(strict_types=1);
/* Garagem Vonixx · API (PHP 8 + SQLite). Publica: content, click, ping, forget. Admin (sessao + CSRF): login, me, logout, products, product, phases, phase, stats, overview, players, player_delete, password, upload. */

const ROOT = __DIR__ . '/..';
const DATA = ROOT . '/data';
const UPLOADS = ROOT . '/uploads';
const SITE_PRODUCT = 'https://www.vonixx.com.br/produto/';

function out($data, int $code = 200): never {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function fail(string $msg, int $code = 400): never { out(['error' => $msg], $code); }

/* ---------- banco ---------- */
function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    if (!is_dir(DATA)) mkdir(DATA, 0775, true);
    $new = !file_exists(DATA . '/vonixx.sqlite');
    $pdo = new PDO('sqlite:' . DATA . '/vonixx.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
    $pdo->exec('CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT, img TEXT, slug TEXT, buy_url TEXT, dilution TEXT, about TEXT, how TEXT, sim TEXT, active INTEGER NOT NULL DEFAULT 1, pos INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS phases(id INTEGER PRIMARY KEY, title TEXT, car TEXT, mode TEXT, model TEXT, problem TEXT, lesson TEXT, steps TEXT, wrong TEXT, early TEXT, quiz TEXT, note TEXT, active INTEGER NOT NULL DEFAULT 1);
      CREATE TABLE IF NOT EXISTS clicks(id INTEGER PRIMARY KEY AUTOINCREMENT, product_id TEXT NOT NULL, phase_id INTEGER, ts INTEGER NOT NULL, ip TEXT);
      CREATE INDEX IF NOT EXISTS clicks_ts ON clicks(ts); CREATE INDEX IF NOT EXISTS clicks_p ON clicks(product_id);
      CREATE TABLE IF NOT EXISTS logins(ip TEXT, ts INTEGER, ok INTEGER);
      CREATE TABLE IF NOT EXISTS admins(id INTEGER PRIMARY KEY, user TEXT UNIQUE NOT NULL, hash TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY, name TEXT, nick TEXT, avatar INTEGER DEFAULT 0, xp INTEGER DEFAULT 0, streak INTEGER DEFAULT 0, medals INTEGER DEFAULT 0, phases TEXT DEFAULT \'{}\', done INTEGER DEFAULT 0, stars INTEGER DEFAULT 0, dev TEXT, created INTEGER, last_seen INTEGER);
      CREATE TABLE IF NOT EXISTS sessions(sid TEXT PRIMARY KEY, vid TEXT, pid TEXT, dev TEXT, start INTEGER, last INTEGER, secs INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS plays(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT, phase INTEGER, kind TEXT, ts INTEGER, stars INTEGER, errors INTEGER, secs INTEGER, quiz INTEGER);
      CREATE TABLE IF NOT EXISTS hits(ip TEXT, ts INTEGER);
      CREATE TABLE IF NOT EXISTS forgotten(id TEXT PRIMARY KEY, ts INTEGER);
      CREATE INDEX IF NOT EXISTS i_sess_start ON sessions(start); CREATE INDEX IF NOT EXISTS i_plays_pid ON plays(pid,phase,kind);');
    /* bancos criados antes do cadastro com contato */
    $cols = array_column($pdo->query('PRAGMA table_info(players)')->fetchAll(), 'name');
    foreach (['email', 'phone', 'age', 'guardian'] as $c) if (!in_array($c, $cols, true)) $pdo->exec("ALTER TABLE players ADD COLUMN $c TEXT DEFAULT ''");
    if ((int)$pdo->query('SELECT COUNT(*) c FROM products')->fetch()['c'] === 0) seed($pdo);
    if ((int)$pdo->query('SELECT COUNT(*) c FROM admins')->fetch()['c'] === 0) {
        $pw = rtrim(strtr(base64_encode(random_bytes(12)), '+/', 'Aa'), '=');
        $pdo->prepare('INSERT INTO admins(user,hash) VALUES(?,?)')->execute(['admin', password_hash($pw, PASSWORD_DEFAULT)]);
        file_put_contents(DATA . '/primeiro-acesso.txt', "Usuario: admin\nSenha: $pw\n\nTroque a senha no painel (Conta) e apague este arquivo.\n");
    }
    return $pdo;
}
function seed(PDO $pdo): void {
    $j = json_decode((string)file_get_contents(ROOT . '/content.seed.json'), true);
    $ip = $pdo->prepare('INSERT INTO products(id,name,kind,img,slug,buy_url,dilution,about,how,sim,active,pos) VALUES(?,?,?,?,?,?,?,?,?,?,1,?)');
    foreach ($j['products'] as $i => $p) $ip->execute([$p['id'], $p['name'], $p['kind'], $p['img'], $p['slug'], SITE_PRODUCT . $p['slug'] . '/', $p['dilution'], $p['about'], json_encode($p['how'], JSON_UNESCAPED_UNICODE), $p['sim'], $i]);
    $ph = $pdo->prepare('INSERT INTO phases(id,title,car,mode,model,problem,lesson,steps,wrong,early,quiz,note,active) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1)');
    foreach ($j['phases'] as $p) $ph->execute([$p['id'], $p['title'], $p['car'], $p['mode'], $p['model'], $p['problem'], json_encode($p['lesson'], JSON_UNESCAPED_UNICODE), json_encode($p['steps'], JSON_UNESCAPED_UNICODE), json_encode($p['wrong'], JSON_UNESCAPED_UNICODE), json_encode($p['early'] ?? new stdClass, JSON_UNESCAPED_UNICODE), json_encode($p['quiz'], JSON_UNESCAPED_UNICODE), $p['note'] ?? '']);
}
function secret(): string {
    $f = DATA . '/secret.key';
    if (!file_exists($f)) { if (!is_dir(DATA)) mkdir(DATA, 0775, true); file_put_contents($f, bin2hex(random_bytes(32))); }
    return (string)file_get_contents($f);
}
function ipHash(): string { return substr(hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . secret()), 0, 16); }
function body(): array { $r = json_decode((string)file_get_contents('php://input'), true); return is_array($r) ? $r : []; }
function imgUrl(?string $img): ?string { if (!$img) return null; return str_starts_with($img, 'uploads/') ? $img : '../assets/prod/' . $img; }
function str($v, int $max = 2000): string { return mb_substr(trim((string)$v), 0, $max); }

/* exclusao de verdade: apaga a pessoa, as partidas e os acessos. Fica so o identificador aleatorio, para nada recriar o cadastro. */
function forget(PDO $pdo, string $id, string $vid = ''): void {
    $pdo->exec('PRAGMA secure_delete=ON');
    $pdo->beginTransaction();
    if ($id !== '') {
        foreach (['players' => 'id', 'plays' => 'pid', 'sessions' => 'pid'] as $t => $c) $pdo->prepare("DELETE FROM $t WHERE $c=?")->execute([$id]);
        $pdo->prepare('INSERT OR IGNORE INTO forgotten(id,ts) VALUES(?,?)')->execute([$id, time()]);
    }
    if ($vid !== '') $pdo->prepare('DELETE FROM sessions WHERE vid=?')->execute([$vid]);
    $pdo->commit();
    $pdo->exec('PRAGMA wal_checkpoint(TRUNCATE)');
}

/* ---------- sessao admin ---------- */
function session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_name('vxadm');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Strict', 'secure' => !empty($_SERVER['HTTPS'])]);
    session_start();
}
function admin(bool $write): array {
    session();
    if (empty($_SESSION['uid'])) fail('Nao autenticado', 401);
    if ($write) {
        $t = $_SERVER['HTTP_X_CSRF'] ?? '';
        if (!is_string($t) || !hash_equals((string)$_SESSION['csrf'], $t)) fail('Token invalido', 403);
    }
    return ['id' => $_SESSION['uid'], 'user' => $_SESSION['user']];
}

/* ---------- rotas ---------- */
$r = (string)($_GET['r'] ?? '');
$m = $_SERVER['REQUEST_METHOD'];
$pdo = db();

try {
switch ($r) {
case 'content': {
    header('Cache-Control: no-cache');
    $prods = [];
    foreach ($pdo->query('SELECT * FROM products WHERE active=1 ORDER BY pos,name') as $p) $prods[] = [
        'id' => $p['id'], 'name' => $p['name'], 'kind' => $p['kind'], 'img' => imgUrl($p['img']), 'buy' => $p['buy_url'], 'dilution' => $p['dilution'], 'about' => $p['about'], 'how' => json_decode($p['how'] ?: '[]', true), 'sim' => $p['sim']];
    $ph = [];
    foreach ($pdo->query('SELECT * FROM phases WHERE active=1 ORDER BY id') as $p) $ph[] = [
        'id' => (int)$p['id'], 'title' => $p['title'], 'car' => $p['car'], 'mode' => $p['mode'], 'model' => $p['model'], 'problem' => $p['problem'],
        'lesson' => json_decode($p['lesson'], true), 'steps' => json_decode($p['steps'], true), 'wrong' => json_decode($p['wrong'], true), 'early' => json_decode($p['early'] ?: '{}', true), 'quiz' => json_decode($p['quiz'], true), 'note' => $p['note']];
    out(['products' => $prods, 'phases' => $ph]);
}
case 'click': {
    if ($m !== 'POST') fail('Metodo invalido', 405);
    $b = body(); $pid = str($b['product'] ?? '', 80); $ph = isset($b['phase']) ? (int)$b['phase'] : null;
    $e = $pdo->prepare('SELECT 1 FROM products WHERE id=?'); $e->execute([$pid]); if (!$e->fetch()) fail('Produto desconhecido', 404);
    $ip = ipHash(); $n = $pdo->prepare('SELECT COUNT(*) c FROM clicks WHERE ip=? AND ts>?'); $n->execute([$ip, time() - 60]);
    if ((int)$n->fetch()['c'] >= 40) out(['ok' => true, 'throttled' => true]);
    $pdo->prepare('INSERT INTO clicks(product_id,phase_id,ts,ip) VALUES(?,?,?,?)')->execute([$pid, $ph ?: null, time(), $ip]);
    out(['ok' => true]);
}
case 'login': {
    if ($m !== 'POST') fail('Metodo invalido', 405);
    $ip = ipHash(); $f = $pdo->prepare('SELECT COUNT(*) c FROM logins WHERE ip=? AND ok=0 AND ts>?'); $f->execute([$ip, time() - 900]);
    if ((int)$f->fetch()['c'] >= 5) fail('Muitas tentativas. Aguarde 15 minutos.', 429);
    $b = body(); $s = $pdo->prepare('SELECT * FROM admins WHERE user=?'); $s->execute([str($b['user'] ?? '', 60)]); $a = $s->fetch();
    $ok = $a && password_verify((string)($b['pass'] ?? ''), $a['hash']);
    $pdo->prepare('INSERT INTO logins(ip,ts,ok) VALUES(?,?,?)')->execute([$ip, time(), $ok ? 1 : 0]);
    if (!$ok) { usleep(400000); fail('Usuario ou senha invalidos', 401); }
    session(); session_regenerate_id(true);
    $_SESSION['uid'] = (int)$a['id']; $_SESSION['user'] = $a['user']; $_SESSION['csrf'] = bin2hex(random_bytes(16));
    out(['user' => $a['user'], 'csrf' => $_SESSION['csrf']]);
}
case 'me': { session(); if (empty($_SESSION['uid'])) fail('Nao autenticado', 401); out(['user' => $_SESSION['user'], 'csrf' => $_SESSION['csrf']]); }
case 'logout': { session(); $_SESSION = []; if (session_status() === PHP_SESSION_ACTIVE) session_destroy(); out(['ok' => true]); }

case 'products': {
    admin(false);
    $o = [];
    foreach ($pdo->query('SELECT * FROM products ORDER BY pos,name') as $p) { $p['how'] = json_decode($p['how'] ?: '[]', true); $p['active'] = (int)$p['active']; $p['imgUrl'] = imgUrl($p['img']); $o[] = $p; }
    $c = []; foreach ($pdo->query('SELECT product_id, COUNT(*) n FROM clicks GROUP BY product_id') as $x) $c[$x['product_id']] = (int)$x['n'];
    out(['products' => $o, 'clicks' => $c]);
}
case 'product': {
    admin(true); if ($m !== 'POST') fail('Metodo invalido', 405);
    $b = body(); $id = str($b['id'] ?? '', 80);
    if (!preg_match('/^[a-z0-9][a-z0-9\-]{1,60}$/', $id)) fail('Identificador invalido (use letras minusculas, numeros e hifen).');
    $name = str($b['name'] ?? '', 120); if ($name === '') fail('Informe o nome do produto.');
    $buy = str($b['buy_url'] ?? '', 500);
    if ($buy !== '' && !preg_match('#^https?://#i', $buy)) fail('O link de compra deve comecar com http:// ou https://');
    $img = isset($b['img']) && $b['img'] !== null ? str($b['img'], 200) : null;
    if ($img && !preg_match('#^(uploads/[A-Za-z0-9_.\-]+|[A-Za-z0-9_.\-]+\.(webp|png|jpg|jpeg))$#', $img)) fail('Imagem invalida.');
    $how = array_values(array_filter(array_map(fn($x) => str($x, 400), (array)($b['how'] ?? [])), fn($x) => $x !== ''));
    $ex = $pdo->prepare('SELECT sim,pos FROM products WHERE id=?'); $ex->execute([$id]); $old = $ex->fetch();
    $vals = [$name, str($b['kind'] ?? '', 160), $img, str($b['slug'] ?? '', 120), $buy, str($b['dilution'] ?? '', 200), str($b['about'] ?? '', 800), json_encode($how, JSON_UNESCAPED_UNICODE), !empty($b['active']) ? 1 : 0];
    if ($old) $pdo->prepare('UPDATE products SET name=?,kind=?,img=?,slug=?,buy_url=?,dilution=?,about=?,how=?,active=? WHERE id=?')->execute([...$vals, $id]);
    else { $pos = (int)$pdo->query('SELECT COALESCE(MAX(pos),0)+1 p FROM products')->fetch()['p']; $pdo->prepare('INSERT INTO products(name,kind,img,slug,buy_url,dilution,about,how,active,id,pos) VALUES(?,?,?,?,?,?,?,?,?,?,?)')->execute([...$vals, $id, $pos]); }
    out(['ok' => true]);
}
case 'phases': {
    admin(false); $o = [];
    foreach ($pdo->query('SELECT * FROM phases ORDER BY id') as $p) $o[] = ['id' => (int)$p['id'], 'title' => $p['title'], 'car' => $p['car'], 'mode' => $p['mode'], 'problem' => $p['problem'], 'note' => $p['note'], 'active' => (int)$p['active'], 'lesson' => json_decode($p['lesson'], true), 'quiz' => json_decode($p['quiz'], true), 'steps' => json_decode($p['steps'], true), 'wrong' => json_decode($p['wrong'], true)];
    out(['phases' => $o]);
}
case 'phase': {
    admin(true); if ($m !== 'POST') fail('Metodo invalido', 405);
    $b = body(); $id = (int)($b['id'] ?? 0);
    $ex = $pdo->prepare('SELECT * FROM phases WHERE id=?'); $ex->execute([$id]); $cur = $ex->fetch(); if (!$cur) fail('Fase nao encontrada', 404);
    $lesson = []; foreach ((array)($b['lesson'] ?? []) as $c) { $t = str($c['t'] ?? '', 120); $bb = str($c['b'] ?? '', 600); if ($t !== '' || $bb !== '') $lesson[] = ['t' => $t, 'b' => $bb]; }
    if (!$lesson) fail('A fase precisa de pelo menos um card de licao.');
    $quiz = [];
    foreach ((array)($b['quiz'] ?? []) as $q) {
        $opts = array_values(array_filter(array_map(fn($x) => str($x, 160), (array)($q['o'] ?? [])), fn($x) => $x !== ''));
        $a = (int)($q['a'] ?? 0); $qq = str($q['q'] ?? '', 240);
        if ($qq === '') continue;
        if (count($opts) < 2) fail('Cada pergunta precisa de pelo menos 2 alternativas.');
        if ($a < 0 || $a >= count($opts)) fail('Resposta correta fora das alternativas.');
        $quiz[] = ['q' => $qq, 'o' => $opts, 'a' => $a, 'src' => str($q['src'] ?? '', 80)];
    }
    if (!$quiz) fail('A fase precisa de pelo menos uma pergunta no quiz.');
    /* a logica (produtos, ordem, feedback de erro, modo, carro) nao e editavel pelo painel */
    $pdo->prepare('UPDATE phases SET title=?,problem=?,note=?,lesson=?,quiz=?,active=? WHERE id=?')->execute([str($b['title'] ?? $cur['title'], 120), str($b['problem'] ?? '', 400), str($b['note'] ?? '', 400), json_encode($lesson, JSON_UNESCAPED_UNICODE), json_encode($quiz, JSON_UNESCAPED_UNICODE), !empty($b['active']) ? 1 : 0, $id]);
    out(['ok' => true]);
}
case 'ping': {
    /* estatisticas do jogo: sessao (acesso + tempo), jogador (perfil e progresso) e partidas de fase */
    if ($m !== 'POST') fail('Metodo invalido', 405);
    $b = body(); $sid = str($b['sid'] ?? '', 40); $vid = str($b['vid'] ?? '', 40);
    if (!preg_match('/^[A-Za-z0-9\-]{6,40}$/', $sid) || !preg_match('/^[A-Za-z0-9\-]{6,40}$/', $vid)) fail('Dados invalidos');
    $ip = ipHash(); $now = time();
    $n = $pdo->prepare('SELECT COUNT(*) c FROM hits WHERE ip=? AND ts>?'); $n->execute([$ip, $now - 60]);
    if ((int)$n->fetch()['c'] >= 1200) out(['ok' => true, 'throttled' => true]);
    $pdo->prepare('INSERT INTO hits(ip,ts) VALUES(?,?)')->execute([$ip, $now]);
    if (random_int(1, 50) === 1) $pdo->prepare('DELETE FROM hits WHERE ts<?')->execute([$now - 600]);
    $dev = ($b['dev'] ?? '') === 'm' ? 'm' : 'd'; $secs = max(0, min(14400, (int)($b['secs'] ?? 0)));
    $pl = is_array($b['player'] ?? null) ? $b['player'] : null; $pid = null;
    if ($pl && preg_match('/^[A-Za-z0-9\-]{6,40}$/', (string)($pl['id'] ?? ''))) {
        $gone = $pdo->prepare('SELECT 1 FROM forgotten WHERE id=?'); $gone->execute([(string)$pl['id']]); if ($gone->fetch()) out(['ok' => true]);
        $pid = (string)$pl['id']; $ph = [];
        foreach ((is_array($pl['phases'] ?? null) ? $pl['phases'] : []) as $k => $v) { if (count($ph) < 40 && (int)$k > 0) $ph[(string)(int)$k] = max(1, min(3, (int)$v)); }
        $pdo->prepare('INSERT INTO players(id,name,nick,avatar,xp,streak,medals,phases,done,stars,dev,created,last_seen) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
          ON CONFLICT(id) DO UPDATE SET name=excluded.name,nick=excluded.nick,avatar=excluded.avatar,xp=excluded.xp,streak=excluded.streak,medals=excluded.medals,phases=excluded.phases,done=excluded.done,stars=excluded.stars,dev=excluded.dev,last_seen=excluded.last_seen')
          ->execute([$pid, str($pl['name'] ?? '', 40), str($pl['nick'] ?? '', 24), max(0, min(20, (int)($pl['avatar'] ?? 0))), max(0, min(1000000, (int)($pl['xp'] ?? 0))), max(0, min(10000, (int)($pl['streak'] ?? 0))), max(0, min(100, (int)($pl['medals'] ?? 0))), json_encode((object)$ph), count($ph), array_sum($ph), $dev, $now, $now]);
        $email = str($pl['email'] ?? '', 120); if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $email = '';
        $phone = str(preg_replace('/[^0-9+() \-]/', '', (string)($pl['phone'] ?? '')), 20);
        $age = in_array($pl['age'] ?? '', ['crianca', 'adolescente', 'adulto'], true) ? $pl['age'] : '';
        /* valor vazio nao apaga o que ja estava salvo (a copia de reserva do navegador nao guarda contato) */
        $pdo->prepare("UPDATE players SET email=COALESCE(NULLIF(?,''),email), phone=COALESCE(NULLIF(?,''),phone), age=COALESCE(NULLIF(?,''),age), guardian=COALESCE(NULLIF(?,''),guardian) WHERE id=?")->execute([$email, $phone, $age, str($pl['guardian'] ?? '', 60), $pid]);
    }
    $pdo->prepare('INSERT INTO sessions(sid,vid,pid,dev,start,last,secs) VALUES(?,?,?,?,?,?,?) ON CONFLICT(sid) DO UPDATE SET last=excluded.last, secs=MAX(secs,excluded.secs), pid=COALESCE(excluded.pid,pid)')
        ->execute([$sid, $vid, $pid, $dev, $now, $now, $secs]);
    $pp = is_array($b['play'] ?? null) ? $b['play'] : null;
    if ($pp && $pid && in_array($pp['kind'] ?? '', ['start', 'done'], true) && (int)($pp['phase'] ?? 0) > 0) {
        $pdo->prepare('INSERT INTO plays(pid,phase,kind,ts,stars,errors,secs,quiz) VALUES(?,?,?,?,?,?,?,?)')->execute([$pid, (int)$pp['phase'], $pp['kind'], $now, max(0, min(3, (int)($pp['stars'] ?? 0))), max(0, min(50, (int)($pp['errors'] ?? 0))), max(0, min(7200, (int)($pp['secs'] ?? 0))), max(0, min(20, (int)($pp['quiz'] ?? 0)))]);
    }
    out(['ok' => true]);
}
case 'forget': {
    /* pedido do proprio jogador: o identificador aleatorio so existe no navegador dele */
    if ($m !== 'POST') fail('Metodo invalido', 405);
    $b = body(); $ok = fn(string $v) => preg_match('/^[A-Za-z0-9\-]{6,40}$/', $v) ? $v : '';
    forget($pdo, $ok(str($b['id'] ?? '', 40)), $ok(str($b['vid'] ?? '', 40)));
    out(['ok' => true]);
}
case 'overview': {
    admin(false);
    $now = time(); $d7 = $now - 7 * 86400; $d30 = $now - 30 * 86400; $one = function (string $q, array $a = []) use ($pdo) { $st = $pdo->prepare($q); $st->execute($a); return $st->fetch(PDO::FETCH_NUM)[0] ?? 0; };
    $nPh = (int)$one('SELECT COUNT(*) FROM phases WHERE active=1');
    $o = [
      'phases' => $nPh,
      'visits' => (int)$one('SELECT COUNT(*) FROM sessions'), 'visits7' => (int)$one('SELECT COUNT(*) FROM sessions WHERE start>?', [$d7]), 'visits30' => (int)$one('SELECT COUNT(*) FROM sessions WHERE start>?', [$d30]),
      'visitors' => (int)$one('SELECT COUNT(DISTINCT vid) FROM sessions'), 'visitors30' => (int)$one('SELECT COUNT(DISTINCT vid) FROM sessions WHERE start>?', [$d30]),
      'players' => (int)$one('SELECT COUNT(*) FROM players'), 'new7' => (int)$one('SELECT COUNT(*) FROM players WHERE created>?', [$d7]), 'new30' => (int)$one('SELECT COUNT(*) FROM players WHERE created>?', [$d30]),
      'active7' => (int)$one('SELECT COUNT(*) FROM players WHERE last_seen>?', [$d7]),
      'started' => (int)$one('SELECT COUNT(DISTINCT pid) FROM plays'),
      'first' => (int)$one('SELECT COUNT(*) FROM players WHERE done>=1'),
      'finished' => $nPh ? (int)$one('SELECT COUNT(*) FROM players WHERE done>=?', [$nPh]) : 0,
      'avgSession' => (int)round((float)$one('SELECT AVG(secs) FROM sessions WHERE secs>=5')),
      'avgPlayer' => (int)round((float)$one('SELECT AVG(t) FROM (SELECT SUM(secs) t FROM sessions WHERE pid IS NOT NULL GROUP BY pid)')),
      'returning' => (int)$one("SELECT COUNT(*) FROM (SELECT pid FROM sessions WHERE pid IS NOT NULL GROUP BY pid HAVING COUNT(DISTINCT strftime('%Y-%m-%d', start, 'unixepoch'))>=2)"),
      'avgStars' => round((float)$one('SELECT AVG(stars*1.0/done) FROM players WHERE done>0'), 2),
      'avgDone' => round((float)$one('SELECT AVG(done) FROM players'), 1),
      'clicks' => (int)$one('SELECT COUNT(*) FROM clicks'), 'clicks30' => (int)$one('SELECT COUNT(*) FROM clicks WHERE ts>?', [$d30]),
      'mobile' => (int)$one("SELECT COUNT(*) FROM sessions WHERE dev='m'"), 'desktop' => (int)$one("SELECT COUNT(*) FROM sessions WHERE dev='d'"),
    ];
    $days = []; $s = $pdo->prepare("SELECT strftime('%Y-%m-%d', start, 'unixepoch', 'localtime') d, COUNT(*) v, COUNT(DISTINCT vid) u FROM sessions WHERE start>? GROUP BY d"); $s->execute([$d30]);
    foreach ($s as $x) $days[$x['d']] = ['v' => (int)$x['v'], 'u' => (int)$x['u']];
    $o['days'] = $days;
    $fun = []; foreach ($pdo->query('SELECT id,title FROM phases WHERE active=1 ORDER BY id') as $f) {
      $id = (int)$f['id'];
      $st = $pdo->prepare("SELECT COUNT(DISTINCT CASE WHEN kind='start' THEN pid END) s, COUNT(DISTINCT CASE WHEN kind='done' THEN pid END) d, AVG(CASE WHEN kind='done' THEN stars END) st, AVG(CASE WHEN kind='done' THEN errors END) er, AVG(CASE WHEN kind='done' THEN secs END) t FROM plays WHERE phase=?");
      $st->execute([$id]); $x = $st->fetch();
      $dn = (int)$one('SELECT COUNT(*) FROM players WHERE json_extract(phases, ?) IS NOT NULL', ['$."' . $id . '"']);
      $fun[] = ['id' => $id, 'title' => $f['title'], 'started' => (int)$x['s'], 'done' => max($dn, (int)$x['d']), 'stars' => round((float)$x['st'], 1), 'errors' => round((float)$x['er'], 1), 'secs' => (int)round((float)$x['t'])];
    }
    $o['funnel'] = $fun;
    out($o);
}
case 'players': {
    admin(false);
    $rows = []; foreach ($pdo->query('SELECT p.*, COALESCE((SELECT SUM(secs) FROM sessions s WHERE s.pid=p.id),0) secs, (SELECT COUNT(*) FROM sessions s WHERE s.pid=p.id) visits FROM players p ORDER BY xp DESC, done DESC, last_seen DESC LIMIT 2000') as $x)
      $rows[] = ['id' => $x['id'], 'name' => $x['name'], 'nick' => $x['nick'], 'email' => (string)$x['email'], 'phone' => (string)$x['phone'], 'age' => (string)$x['age'], 'guardian' => (string)$x['guardian'], 'avatar' => (int)$x['avatar'], 'xp' => (int)$x['xp'], 'level' => intdiv((int)$x['xp'], 100) + 1, 'streak' => (int)$x['streak'], 'medals' => (int)$x['medals'], 'phases' => json_decode($x['phases'] ?: '{}', true), 'done' => (int)$x['done'], 'stars' => (int)$x['stars'], 'dev' => $x['dev'], 'created' => (int)$x['created'], 'last' => (int)$x['last_seen'], 'secs' => (int)$x['secs'], 'visits' => (int)$x['visits']];
    out(['players' => $rows, 'phases' => (int)$pdo->query('SELECT COUNT(*) FROM phases WHERE active=1')->fetch(PDO::FETCH_NUM)[0]]);
}
case 'player_delete': {
    admin(true); if ($m !== 'POST') fail('Metodo invalido', 405);
    $id = str(body()['id'] ?? '', 40);
    forget($pdo, $id);
    out(['ok' => true]);
}
case 'stats': {
    admin(false);
    $now = time(); $d7 = $now - 7 * 86400; $d30 = $now - 30 * 86400;
    $tot = (int)$pdo->query('SELECT COUNT(*) c FROM clicks')->fetch()['c'];
    $q = $pdo->prepare('SELECT COUNT(*) c FROM clicks WHERE ts>?'); $q->execute([$d7]); $w = (int)$q->fetch()['c']; $q->execute([$d30]); $mo = (int)$q->fetch()['c'];
    $byp = []; $s = $pdo->prepare('SELECT p.id, p.name, COUNT(c.id) total, SUM(CASE WHEN c.ts>? THEN 1 ELSE 0 END) d7, SUM(CASE WHEN c.ts>? THEN 1 ELSE 0 END) d30 FROM products p LEFT JOIN clicks c ON c.product_id=p.id GROUP BY p.id HAVING total>0 ORDER BY total DESC LIMIT 50');
    $s->execute([$d7, $d30]); foreach ($s as $x) $byp[] = ['id' => $x['id'], 'name' => $x['name'], 'total' => (int)$x['total'], 'd7' => (int)$x['d7'], 'd30' => (int)$x['d30']];
    $byph = []; foreach ($pdo->query('SELECT phase_id, COUNT(*) n FROM clicks WHERE phase_id IS NOT NULL GROUP BY phase_id ORDER BY phase_id') as $x) $byph[] = ['phase' => (int)$x['phase_id'], 'n' => (int)$x['n']];
    $days = []; $s = $pdo->prepare("SELECT strftime('%Y-%m-%d', ts, 'unixepoch') d, COUNT(*) n FROM clicks WHERE ts>? GROUP BY d ORDER BY d"); $s->execute([$d30]); foreach ($s as $x) $days[$x['d']] = (int)$x['n'];
    out(['total' => $tot, 'd7' => $w, 'd30' => $mo, 'byProduct' => $byp, 'byPhase' => $byph, 'days' => $days]);
}
case 'password': {
    $a = admin(true); $b = body(); $new = (string)($b['new'] ?? '');
    if (strlen($new) < 10) fail('A nova senha precisa ter pelo menos 10 caracteres.');
    $s = $pdo->prepare('SELECT hash FROM admins WHERE id=?'); $s->execute([$a['id']]); $h = $s->fetch();
    if (!$h || !password_verify((string)($b['old'] ?? ''), $h['hash'])) fail('Senha atual incorreta.', 403);
    $pdo->prepare('UPDATE admins SET hash=? WHERE id=?')->execute([password_hash($new, PASSWORD_DEFAULT), $a['id']]);
    out(['ok' => true]);
}
case 'upload': {
    admin(true); if ($m !== 'POST' || empty($_FILES['file'])) fail('Envie um arquivo.');
    $f = $_FILES['file']; if ($f['error'] !== UPLOAD_ERR_OK) fail('Falha no envio.');
    if ($f['size'] > 2 * 1024 * 1024) fail('Imagem acima de 2 MB.');
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']); $ext = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'][$mime] ?? null;
    if (!$ext) fail('Use PNG, JPG ou WebP.');
    if (!getimagesize($f['tmp_name'])) fail('Arquivo de imagem invalido.');
    if (!is_dir(UPLOADS)) mkdir(UPLOADS, 0775, true);
    $name = bin2hex(random_bytes(8)) . '.' . $ext; move_uploaded_file($f['tmp_name'], UPLOADS . '/' . $name);
    out(['img' => 'uploads/' . $name]);
}
default: fail('Rota nao encontrada', 404);
}
} catch (Throwable $e) {
    error_log('[vonixx-api] ' . $e->getMessage());
    fail('Erro interno', 500);
}
