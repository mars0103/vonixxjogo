/* Garagem Vonixx 3D: Fusca em tempo real (three.js r160 local) + mascaras de sujeira/espuma/protecao em espaco do objeto.
   Mascaras: 5 texturas RGBA8 que guardam uma grade 3D (NX x NY x NZ) em fatias lado a lado (atlas 2D).
   Pintar = passe de tela cheia sobre o atlas: cada texel e um voxel com posicao no mundo; o pincel e uma esfera
   (ou uma "frente" esferica que se expande), entao o efeito gruda no carro em qualquer angulo de camera. */
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/addons/libs/meshopt_decoder.module.js';
import { OrbitControls } from '../vendor/addons/controls/OrbitControls.js';

const INIT = [[1, 1, 1, 1], [1, 1, 0, 0], [0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 0]];
const NX = 48, NY = 44, NZ = 128, COLS = 8, ROWS = Math.ceil(NY / COLS);
const AW = COLS * NZ, AH = ROWS * NX;
const CAR_LEN = 4.07;

/* ---------------- shader do carro (injetado no MeshPhysicalMaterial) ---------------- */
const VX_HEAD = /* glsl */`
uniform sampler2D uM0,uM1,uM2,uM3,uM4,uZone,uLogo;
uniform float uCab,uCabY; uniform vec4 uCabA,uCabB,uCabC,uCabD; uniform vec2 uCabF,uCabG; /* interior: estado antes/depois (po, sujeira, mancha, ressecado) e espuma */
uniform vec4 uLogoBox; /* logo no capo: centro x, centro z, meia largura, meio comprimento (0 = sem logo) */
uniform vec3 uBMin,uBSize,uPaint; uniform float uPaintOn,uBefore,uSeed,uShow,uFloorY,uCarH,uFoamGate,uGloss,uSwirlK,uDusty;
uniform vec4 uWh[4];
varying vec3 vWP; varying vec3 vWN; varying float vExt;
vec2 vxTile(float y, vec3 q){ float col=mod(y,${COLS}.), row=floor(y/${COLS}.);
  vec2 t=vec2(clamp(q.z*${NZ}.,.5,${NZ}.-.5), clamp(q.x*${NX}.,.5,${NX}.-.5));
  return (vec2(col*${NZ}.,row*${NX}.)+t)/vec2(${AW}.,${AH}.); }
struct VXQ { vec2 a; vec2 b; float t; };
VXQ vxQ(vec3 wp){ vec3 q=clamp((wp-uBMin)/uBSize,0.,1.); float fy=clamp(q.y*${NY}.-.5,0.,${NY}.-1.); float y0=floor(fy);
  VXQ r; r.a=vxTile(y0,q); r.b=vxTile(min(y0+1.,${NY}.-1.),q); r.t=fy-y0; return r; }
vec4 vxS(sampler2D s, VXQ q){ return clamp(mix(texture(s,q.a),texture(s,q.b),q.t),0.,1.); }
float vxH(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vxN(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(vxH(i),vxH(i+vec3(1,0,0)),f.x),mix(vxH(i+vec3(0,1,0)),vxH(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(vxH(i+vec3(0,0,1)),vxH(i+vec3(1,0,1)),f.x),mix(vxH(i+vec3(0,1,1)),vxH(i+vec3(1,1,1)),f.x),f.y),f.z); }
float vxF(vec3 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vxN(p); p=p*2.03+7.1; a*=.5; } return s; }
float vxH2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 vxOff;
vec3 vxVor(vec2 p){ vec2 i=floor(p),f=fract(p); float d1=9.,d2=9.,h=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 id=i+g; vec2 r=vec2(vxH2(id),vxH2(id+17.3));
    vec2 dv=g+r-f; float d=length(dv); if(d<d1){d2=d1;d1=d;h=vxH2(id+3.7);vxOff=-dv;} else if(d<d2)d2=d; }
  return vec3(d1,h,d2); }
/* plano dominante (projecao triplanar sem mistura) para manchas e gotas */
vec2 vxP2; vec3 vxU, vxV;
void vxPlane(vec3 wp, vec3 n){ vec3 a=abs(n);
  if(a.x>a.y&&a.x>a.z){ vxP2=wp.zy; vxU=vec3(0,0,1); vxV=vec3(0,1,0); }
  else if(a.y>a.z){ vxP2=wp.xz; vxU=vec3(1,0,0); vxV=vec3(0,0,1); }
  else { vxP2=wp.xy; vxU=vec3(1,0,0); vxV=vec3(0,1,0); } }
vec3 vxSRGB(vec3 c){ return pow(c,vec3(2.2)); }
vec3 vxGlint=vec3(0.); vec3 vxCol; float vxRough, vxRW, vxMetK, vxCC, vxCCR, vxNA, vxAlpha; vec3 vxNw;
`;

