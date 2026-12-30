/**
 * A face sculpted in a shader. Ten numbers move the brows, lids, cheeks and mouth, so the seven expressions
 * blend into each other the way the model's scores do.
 */
//            brow in, brow out, brow squeeze, eye open, smile, mouth width, mouth open, sneer, cheeks
const POSES = {
  neutral: [0, 0, 0, 1, 0.08, 0, 0, 0, 0],
  happy: [0.055, 0.045, 0, 0.78, 1, 0.085, 0.3, 0, 1],
  surprise: [0.12, 0.13, 0, 1.5, 0, -0.08, 1, 0, 0],
  sad: [0.1, -0.05, 0.03, 0.66, -0.85, -0.02, 0, 0, 0],
  angry: [-0.09, 0.05, 0.06, 0.66, -0.45, -0.01, 0.05, 0.4, 0],
  fear: [0.11, 0.03, 0.05, 1.4, -0.5, 0.05, 0.42, 0, 0],
  disgust: [-0.06, 0, 0.04, 0.5, -0.6, -0.03, 0.12, 1, 0.6],
};
const TINTS = {
  neutral: [0.22, 0.74, 0.97],
  happy: [1, 0.73, 0.2],
  surprise: [0.66, 0.55, 1],
  sad: [0.36, 0.6, 1],
  angry: [1, 0.4, 0.38],
  fear: [0.86, 0.5, 0.96],
  disgust: [0.36, 0.87, 0.55],
};

