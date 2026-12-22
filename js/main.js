const vertexSource = `
attribute vec4 aFromPoint, aFromAnchor, aToPoint, aToAnchor;
attribute float aSeed;
uniform float uFlat, uMix, uTime, uAspect, uDpr, uFromShape, uToShape, uStop;
uniform vec3 uFromPlace, uToPlace;
uniform vec2 uPointer, uTilt;
varying vec3 vColor;
varying float vAlpha;

// Every scene returns a position plus glow (amber: work happening now) and fade (visibility).
struct Particle { vec3 position; float glow; float fade; };

mat2 spin(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
float bump(float x, float width) { return exp(-(x * x) / (width * width)); }
float window(float open, float close, float soft, float x) {
  return smoothstep(open, open + soft, x) * (1.0 - smoothstep(close, close + soft, x));
}

Particle autoscale(vec3 p, vec3 q, float kind, float startsAt) {
  float cycle = fract(uTime / 12.0);
  float load = smoothstep(0.03, 0.45, cycle) * (1.0 - smoothstep(0.82, 1.0, cycle));
  float on = startsAt < 0.01 ? 1.0 : smoothstep(startsAt, startsAt + 0.12, load * 1.15);
  if (kind > 0.5) {
    float travel = fract(aSeed * 7.0 + uTime * 0.35);
    return Particle(mix(p, q * on, travel), 1.0, sin(travel * 3.14159));
  }
  float crowded = startsAt < 0.01 ? 1.0 - load : 0.0;
  return Particle(p - q * (1.0 - on), max(on * (1.0 - on) * 3.0, crowded), mix(0.06, 1.0, on));
}

Particle geo(vec3 p, vec3 q, float kind) {
  float signal = 1.5708 - uTime * 0.8;
  if (kind > 0.5 && kind < 1.5) {
    float angle = p.x - uTime * 0.15;
    float toStation = abs(fract(angle / 1.5708 + 0.5) - 0.5);
    float glow = pow(0.5 + 0.5 * cos(angle - signal), 14.0);
    float radius = 0.8 + p.y;
    return Particle(vec3(cos(angle) * radius, sin(angle) * radius, p.z), glow, smoothstep(0.2, 0.25, toStation));
  }
  float arrival = pow(0.5 + 0.5 * cos(atan(q.y, q.x) - signal), 14.0);
  vec3 local = p - q;
  if (kind > 2.5) local.xz = spin(uTime * 0.6) * local.xz;
  else if (kind > 1.5) local.y = local.y * (0.65 + 0.35 * arrival) - 0.2;
  return Particle(q + local, arrival, 1.0);
}

Particle agent(vec3 p, vec3 q, float kind, float b) {
  float cycle = fract(uTime / 6.0);
  float turn = floor(uTime / 6.0);
  float chosen = step(mod(b + turn * 3.0, 4.0), 0.5);
  float ending = 1.0 - smoothstep(0.95, 1.0, cycle);
  if (kind < 0.5) return Particle(p, chosen * window(0.02, 0.5, 0.06, cycle), 0.75);
  if (kind < 1.5) {
    float travel = clamp(cycle * 4.0 - 0.3 - aSeed * 0.9, 0.0, 1.0);
    return Particle(mix(p, q, travel), 1.0, chosen * step(0.001, travel) * step(travel, 0.999));
  }
  if (kind < 2.5) {
    float busy = window(0.18, 0.75, 0.1, cycle);
    p.xz = spin(uTime * 0.8) * p.xz;
    return Particle(p * (1.0 + 0.12 * busy), busy * 0.8, 1.0);
  }
  if (kind < 3.5) {
    float written = (cycle - 0.4) / 0.42;
    return Particle(p, bump(written - b, 0.05), step(b, written) * ending);
  }
  if (kind < 4.5) return Particle(p, 0.0, 0.8);
  float flow = fract(aSeed * 9.0 + uTime * 0.9);
  return Particle(mix(p, q, flow), 1.0, window(0.36, 0.78, 0.05, cycle) * 0.8);
}

Particle tenants(vec3 p, vec3 q, float tenant) {
  float cycle = fract(uTime / 11.0);
  float split = window(0.1, 0.9, 0.09, cycle);
  float release = bump(cycle - (0.32 + tenant * 0.14), 0.045);
  vec3 position = q * (1.0 + 0.7 * split) + p * (1.0 - 0.12 * split);
  position.z += release * 0.5;
  position.xz = spin(-0.45 + 0.15 * sin(uTime * 0.4)) * position.xz;
  position.yz = spin(0.3) * position.yz;
  return Particle(position, release, 0.9);
}

Particle migration(vec3 p, vec3 q, vec2 local) {
  float id = fract(sin(dot(q.xy, vec2(12.9898, 78.233))) * 43758.5453);
  float cycle = fract(id + uTime * 0.05);
  float moved = smoothstep(0.4, 0.55, cycle);
  local = spin((id - 0.5) * 2.2 * (1.0 - moved)) * local;
  vec3 position = mix(p, q, moved) + vec3(local, 0.0);
  position.z += sin(moved * 3.14159) * 0.5;
  return Particle(position, sin(moved * 3.14159), window(0.0, 0.95, 0.05, cycle));
}

Particle failover(vec3 p, vec3 q, float kind) {
  float cycle = fract(uTime / 12.0);
  float down = window(0.35, 0.8, 0.05, cycle);
  if (kind < 0.5) return Particle(p, 0.0, 1.0);
  if (kind < 1.5) {
    vec3 scatter = vec3(sin(aSeed * 91.0), cos(aSeed * 47.0), sin(aSeed * 23.0));
    return Particle(p + scatter * down * 0.14, 0.0, 1.0 - down * 0.75);
  }
  if (kind < 2.5) return Particle(p, down * 0.7, 0.45 + 0.55 * down);
  float travel = fract(aSeed * 9.0 + uTime * 0.4);
  float open = kind < 3.5 ? 1.0 : kind < 4.5 ? 1.0 - down : down;
  return Particle(mix(p, q, travel), 1.0, open);
}

Particle career(vec3 p, float stop) {
  float risen = smoothstep(0.0, 1.0, clamp(uStop - stop + 1.0, 0.0, 1.0));
  p.y = -0.75 + (p.y + 0.75) * mix(0.03, 1.0, risen);
  p.xz = spin(-0.3 + 0.1 * sin(uTime * 0.4)) * p.xz;
  p.yz = spin(0.15) * p.yz;
  return Particle(p, bump(uStop - stop, 0.45), mix(0.3, 0.9, risen));
}

Particle envelope(vec3 p, float kind) {
  float open = window(0.12, 0.8, 0.14, fract(uTime / 7.0));
  if (kind > 0.5 && kind < 1.5) {
    p.yz = vec2(0.52, 0.0) + spin(open * 2.8) * (p.yz - vec2(0.52, 0.0));
  } else if (kind > 1.5) {
    p.y += open * 0.6;
    return Particle(p, 0.35 * open, open * step(-0.02, p.y));
  }
  return Particle(p, 0.0, 1.0);
}

Particle workshop(vec3 p, float kind, float b) {
  float cycle = fract(uTime / 14.0);
  float progress = clamp(cycle / 0.55, 0.0, 1.0);
  float ending = 1.0 - smoothstep(0.95, 1.0, cycle);
  float done = window(0.57, 0.95, 0.04, cycle);
  float carved = step(b, progress);
  float fresh = bump(progress - b, 0.03) * carved * (1.0 - done);

  if (kind < 0.5) return Particle(p, fresh, carved * ending);
  if (kind < 1.5) {
    float along = min(progress * 14.0, 13.999);
    float row = floor(along);
    float across = mod(row, 2.0) < 0.5 ? fract(along) : 1.0 - fract(along);
    vec3 tip = vec3(mix(-0.9, 0.5, across), 0.7 - (row + 0.5) / 14.0 * 1.2, 0.0);
    return Particle(tip + p, 0.7, 1.0 - smoothstep(0.54, 0.58, cycle));
  }
  if (kind < 2.5) return Particle(p, fresh, max(0.22 * (1.0 - done), fresh) * ending);
  if (kind < 3.5) return Particle(p, 0.6 + 0.4 * sin(uTime * 4.0 - p.x * 14.0), done);
  return Particle(p, max(fresh, done), carved * ending);
}

Particle missing(vec3 p, float kind) {
  if (kind < 0.5) return Particle(p, 0.0, 0.9);
  float gone = window(0.3, 0.75, 0.2, fract(uTime / 9.0));
  vec3 drift = vec3(sin(aSeed * 91.0), cos(aSeed * 47.0), sin(aSeed * 23.0));
  return Particle(p + drift * gone * 0.45, gone * (1.0 - gone) * 3.0, 1.0 - gone * 0.8);
}

Particle live(vec4 point, vec4 anchor, float shape) {
  // Packed as [px py pz qx] [qy qz a b].
  vec3 p = point.xyz;
  vec3 q = vec3(point.w, anchor.xy);
  float a = anchor.z;
  float b = anchor.w;

  Particle result;
  if (shape < 0.5) result = autoscale(p, q, a, b);
  else if (shape < 1.5) result = geo(p, q, a);
  else if (shape < 2.5) result = agent(p, q, a, b);
  else if (shape < 3.5) result = tenants(p, q, b);
  else if (shape < 4.5) result = migration(p, q, vec2(a, b));
  else if (shape < 5.5) result = failover(p, q, a);
  else if (shape < 6.5) result = career(p, b);
  else if (shape < 7.5) result = envelope(p, a);
  else if (shape < 8.5) result = workshop(p, a, b);
  else result = missing(p, a);

  float sway = shape < 0.5 ? 0.45 : 0.18;
  result.position.xz = spin(uTilt.x + sin(uTime * 0.3) * sway) * result.position.xz;
  result.position.yz = spin(uTilt.y + (shape < 0.5 ? 0.35 : 0.0)) * result.position.yz;
  return result;
}

void main() {
  float m = smoothstep(0.0, 1.0, clamp(uMix * 1.6 - aSeed * 0.6, 0.0, 1.0));
  Particle from = live(aFromPoint, aFromAnchor, uFromShape);
  Particle to = live(aToPoint, aToAnchor, uToShape);
  vec3 p = mix(from.position * uFromPlace.z, to.position * uToPlace.z, m);
  // Flat placement keeps a shape facing the reader wherever it is on screen.
  p.xy += mix(uFromPlace.xy, uToPlace.xy, m) * mix(1.0, 1.0 - p.z / 3.2, uFlat);
  float glow = clamp(mix(from.glow, to.glow, m), 0.0, 1.0);

  float burst = sin(m * 3.14159);
  p += burst * 0.55 * vec3(sin(aSeed * 91.0), cos(aSeed * 47.0), sin(aSeed * 23.0));

  float w = 3.2 - p.z;
  gl_Position = vec4(p.x * 2.0 / uAspect, p.y * 2.0, 0.0, w);

  vec2 away = (gl_Position.xy / w - uPointer) * vec2(uAspect, 1.0);
  float push = smoothstep(0.22, 0.0, length(away)) * 0.08;
  gl_Position.xy += normalize(away + 0.0001) / vec2(uAspect, 1.0) * push * w;

  vColor = mix(vec3(0.27, 0.40, 1.0), vec3(0.75, 0.84, 1.0), clamp(p.z + aSeed * 0.6, 0.0, 1.0));
  vColor = mix(vColor, vec3(1.0, 0.69, 0.13), glow);
  vAlpha = (0.55 + 0.45 * aSeed) * mix(from.fade, to.fade, m);
  gl_PointSize = uDpr * (1.8 + aSeed * 1.8 + glow * 0.9) * 3.2 / w;
}`;

