export function numberOption(value: unknown, fallback: number, min: number, max: number, integer = false) {
  const parsed = typeof value === 'number' ? value : Number.NaN;
  const bounded = Math.min(max, Math.max(min, Number.isFinite(parsed) ? parsed : fallback));
  return integer ? Math.round(bounded) : bounded;
}

export function shuffled<T>(values: T[], random = Math.random): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function neighbors(index: number, size: number) {
  const row = Math.floor(index / size);
  const column = index % size;
  return [row > 0 ? index - size : -1, column < size - 1 ? index + 1 : -1,
    row < size - 1 ? index + size : -1, column > 0 ? index - 1 : -1].filter(value => value >= 0);
}

// A randomized DFS guarantees a simple path between opposite corners. Moves
// towards the exit are preferred so routes wander a little without snaking
// across the whole board.
function randomRoute(size: number, random: () => number): number[] {
  const goal = size * size - 1;
  const visited = new Set<number>([0]);
  const route = [0];
  while (route[route.length - 1] !== goal) {
    const head = route[route.length - 1];
    const options = shuffled(neighbors(head, size).filter(cell => !visited.has(cell)), random);
    const forward = options.filter(cell => cell > head);
    const next = forward.length && random() < 0.5 ? forward[0] : options[0];
    if (next === undefined) {
      route.pop();
    } else {
      visited.add(next);
      route.push(next);
    }
  }
  return route;
}

// The shortest corner-to-corner route has 2 * size - 1 cells. Small boards
// keep every route so they still have enough variety.
export function maxRouteLength(size: number) {
  if (size <= 3) return size * size;
  return 2 * size - 1 + 2 * Math.floor(size / 2);
}

export function createRoute(size: number, random = Math.random): number[] {
  const limit = maxRouteLength(size);
  let best = randomRoute(size, random);
  for (let attempt = 0; attempt < 40 && best.length > limit; attempt++) {
    const candidate = randomRoute(size, random);
    if (candidate.length < best.length) best = candidate;
  }
  return best;
}

export function networkStep(route: number[], completed: number, errors: number, maxErrors: number, selected: number, size: number) {
  const current = route[completed - 1];
  if (!neighbors(current, size).includes(selected) || route.slice(0, completed).includes(selected)) {
    return { completed, errors, failed: false };
  }
  const correct = selected === route[completed];
  const nextErrors = errors + (correct ? 0 : 1);
  return { completed: completed + (correct ? 1 : 0), errors: nextErrors, failed: nextErrors > maxErrors };
}

export function angleDistance(a: number, b: number) {
  return Math.abs(((a - b + 540) % 360) - 180);
}

export function safePositionMatches(angle: number, target: number, tolerance: number, lastDirection: number, requiredDirection: number) {
  return lastDirection === requiredDirection && angleDistance(angle, target) <= tolerance;
}

export function safeTurnOutcome(delta: number, requiredDirection: number, wrongTurnActive: boolean) {
  if (delta === 0) return { allowed: false, newError: false, wrongTurnActive };

  const wrong = Math.sign(delta) !== requiredDirection;
  return { allowed: !wrong, newError: wrong && !wrongTurnActive, wrongTurnActive: wrong };
}

export function tuningMatches(frequency: number, phase: number, target: { frequency: number; phase: number }, tolerance: number) {
  return Math.abs(frequency - target.frequency) <= tolerance && Math.abs(phase - target.phase) <= tolerance;
}

export function advanceHold(previous: number, elapsed: number, matched: boolean) {
  return matched ? previous + elapsed : 0;
}

export const directions = ['n', 'e', 's', 'w'] as const;
export type Direction = typeof directions[number];
export type CircuitTile = { exits: Direction[]; rotation: number };

function direction(from: number, to: number): Direction {
  if (to === from + 1) return 'e';
  if (to === from - 1) return 'w';
  return to > from ? 's' : 'n';
}

export function rotatedExits(tile: CircuitTile): Direction[] {
  return tile.exits.map(exit => directions[(directions.indexOf(exit) + tile.rotation) % 4]);
}

