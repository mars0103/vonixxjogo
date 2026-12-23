/* Garagem 3D do jogo: motor do simulador (Car3D) dentro do estudio, aplicando um produto por vez em frente que varre o carro. */
import { Car3D } from '../../js/car3d.js';
import { buildBiz } from './biz.js';
import { buildStudio } from './studio.js';
import { Cabin } from './cabin.js';
import * as THREE from 'three';
import { MeshoptDecoder } from '../../vendor/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from '../../vendor/addons/loaders/GLTFLoader.js';

const RATE = 10, AMOUNT = 3.6;
/* onde cada produto vai (o que nao esta aqui vai na pintura toda) */
const TARGET = { strike: 'tar', 'v-floc': 'wash', 'hydrox-wash': 'wash', 'v-mol': 'wash', 'toalha-maxx': 'wash', delet: 'wheels', rexer: 'wheels', shiny: 'wheels', 'sinergy-wheel': 'rims', focus: 'glass', glazy: 'glass', restaurax: 'plastic', sintra: 'plastic', 't-luva': 'wash', vexus: 'rims', 't-escova-roda': 'rims', 't-escova-pneu': 'wheels' };
/* a toalha do ultimo passo leva embora tudo (sujeira, produto e agua) exatamente por onde passa */
const WIPE_ALL = [...[0, 1, 2].map(t => ({ t, d: [-9, -9, -9, -9] })), { t: 3, d: [0, 0, 0, -9] }];
/* na fase dos micro-riscos cada produto da correcao faz uma coisa: corte, refino (deixa oleo) e revelador */
const CORRECT = { 'v-cut': [{ t: 4, d: [0, 0, 0, 1.5] }], 'v-polish': [{ t: 1, d: [0, -1.5, 0, 0] }, { t: 2, d: [0, 0, .8, 0] }], revelax: [{ t: 2, d: [0, 0, -3, 0] }] };
/* produtos sem efeito proprio no motor usam o efeito de um parecido */
const VISUAL = { rexer: 'shiny', 'sinergy-wheel': 'delet', focus: 'glazy', 'v-cut': 'vpolish', 'v-paint': 'vpolish' };
const wrap = d => { d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return d > Math.PI - .01 ? d - 2 * Math.PI : d; };
const ease = k => k * k * (3 - 2 * k);
const FXR = { jet: 120, foam: 70, suds: 40, spray: 60, purple: 60, lube: 30, wipe: 40, polish: 55, wax: 26, dirtfoam: 50 };
/* Os tres carros usam os mesmos nomes de material (o que vem depois de # so separa visuais diferentes). Cada material pertence a uma zona (pintura, borracha/plastico, metal, vidro ou outro) */
const ZONES = { material: 'paint', Tire: 'rubber', Rubber: 'rubber', Border: 'rubber', material_14: 'metal', RoughMirror: 'metal', Calipers: 'metal', BrakePades: 'metal', Mirror: 'metal', Logo: 'metal', Plate: 'metal', Glass: 'glass', 'Glass.001': 'glass', TintedGlass: 'glass', RoughGlass: 'glass' };
let LOGO_RATIO = .7;
const zoneOf = name => ZONES[name.split('#')[0]] || 'other';
export const CARS = {
  ferrari: { name: 'Ferrari 296 GTS', short: 'Ferrari', url: '../models/ferrari.glb', logo: [-1.38, .46] },
  mclaren: { name: 'McLaren Artura', short: 'McLaren', url: '../models/mclaren.glb', logo: [-1.38, .46] },
  corvette: { name: 'Corvette Stingray', short: 'Corvette', url: '../models/corvette.glb', logo: [-1.08, .42] },
  temerario: { name: 'Lamborghini Temerario', short: 'Temerario', url: '../models/temerario.glb', logo: [-1.45, .46] },
  /* camionete das limpezas pesadas e do interior */
  ram: { name: 'Ram 1500 TRX', short: 'Ram', url: '../models/ram.glb', logo: [-1.45, .55] }
};
const BLUE = '#111e6c';
/* [posicao z no capo, largura] -> uniforme do shader; a altura segue a proporcao do simbolo */
const logoBox = (id, x, v) => { const [z, w] = CARS[id].logo; return v.set(x, z, w / 2, w / 2 * LOGO_RATIO); };
/* a Biz e so de colecao: nao entra na lavagem, por isso fica fora de CARS */
export const VEHICLES = Object.assign({ biz: { name: 'Honda Biz', short: 'Biz' } }, CARS);
/* colecao em duas fileiras [x, z, altura]: tres na frente e tres num palco atras, para aparecerem por cima */
const DECK = .95;
const BAY = { corvette: [-3, -1.9, 0], ram: [0, -1.9, 0], mclaren: [3, -1.9, 0], ferrari: [3, 3.3, DECK], temerario: [0, 3.3, DECK], biz: [-3, 3.3, DECK] };
const BAY_PHASE = { corvette: 1, ram: 2, mclaren: 3, ferrari: 4, temerario: 5, biz: 11 };
export const CLEAN = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
const VIEWS = { hero: [-2.45, 1.47], side: [-1.62, 1.48], rear: [-.7, 1.46], front: [-2.95, 1.48] };

/* ---- qualidade adaptativa: 0 baixa, 1 media, 2 alta ----
   Chute inicial pelo aparelho (memoria, nucleos, GPU, tela); depois o jogo mede os quadros e desce de nivel sozinho se ficar pesado. */
