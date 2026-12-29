import * as THREE from 'three'

export const MAX_BUMPS = 14
export const MAX_PRESS = 6

// Relieve base del cuerpo: una superficie ligeramente convexa
export const baseZ = (x, y) => -0.014 * x * x - 0.006 * y * y

// Textura repetible: RG = normal de la microtextura, B = cavidad (poros y surcos), A = ruido de manchas
function bakePores(size = 512, cells = 42) {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const px = new Float32Array(cells * cells), py = new Float32Array(cells * cells)
  for (let i = 0; i < px.length; i++) { px[i] = rnd(); py[i] = rnd() }
  const h = new Float32Array(size * size)
  const k = cells / size
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x * k, v = y * k, cx = Math.floor(u), cy = Math.floor(v)
    let f1 = 9, f2 = 9
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const id = ((cy + j + cells) % cells) * cells + ((cx + i + cells) % cells)
      const dx = cx + i + px[id] - u, dy = cy + j + py[id] - v
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d < f1) { f2 = f1; f1 = d } else if (d < f2) f2 = d
    }
    const e = Math.min(1, (f2 - f1) / 0.32)
    h[y * size + x] = e * e * (3 - 2 * e) * 0.75
  }
  // Poros abiertos
  for (let n = 0; n < 230; n++) {
    const cx = Math.floor(rnd() * size), cy = Math.floor(rnd() * size), r = 3 + rnd() * 4, R = Math.ceil(r * 2)
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const id = ((cy + j + size) % size) * size + ((cx + i + size) % size)
      h[id] -= 1.1 * Math.exp(-(i * i + j * j) / (r * r))
    }
  }
  // Ruido fractal periódico
  const noise = new Float32Array(size * size)
  let amp = 0.5
  for (let f = 4; f <= 64; f *= 2) {
    const g = new Float32Array(f * f).map(rnd)
    const s = (t) => t * t * (3 - 2 * t)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x / size) * f, v = (y / size) * f, a = Math.floor(u), b = Math.floor(v)
      const a1 = (a + 1) % f, b1 = (b + 1) % f, tu = s(u - a), tv = s(v - b)
      noise[y * size + x] += amp * ((g[b * f + a] * (1 - tu) + g[b * f + a1] * tu) * (1 - tv) + (g[b1 * f + a] * (1 - tu) + g[b1 * f + a1] * tu) * tv)
    }
    amp *= 0.5
  }
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x
    const dx = h[y * size + ((x + 1) % size)] - h[y * size + ((x + size - 1) % size)]
    const dy = h[((y + 1) % size) * size + x] - h[((y + size - 1) % size) * size + x]
    data[i * 4] = Math.max(0, Math.min(255, 128 - dx * 150))
    data[i * 4 + 1] = Math.max(0, Math.min(255, 128 - dy * 150))
    data[i * 4 + 2] = Math.max(0, Math.min(255, (h[i] + 0.6) * 185))
    data[i * 4 + 3] = Math.max(0, Math.min(255, noise[i] * 262))
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

const common = /* glsl */ `
#define NB ${MAX_BUMPS}
#define NP ${MAX_PRESS}
uniform vec4 uA[NB]; // x, y, radio, altura
uniform vec4 uB[NB]; // radio cabeza, cabeza, rojez, agujero
uniform sampler2D uMask; uniform vec2 uMaskS; uniform float uShave; // capa de afeitado
uniform vec4 uF[NP]; // x, y, radio, fuerza de la herramienta
`

const vert = /* glsl */ `
${common}
varying vec2 vP; varying vec3 vW;
void main(){
  vec2 p = position.xy;
  float z = -0.014*p.x*p.x - 0.006*p.y*p.y;
  for(int i=0;i<NB;i++){
    vec4 a=uA[i]; if(a.z<=0.0) continue;
    vec2 d=p-a.xy; float d2=dot(d,d); float q=d2/(a.z*a.z);
    if(q>4.0) continue;
    z += a.w*exp(-1.9*q);
    float s=d2/(uB[i].x*uB[i].x+1e-4);
    z += uB[i].y*uB[i].x*0.5*exp(-0.9*s*s) - uB[i].w*uB[i].x*1.1*exp(-1.6*s);
  }
  for(int i=0;i<NP;i++){
    vec4 f=uF[i]; if(f.w<=0.0) continue;
    vec2 d=p-f.xy; z -= f.w*exp(-dot(d,d)/(f.z*f.z));
  }
  if(uShave>0.5) z+=0.24*smoothstep(0.2,0.9,texture2D(uMask,p*uMaskS+0.5).g);
  vec4 w=vec4(p,z,1.0);
  vP=p; vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`