export function circuitConnected(tiles: CircuitTile[], size: number) {
  if (!rotatedExits(tiles[0]).includes('w')) return false;
  const visited = new Set<number>();
  const pending = [0];
  while (pending.length) {
    const cell = pending.pop();
    if (cell === undefined || visited.has(cell)) continue;
    visited.add(cell);
    const exits = rotatedExits(tiles[cell]);
    if (cell === tiles.length - 1 && exits.includes('e')) return true;
    for (const next of neighbors(cell, size)) {
      const side = direction(cell, next);
      const opposite = directions[(directions.indexOf(side) + 2) % 4];
      if (exits.includes(side) && rotatedExits(tiles[next]).includes(opposite)) pending.push(next);
    }
  }
  return false;
}

export function createCircuit(size: number, random = Math.random) {
  const route = createRoute(size, random);
  const tiles: CircuitTile[] = Array.from({ length: size * size }, () => ({
    exits: shuffled<Direction>(['n', 'e', 's', 'w'], random).slice(0, 2),
    rotation: Math.floor(random() * 4),
  }));
  route.forEach((cell, index) => {
    tiles[cell] = {
      exits: [index === 0 ? 'w' : direction(cell, route[index - 1]),
        index === route.length - 1 ? 'e' : direction(cell, route[index + 1])],
      rotation: Math.floor(random() * 4),
    };
  });
  if (circuitConnected(tiles, size)) tiles[0].rotation = (tiles[0].rotation + 1) % 4;
  const solutionMoves = route.reduce((sum, cell) => sum + (4 - tiles[cell].rotation) % 4, 0);
  return { tiles, route, moveLimit: Math.max(solutionMoves + size * 2, size * size) };
}

// ---------------------------------------------------------------------------
// Binary
// ---------------------------------------------------------------------------

// Bits are stored most significant first.
export function bitsValue(bits: boolean[]) {
  return bits.reduce((sum, bit) => sum * 2 + (bit ? 1 : 0), 0);
}

// A target that needs at least two set bits, so a single toggle never solves it.
export function binaryTarget(bits: number, random = Math.random, previous?: number) {
  const max = 2 ** bits - 1;
  for (let attempt = 0; attempt < 50; attempt++) {
    const value = 1 + Math.floor(random() * max);
    const setBits = value.toString(2).split('1').length - 1;
    if (setBits >= 2 && value !== previous) return value;
  }
  return 3;
}

// ---------------------------------------------------------------------------
// Pin tumbler
// ---------------------------------------------------------------------------

export const SHEAR_LINE = 70;

export type PinRelease = 'set' | 'not-binding' | 'missed';

// Result of releasing a lifted pin at `height` (0-100).
export function pinRelease(height: number, tolerance: number, binding: boolean): PinRelease {
  if (Math.abs(height - SHEAR_LINE) > tolerance) return 'missed';
  return binding ? 'set' : 'not-binding';
}

// Lifting past the shear line by more than the tolerance oversets the pin.
export function pinOverset(height: number, tolerance: number) {
  return height > SHEAR_LINE + tolerance + 6;
}

// ---------------------------------------------------------------------------
// Card pairs
// ---------------------------------------------------------------------------

export function createDeck(pairs: number, random = Math.random) {
  return shuffled(Array.from({ length: pairs * 2 }, (_, index) => Math.floor(index / 2)), random);
}

// Narrowest column count (3-6) that fills every row and is at least as wide as tall.
export function deckColumns(cards: number) {
  for (let columns = 3; columns <= 6; columns++) {
    if (cards % columns === 0 && columns >= cards / columns) return columns;
  }
  return Math.min(6, Math.ceil(Math.sqrt(cards)));
}

// ---------------------------------------------------------------------------
// Wire cutting
// ---------------------------------------------------------------------------

export const WIRE_COLORS = ['red', 'blue', 'yellow'] as const;
export type WireColor = typeof WIRE_COLORS[number];

