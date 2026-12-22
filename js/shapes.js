// Each builder returns 8 floats per particle: point (xyz), anchor (xyz), a, b.
// The shader's scene of the same name decides how those move.
const between = (min, max) => min + Math.random() * (max - min);
const jitter = (amount) => between(-amount / 2, amount / 2);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function build(count, particle) {
  const out = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) out.set(particle(i).flat(), i * 8);
  return out;
}

// Picks a builder by weight: [[0.6, fn], [0.4, fn]].
function choose(options) {
  let roll = Math.random();
  for (const [weight, make] of options) {
    if (roll < weight) return make();
    roll -= weight;
  }
  return options[0][1]();
}

function onLine([ax, ay], [bx, by]) {
  const t = Math.random();
  return [ax + (bx - ax) * t, ay + (by - ay) * t, 0];
}

function onRect(w, h) {
  const alongWidth = Math.random() < w / (w + h);
  const side = pick([-0.5, 0.5]);
  return alongWidth ? [jitter(w), side * h, 0] : [side * w, jitter(h), 0];
}

function onBox(w, h, d = w) {
  const edge = [pick([-0.5, 0.5]), pick([-0.5, 0.5]), pick([-0.5, 0.5])];
  edge[Math.floor(Math.random() * 3)] = jitter(1);
  return [edge[0] * w, edge[1] * h, edge[2] * d];
}

function onSphere(radius) {
  const y = between(-1, 1);
  const angle = between(0, Math.PI * 2);
  const ring = Math.sqrt(1 - y * y);
  return [Math.cos(angle) * ring * radius, y * radius, Math.sin(angle) * ring * radius];
}

const move = ([x, y, z], [dx, dy, dz = 0]) => [x + dx, y + dy, z + dz];

function onPage(w, h) {
  if (Math.random() < 0.55) return onRect(w, h);
  const line = Math.floor(Math.random() * 4);
  return [between(-0.34, line === 3 ? 0.05 : 0.34) * w, (0.28 - line * 0.18) * h, 0];
}

// One server becomes many as load rises. a: 0 server, 1 request. b: load at which it starts.
function autoscale(count) {
  const servers = [];
  const depths = count > 10000 ? [-1, 0, 1] : [0];
  for (const x of [-3, -2, -1, 0, 1, 2, 3]) {
    for (const y of [-1, 0, 1]) for (const z of depths) servers.push([x * 0.36, y * 0.36, z * 0.36]);
  }
  const startsAt = (server) => Math.hypot(...server) / 1.25;

  return build(count, () => {
    const server = pick(servers);
    return choose([
      [0.86, () => [move(onBox(0.2, 0.2), server), server, 0, startsAt(server)]],
      [0.14, () => [[pick([-1, 1]) * between(1.7, 2.3), jitter(1.6), jitter(1)], server, 1, startsAt(server)]],
    ]);
  });
}

// Page, model, answer and measurement on one loop. a: 0 icon, 1 loop, 2 bars, 3 model.
function geo(count) {
  const page = [0, 0.8, 0];
  const model = [0.8, 0, 0];
  const answer = [0, -0.8, 0];
  const metrics = [-0.8, 0, 0];

  const bubble = () => choose([
    [0.62, () => onRect(0.5, 0.3)],
    [0.16, () => pick([onLine([-0.14, -0.15], [-0.18, -0.25]), onLine([-0.18, -0.25], [-0.04, -0.15])])],
    [0.22, () => move([jitter(0.05), jitter(0.05), 0], [pick([-0.12, 0, 0.12]), 0])],
  ]);
  const bar = () => {
    const i = Math.floor(Math.random() * 4);
    return [-0.18 + i * 0.12 + jitter(0.07), Math.random() * (0.16 + i * 0.09), 0];
  };

  return build(count, () => choose([
    [0.34, () => [[between(0, Math.PI * 2), jitter(0.03), jitter(0.03)], [0, 0, 0], 1, 0]],
    [0.17, () => [move(onPage(0.34, 0.44), page), page, 0, 0]],
    [0.17, () => [move(onSphere(0.22), model), model, 3, 0]],
    [0.15, () => [move(bubble(), answer), answer, 0, 0]],
    [0.17, () => [move(bar(), metrics), metrics, 2, 0]],
  ]));
}