const VX_MAIN = /* glsl */`
{
  vec3 wp=vWP; vec3 nW=normalize(vWN); if(!gl_FrontFacing) nW=-nW;
  vec4 m0,m1,m2,m3,m4; VXQ q=vxQ(wp);
  if(uBefore>.5){ m0=vec4(1.); m1=vec4(1.,1.,0.,0.); m2=vec4(0.,0.,0.,1.); m3=vec4(0.,0.,0.,1.); m4=vec4(0.); }
  else { m0=vxS(uM0,q); m1=vxS(uM1,q); m2=vxS(uM2,q); m3=vxS(uM3,q); m4=vxS(uM4,q); }
  float film=m0.r,mud=m0.g,tar=m0.b,iron=m0.a, grit=m1.r,swirl=m1.g,foam=m1.b,suds=m1.a;
  float ironR=m2.r,wet=m2.g,lube=m2.b,gDirt=m2.a, wax=m3.r,seal=m3.g,hyd=m3.b,tDirt=m3.a;
  float tShine=m4.r,plast=m4.g,gTreat=m4.b,pol=m4.a;
#ifdef VX_GLASS
  float glass=1., rub=0., paint=0., metal=0.; float E=1.;
#else
  vec4 z=texture(uZone,vMapUv); float glass=smoothstep(.7,.9,z.r), metal=smoothstep(.25,.45,z.r)*(1.-glass), rub=z.g*(1.-glass), paint=z.b*(1.-glass);
  float E=smoothstep(.12,.6,vExt);
#endif
  float other=clamp(1.-rub-paint-metal-glass,0.,1.);
  float h=(wp.y-uFloorY)/uCarH, low=1.-smoothstep(.12,.55,h);
  vec3 c=diffuseColor.rgb;
  /* troca de cor da pintura (mantem o sombreado do mapa original) */
  if(uPaintOn>.5 && paint>.01){ float l=dot(c,vec3(.3,.59,.11)); vec3 s=c/max(max(c.r,max(c.g,c.b)),1e-4); float sat=1.-min(s.r,min(s.g,s.b));
    float ref=mix(.30,.155,smoothstep(.25,.5,sat)); c=mix(c,uPaint*clamp(l/ref,.55,1.35),paint); }
  float logo=0.;
  if(uLogoBox.z>0.){ vec2 lu=vec2(.5-(wp.x-uLogoBox.x)/(2.*uLogoBox.z), .5+(wp.z-uLogoBox.y)/(2.*uLogoBox.w));
    if(lu.x>0.&&lu.x<1.&&lu.y>0.&&lu.y<1.) logo=texture(uLogo,lu).r*paint*smoothstep(.3,.5,nW.y); }
  c=mix(c,vec3(.8),logo);
  float L0=dot(c,vec3(.3,.59,.11));
  vec3 P=wp*vec3(1.); float n1=vxF(P*2.2+uSeed), n2=vxF(P*6.+11.+uSeed);
  vxPlane(wp,nW); vec2 p2=vxP2*100.; /* cm */
  float rough=.45; float rw=0.; float cc=paint*E; float ccr=.04; float metK=1.-logo; vec3 Nw=nW; float na=0.;
  float surf=E*(1.-other*.6);

  /* pelicula de po / poluicao */
  float filmA=film*(.32+.38*n1)*surf;
  c=mix(c,vxSRGB(vec3(.60,.55,.47))*(.55+1.6*L0),filmA*(paint*.95+rub*.55+metal*.8+glass*.0+other*.5));
  rough=mix(rough,.85,filmA*(1.-glass)); rw=max(rw,filmA); cc*=1.-filmA*1.25; metK*=1.-filmA*.7;

  /* vidros: poeira, chuva seca, tratamento */
  float gAlpha=0.;
#ifdef VX_GLASS
  {
    float gd=gDirt*(.28+.32*n1); float spots=0.;
    if(gDirt>.02){ vec3 v=vxVor(p2/2.6); float r=.10+.22*vxH2(vec2(v.y,2.)); spots=smoothstep(r,r-.06,v.x)*step(.55,v.y)*gDirt; }
    vec3 gc=mix(vxSRGB(vec3(.55,.58,.6)),vxSRGB(vec3(.82)),spots);
    float a=clamp(gd+spots*.6,0.,.9)*glass; c=mix(c,gc,a); gAlpha=a;
    rough=mix(rough,.6,a); rw=max(rw,a); rough=mix(rough,.02,gTreat*glass*(1.-gDirt)); rw=max(rw,gTreat*glass);
  }
  float mc=0.;
#else

  /* barro e respingos (parte baixa e caixas de roda) */
  float mudN=vxF(P*3.1+3.1+uSeed*2.);
  float mc=mud*smoothstep(.22,.46,mudN*.85+low*.7+.12)*surf*(1.-glass*.7);
  /* barro seco e encrostado: torroes mais claros onde e fino, escuro e grosso embaixo, com rachaduras */
  vec3 vm=vxVor(p2/7.5); float crack=1.-smoothstep(.0,.09,vm.z-vm.x); float thick=clamp(mud*(.3+.9*low)+.25*mudN,0.,1.);
  vec3 mudCol=mix(vxSRGB(vec3(.66,.30,.13)),vxSRGB(vec3(.38,.15,.065)),clamp(thick*.9+.25*n2,0.,1.));
  mudCol=mix(mudCol,vxSRGB(vec3(.2,.08,.04)),crack*.6*step(.2,mc));
  mudCol+=vec3(.09,.04,.02)*smoothstep(.55,.15,vm.x)*(1.-crack)*step(.2,mc);
  c=mix(c,mudCol,min(1.,mc*1.1)); rough=mix(rough,.9,mc); rw=max(rw,mc); cc*=1.-mc; metK*=1.-mc;
  /* respingos de barro, piche e particulas ferrosas compartilham uma grade de Voronoi (shader mais leve) */
  if(mud+tar+iron>.02){ vec3 v=vxVor(p2/1.7);
    float sp=step(.70-.25*low,v.y)*smoothstep(.30,.12,v.x)*mud*low*surf; c=mix(c,vxSRGB(vec3(.22,.15,.1)),sp*.85); rough=mix(rough,.95,sp); cc*=1.-sp;
    float h3=vxH2(vec2(v.y,7.7));
    /* piche: respingos pretos e brilhantes de alguns centimetros, mais nas laterais baixas */
    vec3 vt=vxVor(p2/15.); float ht=vxH2(vec2(vt.y,7.7));
    float d=step(.74-.22*low,ht)*smoothstep(.40,.24,vt.x)*tar*(.25+.75*low)*E*(paint+metal);
    c=mix(c,vec3(.004,.0035,.003),d*.97); rough=mix(rough,.22,d); cc*=1.-d*.7;
    /* particulas ferrosas: pontinhos laranja de ferrugem */
    vec3 vi=vxVor(p2/3.2); float hi=vxH2(vec2(vi.y,3.3));
    float di=step(.35,hi)*smoothstep(.24,.12,vi.x)*iron*(.35+.65*max(low,rub+metal))*E;
    c=mix(c,vxSRGB(vec3(.62,.28,.09)),di*.9); rough=mix(rough,.85,di); }

  /* reacao do IZER: roxo que escorre */
  {
    float rr=ironR; float dr=0.;
    for(int i=1;i<=3;i++){ float hh=float(i)*.065; VXQ q2=vxQ(wp+vec3(0.,hh,0.)); dr=max(dr,vxS(uM2,q2).r*(1.-float(i)/4.)); }
    if(uBefore>.5) dr=0.;
    float streak=smoothstep(.42,.75,vxN(vec3(p2.x*.08+p2.y*.0,3.,wp.z*7.)+uSeed));
    rr=max(rr,dr*streak*.95);
    if(rr>.01){
      float blot=smoothstep(.40,.66,mix(mudN,n1,.5)+.06*vxN(P*9.))*(.3+.7*iron)*(.35+.65*max(low,rub+metal));
      vec3 pu=mix(vxSRGB(vec3(.50,.12,.84)),vxSRGB(vec3(.72,.28,.97)),n2);
      float a=clamp(rr*(.10+1.0*blot),0.,.92)*E*(1.-glass);
      c=mix(c,pu,a); rough=mix(rough,.25,a); rw=max(rw,a); cc*=1.-a*.5;
    }
  }

  /* lubrificante da argila: veu brilhante */
  c=mix(c,c*1.05+vec3(.01,.02,.03),lube*.5*paint*E); rough=mix(rough,.12,lube*paint*E*.6);

  /* brilho, profundidade e protecao */
  float prot=max(max(wax*.8,seal),hyd*.92);
  float sm=clamp((1.-grit)*.28+(1.-swirl*(1.-pol))*.22+prot*.5+pol*.1,0.,1.);
  float cleanK=clamp(1.-filmA*1.2-mc*.8,0.,1.);
  float G=clamp(sm+uGloss,0.,1.)*cleanK;
  float pk=paint*E;
  vec3 lv=vec3(dot(c,vec3(.3,.59,.11)));
  c=mix(c,mix(lv,c,1.+.25*G),pk); c*=1.-.08*seal*pk;
  c=mix(c,c*mix(vec3(1.),vec3(1.04,1.0,.93),wax*(1.-seal)),pk);
  cc=mix(cc, cc*(.35+.65*G)+.0, pk);
  ccr=mix(.32,.025,clamp(G*1.1,0.,1.)); ccr+=swirl*(1.-pol)*.06*(1.-prot);
  rough=mix(rough,mix(.55,.28-.16*uGloss,G),pk*(1.-filmA)); rw=max(rw,pk);

  /* correcao de pintura, bem visivel: riscos circulares -> (corte) hologramas -> (refino) oleo do polimento -> (revelador) limpo -> vitrificado */
  if(uSwirlK>.5){
    float cut=clamp(pol,0.,1.), sw=swirl*pk, deep=sw*(1.-cut), holo=sw*cut;
    if(deep>.02){
      c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*.55+vec3(.16,.17,.2),deep*.62); rough=mix(rough,.46,deep); cc*=1.-.65*deep;
      for(int k=0;k<2;k++){
        vec3 v=vxVor(p2/(k==0?17.:11.)+float(k)*7.3);
        float ang=atan(vxOff.y,vxOff.x), line=pow(abs(sin(v.x*(k==0?13.:9.)+v.y*6.)),9.);
        line*=smoothstep(.1,.7,sin(ang*3.+v.y*40.)*.5+.5)*smoothstep(.78,.3,v.x);
        c=mix(c,vec3(.72,.78,.95),line*deep*.75);
      }
    }
    if(holo>.02){
      float h=sin((p2.x+p2.y*.55)*.2+sin(p2.y*.07)*1.8);
      c+=(.5+.5*cos(h*2.6+vec3(0.,2.1,4.2)))*smoothstep(.15,1.,h)*holo*.2; rough=mix(rough,.24,holo*.6);
    }
    float oil=lube*pk;
    if(oil>.02){
      float streak=smoothstep(.1,.9,sin(p2.y*.33+sin(p2.x*.1)*2.2)*sin(p2.x*.06+1.7)*.5+.5);
      c=mix(c,vec3(.34,.37,.45),oil*(.25+.3*streak)); rough=mix(rough,.34,oil*.6);
    }
    float co=seal*pk; c*=1.-.24*co; rough=mix(rough,.04,co); cc=max(cc,co); ccr=mix(ccr,.01,co);
  }

  /* protecao rapida: carro empoeirado e fosco ate receber o Hydrox */
  if(uDusty>.5){
    float dust=film*pk;
    if(dust>.02){
      float g=vxN(wp*5.5), g2=vxN(wp*38.);
      c=mix(c,vec3(.36,.31,.24)*(.8+.4*g2),dust*(.45+.4*g)); rough=mix(rough,.85,dust); cc*=1.-.85*dust;
    }
    float dull=(1.-clamp(hyd,0.,1.))*pk;
    cc*=1.-.45*dull; rough=mix(rough,.34,dull*.8);
    float shine=clamp(hyd,0.,1.)*pk; c*=1.-.18*shine; cc=max(cc,shine); ccr=mix(ccr,.01,shine); rough=mix(rough,.05,shine);
  }

  /* pneus e plasticos */
  {
    float t=rub*E; float td=tDirt*(.45+.5*n2)*t;
    c=mix(c,vxSRGB(vec3(.46,.41,.36))*(.5+2.*L0),td*.82); rough=mix(rough,1.,td); rw=max(rw,td);
    float sh=tShine*t; c*=1.-.45*sh; rough=mix(rough,.22,sh); rw=max(rw,sh);
    float pl=plast*t; c*=1.-.30*pl; rough=mix(rough,.32,pl); rw=max(rw,pl);
    cc=max(cc,sh*.5);
  }
#endif

  /* agua: lamina + gotas (achatadas na pintura sem protecao, esfericas com cera/selante/HYDROX) */
  float bead=clamp(max(max(wax*.55,seal*.8),max(hyd,pol*.1)),0.,1.);
  if(wet>.03){
    float wk=wet*E*(1.-other*.7);
    c*=1.-.06*wk*(1.-bead); rough=mix(rough,.08,wk*.6*(1.-glass)); rw=max(rw,wk*.6);
    float cell=mix(4.4,2.7,bead);
    vec3 v=vxVor(p2/cell+20.);
    float h2=vxH2(vec2(v.y,5.1));
    float dens=wet*mix(.32,.85,bead);
    float r=mix(.36,.30,bead)*(.65+.6*v.y);
    float dd=v.x/r;
    if(dd<1. && h2<dens){
      float hg=sqrt(1.-dd*dd); vec2 dir=vxOff/r;
      float k=smoothstep(1.,.82,dd)*mix(.22,.95,bead)*wk;
      vec3 dn=normalize(nW*mix(2.6,.55,bead)*(.3+hg)+(vxU*dir.x+vxV*dir.y));
      Nw=normalize(mix(Nw,dn,k)); na=max(na,k*.6);
      vxGlint+=k*(pow(max(dot(dn,normalize(vec3(-.25,1.,.35))),0.),mix(10.,48.,bead))*mix(.06,.42,bead)+smoothstep(.55,.95,dd)*.03*bead)*vec3(.85,.92,1.);
      float rim=smoothstep(.5,1.,dd)*bead;
      c=mix(c,c*(.80+.2*hg),k*.6)-rim*k*.01; rough=mix(rough,.02,k); rw=max(rw,k); cc=max(cc,k);
    }
  }

  /* espuma ativa: bolhas com volume, escorrimento e sombra entre bolhas */
  {
    float f=foam; float fd=0.;
    for(int i=1;i<=3;i++){ float hh=float(i)*.06; VXQ q2=vxQ(wp+vec3(0.,hh,0.)); fd=max(fd,vxS(uM1,q2).b*(1.-float(i)/4.)); }
    if(uBefore>.5) fd=0.;
    float st=smoothstep(.38,.7,vxN(vec3(p2.x*.15,1.7,wp.z*9.)+uSeed));
    f=max(f,fd*st*.85)*E*(1.-other*.5);
    /* limpador de pneu/roda: a espuma so pega na borracha (1) ou na borracha e no aro (2) */
    if(uFoamGate>.5){ float inW=0.; for(int k=0;k<4;k++) if(uWh[k].w>0. && distance(wp.yz,uWh[k].yz)<uWh[k].w*1.12 && abs(wp.x-uWh[k].x)<.36) inW=1.;
      f*=(rub+(uFoamGate>1.5?metal:0.))*inW; }
    if(f>.02){
      float clump=n1*.6+n2*.4;
      float th=clamp(f*(.35+1.1*clump)+f*f*.25,0.,1.);
      vec3 fn=nW; float occ=1.;
      { vec3 v=vxVor(p2/2.4); float r=.46+.10*vxH2(vec2(v.y,9.)); float d=v.x/r;
        if(d<1.){ float hg=sqrt(1.-d*d); vec2 dir=vxOff/r; fn=normalize(nW*(.6+hg)+(vxU*dir.x+vxV*dir.y)*.55); occ=mix(.80,1.,hg); } else occ=.74; }
      occ*=.93+.07*n2;
#ifdef VX_GLASS
      occ=mix(1.,occ,.25);
#endif
      float al=smoothstep(.05,.42,th)*.98;
      vec3 col=vxSRGB(vec3(.84,.89,.95))*mix(.74,1.,th)*occ;
      col=mix(c*.6+vxSRGB(vec3(.55,.66,.80))*.5,col,smoothstep(.1,.5,th));
      c=mix(c,col,al); rough=mix(rough,mix(.32,.78,th),al); rw=max(rw,al); cc*=1.-al; metK*=1.-al;
#ifndef VX_GLASS
      Nw=normalize(mix(Nw,fn,al)); na=max(na,al*.55);
#endif
#ifdef VX_GLASS
      gAlpha=max(gAlpha,smoothstep(.02,.3,th)*.97);
#endif
    }
    if(suds>.02){
      vec3 v=vxVor(p2/1.1+3.); float bub=smoothstep(0.,.35,v.z-v.x);
      vec3 scol=mix(vxSRGB(vec3(.70,.82,.95)),vxSRGB(vec3(.95)),bub);
      float al=smoothstep(.05,.6,suds*(.6+.8*n2))*.84*E*(1.-other*.5);
      c=mix(c,scol,al); rough=mix(rough,.35,al); rw=max(rw,al); cc*=1.-al*.8;
#ifdef VX_GLASS
      gAlpha=max(gAlpha,al*.8);
#endif
    }
  }
#ifndef VX_GLASS
  if(uCab>.5 && paint<.5){
    float w=clamp(m4.r,0.,1.); float cr=step(wp.y,uCabY); vec4 s=mix(mix(uCabA,uCabB,w),mix(uCabC,uCabD,w),cr); float fo=mix(mix(uCabF.x,uCabF.y,w),mix(uCabG.x,uCabG.y,w),cr);
    float lum=dot(c,vec3(.3,.59,.11));
    c=c*1.5+.006;
    c=mix(c,vec3(lum)*1.1+vxSRGB(vec3(.30,.27,.24))*.5,s.w*.75);
    float ag=s.y*smoothstep(.34,.66,vxF(wp*7.+3.)); c=mix(c,vxSRGB(vec3(.40,.30,.18)),ag*.75);
    float ab=s.z*smoothstep(.55,.66,vxF(wp*4.5+9.)); c=mix(c,vxSRGB(vec3(.26,.15,.07)),ab*.88);
    c=mix(c,vxSRGB(vec3(.64,.56,.43)),s.x*.42*(.3+vxN(wp*14.)));
    float sd=smoothstep(.79,.86,vxN(wp*150.))*s.x*.8; c=mix(c,vxSRGB(vec3(.86,.79,.63)),sd);
    rough=mix(.4,.92,clamp(max(s.w,max(ag,s.x)),0.,1.)); rw=1.; cc=0.; metK=0.; na=0.;
    if(fo>.01){ float al=smoothstep(.40,.60,vxF(wp*9.+21.)*.9+fo*.09)*fo; vec3 vb=vxVor(vec2(wp.x+wp.y,wp.z+wp.y*.5)*60.); float bub=smoothstep(.6,.15,vb.x);
      c=mix(c,vxSRGB(vec3(.86,.90,.95))*(.76+.3*bub),al*.95); rough=mix(rough,.55,al); }
  }
#endif
  vxCol=c; vxRough=clamp(rough,.02,1.); vxRW=clamp(rw,0.,1.); vxMetK=clamp(metK,0.,1.);
  vxCC=clamp(cc,0.,1.); vxCCR=clamp(ccr,.02,1.); vxNw=Nw; vxNA=clamp(na,0.,1.); vxAlpha=gAlpha;
}
diffuseColor.rgb=vxCol;
#ifdef VX_GLASS
diffuseColor.a=clamp(diffuseColor.a+vxAlpha*(1.-diffuseColor.a),0.,1.);
#endif
`;