const QKEY = 'vx.quality';
export function detectTier() {
  try { const v = localStorage.getItem(QKEY); if (v !== null && +v >= 0 && +v <= 2) return +v; } catch (e) { }
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4, mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100);
  let gpu = ''; try { const c = document.createElement('canvas'), g = c.getContext('webgl'), e = g && g.getExtension('WEBGL_debug_renderer_info'); gpu = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; const l = g && g.getExtension('WEBGL_lose_context'); l && l.loseContext(); } catch (e) { }
  let t = mobile ? 1 : 2;
  if (/Mali-[T4]|Mali-G[1-5]\d?\b|Adreno \(?TM\)? ?[2-5]\d\d|PowerVR|SwiftShader|llvmpipe|Software|Intel.*(HD|UHD) Graphics [2-6]\d\d\b/i.test(gpu)) t = 0;
  if (mem <= 2 || cores <= 4) t = Math.min(t, mobile ? 0 : 1);
  if (mobile && (mem <= 3 || cores <= 6)) t = Math.min(t, 1);
  return Math.max(0, Math.min(2, t));
}
const TIERS = [{ dpr: 1, refl: 4, noRefl: true }, { dpr: 1.25, refl: 3 }, { dpr: 1.6, refl: 2 }];
export class Arena {
  constructor() {
    this.cvGL = document.getElementById('gl'); this.cvFX = document.getElementById('fx');
    this.fx = new window.VXFX(this.cvFX); this.car = null; this.job = null; this.dirty = true; this.t = 0; this.last = performance.now();
    this.tier = 2; this.region = null; this.hidden = false; this.W = innerWidth; this.H = innerHeight; this.dpr = 1;
    window.addEventListener('resize', () => this.resize());
    /* para onde o mouse (ou o dedo) puxa o olhar na escolha do carro: -1 a 1 em cada eixo */
    this.look = { x: 0, y: 0, sx: 0, sy: 0 }; this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const aim = e => { this.look.x = e.clientX / innerWidth * 2 - 1; this.look.y = e.clientY / innerHeight * 2 - 1; };
    const rest = () => { this.look.x = this.look.y = 0; };
    addEventListener('pointermove', aim); addEventListener('pointerdown', aim);
    addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') rest(); }); addEventListener('pointercancel', rest);
    document.documentElement.addEventListener('mouseleave', rest);
    const app = document.getElementById('app'), mk = (id, html) => { const e = document.createElement('div'); e.id = id; e.innerHTML = html; e.hidden = true; app.appendChild(e); return e; };
    this.tag = mk('spot', '<b></b><small></small>'); this.ret = mk('ret', '<i></i>');
    this.cabin = new Cabin(this);
  }
  async init(onProg, first) {
    this.tier = detectTier(); Car3D.aa = this.tier >= 2; this.fps = []; this.lastRender = 0; this.tierAt = 0;
    const car = new Car3D(this.cvGL); car.zoneOf = zoneOf; car.defaultPaint = '#c9ccd2'; car.redMats = ['LampRed']; car.dullMats = ['Interior', 'InteriorSeat'];
    car.dist = () => { const a = car.cam.aspect, t = Math.tan(car.cam.fov * Math.PI / 360); return Math.max(a < 1 ? 9 : 10.5, 2.2 / (t * a)); };
    car.views = () => Object.values(VIEWS).map(([az, pol]) => ({ az, pol: pol + (car.cam.aspect > 1 ? .045 : 0) }));
    car.cam.fov = innerWidth < innerHeight ? 40 : 30;
    car.U.uGloss.value = .55; /* pintura limpa com brilho de espelho, como no showroom */
    car.resize(innerWidth, innerHeight, 1);
    this.logo = await new THREE.TextureLoader().loadAsync('img/vx-capo.png');
    LOGO_RATIO = this.logo.image.height / this.logo.image.width;
    this.logo.anisotropy = 8; car.U.uLogo.value = this.logo;
    /* so o carro da vez baixa na abertura; os outros vem quando o jogador os conquista */
    this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); this.models = {}; this.mp = {};
    this.id = CARS[first] ? first : 'corvette';
    await this.need(this.id, onProg);
    await car.load({ scene: this.models[this.id].clone() });
    logoBox(this.id, 0, car.U.uLogoBox.value);
    try { await document.fonts.load('italic 900 100px "Barlow Condensed"'); } catch (e) { }
    this.studio = buildStudio(car.scene, car.R, () => { this.dirty = true; });
    car.scene.environment = this.studio.env;
    Object.assign(car.ctl, { minPolarAngle: 1.16, maxPolarAngle: 1.54, enableZoom: true, zoomSpeed: .9 });
    /* o estudio nao entra no passe de reflexo (o piso taparia o carro espelhado) */
    const refl = car.renderRefl.bind(car);
    car.renderRefl = () => {
      if (this.hidden || this.cab) return;
      const v = this.studio.group.visible; this.studio.group.visible = false; refl(); this.studio.group.visible = v;
    };
    car.ctl.addEventListener('change', () => { this.dirty = true; });
    this.car = car; this.findWheels(); this.buildLineup(); this.resize();
    requestAnimationFrame(n => this.loop(n));
  }
  /* baixa o modelo de um carro uma unica vez; se a fileira ja existe, coloca o carro na vaga dele */
  need(id, onProg) {
    if (!CARS[id]) return Promise.resolve();
    return this.mp[id] || (this.mp[id] = this.loader.loadAsync(CARS[id].url, e => { if (e.total && onProg) onProg(e.loaded / e.total); })
      .then(g => { this.models[id] = g.scene; if (this.bays) this.fillBay(id); }).catch(e => { delete this.mp[id]; throw e; }));
  }
  resize() {
    this.W = innerWidth; this.H = document.getElementById('app').clientHeight || innerHeight; this.dpr = Math.min(window.devicePixelRatio || 1, TIERS[this.tier].dpr);
    this.fx.resize(this.W, this.H, this.dpr);
    if (!this.car) return;
    this.car.cam.fov = this.W < this.H ? 40 : 30;
    /* o resize do motor limita a distancia; aqui o jogador pode aproximar bem mais, entao preserva o zoom dele */
    const car = this.car, before = car.ready && !this.job ? car.sph() : null;
    car.reflDiv = TIERS[this.tier].refl; car.noRefl = !!TIERS[this.tier].noRefl;
    car.resize(this.W, this.H, this.dpr);
    if (this.pick) { this.lineView(); return; }
    if (this.cab) { this.cabinView(); this.resizeView(); return; }
    if (this.showing) { this.aim(); return; }
    const d = car.dist(); car.ctl.minDistance = d * .3; car.ctl.maxDistance = d * 1.15;
    if (before) car.setSph(before.az, before.pol, Math.min(Math.max(before.r, d * .3), d * 1.15));
    this.frame(); this.dirty = true;
  }
  /* compila em segundo plano os shaders dos outros carros (cada primeira troca levava 4 a 10 s); so roda em telas paradas */
  warm(list) {
    if (this.warmed || !this.car) return; this.warmed = true; this.warmIds = list;
    const ids = (this.warmIds || []).filter(i => i !== this.id && CARS[i]);
    const next = () => {
      const id = ids[0]; if (!id) return;
      const scr = document.body.dataset.screen;
      if (!(scr === 'signup' || scr === 'pick') || this.cab || this.job || this.man) return void setTimeout(next, 3500);
      ids.shift();
      this.queue = (this.queue || Promise.resolve()).then(async () => {
        const back = this.id; if (!this.warmSafe()) { ids.unshift(id); return; }
        await this.swap(id); await this.swap(back); this.showCar(!this.hidden); this.dirty = true;
      }).catch(e => console.warn(e)).then(() => setTimeout(next, 600));
    };
    setTimeout(next, 1500);
  }
  warmSafe() { const scr = document.body.dataset.screen; return (scr === 'signup' || scr === 'pick') && !this.cab && !this.job && !this.man; }
  /* troca o carro que sera lavado */
  use(id) { return this.queue = (this.queue || Promise.resolve()).then(() => this.swap(id)).catch(e => console.warn(e)); }
  async swap(id) {
    if (id === this.id || !CARS[id]) return;
    await this.need(id);
    this.endShow();
    this.leaveCabin(); this.endTour(); this.fx.p.length = 0; this.id = id;
    const car = this.car; car.unload();
    await car.load({ scene: this.models[id].clone() });
    logoBox(id, 0, car.U.uLogoBox.value); this.findWheels(); this.resize();
  }

  /* ---------------- interior ---------------- */
  enterCabin(v) {
    const car = this.car;
    this.lineup(false); this.endTour(); this.fx.p.length = 0; this.showCar(true);
    this.cab = v; this.cmap = null; car.U.uCab.value = 1; car.ctl.enabled = false; car.ctl.autoRotate = false; this.studio.setWord('');
    car.shadow.visible = car.floor.visible = false;
    car.meshes.forEach(o => { if (o.userData.glass) o.visible = false; });
    this.inner = car.meshes.filter(o => !o.userData.glass);
    car.cam.near = .02; this.cabinView(); this.resizeView();
  }
  leaveCabin() {
    const car = this.car; if (!this.cab || !car) return;
    this.cab = null; car.U.uCab.value = 0; car.ctl.enabled = true; this.ret.hidden = true;
    car.meshes.forEach(o => { o.visible = true; }); car.shadow.visible = car.floor.visible = true;
    car.cam.near = .1; car.cam.fov = this.W < this.H ? 40 : 30; car.cam.updateProjectionMatrix(); car.setView(0, true); this.dirty = true;
  }
  resizeView() { const c = this.car.cam; c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld(); }
  /* posicao dentro da cabine, com um leve olhar na direcao do mouse (parado enquanto esfrega) */
  cabinView(dt = 0) {
    const v = this.cab, c = this.car.cam, L = this.look, k = 1 - Math.exp(-dt * 4);
    if (!this.painting) { L.sx += (L.x - L.sx) * k; L.sy += (L.y - L.sy) * k; }
    const wave = this.still || this.painting ? 0 : Math.sin(this.t * .5) * .012;
    c.fov = this.W < this.H ? v.fov * 1.25 : v.fov; c.position.set(...v.cam);
    c.lookAt(v.look[0] + L.sx * .16 + wave, v.look[1] - L.sy * .09, v.look[2]); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.dirty = true;
  }
  /* que ponto da cabine esta sob o dedo. Um raio por toque contra a malha inteira travava o jogo por segundos;
     aqui a GPU desenha uma vez a posicao de cada pixel e a consulta vira uma leitura de tabela */
  cabinMap() {
    const car = this.car, c = car.cam, R = car.R; c.updateMatrixWorld();
    const key = [...c.matrixWorld.elements, ...c.projectionMatrix.elements].map(v => v.toFixed(2)).join();
    if (this.cmap && this.cmap.key === key) return this.cmap;
    const w = 256, h = Math.max(1, Math.round(w * car.H / car.W));
    if (!this.pickRT) {
      this.pickRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      this.pickMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide,
        vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: 'varying vec3 vW; void main(){ gl_FragColor=vec4(vW,1.); }' });
    }
    this.pickRT.setSize(w, h);
    const data = new Float32Array(w * h * 4), prev = R.getRenderTarget(), color = R.getClearColor(new THREE.Color()), alpha = R.getClearAlpha();
    car.root.traverse(o => { if (o.isMesh) { o.userData.mat = o.material; o.material = this.pickMat; if (!this.inner.includes(o)) { o.userData.was = o.visible; o.visible = false; } } });
    R.setRenderTarget(this.pickRT); R.setClearColor(0x000000, 0); R.clear(); R.render(car.root, c);
    R.readRenderTargetPixels(this.pickRT, 0, 0, w, h, data);
    car.root.traverse(o => { if (o.isMesh) { o.material = o.userData.mat; if (o.userData.was !== undefined) { o.visible = o.userData.was; delete o.userData.was; } } });
    R.setRenderTarget(prev); R.setClearColor(color, alpha);
    return this.cmap = { key, w, h, data };
  }
  cabinHit(x, y) {
    const car = this.car, M = this.cabinMap();
    const i = Math.floor(x / car.W * M.w), j = M.h - 1 - Math.floor(y / car.H * M.h);
    if (i < 0 || j < 0 || i >= M.w || j >= M.h) return null;
    const k = (j * M.w + i) * 4; if (M.data[k + 3] < .5) return null;
    const point = new THREE.Vector3(M.data[k], M.data[k + 1], M.data[k + 2]);
    return point.distanceTo(car.cam.position) < 2.6 ? { point } : null;
  }

  /* ---------------- os tres juntos, para escolher ---------------- */
  buildLineup() {
    const car = this.car, g = this.line = new THREE.Group(); g.visible = false; car.scene.add(g);
    const sc = document.createElement('canvas'); sc.width = sc.height = 128; const x = sc.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(.6, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const shadow = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, toneMapped: false });
    const glass = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.55, .68, .78), transparent: true, opacity: .3, roughness: .05, side: THREE.DoubleSide, depthWrite: false });
        const made = new Map();
    const look = (src, id) => {
      const k = src.name.split('#')[0];
      if (zoneOf(src.name) === 'glass') return glass;
      if (made.has(src)) return made.get(src);
      const m = new THREE.MeshPhysicalMaterial({ color: src.color, map: src.map, normalMap: src.normalMap, normalScale: src.normalScale, roughnessMap: src.roughnessMap, metalnessMap: src.metalnessMap, emissive: src.emissive, emissiveMap: src.emissiveMap, roughness: src.roughness, metalness: src.metalness, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.15, side: src.side });
      if (k === 'material') {
        m.map = m.roughnessMap = m.metalnessMap = null; m.color = new THREE.Color(BLUE); m.roughness = .1; m.metalness = .7; m.envMapIntensity = 2.4; m.clearcoat = 1;
        const at = logoBox(id, BAY[id][0], new THREE.Vector4()); at.y += BAY[id][1];
        const U = { uLogo: { value: this.logo }, uLogoBox: { value: at } };
        m.onBeforeCompile = sh => {
          Object.assign(sh.uniforms, U);
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying float vLN;')
            .replace('#include <fog_vertex>', '#include <fog_vertex>\nvLP=(modelMatrix*vec4(transformed,1.)).xyz; vLN=normalize(mat3(modelMatrix)*objectNormal).y;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uLogo; uniform vec4 uLogoBox; varying vec3 vLP; varying float vLN;')
            .replace('#include <map_fragment>', '#include <map_fragment>\nvec2 lu=vec2(.5-(vLP.x-uLogoBox.x)/(2.*uLogoBox.z), .5+(vLP.z-uLogoBox.y)/(2.*uLogoBox.w)); float logo=0.; if(lu.x>0.&&lu.x<1.&&lu.y>0.&&lu.y<1.) logo=texture2D(uLogo,lu).r*smoothstep(.3,.5,vLN); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8),logo);')
            .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-logo;');
        };
        m.customProgramCacheKey = () => 'vxlogo';
      }
      if (k === 'Interior' || k === 'InteriorSeat') { m.clearcoat = 0; m.envMapIntensity = .3; m.roughness = Math.max(m.roughness, .6); m.metalness = 0; }
      if (k === 'LampRed') { m.color = new THREE.Color(.8, .02, .02); m.emissive = new THREE.Color(.9, 0, 0); m.map = null; }
      made.set(src, m); return m;
    };
    /* palco da fileira de tras */
    const deck = new THREE.Mesh(new THREE.BoxGeometry(9.6, DECK - .02, 5.2), new THREE.MeshBasicMaterial({ color: 0x0c2496, toneMapped: false })); deck.position.set(0, (DECK - .02) / 2, 3.3); g.add(deck);
    for (const [y, c] of [[DECK - .03, 0xffffff], [.06, 0x5b95ff]]) { const led = new THREE.Mesh(new THREE.BoxGeometry(9.66, .05, .05), new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); led.position.set(0, y, .69); g.add(led); }
    this.bays = Object.entries(BAY).map(([id, [bx, bz, by]]) => {
      const bay = new THREE.Group();
      let root = new THREE.Group();
      if (id === 'biz') { root = buildBiz(2.5); root.rotation.y = -.75; }
      const s = new THREE.Mesh(new THREE.PlaneGeometry(id === 'biz' ? 1.5 : 2.9, id === 'biz' ? 3 : 5), shadow); s.rotation.x = -Math.PI / 2; s.position.y = .004; s.renderOrder = -1;
      bay.add(root, s); bay.position.set(bx, by, bz); bay.userData.id = id; g.add(bay); return bay;
    });
    /* monta o carro dentro da vaga quando o modelo chega */
    this.fillBay = id => {
      const bay = this.bays.find(x => x.userData.id === id); if (!bay || bay.userData.filled || !this.models[id]) return;
      bay.userData.filled = true;
      const root = this.models[id].clone();
      root.traverse(o => { if (!o.isMesh) return; const glassy = zoneOf(o.material.name) === 'glass'; o.material = look(o.material, id); if (glassy) o.renderOrder = 2; });
      root.updateMatrixWorld(true);
      let b = new THREE.Box3().setFromObject(root); const sz = b.getSize(new THREE.Vector3()); root.scale.multiplyScalar(4.07 / Math.max(sz.x, sz.z)); root.updateMatrixWorld(true);
      b = new THREE.Box3().setFromObject(root); const c = b.getCenter(new THREE.Vector3()); root.position.set(-c.x, -b.min.y, -c.z);
      bay.add(root); this.dirty = true;
    };
    for (const id of Object.keys(this.models)) this.fillBay(id);
    /* vaga ainda vazia: cadeado pintado no piso com a fase que libera */
    this.locks = Object.entries(BAY).map(([id, [bx, bz, by]]) => {
      const lc = document.createElement('canvas'); lc.width = 256; lc.height = 320; const l = lc.getContext('2d');
      l.fillStyle = l.strokeStyle = 'rgba(255,255,255,.75)'; l.lineWidth = 16;
      l.beginPath(); l.arc(128, 92, 38, Math.PI, 0); l.lineTo(166, 130); l.moveTo(90, 130); l.lineTo(90, 92); l.stroke(); l.fillRect(66, 122, 124, 92);
      l.textAlign = 'center'; l.font = 'italic 900 62px "Barlow Condensed", Impact, sans-serif'; l.fillText('FASE ' + BAY_PHASE[id], 128, 290);
      const tx = new THREE.CanvasTexture(lc); tx.colorSpace = THREE.SRGBColorSpace;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false }));
      p.rotation.order = 'YXZ'; p.rotation.set(-Math.PI / 2, Math.PI, 0); p.position.set(bx, by + .008, bz - .4); p.userData.id = id; g.add(p); return p;
    });
    /* moldura luminosa no piso da vaga escolhida */
    const fc = document.createElement('canvas'); fc.width = 256; fc.height = 448; const f = fc.getContext('2d');
    f.strokeStyle = '#7dff9b'; f.shadowColor = '#7dff9b'; f.shadowBlur = 18; f.lineWidth = 9; f.strokeRect(22, 22, 212, 404);
    const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
    this.mark = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 4.75), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false, toneMapped: false }));
    this.mark.rotation.x = -Math.PI / 2; g.add(this.mark);
    /* Biz solta para a vista de perto */
    this.biz = buildBiz(2.6); this.biz.visible = false; car.scene.add(this.biz);
  }
  /* mostra a fileira (on) ou volta para o carro unico */
  lineup(on, id, have, fresh) {
    const car = this.car; if (!car) return;
    if (have) {
      for (const h of have) this.need(h).catch(() => { });
      for (const b of this.bays) { const id2 = b.userData.id; b.visible = have.includes(id2); b.position.y = BAY[id2][2] + (id2 === fresh ? 2.6 : 0); }
      for (const l of this.locks) l.visible = !have.includes(l.userData.id);
      this.mark.visible = have.includes(id); this.dirty = true;
    }
    if (on) this.leaveCabin();
    if (on) this.endShow();
    const was = this.pick; this.pick = on; if (on) this.chosen = id; this.line.visible = on; this.studio.bays(on);
    if (on) {
      this.endTour(); this.fx.p.length = 0; this.showCar(false); this.studio.setWord(''); { const [mx, mz, my] = BAY[id] || BAY.corvette; this.mark.position.set(mx, my + .006, mz); }
      car.ctl.autoRotate = false; car.ctl.enableZoom = car.ctl.enableRotate = false; car.ctl.minPolarAngle = 1;
      if (!was) this.lineView();
    } else if (was) {
      const d = car.dist(); car.ctl.enableZoom = car.ctl.enableRotate = true; car.ctl.minPolarAngle = 1.16; car.ctl.minDistance = d * .3; car.ctl.maxDistance = d * 1.15; car.ctl.target.copy(car.target);
    }
    this.dirty = true;
  }
  /* camera que enquadra os tres: em tela em pe eles aparecem empilhados, vistos mais de lado e de cima */
  lineView() {
    const car = this.car, a = car.cam.aspect, t = Math.tan(car.cam.fov * Math.PI / 360), tall = a < 1;
    const az = tall ? -2.5 : -2.98, pol = tall ? 1.16 : 1.36;
    const wide = tall ? 8.5 : 11.5, d = Math.max(tall ? 12 : a > 1.9 ? 16 : 13, wide / 2 / (t * a) + (tall ? 1.5 : 1));
    car.ctl.minDistance = d * .8; car.ctl.maxDistance = d * 1.1; car.ctl.target.set(0, 1, .4); this.base = { az, pol, d }; car.setSph(az, pol, d);
    this.frame();
  }
  /* balanco lento de um lado para o outro, somado ao olhar do mouse */
  sway(dt) {
    const fade = 1 - Math.exp(-dt * 8);
    /* carro recem-ganho entra rodando na vaga */
    for (const b of this.bays) { const y = BAY[b.userData.id][2], d = b.position.y - y; if (d) b.position.y = Math.abs(d) < .01 ? y : y + d * Math.exp(-dt * 2); }
    const L = this.look, B = this.base, k = 1 - Math.exp(-dt * 4);
    L.sx += (L.x - L.sx) * k; L.sy += (L.y - L.sy) * k;
    const wave = this.still ? 0 : Math.sin(this.t * .5) * .09;
    this.car.setSph(B.az + wave - L.sx * .16, B.pol - L.sy * .06, B.d); this.dirty = true;
  }
  /* qual carro esta sob o ponto da tela */
  carAt(cx, cy) {
    if (!this.pick) return null;
    const car = this.car, r = this.cvGL.getBoundingClientRect(), p = new THREE.Vector2((cx - r.left) / car.W * 2 - 1, -((cy - r.top) / car.H) * 2 + 1);
    car.cam.updateMatrixWorld(); car.ray.setFromCamera(p, car.cam);
    let o = car.ray.intersectObjects([...this.bays.filter(b => b.visible), ...this.locks.filter(l => l.visible)], true)[0]?.object;
    while (o && !o.userData.id) o = o.parent;
    return o ? o.userData.id : null;
  }

  /* carro da colecao de frente para a camera, com o simbolo no teto e o onix atras; o jogador gira 360 */
  showcase(paint, id) {
    const car = this.car; if (!car || !car.ready) return;
    this.show({ paint, view: 'front' }); this.showing = id || this.id;
    if (id === 'biz') { this.showCar(false); this.biz.visible = true; }
    Object.assign(car.ctl, { minPolarAngle: 1.22, maxPolarAngle: 1.63, autoRotate: false, enableRotate: true, enableZoom: true });
    car.ctl.target.set(0, id === 'biz' ? 1.05 : 1.3, 0); this.aim();
  }
  aim() {
    /* lente mais aberta e de perto, para caber o simbolo do teto como na foto */
    const car = this.car, moto = this.showing === 'biz', d = (moto ? 4.4 : 6.4) * Math.max(1, 1.5 / car.cam.aspect);
    car.cam.fov = 42;
    car.ctl.minDistance = d * .65; car.ctl.maxDistance = d * 1.2; car.setSph(moto ? -2.25 : Math.PI, moto ? 1.53 : 1.6, d); this.frame(); this.dirty = true;
  }
  endShow() {
    if (!this.showing) return;
    if (this.showing === 'biz') { this.biz.visible = false; this.showCar(true); }
    this.showing = false; this.car.cam.fov = this.W < this.H ? 40 : 30; this.car.cam.updateProjectionMatrix(); this.car.ctl.target.copy(this.car.target); Object.assign(this.car.ctl, { minPolarAngle: 1.16, maxPolarAngle: 1.54 });
  }

  /* centraliza o carro na area livre da tela atual */
  frame() {
    const car = this.car; if (!car) return;
    if (this.cab) { this.resizeView(); this.dirty = true; return; }
    const r = (this.region && this.region()) || { top: this.H * .2, bot: this.H * .75 };
    const dx = (r.dx || 0), dy = (r.top + r.bot) / 2 - this.H / 2;
    car.cam.setViewOffset(this.W, this.H, -dx, -dy, this.W, this.H);
    car.cam.updateProjectionMatrix(); this.dirty = true;
  }
  /* estado do carro em exibicao */
  show({ dirt = CLEAN, paint = null, view = 'hero', word = '', color, spin = false, fly = false } = {}) {
    const car = this.car; if (!car || !car.ready) return;
    this.endShow(); this.leaveCabin(); this.lineup(false); this.endTour(); this.fx.p.length = 0; this.showCar(true); car.U.uFoamGate.value = 0;
    this.soil(dirt); car.setPaint(paint);
    car.setView(Math.max(0, Object.keys(VIEWS).indexOf(view)), !fly);
    car.ctl.autoRotate = spin; car.ctl.autoRotateSpeed = .55;
    this.studio.setWord(word, color); this.frame();
  }
  /* so o estudio (fases de interior usam fotos) */
  empty(word = '', color) { if (!this.car || !this.car.ready) return; this.endShow(); this.leaveCabin(); this.lineup(false); this.endTour(); this.fx.p.length = 0; this.showCar(false); this.car.ctl.autoRotate = false; this.studio.setWord(word, color); this.frame(); }
  showCar(v) { const c = this.car; this.hidden = !v; c.root.visible = v; c.shadow.visible = v; c.floor.visible = v; this.dirty = true; }
  word(text, color) { if (!this.car) return; this.studio.setWord(text, color); this.dirty = true; }
  clean() {
    if (!this.car) return;
    /* carro vitrificado continua com o coating depois de pronto */
    const U = this.car.U, keep = CLEAN.map(v => v.slice());
    if (U.uSwirlK.value) keep[3][1] = 1;
    if (U.uDusty.value) keep[3][2] = 1;
    this.car.clearMasks(keep); this.dirty = true;
  }

  /* suja o carro. Com dirt.onlyWheels a lataria fica limpa e a sujeira sobra so nas rodas e pneus */
  soil(dirt) {
    const car = this.car; car.clearMasks(dirt); car.U.uSwirlK.value = dirt.swirls ? 1 : 0; car.U.uDusty.value = dirt.dusty ? 1 : 0;

    if (dirt.ironWheels) { /* ferro so nas rodas: tira da lataria */
      car.skip = this.wheels.map((w, i) => ({ x: w.x, y: w.y, z: w.z, r: this.tireR[i] }));
      car.stamp([{ t: 0, d: [0, 0, 0, -9] }], { box: car.box.clone().expandByScalar(.3) }, 1); car.skip = null;
    }
    if (!dirt.onlyWheels) return;
    car.skip = this.wheels.map((w, i) => ({ x: w.x, y: w.y, z: w.z, r: this.tireR[i] }));
    car.stamp([0, 1, 2].map(t => ({ t, d: [-9, -9, -9, -9] })), { box: car.box.clone().expandByScalar(.3) }, 1);
    car.skip = null;
  }

  /* miniatura do carro para os cartoes da garagem */
  thumb(dirt, paint) {
    this.endShow(); this.leaveCabin(); this.lineup(false); this.showCar(true);
    const car = this.car, s = car.sph(), wv = this.studio.word.visible;
    this.soil(dirt); car.setPaint(paint); car.cam.clearViewOffset(); car.setSph(-2.7, 1.43, car.dist());
    this.studio.update(car.cam, car.ctl.target); this.studio.word.visible = false; car.render(null);
    const b = car.screenBox(), k = this.cvGL.width / this.W;
    const w = b.w * 1.04, h = w * .64, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const c = document.createElement('canvas'); c.width = 260; c.height = 166;
    c.getContext('2d').drawImage(this.cvGL, (cx - w / 2) * k, (cy - h / 2) * k, w * k, h * k, 0, 0, 260, 166);
    car.setSph(s.az, s.pol, s.r); this.studio.word.visible = wv; this.frame();
    return c.toDataURL('image/jpeg', .85);
  }

  /* centro de cada roda, na ordem do passeio: dianteira e traseira de um lado, traseira e dianteira do outro */
  findWheels() {
    const b = [0, 1, 2, 3].map(() => new THREE.Box3()), v = new THREE.Vector3();
    for (const o of this.car.meshes) {
      if (!/Tyre|Tire/i.test(o.userData.mat)) continue;
      const P = o.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); b[v.x < 0 ? (v.z < 0 ? 0 : 1) : (v.z > 0 ? 2 : 3)].expandByPoint(v); }
    }
    this.wheels = b.map((x, i) => { const c = x.getCenter(new THREE.Vector3()); c.x = i < 2 ? x.min.x : x.max.x; return c; });
    this.tireR = b.map(x => (x.max.y - x.min.y) / 2 + .015);
    this.wheels.forEach((w, i) => this.car.U.uWh.value[i].set(w.x, w.y, w.z, this.tireR[i])); /* espuma do Delet so dentro das rodas */
  }
  /* as pecas do carro. Cada uma tem a sua caixa; as da pintura dividem o carro sem sobrar nem repetir */
  parts(list) {
    const b = this.car.box, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), far = 3;
    const [fw, , , rw] = [this.wheels[0].z, 0, 0, this.wheels[1].z];
    /* axis/dir: para onde o preenchimento anda (de cima para baixo nas laterais, da frente para tras em cima) */
    const P = (label, x0, x1, y0, y1, z0, z1, az, pol, axis = 'y', dir = -1) => ({ label, box: new THREE.Box3(V(x0, y0, z0), V(x1, y1, z1)), az, pol, axis, dir });
    const SX = .55, ZF = -1.62, ZA = -.7, ZB = .85, ZR = 1.62, L = -PI / 2, R = PI / 2;
    const all = {
      teto: P('Capota e vidros', -SX, SX, -far, far, ZA, ZB, PI, .72, 'z', 1),
      capo: P('Capô', -SX, SX, -far, far, ZF, ZA, PI, .92, 'z', 1),
      pcf: P('Para-choque dianteiro', -far, far, -far, far, -far, ZF, PI, 1.3),
      plfe: P('Para-lama dianteiro esquerdo', -far, -SX, -far, far, ZF, ZA, L - .25, 1.3),
      pe: P('Porta esquerda', -far, -SX, -far, far, ZA, ZB, L, 1.3),
      plte: P('Para-lama traseiro esquerdo', -far, -SX, -far, far, ZB, ZR, L + .25, 1.3),
      tampa: P('Tampa do motor', -SX, SX, -far, far, ZB, ZR, 0, .92, 'z', 1),
      pct: P('Para-choque traseiro', -far, far, -far, far, ZR, far, 0, 1.3),
      pltd: P('Para-lama traseiro direito', SX, far, -far, far, ZB, ZR, R - .25, 1.3),
      pd: P('Porta direita', SX, far, -far, far, ZA, ZB, R, 1.3),
      plfd: P('Para-lama dianteiro direito', SX, far, -far, far, ZF, ZA, R + .25, 1.3),
      /* vidros */
      parabrisa: P('Para-brisa', -.72, .72, .7, far, -1.0, .25, PI, .95, 'x', 1),
      vidroE: P('Vidros do lado esquerdo', -far, -.45, .7, far, -.6, 1.0, L, 1.2, 'z', 1),
      vidroT: P('Vidro traseiro', -.6, .6, .7, far, .8, 1.75, 0, .95, 'x', 1),
      vidroD: P('Vidros do lado direito', .45, far, .7, far, -.6, 1.0, R, 1.2, 'z', -1),
      /* plasticos externos: so a parte baixa */
      grade: P('Grade e para-choque dianteiro', -far, far, -far, .47, -far, ZF + .1, PI, 1.35, 'x', 1),
      saiaE: P('Saia lateral esquerda', -far, -.6, -far, .34, fw + .42, rw - .42, L, 1.42, 'z', 1),
      difusor: P('Difusor e para-choque traseiro', -far, far, -far, .55, ZR - .1, far, 0, 1.35, 'x', 1),
      saiaD: P('Saia lateral direita', .6, far, -far, .34, fw + .42, rw - .42, R, 1.42, 'z', -1)
    };
    return list.map(k => all[k]);
  }
  wheelStops() {
    const PI = Math.PI, n = ['Pneu dianteiro esquerdo', 'Pneu traseiro esquerdo', 'Pneu traseiro direito', 'Pneu dianteiro direito'], az = [-PI / 2 - .34, -PI / 2 + .34, PI / 2 - .34, PI / 2 + .34];
    return this.wheels.map((p, i) => ({ label: n[i], wheel: p, az: az[i], pol: 1.45 }));
  }
  stops(target) {
    const wash = ['teto', 'capo', 'pcf', 'plfe', 'pe', 'plte', 'tampa', 'pct', 'pltd', 'pd', 'plfd'];
    if (target === 'wheels' || target === 'wheelall') return this.wheelStops();
    if (target === 'rims') return this.wheelStops().map(s => ({ ...s, label: s.label.replace('Pneu', 'Roda') }));
    if (target === 'glass') return this.parts(['parabrisa', 'vidroE', 'vidroT', 'vidroD']);
    if (target === 'plastic') return this.parts(['grade', 'saiaE', 'difusor', 'saiaD']);
    const paint = this.parts(wash); /* pintura inclui o teto */
    if (target === 'tar') return this.parts(['plfe', 'pe', 'plte', 'pct', 'pltd', 'pd', 'plfd']); /* piche: laterais e traseira, longe de farol e policarbonato */
    if (target === 'paint') return paint;
    if (target === 'paint+wheels') return [...paint, ...this.stops('rims')];
    /* lavagem do carro todo inclui as rodas e os pneus: sem isso a espuma ficava neles depois do enxague */
    return [...this.parts(wash), ...this.wheelStops()];
  }
  /* passeia com a camera pelo carro aplicando o produto peca por peca. Resolve quando termina. */
  sweep(simId, pid, phase) {
    if (!this.car || !this.car.ready) return Promise.resolve();
    const { p, target, jet } = this.prepare(simId, pid, phase);
    return new Promise(res => {
      const car = this.car, s = car.sph();
      const home = { az: s.az, pol: s.pol, r: s.r, tg: car.ctl.target.clone() };
      car.ctl.enabled = false; car.ctl.autoRotate = false;
      this.job = { p, target, stops: this.stops(target), i: 0, t: 0, fxAcc: 0, res, home, fast: jet || p.fx === 'wipe', cur: { ...home, tg: home.tg.clone() } };
      this.leg(this.job);
    });
  }
  /* qual efeito usar e onde ele vai; tambem limpa o que estiver em andamento */
  prepare(simId, pid, phase, where) {
    const own = simId && window.VX.byId[simId], like = !own && window.VX.byId[VISUAL[pid]];
    let p = own || like || { act: [], fx: 'spray', tool: 'spray' };
    const jet = simId === 'jet', wipe = this.final && p.fx === 'wipe';
    if (wipe) p = Object.assign({}, p, { act: WIPE_ALL });
    else if (this.car.U.uSwirlK.value && CORRECT[pid]) p = Object.assign({}, p, { act: CORRECT[pid] });
    /* o enxague repete o caminho do produto que acabou de ser aplicado */
    const target = where || ((pid === 'toalha-maxx' || pid === 't-soprador') && phase === 4 ? 'glass' : wipe ? 'wash' : jet ? (/^(wheels|rims|wheelall)$/.test(this.lastTarget) ? 'wheelall' : this.lastTarget || 'wash') : pid === 'izer' ? 'rims' : TARGET[pid] || 'paint');
    this.lastTarget = target;
    /* pintura e rodas sao passos separados: a passada na lataria nao pode pintar a roda antes da hora */
    this.car.skip = /^(paint|tar)/.test(target) ? this.wheels.map((w, i) => ({ x: w.x, y: w.y, z: w.z, r: this.tireR[i] })) : null;
    this.endTour();
    if (!jet) this.car.U.uFoamGate.value = p.fx !== 'dirtfoam' ? 0 : target === 'rims' ? 2 : 1;
    return { p, target, jet };
  }

  /* ---------------- aplicacao manual ---------------- */
  inWheel(p) { return this.wheels.some((w, i) => Math.hypot(p.y - w.y, p.z - w.z) < this.tireR[i] * 1.1 && Math.abs(p.x - w.x) < .3); }
  /* este ponto (e o material dele) faz parte do alvo? */
  fits(target, p, z) {
    const h = this.car.size.y;
    switch (target) {
      case 'wash': return true;
      case 'paint': return z === 'paint';
      case 'tar': return z === 'paint' && p.y < h * .5;
      case 'paint+wheels': return z === 'paint' || (z !== 'rubber' && this.inWheel(p));
      case 'wheels': return z === 'rubber' && this.inWheel(p);
      case 'wheelall': return z !== 'paint' && z !== 'glass' && this.inWheel(p);
      case 'rims': return z !== 'paint' && z !== 'rubber' && z !== 'glass' && this.inWheel(p);
      case 'glass': return z === 'glass' && p.y > h * .62;
      case 'plastic': return z === 'rubber' && !this.inWheel(p) && p.y < h * .5;
      default: return true;
    }
  }
  /* o jogador passa o dedo no carro. Resolve 'done' (100%) ou 'auto' (pediu para concluir sozinho) */
  manual(simId, pid, phase, name, hud, where) {
    if (!this.car || !this.car.ready) return Promise.resolve('auto');
    const { p, target } = this.prepare(simId, pid, phase, where);
    const car = this.car, S = car.samples, stops = this.stops(target);
    const pts = [];
    for (let i = 0; i < S.N; i++) {
      const v = new THREE.Vector3(S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]);
      const z = S.zone.glass[i] ? 'glass' : S.zone.rub[i] > .5 ? 'rubber' : S.zone.paint[i] > .5 ? 'paint' : 'metal';
      if (!this.fits(target, v, z)) continue;
      /* a que peca pertence (para dizer o que falta) */
      const at = stops.findIndex(st => st.wheel ? Math.hypot(v.y - st.wheel.y, v.z - st.wheel.z) < .38 && Math.abs(v.x - st.wheel.x) < .28 : st.box.containsPoint(v));
      pts.push({ v, at, on: false });
    }
    if (!pts.length) return Promise.resolve('auto');
    let R = { tar: .2, wash: .26, paint: .24, 'paint+wheels': .22, wheels: .15, wheelall: .15, rims: .14, glass: .2, plastic: .15 }[target];
    const jetM = simId === 'jet'; if (jetM) R = .22;
    const WHERE = { tar: 'só nos pontos de piche, longe dos faróis', wash: 'no carro todo', paint: 'só na pintura', 'paint+wheels': 'na pintura e nas rodas', wheels: 'só nos pneus', wheelall: 'nas rodas e nos pneus', rims: 'só nas rodas', glass: 'só nos vidros', plastic: 'só nos plásticos de baixo' }[target];
    const HERE = { paint: 'na pintura', rubber: 'na borracha ou no plástico', metal: 'no metal', glass: 'no vidro', other: 'na capota ou no interior' };
    car.ctl.autoRotate = false; let nz = 1;
    /* quanto precisa cobrir para valer 100% (ha pontos que o dedo nao alcanca) */
    const NEED = jetM ? .94 : { tar: .8, wash: .9, paint: .9, 'paint+wheels': .86, wheels: .85, wheelall: .85, rims: .85, glass: .88, plastic: .82 }[target];
    return new Promise(res => {
      const cv = this.cvGL, ray = car.ray, v2 = new THREE.Vector2();
      const M = this.man = { p, target, pts, R, n: 0, pointer: null, down: null, last: null, fxAcc: 0, queue: [] };
      const locate = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      const cast = pt => { v2.set(pt.x / car.W * 2 - 1, -(pt.y / car.H) * 2 + 1); car.cam.updateMatrixWorld(); ray.setFromCamera(v2, car.cam); return ray.intersectObjects(car.meshes, false)[0]; };
      /* comecou em cima do carro: pinta. Comecou fora: gira a camera normalmente */
      const pd = e => {
        if (M.down != null) { up(); return; } /* segundo dedo: deixa a camera livre */
        const pt = locate(e); if (!cast(pt)) return;
        M.down = e.pointerId; M.pointer = pt; M.queue.push(pt); car.ctl.enabled = false;
      };
      /* guarda o caminho do dedo (inclusive entre um quadro e outro), preenchendo os saltos */
      const pm = e => {
        if (M.down !== e.pointerId) return;
        const to = locate(e), a = M.pointer || to, n = Math.min(12, Math.ceil(Math.hypot(to.x - a.x, to.y - a.y) / 34));
        for (let i = 1; i <= n; i++) M.queue.push({ x: a.x + (to.x - a.x) * i / n, y: a.y + (to.y - a.y) * i / n });
        if (M.queue.length > 48) M.queue.splice(0, M.queue.length - 48);
        M.pointer = to;
      };
      const up = () => { M.down = null; M.pointer = null; car.ctl.enabled = true; };
      cv.addEventListener('pointerdown', pd, { capture: true }); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      M.stop = () => { cv.removeEventListener('pointerdown', pd, { capture: true }); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); car.ctl.enabled = true; this.ret.hidden = true; this.ret.classList.remove('bad'); };
      const missing = () => {
        let best = null, frac = .15;
        stops.forEach((st, i) => { let t = 0, m = 0; for (const q of pts) if (q.at === i) { t++; if (!q.on) m++; } if (t > 5 && m / t > frac) { frac = m / t; best = st.label; } });
        return best ? 'Falta: ' + best : 'Continue passando ' + WHERE + '.';
      };
      const complete = () => {
        M.stop(); this.man = null;
        /* acerta so as sobras pequenas (o jato nao: ele so limpa por onde passou) */
        if (!jetM) for (const st of stops) {
          const shape = st.wheel ? { c: st.wheel, r1: /^(wheels|wheelall|wash)$/.test(target) ? Math.max(.37, ...this.tireR) : .3, cyl: true } : { box: st.box };
          car.stamp(p.act, shape, st.wheel ? 1.5 : 1);
          if (p.fx === 'dirtfoam') car.stamp([{ t: 1, d: [0, 0, 1.2, 0] }], shape, 1);
        }
        if (jetM) car.stamp([{ t: 1, d: [0, 0, -9, -9] }], { box: car.box.clone().expandByScalar(.3) }, 1);
        this.dirty = true; setTimeout(() => res('done'), 400);
      };
      /* chamado a cada quadro enquanto o dedo esta no carro */
      M.step = dt => {
        if (!M.queue.length && !M.pointer) { this.ret.hidden = true; M.last = null; return; }
        for (let i = Math.min(3, M.queue.length) || 1; i > 0 && this.man === M; i--) paintAt(M.queue.shift() || M.pointer, dt);
      };
      const paintAt = (pt, dt) => {
        if (!pt) return;
        const hit = cast(pt);
        if (!hit) { this.ret.hidden = true; return; }
        const at = hit.point, zone = hit.object.userData.zone || 'other', tol = Math.min(R * .4, .08);
        const good = this.fits(target, at, zone) || pts.some(q => q.v.distanceTo(at) < tol);
        const d = Math.max(10, Math.round(Math.abs(car.project(at.clone().setY(at.y + R * .45)).y - car.project(at).y) * 2));
        this.ret.hidden = false; this.ret.classList.toggle('bad', !good);
        this.ret.style.left = pt.x + 'px'; this.ret.style.top = pt.y + 'px';
        this.ret.style.width = this.ret.style.height = d + 'px'; this.ret.style.margin = (-d / 2) + 'px 0 0 ' + (-d / 2) + 'px';
        if (!good) { hud.wrong(name + ' vai ' + WHERE + '. Aqui você está ' + (HERE[zone] || 'fora da área') + '.'); M.last = null; return; }
        hud.ok();
        M.fxAcc += dt * (FXR[p.fx] || 40) * .8;
        const k = Math.floor(M.fxAcc); if (k > 0) { M.fxAcc -= k; this.fx.spawn(p.fx, pt.x + 36, pt.y - 58, pt.x, pt.y, k); }
        if (M.last && M.last.distanceTo(at) < R * .15) return;
        M.last = at.clone();
        const shape = { c: at, r0: -1, r1: R * .45, soft: R * .2 };
        car.stamp(p.act, shape, jetM ? 1.2 : 1.4);
        if (p.fx === 'dirtfoam') car.stamp([{ t: 1, d: [0, 0, 1.2, 0] }], shape, 1.4);
        for (const q of pts) if (!q.on && q.v.distanceTo(at) < R * .45) { q.on = true; M.n++; }
        const pct = Math.min(100, Math.round(M.n / pts.length / NEED * 100));
        hud.set(pct, pct < 100 ? missing() : 'Pronto!');
        this.dirty = true;
        if (pct >= 100) complete();
      };
      hud.set(0, 'Passe o dedo ou o mouse ' + WHERE + '.');
      hud.onSkip = () => { this.endManual(); res('auto'); };
      hud.onView = k => {
        if (k === 'nzm' || k === 'nzp') { nz = Math.min(2.4, Math.max(.45, nz * (k === 'nzp' ? 1.35 : .74))); R = .22 * nz; const lab = nz < .75 ? 'fino (concentrado)' : nz > 1.5 ? 'largo (leque)' : 'médio'; hud.hint('Bico ' + lab + '. Passe por todo o carro.'); M.R = R; return; }
        const s = car.sph(), d = car.dist();
        if (k === 'left' || k === 'right') car.flyTo(s.az + (k === 'left' ? -1 : 1) * Math.PI / 3, s.pol, s.r, .35);
        else car.setSph(s.az, s.pol, Math.min(d * 1.15, Math.max(d * .3, s.r * (k === 'in' ? .8 : 1.25))));
        this.dirty = true;
      };
    });
  }
  endManual() { if (!this.man) return; this.man.stop(); this.man = null; this.dirty = true; }

  /* prepara o voo ate a peca atual (ou a volta para a vista inicial) */
  leg(J) {
    const st = J.stops[J.i], from = { ...J.cur, tg: J.cur.tg.clone() }, portrait = this.car.cam.aspect < 1;
    let to = J.home;
    if (st) {
      const wheel = st.wheel, tg = wheel ? wheel.clone() : st.box.clone().intersect(this.car.box).getCenter(new THREE.Vector3());
      to = { az: st.az, pol: st.pol, tg, r: this.car.dist() * (wheel ? (portrait ? .42 : .3) : (portrait ? .62 : .46)) };
      st.tg = tg;
    }
    const da = wrap(to.az - from.az);
    Object.assign(J, { st, from, to, da, mode: 'fly', t: 0, dur: (J.fast ? .24 : .34) + Math.abs(da) * .1, done: null, cand: st && !st.wheel ? this.candidates(J.target, st) : null });
    this.tag.hidden = !st; this.ret.hidden = true;
    if (st) {
      this.tag.querySelector('b').textContent = st.label;
      this.tag.querySelector('small').textContent = (J.i + 1) + ' de ' + J.stops.length;
      const r = (this.region && this.region()) || { top: this.H * .2 };
      this.tag.style.top = Math.round(r.top + 6) + 'px'; this.tag.style.marginLeft = Math.round(r.dx || 0) + 'px';
    }
  }
  /* pontos reais da superficie (pintura, borracha) dentro da peca: onde a espuma e a agua podem aparecer */
  candidates(target, st) {
    const S = this.car.samples, box = st.box.clone().expandByScalar(.05), out = [], v = new THREE.Vector3();
    for (let i = 0; i < S.N; i++) {
      v.set(S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]); if (!box.containsPoint(v)) continue;
      const z = S.zone.glass[i] ? 'glass' : S.zone.rub[i] > .5 ? 'rubber' : S.zone.paint[i] > .5 ? 'paint' : 'metal';
      if (z === 'glass' ? target !== 'glass' : z === 'metal' ? !this.inWheel(v) : !this.fits(target, v, z)) continue;
      out.push(v.clone());
    }
    return out;
  }
  tour(J, dt) {
    const car = this.car; J.t += dt; this.dirty = true;
    if (J.mode === 'fly') {
      const k = ease(Math.min(1, J.t / J.dur)), A = J.from, B = J.to, c = J.cur;
      c.az = A.az + J.da * k; c.pol = A.pol + (B.pol - A.pol) * k; c.r = A.r + (B.r - A.r) * k; c.tg.lerpVectors(A.tg, B.tg, k);
      this.place(c);
      if (J.t >= J.dur) {
        if (!J.st) { const res = J.res; if (J.p.fx === 'jet') car.stamp([{ t: 1, d: [0, 0, -9, -9] }], { box: car.box.clone().expandByScalar(.3) }, 1); this.endTour(); res(); return; }
        J.mode = 'fill'; J.t = 0; this.ret.hidden = false;
      }
      return;
    }
    this.place(J.cur);
    const st = J.st, k = Math.min(1, J.t / (J.fast ? .34 : st.wheel ? .9 : .7)), point = st.tg.clone();
    if (st.wheel) {
      const shape = { c: st.wheel, r1: /^(wheels|wheelall|wash)$/.test(J.target) ? Math.max(.37, ...this.tireR) : .3, cyl: true }, q = dt * RATE * .8;
      car.stamp(J.p.act, shape, q);
      /* limpador de pneu: a espuma aparece na borracha ate o enxague */
      if (J.p.fx === 'dirtfoam') car.stamp([{ t: 1, d: [0, 0, 1.2, 0] }], shape, q);
      const a = J.t * 9; point.y += Math.sin(a) * .22; point.z += Math.cos(a) * .22;
    } else {
      /* preenche a peca aos poucos: so a fatia nova recebe o produto */
      const ax = st.axis, lim = car.box.clone().expandByScalar(.1).intersect(st.box);
      const a = st.dir > 0 ? lim.min[ax] : lim.max[ax], z = st.dir > 0 ? lim.max[ax] : lim.min[ax], now = a + (z - a) * k;
      const before = J.done == null ? a - st.dir * .1 : J.done, edge = k >= 1 ? z + st.dir * .1 : now;
      const slab = st.box.clone(); slab.min[ax] = Math.max(st.box.min[ax], Math.min(before, edge)); slab.max[ax] = Math.min(st.box.max[ax], Math.max(before, edge));
      if (k >= 1) { if (st.dir > 0) slab.max[ax] = st.box.max[ax]; else slab.min[ax] = st.box.min[ax]; }
      if (J.done == null) { if (st.dir > 0) slab.min[ax] = st.box.min[ax]; else slab.max[ax] = st.box.max[ax]; }
      if (J.filled !== st || Math.abs(edge - before) > .001) car.stamp(J.p.act, { box: slab }, AMOUNT);
      J.done = edge; J.filled = st;
      point[ax] = now;
      if (ax === 'y') point.z += Math.sin(J.t * 14) * (lim.max.z - lim.min.z) * .3;
      else if (ax === 'z') point.x += Math.sin(J.t * 14) * .18;
      /* ponto na face visivel da peca */
      if (Math.abs(Math.sin(st.az)) > .8) point.x = Math.sign(Math.sin(st.az)) * car.box.max.x * .92;
    }
    car.cam.updateMatrixWorld();
    const q = car.project(point);
    const d = st.wheel ? Math.round(Math.abs(car.project(st.wheel.clone().setY(st.wheel.y + .3)).y - car.project(st.wheel).y) * 2) : 52;
    const at = st.wheel ? car.project(st.wheel) : q;
    this.ret.style.left = at.x + 'px'; this.ret.style.top = at.y + 'px';
    this.ret.style.width = this.ret.style.height = d + 'px'; this.ret.style.margin = (-d / 2) + 'px 0 0 ' + (-d / 2) + 'px';
    J.fxAcc += dt * 1.4 * (FXR[J.p.fx] || 40);
    const n = Math.floor(J.fxAcc);
    if (n > 0) {
      J.fxAcc -= n; let aim = q;
      if (J.cand) { /* so em ponto da superficie que a camera enxerga */
        aim = null; const ctr = car.box.getCenter(new THREE.Vector3()), cp = car.cam.position.clone().sub(ctr);
        for (let t = 0; t < 24 && !aim; t++) { const c = J.cand[(Math.random() * J.cand.length) | 0]; if (c && c.clone().sub(ctr).dot(cp) > 0 && Math.abs(c[st.axis] - point[st.axis]) < .35) aim = car.project(c); }
      }
      if (aim) this.fx.spawn(J.p.fx, aim.x + 36, aim.y - 58, aim.x, aim.y, n);
    }
    if (k >= 1) { J.i++; J.filled = null; this.leg(J); }
  }
  place(c) { const car = this.car, t = car.cam.position; t.set(c.tg.x + c.r * Math.sin(c.pol) * Math.sin(c.az), c.tg.y + c.r * Math.cos(c.pol), c.tg.z + c.r * Math.sin(c.pol) * Math.cos(c.az)); car.cam.lookAt(c.tg); }
  endTour() {
    this.endManual();
    this.tag.hidden = true; this.ret.hidden = true;
    const J = this.job; if (!J) return;
    this.job = null; this.car.ctl.enabled = true; this.car.setSph(J.home.az, J.home.pol, J.home.r); this.dirty = true;
  }
  /* mede o tempo entre quadros desenhados em sequencia (movimento continuo); se ficar pesado, baixa a qualidade */
  watch(now) {
    const dt = now - this.lastRender; this.lastRender = now;
    if (dt <= 0 || dt > 250 || this.tier === 0 || document.hidden) return;
    const f = this.fps; f.push(dt); if (f.length > 45) f.shift();
    if (f.length < 45 || now - this.tierAt < 4000) return;
    const med = f.slice().sort((a, b) => a - b)[22];
    if (med > 34) this.setTier(this.tier - 1, now);
  }
  setTier(t, now = performance.now()) {
    t = Math.max(0, Math.min(2, t)); this.tierAt = now; this.fps.length = 0;
    if (t === this.tier) return; this.tier = t;
    try { localStorage.setItem(QKEY, String(t)); } catch (e) { }
    console.info('qualidade ->', t); this.resize(); this.dirty = true;
  }
  celebrate() { if (!this.car) return; this.car.ctl.autoRotate = true; this.car.ctl.autoRotateSpeed = 1.1; this.dirty = true; }
  loop(now) {
    const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; this.t += dt;
    if (document.body.classList.contains('g3d') && this.car && this.car.ready) {
      if (this.cab) this.cabinView(dt); else if (this.job) this.tour(this.job, dt); else if (this.car.update(dt)) this.dirty = true;
      if (this.pick) this.sway(dt);
      if (this.man) this.man.step(dt);
      if (this.dirty) { this.dirty = false; this.studio.update(this.car.cam, this.car.ctl.target); this.car.render(null); this.watch(now); } else this.lastRender = 0;
      this.fx.update(dt); if (this.fx.p.length || this.job) this.fx.draw(this.t, false); else if (this.fxWas) this.fx.draw(this.t, false);
      this.fxWas = this.fx.p.length > 0;
    }
    requestAnimationFrame(n => this.loop(n));
  }
}
