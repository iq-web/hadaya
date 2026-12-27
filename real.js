// What makes the models look real: surface detail that needs no picture files, and fur.
import * as THREE from './three.js';

let tex; // one small tiling picture holds four kinds of roughness: grain, weave, blotches, dents
function detail() { if (tex) return tex; const S = 256, d = new Uint8Array(S * S * 4), rnd = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const vn = (x, y, p, s) => { x *= p; y *= p; const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const h = (i, j) => rnd((a + i) % p, (b + j) % p, s); return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v; };
  const dots = Array.from({ length: 90 }, (_, i) => [rnd(i, 1, 9), rnd(i, 2, 9), .018 + rnd(i, 3, 9) * .04]);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i / S, y = j / S, k = (j * S + i) * 4; const r = vn(x, y, 16, 1) * .3 + vn(x, y, 40, 2) * .35 + vn(x, y, 96, 3) * .35, b = vn(x, y, 3, 4) * .5 + vn(x, y, 7, 5) * .3 + vn(x, y, 15, 6) * .2; const tx = x * 32, ty = y * 32, over = (Math.floor(tx) + Math.floor(ty)) % 2, sx = Math.sin((tx % 1) * Math.PI), sy = Math.sin((ty % 1) * Math.PI), g = (over ? sx * (.55 + .45 * sy) : sy * (.55 + .45 * sx)) * .85 + r * .15; let a = 1; for (const [p, q, w] of dots) { let u = Math.abs(x - p), v = Math.abs(y - q); u = Math.min(u, 1 - u); v = Math.min(v, 1 - v); const l = Math.hypot(u, v) / w; if (l < 1) a = Math.min(a, l * l * (3 - 2 * l)); } d[k] = r * 255; d[k + 1] = g * 255; d[k + 2] = b * 255; d[k + 3] = a * 255; }
  tex = new THREE.DataTexture(d, S, S); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true; return tex; }

// kind: [how fine, grain, weave, blotch, dents, depth, colour change, shine change]
const KIND = { plastic: [1.1, .25, 0, .3, 0, .003, .05, .14], matte: [1.5, .8, 0, .3, .1, .009, .12, .12], metal: [.9, .35, 0, .25, .1, .0022, .07, .26], cloth: [1.7, .2, 1, 0, 0, .012, .1, .1], denim: [2.6, .3, 1, .2, 0, .011, .26, .1], skin: [4.2, .8, 0, .1, 0, .0011, .035, .1], dough: [1.35, .7, 0, .6, 1, .03, .34, .2], clay: [1.2, .8, 0, .5, .5, .016, .26, .16], peel: [2.4, .3, 0, .4, .7, .009, .2, .16], leaf: [1.4, .6, 0, .9, 0, .02, .36, .2], snow: [1.3, 1, 0, .6, 0, .018, .03, .1], wax: [.8, .15, 0, .8, .1, .009, .07, .16], moon: [.36, .35, 0, .7, 1.2, .06, .3, .1], coal: [1.6, 1, 0, .5, .8, .04, .4, .5], bread: [.95, .6, 0, 1, .5, .024, .6, .15], leather: [3, .3, 0, .2, 1, .0042, .1, .15] };
export function grain(m, kind) { const k = KIND[kind], prev = m.onBeforeCompile, f = v => v.toFixed(5);
  m.onBeforeCompile = (s, r) => { prev?.call(m, s, r); s.uniforms.grainT = { value: detail() };
    s.vertexShader = 'varying vec3 vGp,vGn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp=position;vGn=normal;');
    s.fragmentShader = 'uniform sampler2D grainT;varying vec3 vGp,vGn;vec4 gH;float gB;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 w=pow(abs(normalize(vGn)),vec3(5.));w/=w.x+w.y+w.z;vec3 q=vGp*${f(k[0])};gH=texture2D(grainT,q.zy)*w.x+texture2D(grainT,q.xz+.37)*w.y+texture2D(grainT,q.xy+.71)*w.z;gB=dot(gH,vec4(${f(k[1])},${f(k[2])},${f(k[3])},${f(k[4])}))*${f(k[5])};diffuseColor.rgb*=1.+(gH.b-.5)*${f(k[6] * 2)}+(gH.r-.5)*${f(k[6])};}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(gH.b+gH.r-1.)*${f(k[7])},.03,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),r1=cross(b,normal),r2=cross(normal,a);float det=dot(a,r1);vec3 g=sign(det)*(dFdx(gB)*r1+dFdy(gB)*r2);normal=normalize(abs(det)*normal-g);}`); };
  m.customProgramCacheKey = () => 'grain-' + kind + (prev ? prev.toString().length : ''); return m; }

// real fur: thin layers around the shape, each a little further out, cut into hairs
const small = matchMedia('(max-width:700px)').matches;
export function fur(o, { len = .07, dens = 62, tip = '#e8b67d', root = '#8a5630', n = small ? 11 : 15, pattern = '', fall = .5 } = {}) {
  const p = o.geometry.parameters || {}, geo = o.geometry.type === 'SphereGeometry' && !p.thetaStart && p.thetaLength > 3 && !o.shaped ? new THREE.SphereGeometry(p.radius, 26, 18) : o.geometry, m = new THREE.MeshStandardMaterial({ roughness: .95, alphaToCoverage: true });
  m.onBeforeCompile = s => { s.uniforms.fT = { value: new THREE.Color(tip) }; s.uniforms.fR = { value: new THREE.Color(root) };
    s.vertexShader = 'varying vec3 vFp,vFn;varying float vFs;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvFs=float(gl_InstanceID+1)/${n.toFixed(1)};vFp=position;vFn=normal;vec3 wv=vec3(sin(position.y*9.+position.z*7.),0.,cos(position.x*8.+position.y*6.))*.22;transformed+=(normal+(vec3(0.,-${fall.toFixed(2)},0.)+wv)*vFs)*vFs*${len.toFixed(4)};`);
    s.fragmentShader = 'varying vec3 vFp,vFn;varying float vFs;uniform vec3 fT,fR;float fh(vec2 q){return fract(sin(dot(q,vec2(12.99,78.23)))*43758.55);}\n' + s.fragmentShader.replace('#include <color_fragment>', `{vec3 a=abs(vFn);vec2 q=(a.x>a.y&&a.x>a.z?vFp.zy:a.y>a.z?vFp.xz:vFp.xy)*${dens.toFixed(1)};vec2 c=floor(q);float h=fh(c),h2=fh(c+7.3);vec2 e=fract(q)-.5-(vec2(h,h2)-.5)*.5;float r=(1.-vFs/(.5+.5*h))*.62+.06;float al=smoothstep(r+.09,r-.09,length(e));if(vFs>.5+.5*h||al<.12)discard;vec3 col=mix(fR,fT,smoothstep(0.,.9,vFs))*(.8+.4*h2);${pattern}diffuseColor=vec4(col,al);}`); };
  m.customProgramCacheKey = () => 'fur' + len + dens + n + pattern + fall; const I = new THREE.InstancedMesh(geo, m, n), id = new THREE.Matrix4(); for (let i = 0; i < n; i++) I.setMatrixAt(i, id); I.frustumCulled = false; I.receiveShadow = true; o.add(I); return o; }

// a canvas turned into a picture for a surface
export function paint(w, h, fn, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