// Retrieval into a core, then a written page. a: 0 document, 1 retrieval, 2 core, 3 text, 4 page, 5 generation.
function agent(count) {
  const core = [0, 0, 0];
  const output = [0.78, 0, 0];
  const documents = Array.from({ length: 12 }, (_, i) => [-1 + (i % 3) * 0.2, 0.42 - Math.floor(i / 3) * 0.28, 0]);
  const lines = 7;

  return build(count, () => {
    const i = Math.floor(Math.random() * documents.length);
    const line = Math.floor(Math.random() * lines);
    const along = Math.random();
    const text = [output[0] - 0.19 + along * (line === lines - 1 ? 0.2 : 0.38), 0.27 - line * 0.09 + jitter(0.012), 0];
    return choose([
      [0.38, () => [move(onPage(0.14, 0.2), documents[i]), core, 0, i]],
      [0.12, () => [documents[i], core, 1, i]],
      [0.16, () => [onSphere(0.2), core, 2, 0]],
      [0.17, () => [text, output, 3, (line + along) / lines]],
      [0.1, () => [move(onRect(0.52, 0.74), output), output, 4, 0]],
      [0.07, () => [core, move(output, [-0.26, jitter(0.6)]), 5, 0]],
    ]);
  });
}

// One block that splits into four tenants, each releasing on its own turn. b: tenant.
function tenants(count) {
  const corners = [[-0.3, 0.3, 0], [0.3, 0.3, 0], [0.3, -0.3, 0], [-0.3, -0.3, 0]];
  return build(count, (i) => {
    const surface = [jitter(0.6), jitter(0.6), 0.3];
    return [Math.random() < 0.8 ? onBox(0.6, 0.6) : surface, corners[i % 4], 0, i % 4];
  });
}

// Pages leaving a jumble for an ordered grid. point: old spot, anchor: new spot, a/b: place within the page.
function migration(count) {
  const pages = Array.from({ length: 48 }, (_, i) => ({
    from: [between(-1.1, -0.35), between(-0.75, 0.75), between(-0.4, 0.4)],
    to: [0.2 + (i % 6) * 0.17, 0.77 - Math.floor(i / 6) * 0.22, 0],
  }));
  return build(count, () => {
    const page = pick(pages);
    const [x, y] = onPage(0.12, 0.16);
    return [page.from, page.to, x, y];
  });
}

// Requests switch to a fallback while a dependency is down.
// a: 0 box, 1 dependency, 2 fallback, 3 incoming, 4 to dependency, 5 to fallback.
function failover(count) {
  const clients = [-0.65, 0, 0.65].map((y) => [-1, y, 0]);
  const app = [-0.1, 0, 0];
  const dependency = [0.85, 0.5, 0];
  const fallback = [0.85, -0.5, 0];

  return build(count, () => {
    const client = pick(clients);
    return choose([
      [0.15, () => [move(onBox(0.18, 0.18), client), client, 0, 0]],
      [0.17, () => [move(onBox(0.38, 0.38), app), app, 0, 0]],
      [0.17, () => [move(onBox(0.36, 0.36), dependency), dependency, 1, 0]],
      [0.17, () => [move(onBox(0.36, 0.36), fallback), fallback, 2, 0]],
      [0.14, () => [client, app, 3, 0]],
      [0.1, () => [app, dependency, 4, 0]],
      [0.1, () => [app, fallback, 5, 0]],
    ]);
  });
}

// One step per timeline stop; width is months spent there, from Aug 2012. b: stop index.
function career(count) {
  const months = [44, 37, 17, 71];
  const total = months.reduce((sum, m) => sum + m, 0);
  const gap = 0.03;
  let left = -1;
  const steps = months.map((m, i) => {
    const width = (m / total) * 2;
    const height = 0.38 * (i + 1);
    const step = { width: width - gap, height, center: [left + width / 2, height / 2 - 0.75, 0] };
    left += width;
    return step;
  });

  return build(count, () => {
    const i = Math.floor(Math.random() * steps.length);
    const step = steps[i];
    const front = [jitter(step.width), jitter(step.height), 0.15];
    const local = Math.random() < 0.7 ? onBox(step.width, step.height, 0.3) : front;
    return [move(local, step.center), step.center, 0, i];
  });
}