const fragmentSource = `
precision mediump float;
uniform float uDim;
varying vec3 vColor;
varying float vAlpha;

void main() {
  float a = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5)) * vAlpha * uDim;
  gl_FragColor = vec4(vColor * a, a);
}`;

const canvas = document.querySelector('#swarm');
const scenes = [...document.querySelectorAll('[data-shape]')];
const timeline = document.querySelector('.timeline');
const stops = timeline ? [...timeline.children] : [];
const careerIndex = scenes.findIndex((scene) => scene.dataset.shape === 'career');
const motionButton = document.querySelector('.motion');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let paused = false;
const isStill = () => reducedMotion.matches || paused;
const pointer = { x: 9, y: 9 };
const tilt = { x: 0, y: 0 };
// A moment when every scene shows its finished state, used for reduced motion.
const STILL_TIME = 9.5;

function createProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return program;
}

// Asking for a result too early would freeze the page until the graphics driver finishes.
function whenLinked(gl, program, run) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
    setTimeout(() => whenLinked(gl, program, run), 50);
    return;
  }
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return console.error(gl.getProgramInfoLog(program));
  run();
}

function createBuffer(gl, data) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return buffer;
}

function bindAttribute(gl, location, buffer, size, stride = 0, offset = 0) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
}

// Half width, half height and vertical centre of each shape, used to fit it into the space above each section's text on phones.
const EXTENTS = {
  autoscale: [1.3, 0.62, 0],
  geo: [1.05, 1.1, 0],
  agent: [1.1, 0.55, 0],
  tenants: [0.95, 1.1, -0.08],
  migration: [1.2, 0.9, 0],
  failover: [1.1, 0.8, 0],
  career: [1.08, 0.86, 0.05],
  workshop: [1.05, 0.75, 0.1],
  envelope: [0.95, 0.9, 0.3],
  missing: [1.15, 0.6, 0],
};
const view = {};
const isWide = () => view.width >= 900;

