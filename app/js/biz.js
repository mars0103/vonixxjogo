/* Honda Biz azul modelada em codigo. As medidas sao em pixels de uma foto de perfil (frente para a direita, chao em y=925):
   cada carenagem e o contorno visto de lado, extrudado com as bordas arredondadas. No fim a frente aponta para -z, como os carros. */
import * as THREE from 'three';
import { toCreasedNormals } from '../../vendor/addons/utils/BufferGeometryUtils.js';

const CX = 662, GY = 928;
const P = (px, py, x = 0) => new THREE.Vector3(x, GY - py, -(px - CX));

export function buildBiz(length = 2.3) {
  const g = new THREE.Group();
  const phys = o => new THREE.MeshPhysicalMaterial(Object.assign({ clearcoat: 0, envMapIntensity: 1 }, o));
  const M = {
    blue: phys({ color: 0x0d18b8, roughness: .16, metalness: .45, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.7 }),
    black: phys({ color: 0x15161a, roughness: .55 }),
    seat: phys({ color: 0x0c0d10, roughness: .78, envMapIntensity: .6 }),
    tire: phys({ color: 0x0a0b0d, roughness: .9, envMapIntensity: .4 }),
    chrome: phys({ color: 0xe8ebf2, roughness: .1, metalness: 1, envMapIntensity: 1.6 }),
    alu: phys({ color: 0xd6d8dc, roughness: .5, metalness: .25, envMapIntensity: .8 }),
    amber: phys({ color: 0xff9210, roughness: .3, emissive: 0xb04a00, envMapIntensity: .5 }),
    lens: phys({ color: 0xf2f5fa, roughness: .08, metalness: .8, clearcoat: 1, envMapIntensity: 1.8, emissive: 0x3a3f48 }),
    mirror: phys({ color: 0x9fb4d8, roughness: .03, metalness: 1 })
  };
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); g.add(m); return m; };

  /* carenagem: contorno de perfil, meia largura w e raio de arredondamento r */
  const panel = (pts, w, mat, r = 24, x = 0) => {
    const s = new THREE.Shape(), v = pts.map(([a, b]) => new THREE.Vector2(a - CX, GY - b));
    const curve = new THREE.CatmullRomCurve3(v.map(p => new THREE.Vector3(p.x, p.y, 0)), true, 'centripetal');
    curve.getPoints(pts.length * 7).forEach((p, i) => i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y));
    const bev = Math.min(r, w * .92);
    let geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(1, (w - bev) * 2), bevelThickness: bev, bevelSize: bev * .55, bevelOffset: -bev * .55, bevelSegments: 6, curveSegments: 6 });
    geo.translate(0, 0, -Math.max(1, (w - bev) * 2) / 2); geo.rotateY(Math.PI / 2); geo.translate(x, 0, 0);
    return add(toCreasedNormals(geo, Math.PI / 4), mat);
  };
  const rod = (a, b, r, mat, r2 = r) => {
    const d = b.clone().sub(a), m = add(new THREE.CylinderGeometry(r2, r, d.length(), 20), mat);
    m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
  };
  const tube = (pts, r, mat) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 10), mat);
  const ball = (p, rx, ry, rz, mat) => { const m = add(new THREE.SphereGeometry(1, 32, 24), mat); m.position.copy(p); m.scale.set(rx, ry, rz); return m; };
  const disc = (p, r, t, mat, seg = 40) => { const m = add(new THREE.CylinderGeometry(r, r, t, seg), mat); m.position.copy(p); m.rotation.z = Math.PI / 2; return m; };
  const ring = (p, R, r, mat) => { const m = add(new THREE.TorusGeometry(R, r, 20, 72), mat); m.position.copy(p); m.rotation.y = Math.PI / 2; return m; };

  /* ---- rodas ---- */
  for (const [px, py, R] of [[245, 748, 177], [1116, 737, 191]]) {
    const c = P(px, py);
    ring(c, R - 33, 33, M.tire); ring(c, R - 30, 31.5, M.tire).scale.z = 1.12;
    for (const x of [-15, 15]) ring(P(px, py, x), R - 68, 8, M.chrome);
    ring(c, R - 62, 7, M.chrome);
    disc(c, 50, 70, M.alu); disc(c, 17, 100, M.chrome, 20);
    for (let i = 0; i < 32; i++) {
      const a = i / 32 * Math.PI * 2, x = i % 2 ? 24 : -24;
      rod(c.clone().add(new THREE.Vector3(x, Math.sin(a + .5) * 45, Math.cos(a + .5) * 45)), c.clone().add(new THREE.Vector3(x * .25, Math.sin(a) * (R - 68), Math.cos(a) * (R - 68))), 2.6, M.chrome);
    }
  }

  /* ---- carenagens ---- */
  /* rabeta e laterais */
  panel([[72, 425], [120, 404], [230, 430], [360, 478], [470, 500], [580, 492], [648, 488], [615, 540], [575, 572], [610, 600], [662, 622], [652, 660], [600, 702], [505, 705], [425, 680], [385, 628], [330, 580], [240, 552], [165, 524], [105, 482], [78, 450]], 82, M.blue, 52);
  /* assoalho e escudo interno pretos */
  panel([[778, 232], [830, 228], [866, 300], [862, 360], [898, 450], [925, 530], [968, 585], [925, 640], [890, 700], [850, 780], [815, 822], [790, 790], [762, 718], [700, 692], [610, 700], [560, 668], [650, 625], [578, 580], [588, 545], [625, 520], [668, 520], [688, 580], [730, 610], [790, 590], [838, 525], [846, 455], [822, 385], [796, 310]], 58, M.black, 26);
  /* escudo frontal azul */
  panel([[852, 292], [905, 302], [968, 385], [1020, 452], [1030, 468], [992, 505], [978, 548], [962, 598], [928, 565], [906, 500], [884, 430], [850, 350]], 106, M.blue, 64);
  for (const x of [-62, 62]) panel([[880, 390], [925, 470], [968, 560], [942, 645], [902, 720], [878, 778], [868, 700], [884, 610], [880, 500]], 16, M.blue, 14, x);
  /* paralama dianteiro */
  panel([[975, 505], [1040, 466], [1120, 478], [1185, 508], [1225, 543], [1170, 540], [1100, 540], [1040, 565], [1008, 612], [975, 590], [960, 545]], 55, M.blue, 36);
  /* paralama traseiro preto */
  panel([[15, 678], [70, 590], [115, 528], [175, 510], [240, 540], [215, 562], [160, 558], [105, 595], [50, 660]], 40, M.black, 18);
  /* carenagem do guidao */
  panel([[786, 232], [810, 195], [852, 182], [895, 192], [930, 228], [945, 262], [925, 285], [888, 306], [850, 290], [838, 262], [800, 258]], 92, M.blue, 58);
  /* banco */
  panel([[128, 404], [150, 376], [200, 368], [300, 378], [400, 396], [500, 399], [600, 394], [640, 405], [664, 462], [655, 490], [600, 500], [500, 508], [420, 505], [340, 480], [260, 452], [180, 428]], 74, M.seat, 44);

  /* ---- motor, chassi e suspensao ---- */
  panel([[500, 702], [640, 678], [720, 690], [775, 755], [745, 800], [640, 795], [545, 790], [520, 755]], 58, M.alu, 20);
  panel([[415, 745], [520, 722], [560, 770], [430, 772]], 34, M.alu, 12);
  for (const x of [-62, 62]) { disc(P(690, 742, x), 50, 24, M.alu); disc(P(690, 742, x * 1.22), 26, 8, M.chrome); }
  for (const x of [-46, 46]) rod(P(245, 748, x), P(560, 735, x), 16, M.black);
  rod(P(560, 730), P(690, 700), 26, M.black); rod(P(600, 520), P(720, 700), 24, M.black); rod(P(820, 260), P(905, 450), 22, M.black);
  for (const x of [-92, 92]) {
    rod(P(245, 745, x * .62), P(272, 575, x), 11, M.chrome);
    rod(P(251, 706, x * .7), P(272, 575, x), 17, M.black);
    for (let i = 0; i < 9; i++) { const t = i / 9, m = add(new THREE.TorusGeometry(22, 5, 8, 24), M.black); m.position.copy(P(251, 706, x * .7).lerp(P(272, 578, x), t)); m.rotation.x = Math.PI / 2 - .2; }
    rod(P(272, 575, x * .5), P(272, 575, x * 1.05), 10, M.chrome);
  }
  /* garfo dianteiro */
  for (const x of [-48, 48]) { rod(P(1116, 737, x), P(1042, 598, x), 16, M.chrome); rod(P(1046, 605, x), P(960, 440, x), 12, M.alu); rod(P(960, 440, x), P(875, 275, x * .6), 12, M.black); ball(P(1116, 737, x * 1.1), 14, 20, 20, M.alu); }
  tube([P(1110, 735, 55), P(1030, 700, 62), P(985, 610, 55), P(940, 470, 40), P(880, 320, 20)], 4.5, M.black);
  /* escapamento (lado direito) */
  rod(P(125, 768, 118), P(470, 800, 112), 30, M.chrome, 24); ball(P(125, 768, 118), 28, 30, 10, M.black);
  tube([P(470, 800, 112), P(600, 815, 100), P(700, 825, 70), P(745, 795, 40), P(735, 750, 20)], 15, M.chrome);
  /* pedaleiras, descanso e pedal */
  for (const x of [-1, 1]) { rod(P(620, 790, x * 40), P(624, 785, x * 150), 9, M.black); rod(P(624, 785, x * 118), P(625, 785, x * 172), 19, M.black); }
  tube([P(590, 678, 112), P(545, 688, 122), P(525, 702, 122), P(585, 790, 118), P(605, 795, 108)], 7, M.alu);
  rod(P(520, 800, -30), P(400, 865, -105), 8, M.black);
  tube([P(700, 790, 90), P(712, 835, 105), P(660, 830, 112)], 8, M.alu);

  /* ---- guidao, retrovisores e luzes ---- */
  for (const s of [-1, 1]) {
    rod(P(835, 243, s * 70), P(828, 247, s * 175), 12, M.chrome);
    rod(P(829, 246, s * 135), P(825, 249, s * 225), 22, M.black); ball(P(825, 249, s * 225), 12, 24, 24, M.black);
    tube([P(850, 250, s * 140), P(885, 242, s * 185), P(880, 255, s * 215)], 6, M.black);
    tube([P(858, 215, s * 90), P(862, 170, s * 125), P(835, 120, s * 165)], 6, M.black);
    ball(P(836, 115, s * 170), 46, 45, 16, M.black); ball(P(836, 115, s * 170).add(new THREE.Vector3(0, 0, 9)), 40, 39, 9, M.mirror);
    ball(P(112, 540, s * 44), 12, 17, 17, M.amber);
    tube([P(130, 432, s * 74), P(150, 418, s * 92), P(215, 442, s * 94), P(245, 462, s * 80)], 8, M.black);
  }
  /* farol: uma peca so, amendoada, que abraca a frente. u vai de ponta a ponta e v de baixo (0) para cima (1) */
  const lamp = (u, v, W, grow, front) => {
    const a = Math.min(1, Math.abs(u)), top = 36 * (1 - a ** 2.6) + 9 + grow, bot = -34 * (1 - a ** 2) - 7 - grow, lift = 9 * a * a;
    const y = bot + (top - bot) * v + lift, belly = 13 * Math.sin(Math.PI * v) * (1 - a * a * .7);
    return P(front - 66 * a ** 2.2 - (v - .5) * 22 + belly, 254 - y, u * W);
  };
  const sheet = (u0, u1, W, grow, front, mat, rib = () => 0, nu = 48, nv = 16) => {
    const pos = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const v = j / nv, a = u0(v), u = a + (u1(v) - a) * i / nu, p = lamp(u, v, W, grow, front); pos.push(p.x, p.y, p.z - rib(u, v));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = add(geo, mat); m.material.side = THREE.DoubleSide; return m;
  };
  /* contorno de uma peca, para os frisos e para fechar a lateral da carenagem */
  const edge = (W, grow, front) => {
    const pts = [];
    for (let i = 0; i <= 40; i++) pts.push(lamp(-1 + i / 20, 1, W, grow, front));
    for (let i = 40; i >= 0; i--) pts.push(lamp(-1 + i / 20, 0, W, grow, front));
    return pts;
  };
  const all = () => -1, end = () => 1;
  /* carenagem azul em volta */
  sheet(all, end, 148, 17, 944, M.blue);
  { const a = edge(148, 17, 944), pos = [], idx = [];
    a.forEach(p => { pos.push(p.x, p.y, p.z, p.x * .62, p.y * .96 + (GY - 250) * .04, Math.max(p.z, -(862 - CX))); });
    for (let i = 0; i < a.length - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); add(geo, M.blue); }
  /* refletor cromado com estrias, projetor redondo e os piscas em cunha nas pontas */
  const cut = v => .6 - .22 * (1 - v);
  sheet(v => -cut(v), cut, 128, 0, 953, M.lens, (u, v) => Math.abs(Math.sin(u * 26)) * 3.2 * Math.min(1, Math.abs(u) * 4) + (v < .3 ? Math.abs(Math.sin(v * 40)) * 2 : 0), 96, 24);
  const amberRib = (u, v) => Math.abs(Math.sin(v * 34)) * 1.6;
  sheet(v => cut(v), end, 128, 0, 954, M.amber, amberRib, 24, 24);
  sheet(all, v => -cut(v), 128, 0, 954, M.amber, amberRib, 24, 24);
  const eye = lamp(0, .56, 128, 0, 953);
  ball(eye, 31, 29, 14, M.chrome); ball(eye.clone().add(new THREE.Vector3(0, 0, -9)), 19, 18, 9, M.lens);
  const rim = add(new THREE.TorusGeometry(31, 2.2, 10, 48), M.chrome); rim.position.copy(eye).add(new THREE.Vector3(0, 0, -7));
  tube(edge(128, 1, 956), 3, M.black);
  for (const s of [-1, 1]) tube([0, .25, .5, .75, 1].map(v => lamp(s * cut(v), v, 128, 0, 957)), 2.4, M.black);
  ball(P(95, 466), 46, 34, 30, M.amber).rotation.x = -.6;

  /* ---- marcas ---- */
  const label = (text, w, h, color, font) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = font; x.fillText(text, 256, 68, 500);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  };
  for (const s of [-1, 1]) {
    const seat = label('HONDA', 170, 43, '#ffffff', '900 104px Georgia, serif'); seat.position.copy(P(250, 425, s * 75.5)); seat.rotation.set(0, s * Math.PI / 2, -s * .23, 'YXZ'); g.add(seat);
    const biz = label('Biz', 170, 46, '#c9d3ea', 'italic 900 112px "Barlow Condensed", Impact, sans-serif'); biz.position.copy(P(315, 525, s * 83.5)); biz.rotation.set(0, s * Math.PI / 2, -s * .3, 'YXZ'); g.add(biz);
  }
  const nose = label('HONDA', 110, 28, '#ffffff', '900 104px Georgia, serif'); nose.position.copy(P(958, 372, 0)).add(new THREE.Vector3(0, 6, -9)); nose.rotation.set(.68, Math.PI, 0, 'YXZ'); g.add(nose);

  /* centraliza, apoia no chao e ajusta o tamanho */
  const out = new THREE.Group(); out.add(g);
  const box = new THREE.Box3().setFromObject(g), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = length / size.z; g.scale.setScalar(k); g.position.set(-c.x * k, -box.min.y * k, -c.z * k);
  return out;
}