const SHAPE = `#version 300 es
precision highp float;
uniform float P[9];
uniform float uTime, uScan, uReveal, uBlink, uScale;
uniform vec2 uTurn, uView, uGaze;
uniform vec3 uTint;
in vec4 at;
out vec4 vColor;

float bell(float x, float y, float sx, float sy) { return exp(-x * x / (sx * sx) - y * y / (sy * sy)); }

float halfWidth(float y) {
  float h = y > 0.25 ? (y - 0.25) / 0.98 : (0.25 - y) / 1.3;
  return 0.77 * sqrt(max(0.0, 1.0 - pow(h, 2.8))) * mix(1.0, 0.84, smoothstep(-0.1, -0.8, y));
}
float mouthHalf() { return 0.235 + P[5]; }
float mouthLine(float x) { float k = x / mouthHalf(); return -0.52 + P[4] * (0.1 * min(k * k, 1.6) - 0.02); }
float gap(float x) { float k = x / (mouthHalf() * 0.94); return P[6] * 0.13 * sqrt(max(0.0, 1.0 - k * k)); }

float relief(float x, float y) {
  float ax = abs(x), r = 0.0;
  float bridge = 0.09 * smoothstep(0.36, 0.1, y) + 0.17 * smoothstep(0.14, -0.24, y);
  r += bridge * smoothstep(-0.375, -0.285, y) * exp(-x * x / pow(mix(0.062, 0.1, smoothstep(0.1, -0.25, y)), 2.0));
  r += 0.085 * bell(ax - 0.112, y + 0.285 - 0.02 * P[7], 0.052, 0.05);
  r -= 0.115 * bell(ax - 0.27, y - 0.09, 0.16, 0.1);
  r += 0.085 * bell(ax - 0.29, y - 0.07, 0.115, 0.07);
  r += 0.055 * bell(ax - 0.3, y - 0.25 - mix(P[0], P[1], smoothstep(0.1, 0.45, ax)), 0.2, 0.06);
  r += 0.03 * P[2] * 12.0 * bell(ax - 0.05, y - 0.22, 0.03, 0.08);
  r += (0.05 + 0.055 * P[8]) * bell(ax - 0.4, y + 0.14 - 0.05 * P[8], 0.17, 0.14);
  vec2 a = vec2(0.17, -0.25), b = vec2(mouthHalf() + 0.09, mouthLine(mouthHalf()) - 0.02), q = vec2(ax, y);
  float fold = distance(q, a + (b - a) * clamp(dot(q - a, b - a) / dot(b - a, b - a), 0.0, 1.0));
  r -= (0.012 + 0.045 * max(P[4], 0.0) + 0.04 * P[7]) * exp(-fold * fold / 0.0011);
  float m = mouthLine(x), g = gap(x), env = smoothstep(mouthHalf() * 1.12, mouthHalf() * 0.55, ax);
  r += 0.055 * bell(x, y + 0.52, 0.3, 0.17);
  r += env * 0.06 * exp(-pow((y - m - g * 0.55 - 0.045 - 0.02 * P[7]) / 0.036, 2.0));
  r += env * 0.07 * exp(-pow((y - m + g * 1.05 + 0.052) / 0.042, 2.0));
  r -= env * 0.05 * exp(-pow((y - m) / 0.016, 2.0)) * (1.0 - min(P[6] * 3.0, 1.0));
  float inside = smoothstep(0.0, 0.03, min(m + g * 0.55 - y, y - m + g * 1.05)) * step(0.001, g);
  r -= 0.24 * inside * min(P[6] * 2.5, 1.0);
  r -= 0.035 * bell(x, y + 0.69 + 0.07 * P[6], 0.15, 0.045);
  r += 0.085 * bell(x, y + 0.86 + 0.05 * P[6], 0.17, 0.11);
  return r;
}

vec3 face(float a, float y) {
  float w = halfWidth(y), h = y > 0.15 ? (y - 0.15) / 1.09 : (0.15 - y) / 1.2;
  float x = w * sin(a);
  float z = 0.82 * sqrt(max(0.0, 1.0 - pow(h, 3.0))) * sign(cos(a)) * pow(abs(cos(a)), 0.85);
  z += relief(x, y) * smoothstep(0.1, 0.55, cos(a));
  return vec3(x, y - P[6] * 0.07 * smoothstep(-0.5, -0.85, y), z);
}
vec3 onFace(vec2 q, float lift) {
  vec3 p = face(asin(clamp(q.x / halfWidth(q.y), -1.0, 1.0)), q.y);
  p.z += lift;
  return p;
}
vec3 turn(vec3 p) {
  float c = cos(uTurn.x), s = sin(uTurn.x);
  p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
  c = cos(uTurn.y); s = sin(uTurn.y);
  return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
}
vec4 project(vec3 p) {
  float d = 5.4 - p.z;
  return vec4(p.xy * uView * 4.0, (d - 5.0) * 0.4 * d * 0.5, d);
}
/** Surface point with its light: a key from the upper left, a rim along the edges, and the passing scan line. */
vec3 lit(float a, float y, out float light, out float scan) {
  vec3 p = face(a, y), q = turn(p);
  vec3 n = normalize(cross(turn(face(a + 0.012, y)) - q, turn(face(a, y + 0.012)) - q));
  float facing = max(n.z, 0.0);
  light = 0.07 + 0.78 * pow(max(dot(n, normalize(vec3(-0.5, 0.62, 0.72))), 0.0), 1.6) + 0.26 * pow(max(dot(n, normalize(vec3(0.85, -0.1, 0.4))), 0.0), 1.8) + 0.55 * pow(1.0 - facing, 3.0);
  light *= smoothstep(1.75, 1.2, abs(a)) * smoothstep(-1.04, -0.86, y);
  scan = exp(-pow((y - uScan) / 0.05, 2.0)) + 0.35 * exp(-pow((y - uScan) / 0.2, 2.0));
  light *= smoothstep(0.0, 0.12, uReveal - (1.2 - y) * 0.42);
  return q;
}
`;