function patchMaterial(mat, U, glass) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    if (glass) sh.defines = Object.assign(sh.defines || {}, { VX_GLASS: '' });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _exterior; uniform float uMirror; varying vec3 vWP; varying vec3 vWN; varying float vExt;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n{ vec4 wq=modelMatrix*vec4(transformed,1.); vWP=wq.xyz; vWN=normalize(mat3(modelMatrix)*objectNormal); if(uMirror>.5){ vWP.y=-vWP.y; vWN.y=-vWN.y; } vExt=_exterior; }');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + VX_HEAD)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + VX_MAIN)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,vxRough,vxRW); metalnessFactor*=vxMetK;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 nv=normalize((viewMatrix*vec4(vxNw,0.)).xyz); normal=normalize(mix(normal,nv,vxNA)); }')
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\n{ vec3 nv=normalize((viewMatrix*vec4(vxNw,0.)).xyz); clearcoatNormal=normalize(mix(clearcoatNormal,nv,vxNA)); }\n#endif')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vxGlint;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat=vxCC; material.clearcoatRoughness=vxCCR;\n#endif');
  };
  mat.customProgramCacheKey = () => 'vx' + (glass ? 'g' : 'b');
}

/* ---------------- ambiente de estudio (LED azul Vonixx) ---------------- */
function studioEnv(renderer) {
  /* estudio de detalhamento claro: teto com paineis de LED e softboxes, paredes cinza-azuladas, acentos azuis Vonixx */
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(24, 10, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3a4f74).multiplyScalar(.85), side: THREE.BackSide }));
  room.position.y = 4; s.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4a566a).multiplyScalar(.75) }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.99; s.add(floor);
  const panel = (w, h, pos, rot, col, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.rotation.set(...rot); s.add(m);
  };
  /* softbox grande sobre o carro + 4 barras longas de LED (reflexos compridos no capo e no teto) */
  panel(7, 4.5, [0, 8.85, 0], [Math.PI / 2, 0, 0], 0xffffff, 4.6);
  for (const x of [-3.4, -1.15, 1.15, 3.4]) panel(.32, 13, [x, 8.8, 0], [Math.PI / 2, 0, 0], 0xf2f6ff, 16);
  /* key (frente-esquerda alta), fill (direita) e rim (tras) como softboxes */
  panel(6, 4, [-6.5, 6, 8], [0, -Math.PI * .8, 0], 0xfff8f0, 4.2);
  panel(7, 4, [9.5, 5, -2], [0, -Math.PI / 2, 0], 0xdfe8ff, 2.2);
  panel(8, 3, [0, 6, -11.8], [0, 0, 0], 0xe6eeff, 3.0);
  panel(8, 3, [0, 5, 11.8], [0, 0, 0], 0xe6eeff, 2.0);
  panel(10, 3.5, [-11.8, 4.5, 0], [0, Math.PI / 2, 0], 0xd4e0ff, 2.0);
  /* acentos azuis Vonixx nas paredes e no rodape */
  for (const z of [-11.9, 11.9]) for (const x of [-9, -5, 5, 9]) panel(.18, 7, [x, 3.5, z], [0, 0, 0], 0x2864ff, 6);
  for (const x of [-11.9, 11.9]) for (const z of [-8, 8]) panel(.18, 7, [x, 3.5, z], [0, Math.PI / 2, 0], 0x2864ff, 6);
  for (const z of [-11.9, 11.9]) panel(24, .14, [0, .25, z], [0, 0, 0], 0x3898ec, 5);
  for (const x of [-11.9, 11.9]) panel(24, .14, [x, .25, 0], [0, Math.PI / 2, 0], 0x3898ec, 5);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.03).texture; pm.dispose();
  return tex;
}