// An envelope that opens on a letter. a: 0 envelope, 1 flap, 2 letter.
function envelope(count) {
  const tip = [0, -0.08];
  return build(count, () => choose([
    [0.4, () => [onRect(1.6, 1.04), [0, 0, 0], 0, 0]],
    [0.14, () => [pick([onLine([-0.8, -0.52], [-0.12, 0]), onLine([0.8, -0.52], [0.12, 0])]), [0, 0, 0], 0, 0]],
    [0.22, () => [pick([onLine([-0.8, 0.52], tip), onLine([0.8, 0.52], tip)]), [0, 0, 0], 1, 0]],
    [0.24, () => [onPage(1.3, 0.86), [0, 0, 0], 2, 0]],
  ]));
}

// A machining tool sweeps row by row and carves a bot, which then speaks.
// a: 0 body, 1 tool, 2 toolpath, 3 speech, 4 eyes. b: moment on the toolpath.
function workshop(count) {
  const bounds = { left: -0.9, right: 0.5, top: 0.7, bottom: -0.5 };
  const rows = 14;
  const middle = -0.2;

  const reachedAt = ([x, y]) => {
    const row = Math.min(rows - 1, Math.floor(((bounds.top - y) / (bounds.top - bounds.bottom)) * rows));
    const across = (x - bounds.left) / (bounds.right - bounds.left);
    return (row + (row % 2 ? 1 - across : across)) / rows;
  };
  const inBody = (point, kind) => {
    const placed = move(point, [middle, 0]);
    return [placed, [0, 0, 0], kind, reachedAt(placed)];
  };
  const disc = (radius) => {
    const angle = between(0, Math.PI * 2);
    const r = Math.sqrt(Math.random()) * radius;
    return [Math.cos(angle) * r, Math.sin(angle) * r, 0];
  };

  return build(count, () => choose([
    [0.3, () => inBody(onBox(1, 0.74, 0.3), 0)],
    [0.08, () => inBody(move(onRect(0.1, 0.26), [pick([-0.56, 0.56]), 0]), 0)],
    [0.05, () => inBody(onLine([0, 0.37], [0, 0.56]), 0)],
    [0.04, () => inBody(move(disc(0.05), [0, 0.6]), 4)],
    [0.05, () => inBody(onLine([-0.2, -0.18], [0.2, -0.18]), 0)],
    [0.12, () => inBody(move(disc(0.08), [pick([-0.22, 0.22]), 0.08]), 4)],
    [0.08, () => {
      const height = Math.random();
      const angle = between(0, Math.PI * 2);
      const radius = height < 0.35 ? height * 0.12 : 0.042;
      return [[Math.cos(angle) * radius, height * 0.34, 0.15 + Math.sin(angle) * radius], [0, 0, 0], 1, 0];
    }],
    [0.16, () => {
      const row = Math.floor(Math.random() * rows);
      const y = bounds.top - ((row + 0.5) / rows) * (bounds.top - bounds.bottom);
      const point = [between(bounds.left, bounds.right), y, 0.15];
      return [point, [0, 0, 0], 2, reachedAt(point)];
    }],
    [0.12, () => {
      const bubble = Math.random() < 0.75 ? onRect(0.46, 0.28) : move(disc(0.028), [pick([-0.12, 0, 0.12]), 0]);
      return [move(bubble, [0.76, 0.62]), [0, 0, 0], 3, 0];
    }],
  ]));
}

// A 404 whose zero is a missing page. a: 0 digit, 1 page.
function missing(count) {
  const strokes = [[[0.1, 0.45], [-0.3, -0.14]], [[-0.3, -0.14], [0.3, -0.14]], [[0.1, 0.45], [0.1, -0.45]]];
  const four = () => move(onLine(...pick(strokes)), [pick([-0.8, 0.8]) + jitter(0.07), jitter(0.07), jitter(0.12)]);
  return build(count, () => choose([
    [0.66, () => [four(), [0, 0, 0], 0, 0]],
    [0.34, () => [onPage(0.66, 0.9), [0, 0, 0], 1, 0]],
  ]));
}

window.SHAPES = { autoscale, geo, agent, tenants, migration, failover, career, envelope, workshop, missing };