// Phones resize whenever the address bar moves, so only a change of width counts there.
function measureView() {
  if (innerWidth === view.width && !isWide()) return false;
  view.width = innerWidth;
  view.screen = innerHeight;
  view.height = canvas.clientHeight;
  view.menu = document.querySelector('.top').offsetHeight - 8;
  return true;
}

// The space above a section's text, which its shape fills on phones.
function slotFor(index) {
  const scene = scenes[index];
  const start = index === 0 ? view.menu : 0;
  const height = scene.firstElementChild.offsetTop - start;
  return { height, center: scene.offsetTop + start + height / 2 - scrollY };
}

// Where a shape sits on screen as [x, y, scale], in world units.
function placeFor(index) {
  const name = scenes[index].dataset.shape;
  const halfWidth = 1.6 * (view.width / view.height);
  if (isWide()) {
    if (name === 'autoscale') return [0, 0.72, Math.min(halfWidth * 0.68, 0.95)];
    return [halfWidth * 0.46, 0, Math.min(halfWidth * 0.42, 1.05)];
  }

  const unitsPerPixel = 3.2 / view.height;
  const slot = slotFor(index);
  const [width, height, middle] = EXTENTS[name];
  const scale = Math.min((halfWidth * 0.9) / width, (slot.height * 0.43 * unitsPerPixel) / height);
  const center = Math.max(slot.center, view.screen * -0.3);
  return [0, 1.6 - center * unitsPerPixel - middle * scale, scale];
}