const frag = /* glsl */ `
${common}
uniform vec4 uC[NB]; // color de cabeza, brillo
uniform sampler2D uTex;
uniform vec2 uView;
uniform vec3 uSkin,uDeep,uSpot,uL1;
uniform vec4 uSet; // manchas, grasa, escala de poro, relieve
uniform float uFever,uTime,uSpotK,uSat;
varying vec2 vP; varying vec3 vW;

float ggx(vec3 n,vec3 v,vec3 l,float r){
  vec3 h=normalize(v+l); float a=r*r; float a2=a*a;
  float nh=max(dot(n,h),0.0); float d=nh*nh*(a2-1.0)+1.0;
  float vh=max(dot(v,h),0.0);
  float f=0.04+0.96*pow(1.0-vh,5.0);
  return a2/(3.1416*d*d)*f/(4.0*max(vh*vh,0.1)*(r+0.5)) ;
}
// Ventana de luz de estudio reflejada: da el brillo húmedo
float softbox(vec3 r,vec2 c,vec2 s,float b){
  vec2 q=abs(r.xy/max(r.z,0.15)-c)-s;
  return (1.0-smoothstep(-b,b,q.x))*(1.0-smoothstep(-b,b,q.y))*step(0.0,r.z);
}
void main(){
  vec2 p=vP;
  vec4 lo=texture2D(uTex,p*0.041);
  vec4 mi=texture2D(uTex,p*0.13+0.37);
  vec4 fi=texture2D(uTex,p*uSet.z);
  vec4 f2=texture2D(uTex,p*uSet.z*0.43+0.21);
  float n1=lo.a, n2=mi.a;

  vec2 g=vec2(-0.028*p.x,-0.012*p.y);
  float red=0.0, stretch=0.0, shade=0.0, head=0.0, pit=0.0, wet=0.0, white=0.0, rimh=0.0;
  vec3 hc=vec3(0.0);
  for(int i=0;i<NB;i++){
    vec4 a=uA[i]; if(a.z<=0.0) continue;
    vec2 d=p-a.xy; float d2=dot(d,d); float ir=1.0/(a.z*a.z); float q=d2*ir;
    if(q>7.0) continue;
    vec4 b=uB[i];
    float e=exp(-1.9*q);
    g += -3.8*ir*a.w*e*d;
    float ih=1.0/(b.x*b.x+1e-4); float s=d2*ih;
    float hb=b.y*b.x*0.5*exp(-0.9*s*s);
    float ho=b.w*b.x*1.1*exp(-1.6*s);
    g += (-3.6*s*ih*hb + 3.2*ih*ho)*d;
    float wob=(n2-0.5)*0.9+(f2.a-0.5)*0.35;
    red += b.z*exp(-0.95*q*(1.0+wob));
    stretch = max(stretch, clamp(a.w,0.0,1.0)*e);
    // sombra de contacto, desplazada en contra de la luz
    vec2 ds=d+uL1.xy*a.z*0.75; 
    shade += clamp(a.w,0.0,1.6)*0.42*exp(-1.5*dot(ds,ds)*ir)*(1.0-e);
    float sj=s*(1.0+(f2.a-0.5)*0.8);
    float m=b.y*(1.0-smoothstep(0.35,1.35,sj));
    if(m>0.0){ hc=mix(hc,uC[i].rgb*(1.0-0.22*smoothstep(0.0,0.9,sj)),m/(head*(1.0-m)+m)); }
    head=max(head,m);
    rimh=max(rimh,b.y*smoothstep(0.7,1.3,sj)*(1.0-smoothstep(1.3,3.2,sj)));
    pit=max(pit,min(b.w,1.0)*exp(-1.5*s));
    wet=max(wet,max(m*uC[i].a, b.w*exp(-0.5*s)));
  }
  float press=0.0;
  for(int i=0;i<NP;i++){
    vec4 f=uF[i]; if(f.w<=0.0) continue;
    vec2 d=p-f.xy; float k=f.w*exp(-dot(d,d)/(f.z*f.z));
    g += 2.0*k/(f.z*f.z)*d; press+=k;
  }
  // Afeitado: r suciedad, g espuma, b agua, a irritación
  vec4 ms=vec4(0.0); float fm=0.0, bead=0.0;
  if(uShave>0.5){
    vec2 mu=p*uMaskS+0.5;
    ms=texture2D(uMask,mu);
    fm=smoothstep(0.24,0.5,ms.g+(f2.a-0.5)*0.34+(mi.a-0.5)*0.3);
    vec2 e=vec2(0.09,0.0);
    vec2 gm=vec2(texture2D(uMask,mu+e.xy*uMaskS).g,texture2D(uMask,mu+e.yx*uMaskS).g)-ms.g;
    float pf=texture2D(uTex,p*0.17+0.6).a;
    vec2 pg=vec2(texture2D(uTex,(p+e.xy)*0.17+0.6).a,texture2D(uTex,(p+e.yx)*0.17+0.6).a)-pf;
    g+=(gm*0.24+pg*0.55*fm)/0.09*step(0.001,ms.g);
    red+=ms.a*(0.5+0.5*f2.a);
    // Gotitas de agua sobre la piel mojada
    float bn=texture2D(uTex,p*0.6+0.13).a;
    bead=smoothstep(0.62,0.7,bn)*ms.b*(1.0-fm);
    wet=max(wet,max(bead,ms.b*0.4)*(1.0-fm));
  }
  red=min(red,1.15);

  // Microrrelieve: la piel tensa pierde textura
  float bump=uSet.w*(1.0-0.8*stretch)*(1.0-0.85*head)*(1.0-0.6*pit)*(1.0-0.82*fm);
  vec2 mn=(fi.rg-0.502)*1.5+(f2.rg-0.502)*0.9;
  vec3 n=normalize(vec3(-g+mn*bump,1.0));
  vec3 ns=normalize(vec3(-g+mn*bump*0.3,1.0));
  vec3 v=normalize(cameraPosition-vW);

  // Color
  vec3 c=uSkin;
  c=mix(c,c*vec3(1.05,0.8,0.76),smoothstep(0.42,0.72,n1)*0.6);
  c*=0.9+0.22*n2;
  // Pecas y manchas: un punto irregular por celda, en dos capas
  float fk=0.0;
  for(int k=0;k<2;k++){
    vec2 q=p*uSpotK*(k==0?1.0:1.9)+float(k)*7.3+(vec2(mi.a,n1)-0.5)*0.5;
    vec2 id=floor(q); vec3 h=fract(sin(vec3(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3)),dot(id,vec2(419.2,371.9))))*43758.5);
    float rr=0.1+0.2*h.z; float dd=length(fract(q)-0.3-0.4*h.xy)+(f2.a-0.5)*0.22;
    fk=max(fk,(1.0-smoothstep(rr*0.6,rr,dd))*step(fract(h.z*7.7),uSet.x)*(0.55+0.45*h.x));
  }
  c=mix(c,uSpot,fk*0.8);
  c*=mix(1.0,0.62+0.42*fi.b,clamp(bump,0.0,1.0)*0.75);
  // Capilares: hilos finos cerca de lo inflamado
  float cap=1.0-smoothstep(0.0,0.035,abs(mi.a-0.5+(fi.a-0.5)*0.12));
  c=mix(c,uDeep,clamp(red*0.62+cap*red*0.35,0.0,0.88));
  c=mix(c,c*1.18+0.05,clamp(press*1.6,0.0,0.55));
  c=mix(c,uDeep*0.75,rimh*0.55);
  // La cabeza es translúcida: borde enrojecido, vetas y venitas en las grandes
  float vein=1.0-smoothstep(0.0,0.03,abs(mi.a-0.5+(f2.a-0.5)*0.1));
  hc=mix(hc,hc*vec3(1.0,0.86,0.62),smoothstep(0.4,0.7,f2.a)*0.5);
  hc=mix(hc,uDeep,vein*0.4*(1.0-smoothstep(0.75,1.0,head*stretch)));
  c=mix(c,hc,head*0.96);
  c=mix(c,uDeep*vec3(0.42,0.2,0.22),clamp(pit*1.15,0.0,0.95));

  float dirt=ms.r*(0.35+0.65*smoothstep(0.4,0.62,mi.a*0.55+f2.a*0.5));
  c=mix(c,c*vec3(0.46,0.37,0.25)+vec3(0.02,0.018,0.0),dirt*0.85);
  c=mix(c,c*0.86,ms.b*0.5*(1.0-fm));
  c=mix(c,vec3(0.93,0.96,1.0)*(0.9+0.1*fi.b),fm);

  // Luz con dispersión bajo la piel: el rojo atraviesa más la sombra
  vec3 l1=normalize(uL1);
  vec3 l2=normalize(vec3(0.75,-0.5,0.55));
  float d1=dot(ns,l1), d2=dot(ns,l2);
  vec3 w=mix(vec3(0.42,0.2,0.14),vec3(0.55,0.42,0.3),head);
  w=mix(w,vec3(0.5,0.52,0.6),fm);
  vec3 dif=pow(clamp((d1+w)/(1.0+w),0.0,1.0),vec3(1.25))*vec3(1.0,0.96,0.9)*2.0;
  dif+=clamp((d2+w)/(1.0+w),0.0,1.0)*vec3(0.42,0.5,0.66)*0.5;
  dif+=vec3(0.17,0.12,0.13);
  float ao=1.0/(1.0+shade*1.5);
  dif*=mix(vec3(1.0),vec3(ao*1.08,ao*0.94,ao*0.92),1.0-head);
  vec3 col=c*dif;

  // Brillos
  float oil=uSet.y*(0.45+0.9*n1);
  float glo=clamp(oil*0.5+stretch*0.5+wet,0.0,1.0)*(1.0-0.85*fm);
  float r=mix(0.56,0.2,glo);
  float cav=mix(fi.b,1.0,max(head,stretch*0.7));
  vec3 nh=normalize(mix(ns,n,0.6));
  float sp=ggx(nh,v,l1,r)*max(d1,0.0)*2.4+ggx(nh,v,l2,r)*max(d2,0.0)*0.9;
  col+=sp*cav*ao*(0.5+0.8*glo);
  vec3 rf=reflect(-v,mix(ns,n,0.25*(1.0-head)));
  float box=softbox(rf,vec2(-0.62,0.75),vec2(0.24,0.34),0.09+0.2*(1.0-glo))
           +0.35*softbox(rf,vec2(0.95,-0.6),vec2(0.16,0.3),0.14);
  float fr=0.05+0.95*pow(1.0-max(dot(ns,v),0.0),5.0);
  col+=box*(0.05+0.55*max(wet,stretch*0.42)+0.12*oil*cav);
  col+=fr*vec3(0.85,0.7,0.72)*0.35*(0.3+glo);

  col=mix(col,col*vec3(1.25,0.82,0.78),uFever*(0.55+0.45*sin(uTime*9.0)));
  col=mix(vec3(dot(col,vec3(0.3,0.55,0.15))),col,uSat);
  vec2 vg=vP/uView; col*=1.0-0.34*smoothstep(0.35,1.5,dot(vg,vg));
  gl_FragColor=vec4(col,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function createSkin() {
  const v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4())
  const uniforms = {
    uA: { value: v4(MAX_BUMPS) }, uB: { value: v4(MAX_BUMPS) }, uC: { value: v4(MAX_BUMPS) }, uF: { value: v4(MAX_PRESS) },
    uTex: { value: bakePores() },
    uSkin: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uSpot: { value: new THREE.Color() },
    uL1: { value: new THREE.Vector3(-0.5, 0.62, 0.62) },
    uMask: { value: null }, uMaskS: { value: new THREE.Vector2(0.1, 0.05) }, uShave: { value: 0 },
    uView: { value: new THREE.Vector2(4, 8) }, uSet: { value: new THREE.Vector4() }, uSat: { value: 0.8 }, uSpotK: { value: 0.3 }, uFever: { value: 0 }, uTime: { value: 0 },
  }
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat)
  mesh.frustumCulled = false
  return {
    mesh, uniforms,
    resize(w, h) {
      mesh.geometry.dispose()
      const cell = Math.max(0.12, Math.sqrt((w * h) / 26000))
      mesh.geometry = new THREE.PlaneGeometry(w, h, Math.round(w / cell), Math.round(h / cell))
    },
    setZone(z) {
      uniforms.uSkin.value.set(z.skin); uniforms.uDeep.value.set(z.deep); uniforms.uSpot.value.set(z.spot)
      uniforms.uSpotK.value = z.spotK || 1.2
      uniforms.uSat.value = z.sat || 0.78
      uniforms.uSet.value.set(z.spots, z.oil, z.pore, z.bump)
    },
    dispose() { mesh.geometry.dispose(); uniforms.uTex.value.dispose(); mat.dispose() },
  }
}