export type WireLayout = {
  // colours[i] / top[i] describe the wire starting at bottom terminal i.
  colors: WireColor[];
  top: number[];
  // Bottom terminals to cut, in order.
  targets: number[];
  // Horizontal control points (0-1) that tangle the wires.
  bends: [number, number][];
};

// Every colour repeats, so the colour never identifies a wire on its own: the
// player has to trace it from its numbered terminal to the cut point.
export function createWireLayout(wires: number, cuts: number, random = Math.random): WireLayout {
  const colors = shuffled(Array.from({ length: wires }, (_, index) => WIRE_COLORS[index % WIRE_COLORS.length]), random);
  let top = shuffled(Array.from({ length: wires }, (_, index) => index), random);
  // Avoid wires that run straight up, they need no tracing.
  for (let attempt = 0; attempt < 20 && top.some((value, index) => value === index); attempt++) {
    top = shuffled(top, random);
  }
  const targets = shuffled(Array.from({ length: wires }, (_, index) => index), random).slice(0, Math.min(cuts, wires));
  const bends = Array.from({ length: wires }, () => [0.08 + random() * 0.84, 0.08 + random() * 0.84] as [number, number]);
  return { colors, top, targets, bends };
}

// ---------------------------------------------------------------------------
// Drift
// ---------------------------------------------------------------------------

export type DriftNode = { x: number; y: number; vx: number; vy: number };

// Places nodes without overlap inside a width x height arena.
export function placeNodes(count: number, width: number, height: number, radius: number, random = Math.random) {
  const nodes: { x: number; y: number }[] = [];
  for (let index = 0; index < count; index++) {
    let best = { x: width / 2, y: height / 2 };
    let bestGap = -1;
    for (let attempt = 0; attempt < 60; attempt++) {
      const candidate = {
        x: radius + random() * (width - radius * 2),
        y: radius + random() * (height - radius * 2),
      };
      const gap = Math.min(Infinity, ...nodes.map((node) => Math.hypot(node.x - candidate.x, node.y - candidate.y)));
      if (gap > bestGap) {
        best = candidate;
        bestGap = gap;
      }
      if (gap >= radius * 3) break;
    }
    nodes.push(best);
  }
  return nodes;
}

// Advances nodes by `dt` seconds, bouncing off the walls and each other.
export function stepNodes(nodes: DriftNode[], dt: number, width: number, height: number, radius: number, frozen: boolean[] = []) {
  nodes.forEach((node, index) => {
    if (frozen[index]) return;
    node.x += node.vx * dt;
    node.y += node.vy * dt;
  });
  for (let a = 0; a < nodes.length; a++) {
    for (let b = a + 1; b < nodes.length; b++) {
      if (frozen[a] || frozen[b]) continue;
      const first = nodes[a];
      const second = nodes[b];
      const dx = second.x - first.x;
      const dy = second.y - first.y;
      const distance = Math.hypot(dx, dy) || 0.001;
      if (distance >= radius * 2) continue;
      const nx = dx / distance;
      const ny = dy / distance;
      const approach = (first.vx - second.vx) * nx + (first.vy - second.vy) * ny;
      if (approach > 0) {
        // Equal masses: exchange the velocity components along the normal.
        first.vx -= approach * nx;
        first.vy -= approach * ny;
        second.vx += approach * nx;
        second.vy += approach * ny;
      }
      const push = (radius * 2 - distance) / 2;
      first.x -= nx * push;
      first.y -= ny * push;
      second.x += nx * push;
      second.y += ny * push;
    }
  }
  // Walls last, so a collision push can never move a node outside the arena.
  nodes.forEach((node, index) => {
    if (frozen[index]) return;
    if (node.x < radius) { node.x = radius; node.vx = Math.abs(node.vx); }
    if (node.x > width - radius) { node.x = width - radius; node.vx = -Math.abs(node.vx); }
    if (node.y < radius) { node.y = radius; node.vy = Math.abs(node.vy); }
    if (node.y > height - radius) { node.y = height - radius; node.vy = -Math.abs(node.vy); }
  });
}
