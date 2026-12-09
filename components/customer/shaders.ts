// GLSL used by the burger scroll scene.

// ───────── Melted cheese: glossy, warm, slowly rippling. Driven by uMelt (0 = fresh slice, 1 = fully melted). ─────────
export const cheeseVert = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying vec3 vC;
varying vec3 vP;
void main() {
  vC = color;
  vP = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = -mv.xyz;
  vN = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}`;

export const cheeseFrag = /* glsl */ `
uniform float uTime;
uniform float uMelt;
uniform vec3 uLightDir;
varying vec3 vN;
varying vec3 vV;
varying vec3 vC;
varying vec3 vP;
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vV);
  vec3 L = normalize(uLightDir);

  // slow molten ripple perturbs the normal
  float w = sin(vP.x * 7.0 + uTime * 0.8) * sin(vP.z * 6.0 - uTime * 0.6);
  float w2 = sin(vP.x * 15.0 - uTime * 1.3 + vP.z * 9.0);
  N = normalize(N + vec3(w * 0.07 + w2 * 0.025, 0.0, w * 0.07 - w2 * 0.025) * uMelt);

  float ndl = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), mix(24.0, 170.0, uMelt)) * mix(0.25, 1.25, uMelt);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);

  vec3 base = vC * (0.38 + 0.9 * ndl);
  vec3 glow = vec3(1.0, 0.45, 0.05) * fres * 0.4 * uMelt;       // sub-surface warmth at grazing angles
  vec3 col = base + glow + vec3(1.0, 0.95, 0.8) * spec + vec3(1.0, 0.9, 0.6) * fres * 0.12;
  col = mix(col, col * vec3(1.08, 0.9, 0.68), (1.0 - uMelt) * 0.3); // a cooler, duller slice before it melts

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// ───────── Steam / heat rising off the hot meat ─────────
export const steamVert = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uIntensity;
uniform float uBaseY;
uniform float uPixelRatio;
varying float vAlpha;
void main() {
  float life = fract(aSeed * 7.31 + uTime * (0.08 + aSeed * 0.07));
  vec3 p = position;
  p.y = uBaseY + life * 2.4;
  p.x += sin(uTime * 0.7 + aSeed * 40.0 + life * 5.0) * 0.22 * life;
  p.z += cos(uTime * 0.6 + aSeed * 31.0 + life * 4.0) * 0.22 * life;
  vAlpha = smoothstep(0.0, 0.18, life) * (1.0 - smoothstep(0.55, 1.0, life)) * uIntensity;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = (28.0 + aSeed * 46.0) * (0.6 + life) * uPixelRatio * (6.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

export const steamFrag = /* glsl */ `
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d) * vAlpha * 0.16;
  if (a < 0.002) discard;
  gl_FragColor = vec4(vec3(1.0, 0.93, 0.82) * 1.0, a);
  #include <colorspace_fragment>
}`;

// ───────── Full-screen background: deep green -> warm ember as the burger is built ─────────
export const bgVert = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}`;

export const bgFrag = /* glsl */ `
uniform float uProgress;
uniform float uTime;
uniform vec2 uRes;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec3 deep = vec3(0.004, 0.02, 0.014);
  vec3 forest = vec3(0.02, 0.09, 0.06);
  vec3 ember = vec3(0.16, 0.06, 0.012);
  vec3 sage = vec3(0.17, 0.32, 0.22);

  float p = clamp(uProgress, 0.0, 1.0);
  vec3 top = mix(forest, ember, smoothstep(0.15, 0.85, p));
  vec3 col = mix(deep, top, smoothstep(0.0, 1.0, vUv.y * 1.1 + 0.1));

  // warm glow that sits behind the burger and drifts with progress
  vec2 g = vUv - vec2(0.62 - 0.22 * p, 0.46);
  g.x *= uRes.x / uRes.y;
  float glow = exp(-dot(g, g) * 3.2);
  col += mix(sage, vec3(0.5, 0.2, 0.04), smoothstep(0.1, 0.8, p)) * glow * 0.55;

  // slow haze bands
  float hz = sin(vUv.y * 7.0 + uTime * 0.15 + p * 6.0) * 0.5 + 0.5;
  col += vec3(0.02, 0.03, 0.025) * hz * (1.0 - vUv.y);

  // vignette + film grain
  float vg = smoothstep(1.15, 0.25, length((vUv - 0.5) * vec2(1.1, 1.0)));
  col *= mix(0.55, 1.0, vg);
  col += (hash(vUv * uRes + fract(uTime)) - 0.5) * 0.018;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;
