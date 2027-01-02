import * as THREE from 'three';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';

const vertexShader = `
varying vec2 vU;
void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

const fragmentShader = `
uniform sampler2D tDiffuse;
uniform float uT, uA, uAsp, uBlur;
varying vec2 vU;

// A water sample is vec3(height gradient, height). height > 0 means water.
const vec3 DRY = vec3(0., 0., -1.);

vec3 hh(vec2 p){
  vec3 q = fract(p.xyx * vec3(.1031, .103, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}

// Smooth max: drops that touch pull into one shape.
vec3 merge(vec3 a, vec3 b){
  float h = clamp(.5 + .5 * (a.z - b.z) / .004, 0., 1.);
  vec3 r = mix(b, a, h);
  r.z += .004 * h * (1. - h);
  return r;
}

// One drop. d = offset from its centre, r = radius (screen-height units).
vec3 cap(vec2 d, float r, vec2 seed){
  d += r * .09 * sin(d.yx / r * 2.6 + seed * 6.28);   // irregular contact line
  d.x *= 1. + .16 * clamp(d.y / r, -1., 1.);          // gravity: heavier bottom
  vec2 n = d / r;
  return vec3(-2. * n, r * (1. - dot(n, n)));
}

// Drops that land, sit, then shrink away.
vec3 sitting(vec2 uv, float sc, float rate, float density, float rMin, float rMax){
  vec2 g = uv * sc, id = floor(g), f = fract(g) - .5;
  vec3 r = hh(id);
  float t = uT * rate * (.6 + r.z) + r.x * 9., k = fract(t);
  vec3 s = hh(id + floor(t) * 17.);
  float life = smoothstep(0., .06, uA * density - s.z)
             * smoothstep(0., .008, k) * (1. - smoothstep(.55, 1., k));
  if(life < .02) return DRY;
  float u = fract(s.z * 71.3), rad = mix(rMin, rMax, u * u);   // many small, few big
  vec2 c = (s.xy - .5) * 2. * (.5 - rad * 1.2);
  return cap((f - c) / sc, rad / sc * sqrt(life), s.xy);
}

// The crooked line a running drop follows down the glass.
float path(float y, float seed){
  return .006 * sin(y * 17. + seed * 40.) + .0035 * sin(y * 43. + seed * 90.);
}

// One drop per column: sticks, runs, sticks, and leaves beads behind.
vec3 sliding(vec2 uv, float cols, float rMin, float rMax, float period, float density, inout float wipe){
  float col = floor(uv.x * cols);
  vec3 r = hh(vec2(col, cols));
  float t = uT / (period * (.7 + .6 * r.x)) + r.y * 9., cyc = floor(t), k = fract(t);
  vec3 s = hh(vec2(col, cyc + cols * 7.));
  float alive = smoothstep(0., .08, uA * density - s.z);
  if(alive < .02) return DRY;

  // stick-slip motion: it pauses and runs, but never moves upward
  float p = min(k / .72, 1.) * 6.;
  float hold = .15 + .6 * hh(vec2(floor(p) + cyc * 7., col)).x;
  float m = clamp((fract(p) - hold) / (1. - hold), 0., 1.);
  float yd = 1.08 - 1.16 * (floor(p) + m * m * (3. - 2. * m)) / 6.;

  float R = mix(rMin, rMax, s.x) * sqrt(alive);
  float x0 = (col + .5) / cols + (s.y - .5) * max(0., 1. / cols - 2.4 * rMax - .019);
  vec2 d = uv - vec2(x0 + path(yd, s.y), yd);
  d.y /= 1. + 1.2 * m * (1. - m);                      // stretches while running
  vec3 w = cap(d, R, s.xy);

  // beads are fixed to the glass; they do not travel with the drop
  float sp = rMax * 1.4, id = floor(uv.y / sp);
  vec3 u = hh(vec2(id, col + cyc * 13. + cols));
  float br = R * (.24 + .3 * u.x * u.x);
  float by = (id + .5) * sp + (u.y - .5) * max(0., sp - 2.4 * br);
  float fade = 1. - smoothstep(.08, .27, max(k - (1.08 - by) / 1.16 * .72, 0.));
  if(by > yd + 1.6 * R && u.z < .8 && fade > .02){
    vec2 bc = vec2(x0 + path(by, s.y) + (u.z - .4) * R, by);
    w = merge(w, cap(uv - bc, br * sqrt(fade), u.yz));
  }

  // the strip just swept clean of fog and tiny drops
  float age = max(k - (1.08 - uv.y) / 1.16 * .72, 0.);
  float swept = (1. - smoothstep(.1, .27, age))
              * (1. - smoothstep(R * .3, R * .95, abs(uv.x - x0 - path(uv.y, s.y))))
              * smoothstep(yd - R, yd + R, uv.y);
  wipe = max(wipe, swept * alive);
  return w;
}

// Fogged-glass blur: 16 taps on a jittered spiral.
vec3 blurred(vec2 uv, float rad){
  float a = hh(gl_FragCoord.xy).x * 6.2832;
  vec3 c = vec3(0.);
  for(int i = 0; i < 16; i++){
    float f = float(i), th = f * 2.39996 + a;
    c += texture2D(tDiffuse, uv + vec2(cos(th) / uAsp, sin(th)) * rad * sqrt((f + .5) / 16.)).rgb;
  }
  return c / 16.;
}

void main(){
  vec2 uv = vec2(vU.x * uAsp, vU.y);
  float px = fwidth(vU.y), wipe = 0.;

  vec3 run = sliding(uv, 7., .015, .024, 6., .55, wipe);
  run = merge(run, sliding(uv + vec2(.041, 0.), 13., .008, .013, 11., .5, wipe));
  vec3 sit = merge(sitting(uv, 9., .06, .4, .07, .24),
             merge(sitting(uv + 3.7, 22., .09, .55, .08, .3),
                   sitting(uv + 7.1, 55., .12, .5, .1, .26)));
  sit.z -= wipe * .05;                                 // running drops sweep up small ones
  vec3 w = merge(sit, run);

  float mask = smoothstep(0., 2.5 * px, w.z);          // crisp, anti-aliased edge
  vec2 n = -.5 * w.xy;                                 // 0 at the centre, 1 at the rim
  n /= max(length(n), 1.);

  // light colour comes from the sky, so drops don't glow in dark scenes
  vec3 sky = min((texture2D(tDiffuse, vec2(.2, .93)).rgb
                + texture2D(tDiffuse, vec2(.5, .93)).rgb
                + texture2D(tDiffuse, vec2(.8, .93)).rgb) / 3., 1.5);

  float fog = uBlur * uA * (1. - wipe);
  vec3 col = fog > .01 ? blurred(vU, .007 * fog) : texture2D(tDiffuse, vU).rgb;
  col = mix(col, col * .955 + sky * .045, min(fog, 1.));                 // thin wet film
  col *= 1. - .18 * smoothstep(-.005, 0., w.z) * smoothstep(0., .6, -n.y);  // contact shadow

  if(mask > 0.){
    float q = length(n);
    vec2 off = -n * (.03 + .05 * q * q * q);           // tiny fisheye: image is flipped
    off.x /= uAsp;
    vec3 d = vec3(texture2D(tDiffuse, vU + off * 1.015).r,
                  texture2D(tDiffuse, vU + off).g,
                  texture2D(tDiffuse, vU + off * .985).b);
    d *= 1. - .48 * smoothstep(.62, 1., q);            // dark rim
    float caustic = smoothstep(.2, .75, -n.y) * (1. - smoothstep(.6, .95, q));
    d += (d * .5 + sky * .2) * caustic;                // light gathers at the bottom
    d += sky * .9 * (1. - smoothstep(.04, .2, length(n - vec2(-.25, .5))));  // glint
    col = mix(col, d, mask);
  }
  gl_FragColor = vec4(col, 1.);
}`;

export function createDroplets(){
  const pass = new ShaderPass({
    uniforms: {tDiffuse:{value:null}, uT:{value:0}, uA:{value:0}, uAsp:{value:1}, uBlur:{value:1}},
    vertexShader, fragmentShader
  });
  const U = pass.uniforms;
  let wet = 0;
  return {pass, update(dt, time, rain, aspect){
    wet = THREE.MathUtils.clamp(wet + dt * (rain > .05 ? (rain - wet) * .5 : -.12), 0, 1);
    U.uT.value = time % 1000;
    U.uA.value = wet;
    U.uAsp.value = aspect;
    pass.enabled = wet > .01;
  }};
}