const clamp01 = (n) => Math.min(1, Math.max(0, n));

// Fractional scene index: each scene holds still and morphs only while the next one arrives.
function scrollTarget() {
  const arrivals = scenes.slice(1).map((scene, i) => {
    if (!isWide()) return (innerHeight - slotFor(i + 1).center) / (innerHeight * 0.3);
    return (scrollY + innerHeight / 2 - scene.offsetTop) / (innerHeight * 0.78) + 0.5;
  });
  return arrivals.reduce((sum, arrival) => sum + clamp01(arrival), 0);
}

const readingLine = () => innerHeight / 2;

// Screen position of each timeline dot: beside the middle of the text, or beside the year on phones.
function stopCenters() {
  return stops.map((stop) => {
    const { top, height } = stop.getBoundingClientRect();
    return top + (isWide() ? height / 2 : 18);
  });
}

// On phones the steps rise as their shape scrolls through, because it is gone before the last company.
function stepsRisen() {
  if (!timeline) return 0;
  if (isWide()) return timelineStop();
  const { center } = slotFor(careerIndex);
  return clamp01((innerHeight * 0.75 - center) / (innerHeight * 0.45)) * (stops.length - 1);
}

function timelineStop(centers = stopCenters()) {
  const line = readingLine();
  return centers.slice(1).reduce(
    (sum, center, i) => sum + clamp01((line - centers[i]) / (center - centers[i])), 0);
}

function updateTimeline() {
  if (!timeline) return;
  const centers = stopCenters();
  const stop = timelineStop(centers);
  const first = centers[0];
  const span = centers[centers.length - 1] - first;
  timeline.style.setProperty('--span', `${span}px`);
  timeline.style.setProperty('--filled', clamp01((readingLine() - first) / span));
  stops.forEach((item, i) => {
    item.classList.toggle('active', i === Math.round(stop));
    item.classList.toggle('reached', i <= Math.round(stop));
  });
}

function start() {
  // Without a graphics card the animation would slow the whole page, so it is left out.
  const gl = canvas.getContext('webgl', { antialias: false, failIfMajorPerformanceCaveat: true });
  if (!gl) return window.track?.('Animation unavailable');

  const program = createProgram(gl);
  whenLinked(gl, program, () => animate(gl, program));
}