const DOTS = `${SHAPE}
vec2 lid(float t, float side, float top) {
  float open = P[3] * uBlink;
  float x = side * (0.29 + 0.128 * cos(t * 3.14159));
  float bow = sin(t * 3.14159);
  return vec2(x, 0.065 + 0.012 * side * cos(t * 3.14159) * side + bow * (top > 0.5 ? 0.062 * open : -0.036 * min(open, 1.2) + 0.03 * P[8]));
}
void main() {
  float kind = at.z, t = at.x, side = at.y, seed = at.w, size = 2.0, light = 1.0, scan = 0.0, glow = 0.0;
  vec3 p;
  if (kind < 0.5) {
    p = lit(at.x, at.y, light, scan);
    size = 1.0 + 1.5 * light + 1.6 * scan;
    light = light * 0.9 + scan * 0.75 * smoothstep(1.7, 1.1, abs(at.x));
  } else if (kind < 8.5) {
    vec2 q;
    if (kind < 1.5) {
      float w = mix(0.03, 0.008, t) * seed;
      q = vec2(side * (mix(0.095, 0.46, t) - P[2] * (1.0 - t)), 0.225 + 0.07 * sin(t * 2.3) - 0.03 * t + mix(P[0], P[1], t) + w);
      size = 2.0; light = 0.62;
    } else if (kind < 2.5) { q = lid(t, side, 1.0); size = 2.5; light = 0.95; }
    else if (kind < 3.5) { q = lid(t, side, 0.0); size = 1.7; light = 0.6; }
    else if (kind < 4.5) {
      float r = seed < 0.0 ? 0.017 * -seed : 0.043;
      q = vec2(side * 0.29, 0.075) + uGaze * vec2(0.04, 0.02) + r * vec2(cos(t), sin(t));
      float top = lid(acos(clamp((abs(q.x) - 0.29) / 0.128, -1.0, 1.0)) / 3.14159, side, 1.0).y;
      float low = lid(acos(clamp((abs(q.x) - 0.29) / 0.128, -1.0, 1.0)) / 3.14159, side, 0.0).y;
      light = step(low, q.y) * step(q.y, top); size = 2.1; glow = 0.45;
    } else {
      float x = t * mouthHalf(), g = gap(x), m = mouthLine(x), e = sqrt(max(0.0, 1.0 - t * t));
      float cupid = 0.075 * e - 0.016 * exp(-t * t / 0.02);
      q = vec2(x, kind < 5.5 ? m + g * 0.55 + cupid + 0.03 * P[7] * e : kind < 6.5 ? m + g * 0.55 : kind < 7.5 ? m - g * 1.05 : m - g * 1.05 - 0.1 * e);
      size = kind < 5.5 || kind > 7.5 ? 1.8 : 2.2; light = kind < 5.5 || kind > 7.5 ? 0.5 : 0.85;
    }
    p = turn(onFace(q, 0.02));
    scan = exp(-pow((q.y - uScan) / 0.05, 2.0));
    light *= smoothstep(0.55, 0.9, uReveal);
  } else if (kind < 9.5) {
    float w = halfWidth(uScan) + 0.3;
    p = turn(vec3(w * cos(t), uScan, w * 1.02 * sin(t)));
    light = (0.28 + 0.55 * smoothstep(-0.4, 0.9, sin(t))) * smoothstep(-1.02, -0.8, uScan) * smoothstep(1.25, 1.0, uScan) * step(0.99, uReveal);
    size = 1.6; glow = 0.4;
  } else {
    float angle = at.x + uTime * 0.03 * (0.4 + seed), r = 1.15 + 0.75 * seed;
    p = turn(vec3(r * cos(angle), at.y + 0.04 * sin(uTime * 0.6 + seed * 20.0), r * sin(angle) * 0.9 - 0.1));
    light = 0.16 + 0.3 * pow(seed, 3.0); size = 1.2 + seed;
  }
  vColor = vec4(mix(uTint, vec3(1.0), clamp(glow + scan * 0.6 + (light - 0.6) * 0.5, 0.0, 0.9)), clamp(light, 0.0, 1.0));
  gl_Position = project(p);
  gl_PointSize = size * uScale;
}`;

const SKIN = `${SHAPE}
void main() {
  float light, scan;
  vec3 p = lit(at.x, at.y, light, scan);
  p.z -= at.z;
  vColor = at.z > 0.0 ? vec4(uTint * light * 0.2, smoothstep(1.7, 1.35, abs(at.x))) : vec4(uTint, light * 0.42 + scan * 0.22 * smoothstep(1.6, 1.1, abs(at.x)));
  gl_Position = project(p);
}`;

const ROUND = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 color;
void main() {
  float a = vColor.a * smoothstep(0.5, 0.18, distance(gl_PointCoord, vec2(0.5)));
  color = vec4(vColor.rgb * a, a * 0.5);
}`;
const FLAT = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 color;
uniform float uSolid;
void main() { color = uSolid > 0.5 ? vec4(vColor.rgb * vColor.a, vColor.a) : vec4(vColor.rgb * vColor.a, vColor.a * 0.4); }`;

const SIDE = 1.75;
const across = (i, n, lo, hi) => lo + ((hi - lo) * i) / (n - 1);