function addLights(sc) {
  const key = new THREE.DirectionalLight(0xfff6ec, 1.5); key.position.set(-4, 7, 5); sc.add(key);
  const fill = new THREE.DirectionalLight(0xcfe0ff, .55); fill.position.set(6, 3, -1); sc.add(fill);
  const rim = new THREE.DirectionalLight(0xbcd2ff, 1.1); rim.position.set(1, 5, -7); sc.add(rim);
  sc.add(new THREE.HemisphereLight(0xd8e4ff, 0x2a3346, .35));
}
/* sombra de contato (textura radial) */
function shadowTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, 'rgba(0,0,0,.92)'); g.addColorStop(.5, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); return t;
}

/* ---------------- classe principal ---------------- */
export class Car3D {
  constructor(canvas) {
    const R = this.R = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: Car3D.aa !== false, powerPreference: 'high-performance', premultipliedAlpha: true });
    R.setClearColor(0x000000, 0); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.outputColorSpace = THREE.SRGBColorSpace;
    R.autoClear = false;
    this.scene = new THREE.Scene(); this.scene.environment = studioEnv(R);
    /* luzes analiticas suaves (key, fill, rim) por cima do ambiente */
    addLights(this.scene);
    this.cam = new THREE.PerspectiveCamera(26, 16 / 9, .1, 80);
    this.ctl = new OrbitControls(this.cam, canvas);
    Object.assign(this.ctl, { enableDamping: true, dampingFactor: .085, enablePan: false, rotateSpeed: .55, zoomSpeed: .6, minPolarAngle: .62, maxPolarAngle: 1.5 });
    this.ray = new THREE.Raycaster();
    this.paint = new THREE.Color(1, 1, 1); this.paintOn = 0;
    /* mascaras */
    const mk = () => { const t = new THREE.WebGLRenderTarget(AW, AH, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false }); t.texture.colorSpace = THREE.NoColorSpace; return t; };
    this.M = [0, 1, 2, 3, 4].map(mk);
    this.U = {
      uM0: { value: this.M[0].texture }, uM1: { value: this.M[1].texture }, uM2: { value: this.M[2].texture }, uM3: { value: this.M[3].texture }, uM4: { value: this.M[4].texture },
      uBMin: { value: new THREE.Vector3() }, uBSize: { value: new THREE.Vector3(1, 1, 1) }, uPaint: { value: new THREE.Color() }, uPaintOn: { value: 0 }, uGloss: { value: 0 }, uSwirlK: { value: 0 }, uDusty: { value: 0 },
      uBefore: { value: 0 }, uMirror: { value: 0 }, uSeed: { value: 3.7 }, uShow: { value: 0 }, uFloorY: { value: 0 }, uCarH: { value: 1.5 }, uFoamGate: { value: 0 }, uWh: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      uCab: { value: 0 }, uCabY: { value: -99 }, uCabA: { value: new THREE.Vector4() }, uCabB: { value: new THREE.Vector4() }, uCabC: { value: new THREE.Vector4() }, uCabD: { value: new THREE.Vector4() }, uCabF: { value: new THREE.Vector2() }, uCabG: { value: new THREE.Vector2() },
      uLogo: { value: null }, uLogoBox: { value: new THREE.Vector4() }
    };
    /* passe de pintura das mascaras */
    this.pScene = new THREE.Scene(); this.pCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const pu = { uSrc: { value: null }, uSel: { value: new THREE.Vector4() }, uInv: { value: 0 }, uD: { value: new THREE.Vector4() }, uC: { value: new THREE.Vector3() }, uC2: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3() }, uMode: { value: 0 }, uLo: { value: new THREE.Vector3() }, uHi: { value: new THREE.Vector3() }, uSkip: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uBMin: this.U.uBMin, uBSize: this.U.uBSize };
    const fs = /* glsl */`
      uniform sampler2D uSrc; uniform vec4 uSel,uD; uniform float uInv,uMode; uniform vec3 uC,uC2,uR,uLo,uHi,uBMin,uBSize; uniform vec4 uSkip[4]; varying vec2 vUv;
      void main(){
        vec2 px=vUv*vec2(${AW}.,${AH}.); float col=floor(px.x/${NZ}.), row=floor(px.y/${NX}.); float y=row*${COLS}.+col;
        if(y>${NY}.-.5){ gl_FragColor=vec4(0.); return; }
        vec3 q=vec3((mod(px.y,${NX}.))/${NX}., (y+.5)/${NY}., (mod(px.x,${NZ}.))/${NZ}.);
        vec3 w=uBMin+q*uBSize;
        float d=min(distance(w,uC),distance(w,uC2));
        float b=(1.-smoothstep(uR.y-uR.z,uR.y,d))*(uR.x<0.?1.:smoothstep(uR.x,uR.x+uR.z,d));
        /* modo 1: caixa (peca do carro); pesos lineares, entao fatias e pecas vizinhas somam exatamente 1 */
        if(uMode>.5&&uMode<1.5){ vec3 k=clamp((min(uHi,w+.04)-max(uLo,w-.04))/.08,0.,1.); b=k.x*k.y*k.z;
          /* rodas que ficam de fora enquanto se pinta a lataria (xyz = centro, w = raio; 0 = nenhuma) */
          for(int i=0;i<4;i++){ vec4 s=uSkip[i]; if(s.w>0.&&distance(w.yz,s.yz)<s.w&&abs(w.x-s.x)<.34) b=0.; } }
        /* modo 2: cilindro em volta do eixo da roda */
        else if(uMode>1.5){ b=(1.-smoothstep(uR.y-.04,uR.y,distance(w.yz,uC.yz)))*(1.-smoothstep(.22,.27,abs(w.x-uC.x))); }
        float m=1.; if(dot(uSel,uSel)>0.){ m=dot(texture2D(uSrc,vUv),uSel); if(uInv>.5) m=1.-m; }
        gl_FragColor=uD*b*m;
      }`;
    const vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
    const mkM = eq => new THREE.ShaderMaterial({ uniforms: pu, vertexShader: vs, fragmentShader: fs, blending: THREE.CustomBlending, blendEquation: eq, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: eq, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true });
    this.pAdd = mkM(THREE.AddEquation); this.pSub = mkM(THREE.ReverseSubtractEquation); this.pU = pu;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pAdd); this.quad.frustumCulled = false; this.pScene.add(this.quad);
    this.clearMasks();
    this.ready = false;
  }

  async load(url, onProg, onPreview) {
    /* aceita a url ou um glTF ja carregado ({ scene }), para trocar de carro sem baixar de novo */
    const g = typeof url !== 'string' ? url : await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url, e => { if (e.total && onProg) onProg(e.loaded / e.total); });
    const root = this.root = g.scene;
    root.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(root);
    const sz = box.getSize(new THREE.Vector3()), s = CAR_LEN / Math.max(sz.x, sz.z);
    root.scale.setScalar(s); root.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(root); const c = box.getCenter(new THREE.Vector3());
    root.position.set(-c.x, -box.min.y, -c.z); root.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(root); this.box = box; this.size = box.getSize(new THREE.Vector3());
    const pad = new THREE.Vector3(.06, .06, .06);
    this.U.uBMin.value.copy(box.min).sub(pad); this.U.uBSize.value.copy(this.size).addScaledVector(pad, 2);
    this.U.uFloorY.value = box.min.y; this.U.uCarH.value = this.size.y;
    /* zonas: texturas do modelo (Fusca) ou, com zoneOf, uma zona fixa por nome de material (1x1) */
    const zoneOf = this.zoneOf, ZC = { paint: [0, 0, 255], rubber: [0, 255, 0], metal: [128, 0, 0], glass: [255, 0, 0], other: [0, 0, 0] };
    const px = rgb => { const t = new THREE.DataTexture(new Uint8Array([...rgb, 255]), 1, 1); t.needsUpdate = true; return t; };
    const white = zoneOf ? px([255, 255, 255]) : null;
    const zl = new THREE.TextureLoader();
    const zt = zoneOf ? [] : await Promise.all([0, 1, 2, 3].map(i => zl.loadAsync((this.zoneBase || 'models/') + 'zone-' + i + '.png')));
    zt.forEach(t => { t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; });
    this.zoneImg = zt.map(t => { const cv = document.createElement('canvas'); cv.width = t.image.width; cv.height = t.image.height; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(t.image, 0, 0); return { w: cv.width, h: cv.height, d: x.getImageData(0, 0, cv.width, cv.height).data }; });
    /* materiais */
    const idx = { material: 0, material_1: 1, material_2: 2, material_3: 3 };
    const made = new Map(); this.meshes = [];
    root.traverse(o => {
      if (!o.isMesh) return;
      const src = o.material; const key = src.name;
      if (!made.has(key)) {
        const zone = zoneOf ? zoneOf(key) : null, glass = zoneOf ? zone === 'glass' : key === 'glass';
        let m;
        if (glass) {
          m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.55, .68, .78), transparent: true, opacity: .22, roughness: .05, metalness: 0, clearcoat: 0, side: THREE.DoubleSide, envMapIntensity: 1.0, depthWrite: false });
        } else if (zoneOf) {
          /* modelo com materiais proprios: mantem cor/rugosidade/metal de cada um; a pintura vira cinza neutro para o uPaint */
          const paint = zone === 'paint';
          m = new THREE.MeshPhysicalMaterial({
            color: paint ? new THREE.Color(.3, .3, .3) : src.color, map: paint ? white : (src.map || white),
            normalMap: src.normalMap, normalScale: src.normalScale, roughnessMap: paint ? null : src.roughnessMap, metalnessMap: paint ? null : src.metalnessMap,
            emissive: src.emissive, emissiveMap: src.emissiveMap,
            roughness: paint ? .1 : src.roughness, metalness: paint ? .7 : src.metalness, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: paint ? 2.4 : 1.15, side: src.side
          });
          if (this.dullMats && this.dullMats.includes(key)) { m.clearcoat = 0; m.envMapIntensity = .3; m.roughness = Math.max(m.roughness, .6); m.metalness = 0; }
          /* lanternas e farois: vermelho vivo, definido pelo app */
          if (this.redMats && this.redMats.includes(key)) { m.color = new THREE.Color(.8, .02, .02); m.map = white; m.emissive = new THREE.Color(.9, 0, 0); m.emissiveMap = null; m.emissiveIntensity = .9; m.metalness = 0; m.roughness = .2; m.clearcoat = 0; m.envMapIntensity = .4; m.transparent = false; }
        } else {
          m = new THREE.MeshPhysicalMaterial({
            map: src.map, normalMap: src.normalMap, normalScale: src.normalScale, roughnessMap: src.roughnessMap, metalnessMap: src.metalnessMap, aoMap: src.aoMap, aoMapIntensity: .8,
            roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.15, side: THREE.FrontSide
          });
        }
        const U = Object.assign({}, this.U, { uZone: { value: zoneOf ? px(ZC[zone]) : glass ? zt[1] : zt[idx[key] ?? 0] } });
        patchMaterial(m, U, glass); m.name = key; made.set(key, m);
      }
      o.userData.mat = key; o.userData.zone = zoneOf ? zoneOf(key) : null; o.userData.glass = o.userData.zone ? o.userData.zone === 'glass' : key === 'glass'; o.castShadow = false; o.receiveShadow = false;
      if (o.userData.glass) o.renderOrder = 2;
      this.meshes.push(o);
    });
    this.scene.add(root);
    /* sombra de contato */
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: .85, toneMapped: false }));
    sh.rotation.x = -Math.PI / 2; sh.scale.set(this.size.x * 1.55, this.size.z * 1.18, 1); sh.position.y = box.min.y + .002; sh.renderOrder = -1; this.scene.add(sh); this.shadow = sh;
    /* reflexo no piso: copia espelhada do carro (mesmas malhas/materiais) renderizada em meia resolucao */
    this.mirror = root.clone(); this.mirror.position.y = -root.position.y; this.mirror.scale.y = -root.scale.y; this.mirror.visible = false; this.scene.add(this.mirror);
    this.reflRT = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: true });
    const fm = new THREE.ShaderMaterial({
      uniforms: { uRefl: { value: this.reflRT.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uSz: { value: new THREE.Vector2(this.size.x, this.size.z) }, uK: { value: .28 } },
      vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform sampler2D uRefl; uniform vec2 uRes,uSz; uniform float uK; varying vec3 vP;
        void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec4 r=vec4(0.); float w=0.;
          for(int i=-2;i<=2;i++){ float k=1.-abs(float(i))/3.; r+=texture2D(uRefl,uv+vec2(0.,float(i)*.0035))*k; w+=k; } r/=w;
          float d=length(vec2(vP.x/(uSz.x*.95),vP.z/(uSz.y*.72))); float fade=1.-smoothstep(.55,1.15,d);
          gl_FragColor=vec4(r.rgb*uK*fade,0.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, toneMapped: true });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(this.size.x * 3, this.size.z * 2.2), fm); fl.rotation.x = -Math.PI / 2; fl.position.y = box.min.y + .001; fl.renderOrder = -2; this.scene.add(fl); this.floor = fl;
    this.buildSamples();
    this.target = new THREE.Vector3(0, this.size.y * .64, 0);
    this.ctl.target.copy(this.target);
    this.setView(0, true);
    /* compila os shaders em paralelo (KHR_parallel_shader_compile) para nao travar a pagina durante o splash */
    /* materiais com sujeira/espuma/protecao: compilados em paralelo (KHR_parallel_shader_compile) para nao travar a pagina */
    this.meshes.forEach(o => { o.material = made.get(o.userData.mat); });
    this.mirror.traverse(o => { if (o.isMesh && made.has(o.material.name)) o.material = made.get(o.material.name); });
    try {
      const pA = this.R.compileAsync(this.scene, this.cam);
      /* variante do passe de reflexo (alvo HalfFloat: sem tone mapping, linear) */
      this.root.visible = false; this.mirror.visible = true; this.floor.visible = false; this.shadow.visible = false;
      this.R.setRenderTarget(this.reflRT); const pB = this.R.compileAsync(this.scene, this.cam); this.R.setRenderTarget(null);
      this.root.visible = true; this.mirror.visible = false; this.floor.visible = true; this.shadow.visible = true;
      await Promise.all([pA, pB]);
    } catch (e) { }
    this.stamp([{ t: 4, d: [0, 0, 0, 0.0001] }], { c: new THREE.Vector3(99, 99, 99), r1: .01 }, 1);
    this.ready = true; this.preview = true;
    return true;
  }

  /* tira o carro atual da cena. A geometria fica: e compartilhada com o glTF de origem */
  unload() {
    if (!this.root) return;
    this.ready = false; this.preview = false; this.anim = null;
    for (const o of [this.root, this.mirror, this.shadow, this.floor]) this.scene.remove(o);
    /* os materiais NAO sao descartados: o programa de shader compilado fica no cache e a proxima troca de carro nao recompila (custava 7-10 s) */
    for (const o of [this.shadow, this.floor]) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); }
    this.reflRT.dispose(); this.root = this.mirror = this.shadow = this.floor = this.reflRT = null; this.meshes = [];
  }

  /* pontos de amostra na superficie externa (espelho de CPU para metricas) */
  buildSamples(N = 7000) {
    const tris = []; let total = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (const o of this.meshes) {
      const g = o.geometry, P = g.attributes.position, E = g.attributes._exterior, UV = g.attributes.uv, I = g.index; if (!I) continue;
      const glass = o.userData.glass, zn = o.userData.zone, zi = { material: 0, material_1: 1, material_2: 2, material_3: 3 }[o.userData.mat];
      for (let t = 0; t < I.count; t += 3) {
        const i0 = I.getX(t), i1 = I.getX(t + 1), i2 = I.getX(t + 2);
        const ex = E ? (E.getX(i0) + E.getX(i1) + E.getX(i2)) / 3 : 1; if (ex < .6) continue;
        a.fromBufferAttribute(P, i0).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(P, i1).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(P, i2).applyMatrix4(o.matrixWorld);
        const ar = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2; if (ar <= 0) continue;
        total += ar; tris.push({ o, i0, i1, i2, A: a.clone(), B: b.clone(), C: c.clone(), cum: total, glass, zn, zi, UV });
      }
    }
    const pos = new Float32Array(N * 3), zone = { glass: new Float32Array(N), rub: new Float32Array(N), paint: new Float32Array(N), body: new Float32Array(N), low: new Float32Array(N) };
    let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < N; n++) {
      const r = rnd() * total; let lo = 0, hi = tris.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (tris[mid].cum < r) lo = mid + 1; else hi = mid; }
      const T = tris[lo]; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v;
      const p = T.A.clone().multiplyScalar(w).addScaledVector(T.B, u).addScaledVector(T.C, v); pos.set([p.x, p.y, p.z], n * 3);
      let gl = 0, ru = 0, pa = 0;
      if (T.glass) gl = 1;
      else if (T.zn) { ru = T.zn === 'rubber' ? 1 : 0; pa = T.zn === 'paint' ? 1 : 0; }
      else if (T.zi != null && T.UV) {
        const uu = T.UV.getX(T.i0) * w + T.UV.getX(T.i1) * u + T.UV.getX(T.i2) * v, vv = T.UV.getY(T.i0) * w + T.UV.getY(T.i1) * u + T.UV.getY(T.i2) * v;
        const Z = this.zoneImg[T.zi]; const x = Math.min(Z.w - 1, Math.floor((((uu % 1) + 1) % 1) * Z.w)), y = Math.min(Z.h - 1, Math.floor((((vv % 1) + 1) % 1) * Z.h)); const k = (y * Z.w + x) * 4;
        gl = Z.d[k] > 200 ? 1 : 0; ru = Z.d[k + 1] / 255 * (1 - gl); pa = Z.d[k + 2] / 255 * (1 - gl);
      }
      zone.glass[n] = gl; zone.rub[n] = ru; zone.paint[n] = pa; zone.body[n] = 1; zone.low[n] = 1 - Math.min(1, Math.max(0, (p.y - this.box.min.y) / this.size.y - .12) / .43);
    }
    this.samples = { N, pos, zone };
  }

  clearMasks(init = INIT) {
    const R = this.R, prev = R.getRenderTarget(), cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha();
    this.M.forEach((t, i) => { R.setRenderTarget(t); /* os canais sao dados, nao cor: grava direto, sem o three multiplicar RGB pelo alpha (zerava a sujeira quando o alpha era 0) */
      R.setClearColor(0x000000, 0); R.state.buffers.color.setClear(init[i][0], init[i][1], init[i][2], init[i][3], false); R.clear(true, false, false); });
    R.setRenderTarget(prev); R.setClearColor(cc, ca);
  }

  /* aplica entradas de produto (act) numa esfera/frente esferica. shape: {c:Vector3, r0, r1, soft}. mirror: espelha no eixo X */
  stamp(entries, shape, scale) {
    const R = this.R, U = this.pU, prev = R.getRenderTarget();
    if (shape.c) { U.uC.value.copy(shape.c); U.uC2.value.copy(shape.c2 || shape.c); } U.uR.value.set(shape.r0 ?? -1, shape.r1 ?? 1, shape.soft ?? shape.r1 ?? 1);
    U.uSkip.value.forEach((v, i) => { const s = this.skip && this.skip[i]; if (s) v.set(s.x, s.y, s.z, s.r); else v.set(0, 0, 0, 0); });
    U.uMode.value = shape.box ? 1 : shape.cyl ? 2 : 0; if (shape.box) { U.uLo.value.copy(shape.box.min); U.uHi.value.copy(shape.box.max); }
    for (const e of entries) {
      if (e.m) { U.uSrc.value = this.M[e.m[0]].texture; const s = [0, 0, 0, 0]; s[e.m[1]] = 1; U.uSel.value.set(...s); U.uInv.value = e.m[2] ? 1 : 0; }
      else { U.uSrc.value = null; U.uSel.value.set(0, 0, 0, 0); }
      const pos = e.d.map(v => Math.max(v, 0) * scale), neg = e.d.map(v => Math.max(-v, 0) * scale);
      R.setRenderTarget(this.M[e.t]);
      if (pos.some(v => v > 0)) { this.quad.material = this.pAdd; U.uD.value.set(...pos); R.render(this.pScene, this.pCam); }
      if (neg.some(v => v > 0)) { this.quad.material = this.pSub; U.uD.value.set(...neg); R.render(this.pScene, this.pCam); }
    }
    R.setRenderTarget(prev);
  }

  /* camera */
  views() {
    return [
      { name: '3/4 frente', az: -2.45, pol: 1.28 }, { name: 'Lateral', az: -1.5708, pol: 1.38 }, { name: '3/4 traseira', az: -.65, pol: 1.25 },
      { name: 'Traseira', az: 0, pol: 1.3 }, { name: 'Outro lado', az: 1.5708, pol: 1.38 }, { name: 'Frente', az: 3.1416, pol: 1.3 }
    ];
  }
  dist() { const a = this.cam.aspect; return 10.2 * Math.max(1, 1.62 / a); }
  sph() { const v = this.cam.position.clone().sub(this.ctl.target); const r = v.length(); return { r, az: Math.atan2(v.x, v.z), pol: Math.acos(Math.max(-1, Math.min(1, v.y / r))) }; }
  setSph(az, pol, r) { const t = this.ctl.target; this.cam.position.set(t.x + r * Math.sin(pol) * Math.sin(az), t.y + r * Math.cos(pol), t.z + r * Math.sin(pol) * Math.cos(az)); this.cam.lookAt(t); }
  setView(i, now) { const v = this.views()[i]; if (now) { this.setSph(v.az, v.pol, this.dist()); this.ctl.update(); this.anim = null; } else this.flyTo(v.az, v.pol, this.dist(), .9); }
  flyTo(az, pol, r, dur) { const s = this.sph(); let da = az - s.az; da = ((da + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; this.anim = { a0: s.az, da, p0: s.pol, dp: pol - s.pol, r0: s.r, dr: r - s.r, t: 0, dur }; }
  spin(turns, dur) { const s = this.sph(); this.anim = { a0: s.az, da: turns * Math.PI * 2, p0: s.pol, dp: 0, r0: s.r, dr: 0, t: 0, dur, lin: true }; }
  nearestView() { const s = this.sph(); let bi = 0, bd = 9; this.views().forEach((v, i) => { let d = Math.abs(((v.az - s.az + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI); if (d < bd) { bd = d; bi = i; } }); return bi; }

  resize(W, H, dpr) {
    this.R.setPixelRatio(dpr); this.R.setSize(W, H, false); this.cam.aspect = W / H; this.cam.updateProjectionMatrix();
    this.W = W; this.H = H;
    if (this.reflRT) { const rd = this.reflDiv || 2, rw = Math.max(8, Math.round(W * dpr / rd)), rh = Math.max(8, Math.round(H * dpr / rd)); this.reflRT.setSize(rw, rh); this.floor.material.uniforms.uRes.value.set(W * dpr, H * dpr); }
    if (this.ready || this.preview) { const s = this.sph(); const d = this.dist(); this.ctl.minDistance = d * .62; this.ctl.maxDistance = d * 1.25; if (!this.anim) this.setSph(s.az, s.pol, Math.min(Math.max(s.r, d * .62), d * 1.25)); }
  }
  update(dt) {
    if (this.anim) {
      const A = this.anim; A.t += dt; let k = Math.min(1, A.t / A.dur); const e = A.lin ? k : k * k * (3 - 2 * k);
      this.setSph(A.a0 + A.da * e, A.p0 + A.dp * e, A.r0 + A.dr * e); if (k >= 1) this.anim = null; return true;
    }
    return this.ctl.update();
  }
  hit(x, y) {
    if (!this.ready) return null;
    const v = new THREE.Vector2(x / this.W * 2 - 1, -(y / this.H) * 2 + 1); this.ray.setFromCamera(v, this.cam);
    const h = this.ray.intersectObjects(this.meshes, false)[0]; return h ? h.point.clone() : null;
  }
  project(p) { const v = p.clone().project(this.cam); return { x: (v.x * .5 + .5) * this.W, y: (-v.y * .5 + .5) * this.H }; }
  screenBox() {
    const b = this.box, pts = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(this.project(new THREE.Vector3(x, y, z)));
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }
  setPaint(hex) { hex = hex || this.defaultPaint; if (!hex) { this.U.uPaintOn.value = 0; return; } this.U.uPaintOn.value = 1; this.U.uPaint.value.set(hex); }
  renderRefl() {
    if (!this.mirror) return;
    if (this.noRefl) { if (!this.reflClear) { this.reflClear = true; const R0 = this.R; R0.setRenderTarget(this.reflRT); R0.clear(); R0.setRenderTarget(null); } return; }
    this.reflClear = false;
    const R = this.R; this.root.visible = false; this.mirror.visible = true; this.floor.visible = false; this.shadow.visible = false; this.U.uMirror.value = 1;
    R.setRenderTarget(this.reflRT); R.clear(); R.render(this.scene, this.cam);
    this.root.visible = true; this.mirror.visible = false; this.floor.visible = true; this.shadow.visible = true; this.U.uMirror.value = 0; R.setRenderTarget(null);
  }
  render(compareX) {
    const R = this.R; this.U.uBefore.value = 0; this.renderRefl(); R.setRenderTarget(null); R.clear();
    if (compareX == null) { this.U.uBefore.value = 0; R.render(this.scene, this.cam); return; }
    const W = this.W, H = this.H, cx = Math.round(compareX);
    R.setScissorTest(true);
    R.setScissor(0, 0, cx, H); this.U.uBefore.value = 1; R.render(this.scene, this.cam);
    R.setScissor(cx, 0, W - cx, H); this.U.uBefore.value = 0; R.render(this.scene, this.cam);
    R.setScissorTest(false);
  }
}
export { INIT };