function animate(gl, program) {
  gl.useProgram(program);
  const count = isWide() ? 16000 : 7000;
  const cached = (find) => {
    const found = {};
    return (name) => found[name] ?? (found[name] = find(name));
  };
  const uniform = cached((name) => gl.getUniformLocation(program, name));
  const attribute = cached((name) => gl.getAttribLocation(program, name));

  const names = scenes.map((scene) => scene.dataset.shape);
  const ids = names.map((name) => Object.keys(SHAPES).indexOf(name));
  const buffers = [];
  const bufferFor = (i) => buffers[i] ?? (buffers[i] = createBuffer(gl, SHAPES[names[i]](count)));
  const seeds = createBuffer(gl, Float32Array.from({ length: count }, Math.random));
  bindAttribute(gl, attribute('aSeed'), seeds, 1);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);

  let value = scrollTarget();
  let stop = stepsRisen();
  const startTime = performance.now();

  let canvasView;
  function resize() {
    canvasView = `${view.width}x${view.height}`;
    const dpr = Math.min(devicePixelRatio, 1.75);
    canvas.width = view.width * dpr;
    canvas.height = view.height * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(uniform('uDpr'), dpr);
    gl.uniform1f(uniform('uAspect'), view.width / view.height);
    gl.uniform1f(uniform('uFlat'), isWide() ? 0 : 1);
  }

  function draw(time) {
    const still = isStill();
    const target = scrollTarget();
    value = still ? Math.round(target) : value + (target - value) * 0.09;

    stop = still ? stepsRisen() : stop + (stepsRisen() - stop) * 0.12;

    const from = Math.min(Math.floor(value), names.length - 1);
    const to = Math.min(from + 1, names.length - 1);
    const mix = value - from;
    const dimOf = (i) => Number(scenes[i].dataset.dim ?? 1);

    tilt.x += ((still || pointer.x > 1 ? 0 : pointer.x * 0.35) - tilt.x) * 0.05;
    tilt.y += ((still || pointer.y > 1 ? 0 : -pointer.y * 0.2) - tilt.y) * 0.05;

    bindAttribute(gl, attribute('aFromPoint'), bufferFor(from), 4, 32, 0);
    bindAttribute(gl, attribute('aFromAnchor'), bufferFor(from), 4, 32, 16);
    bindAttribute(gl, attribute('aToPoint'), bufferFor(to), 4, 32, 0);
    bindAttribute(gl, attribute('aToAnchor'), bufferFor(to), 4, 32, 16);
    gl.uniform1f(uniform('uFromShape'), ids[from]);
    gl.uniform1f(uniform('uToShape'), ids[to]);
    gl.uniform3fv(uniform('uFromPlace'), placeFor(from));
    gl.uniform3fv(uniform('uToPlace'), placeFor(to));
    gl.uniform1f(uniform('uMix'), mix);
    gl.uniform1f(uniform('uStop'), stop);
    gl.uniform1f(uniform('uTime'), still ? STILL_TIME : (time - startTime) / 1000);
    gl.uniform1f(uniform('uDim'), dimOf(from) + (dimOf(to) - dimOf(from)) * mix);
    gl.uniform2f(uniform('uPointer'), pointer.x, pointer.y);
    gl.uniform2f(uniform('uTilt'), tilt.x, tilt.y);
    gl.drawArrays(gl.POINTS, 0, count);
  }

  let nextFrame;
  function frame(time) {
    draw(time);
    if (!isStill()) nextFrame = requestAnimationFrame(frame);
  }

  function restart() {
    cancelAnimationFrame(nextFrame);
    nextFrame = requestAnimationFrame(frame);
  }

  function updateMotionButton() {
    const label = paused ? 'Play animation' : 'Pause animation';
    motionButton.hidden = reducedMotion.matches;
    motionButton.title = label;
    motionButton.setAttribute('aria-label', label);
    motionButton.querySelector('use').setAttribute('href', paused ? '#icon-play' : '#icon-pause');
  }

  const redrawIfStill = () => isStill() && draw(0);

  addEventListener('resize', () => {
    if (canvasView !== `${view.width}x${view.height}`) resize();
    redrawIfStill();
  });
  addEventListener('scroll', redrawIfStill, { passive: true });
  reducedMotion.addEventListener('change', () => { updateMotionButton(); restart(); });
  motionButton.addEventListener('click', () => {
    paused = !paused;
    updateMotionButton();
    restart();
  });
  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || isStill()) return;
    pointer.x = (event.clientX / innerWidth) * 2 - 1;
    pointer.y = 1 - (event.clientY / view.height) * 2;
  });
  document.documentElement.addEventListener('pointerleave', () => { pointer.x = pointer.y = 9; });

  resize();
  updateMotionButton();
  restart();
  // Build the later scenes one at a time so none of them blocks the page.
  names.forEach((_, i) => setTimeout(() => bufferFor(i), 250 * (i + 1)));
}

timeline?.classList.add('live');
measureView();
addEventListener('scroll', updateTimeline, { passive: true });
addEventListener('resize', () => { measureView(); updateTimeline(); });
updateTimeline();
// Let the text paint before the animation starts up.
requestAnimationFrame(() => setTimeout(start));