function points() {
  const out = [];
  const line = (n, make) => { for (let i = 0; i < n; i++) out.push(...make(i / (n - 1), i)); };
  const [cols, rows] = [104, 118];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) out.push(across(c + (r % 2) / 2, cols, -SIDE, SIDE), across(r, rows, -1.02, 1.2), 0, 0);
  for (const side of [-1, 1]) {
    for (const lane of [-1, -0.5, 0, 0.5, 1]) line(60, (t) => [t, side, 1, lane]);
    line(70, (t) => [t, side, 2, 0]);
    line(60, (t) => [t, side, 3, 0]);
    line(44, (t) => [t * 6.283, side, 4, 1]);
    for (const r of [0.3, 0.75, 1.1]) line(14, (t) => [t * 6.283, side, 4, -r]);
  }
  for (const kind of [5, 6, 7, 8]) line(120, (t) => [t * 2 - 1, 0, kind, 0]);
  line(420, (t) => [t * 6.283, 0, 9, 0]);
  // A fixed pseudo-random spread, so every visit draws the same picture
  line(170, (_, i) => [i * 2.399, ((i * 0.618) % 1) * 2.6 - 1.2, 10, (i * 0.7549) % 1]);
  return new Float32Array(out);
}

function grid(cols, rows, depth) {
  const vertices = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) vertices.push(across(c, cols, -SIDE, SIDE), across(r, rows, -1.04, 1.21), depth, 0);
  return new Float32Array(vertices);
}
function triangles(cols, rows) {
  const index = [];
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
    const i = r * cols + c;
    index.push(i, i + 1, i + cols, i + 1, i + cols + 1, i + cols);
  }
  return new Uint16Array(index);
}
function wires(cols, rows) {
  const index = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c;
    if (c < cols - 1) index.push(i, i + 1);
    if (r < rows - 1) index.push(i, i + cols);
    if (c < cols - 1 && r < rows - 1) index.push(...((r + c) % 2 ? [i, i + cols + 1] : [i + 1, i + cols]));
  }
  return new Uint16Array(index);
}

function program(gl, vertex, fragment) {
  const made = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.bindAttribLocation(made, 0, 'at');
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
    throw new Error(made && (gl.getAttachedShaders(made).map((s) => gl.getShaderInfoLog(s)).join('\n') || gl.getProgramInfoLog(made)));
  }
  const at = {};
  for (const name of ['P', 'uTime', 'uScan', 'uReveal', 'uBlink', 'uScale', 'uTurn', 'uView', 'uGaze', 'uTint', 'uSolid']) at[name] = gl.getUniformLocation(made, name);
  return { made, at };
}

/** The pose for a set of weights such as {happy: 0.8, neutral: 0.2}. */
export function poseFor(weights) {
  const entries = Object.entries(weights).filter(([name]) => POSES[name]);
  const total = entries.reduce((sum, [, w]) => sum + w, 0) || 1;
  const blend = (table, size) => Array.from({ length: size }, (_, i) => entries.reduce((sum, [name, w]) => sum + (w / total) * table[name][i], 0));
  return { shape: blend(POSES, 9), tint: blend(TINTS, 3) };
}

export function createFace(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const dots = program(gl, DOTS, ROUND);
  const skin = program(gl, SKIN, FLAT);

  const buffer = (data, index) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    if (index) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    }
    return { vao, count: index ? index.length : data.length / 4 };
  };
  const cloud = buffer(points());
  const solid = buffer(grid(80, 100, 0.02), triangles(80, 100));
  const wire = buffer(grid(30, 38, 0), wires(30, 38));

  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    draw({ shape, tint, time, scan, reveal, blink, turn, gaze }) {
      const { width, height } = canvas;
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const side = Math.min(width, height * 0.92);
      const start = ({ made, at }) => {
        gl.useProgram(made);
        gl.uniform1fv(at.P, shape);
        gl.uniform1f(at.uTime, time);
        gl.uniform1f(at.uScan, scan);
        gl.uniform1f(at.uReveal, reveal);
        gl.uniform1f(at.uBlink, blink);
        gl.uniform1f(at.uScale, Math.max(1, side / 560));
        gl.uniform2f(at.uTurn, ...turn);
        gl.uniform2f(at.uGaze, ...gaze);
        gl.uniform2f(at.uView, side / width, side / height);
        gl.uniform3f(at.uTint, ...tint);
      };
      start(skin);
      gl.uniform1f(skin.at.uSolid, 1);
      gl.bindVertexArray(solid.vao);
      gl.drawElements(gl.TRIANGLES, solid.count, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(false);
      gl.uniform1f(skin.at.uSolid, 0);
      gl.bindVertexArray(wire.vao);
      gl.drawElements(gl.LINES, wire.count, gl.UNSIGNED_SHORT, 0);
      start(dots);
      gl.bindVertexArray(cloud.vao);
      gl.drawArrays(gl.POINTS, 0, cloud.count);
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
