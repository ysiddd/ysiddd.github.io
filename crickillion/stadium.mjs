const WIDTH = 640;
const HEIGHT = 280;
const GROUND = 155;
const RUNUP = .34;
const RELEASE = 1.47;
const CONTACT = 2.08;
const NEAR = 257;
const FAR = 179;
const NON_STRIKER_X = 352;
const RUN_START = CONTACT + .32;
const RUN_LEG = 1.42;
const RETURN_RELEASE = .36;
const RETURN_FLIGHT = 1.62;

function runningShot(runs, title, caption) {
  const call = RUN_START + runs * RUN_LEG + .18;
  return {title, caption, call, end: call + RETURN_RELEASE + RETURN_FLIGHT + .38};
}

export const SHOTS = {
  1: runningShot(1, "One run", "Quick single"),
  2: runningShot(2, "Two runs", "Back for two"),
  3: runningShot(3, "Three runs", "Turning for three"),
  4: {title: "Four!", caption: "Along the turf", end: 4.67, call: 3.77},
  6: {title: "Six!", caption: "Into the stands", end: 6.29, call: 4.82},
  wicket: {title: "Wicket!", caption: "Clean bowled", end: 3.68, call: 2.78},
  dot: {title: "Dot ball", caption: "No run", end: 3.20, call: 2.71},
};

export const SHOT_ROUTES = {
  1: [
    {x: 223, y: 214, fielder: 1, flight: 1.02, lift: 6, bend: -10, stroke: "glance", caption: "Nudged to square leg"},
    {x: 421, y: 210, fielder: 4, flight: 1.07, lift: 7, bend: 16, stroke: "push", caption: "Tapped into the covers"},
    {x: 380, y: 185, fielder: 2, flight: 1.1, lift: 4, bend: 3, stroke: "drive", caption: "Pushed to mid-off"},
  ],
  2: [
    {x: 458, y: 202, fielder: 4, flight: 1.72, lift: 11, bend: 13, stroke: "drive", caption: "Driven through cover"},
    {x: 175, y: 201, fielder: 1, flight: 1.78, lift: 10, bend: -9, stroke: "glance", caption: "Clipped to deep square"},
    {x: 511, y: 228, fielder: 3, flight: 1.84, lift: 4, bend: 22, stroke: "cut", caption: "Late cut for two"},
  ],
  3: [
    {x: 147, y: 167, fielder: 0, flight: 2.72, lift: 12, bend: -14, stroke: "pull", caption: "Chased down at midwicket"},
    {x: 510, y: 173, fielder: 2, flight: 2.8, lift: 10, bend: 17, stroke: "cut", caption: "Cut away through point"},
    {x: 272, y: 159, fielder: 5, flight: 2.8, lift: 13, bend: -13, stroke: "drive", caption: "Tracked down at long-on"},
  ],
  4: [
    {x: 111, y: 164, fielder: 0, flight: 1.61, lift: 9, bend: -14, stroke: "pull", caption: "Pulled away on the leg side"},
    {x: 537, y: 165, fielder: 3, flight: 1.61, lift: 10, bend: 23, stroke: "drive", caption: "Driven through the off side"},
    {x: 363, y: 153, fielder: 2, flight: 1.61, lift: 8, bend: -8, stroke: "drive", caption: "Straight to the rope"},
  ],
  6: [
    {x: 138, y: 135, flight: 2.67, lift: 111, bend: -25, stroke: "pull", caption: "Over deep midwicket"},
    {x: 512, y: 137, flight: 2.67, lift: 125, bend: 32, stroke: "cut", caption: "High over the off side"},
    {x: 350, y: 125, flight: 2.67, lift: 138, bend: -10, stroke: "drive", caption: "Straight into the sightscreen end"},
  ],
};

const BAT = ["#18172d", "#4f3977", "#9481e2", "#d5c2ff", "#ffc59e", "#f8e49a"];
const FIELD = ["#112438", "#285f71", "#59aeb0", "#a6e5d2", "#e5aa80", "#cce4e7"];
const CROWD = ["#7dc1ff", "#ea9ebd", "#c1abff", "#fff2ac"];
const PARTICLES = ["#fff4b0", "#dafa78", "#b5a4ff", "#ff977c"];
const SCORE_PARTICLES = {
  4: ["#ffdb91", "#ffae54", "#ff8d42", "#ffe4ad"],
  6: ["#f0caff", "#ab6bf5", "#b587ff", "#d681f8"],
  wicket: ["#ffb3aa", "#fd6673", "#ff8381", "#ffd4b5"],
};
const FIELDERS = [[112,181], [198,207], [465,176], [545,201], [421,224], [251,163]];
const STROKES = {
  glance: {range: 1.85, reach: .66, lean: .08},
  push: {range: 1.45, reach: .52, lean: -.09},
  drive: {range: 3.45, reach: 1, lean: -.16},
  cut: {range: 3.06, reach: 1.22, lean: -.31},
  pull: {range: 3.83, reach: .76, lean: .27},
};
const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
const mix = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - (1 - t) ** 2;
const smooth = t => t * t * (3 - 2 * t);
const between = (t, start, end) => clamp((t - start) / (end - start));
const fieldThrowAt = (shot, route) => Math.max(CONTACT + route.flight + .27, SHOTS[shot].call - 1.17);

export function fieldPlacement(random = Math.random) {
  return FIELDERS.map(([x, y]) => [x + Math.round((random() - .5) * 39), y + Math.round((random() - .5) * 9)]);
}

function runner(t, total, startsNear) {
  const travel = clamp((t - RUN_START) / RUN_LEG + 1e-8, 0, total);
  const leg = Math.floor(travel);
  const fromNear = startsNear !== Boolean(leg % 2);
  const progress = travel - leg;
  const runningProgress = mix(progress, smooth(progress), .48);
  const nearX = startsNear ? 306 : 351;
  const farX = startsNear ? 311 : NON_STRIKER_X;
  return {
    x: mix(fromNear ? nearX : farX, fromNear ? farX : nearX, runningProgress),
    y: mix(fromNear ? NEAR : FAR, fromNear ? FAR : NEAR, runningProgress),
    run: travel > 0 && travel < total,
    direction: fromNear ? -1 : 1,
    turn: Math.min(progress, 1 - progress) < .12 && travel > 0,
  };
}

const BOWLER = {x: 320, y: 175, direction: 1, scale: .71};
const KEEPER = {x: 374, y: 264, direction: -1, scale: .92};
const WORLD_CAMERA = {x: 1, y: 1, unit: 1};

const STANDING = {
  hips: [0, -13], shoulders: [0, -25], front: [4, 0], back: [-5, 0],
  elbow: [8, -18], hand: [9, -12], leadElbow: [-8, -18], leadHand: [-9, -12],
};
const GATHER = {
  hips: [0, -13], shoulders: [0, -24], front: [5, 0], back: [-6, 0],
  elbow: [8, -18], hand: [4, -20], leadElbow: [-5, -18], leadHand: [1, -20],
};
const PICKUP = {
  hips: [1, -7], shoulders: [5, -14], front: [10, 0], back: [-7, -1],
  elbow: [11, -6], hand: [12, -1], leadElbow: [-1, -9], leadHand: [1, -5],
};
const CATCH = {
  hips: [1, -11], shoulders: [2, -22], front: [7, 0], back: [-6, 0],
  elbow: [10, -18], hand: [14, -22], leadElbow: [1, -17], leadHand: [12, -20],
};

const BOWLING_FRAMES = [
  [-.58, GATHER],
  [-.36, {
    hips: [-1, -16], shoulders: [-3, -27], front: [8, -5], back: [-6, -3],
    elbow: [0, -20], hand: [-6, -15], leadElbow: [-1, -35], leadHand: [3, -42],
  }],
  [-.14, {
    hips: [-3, -14], shoulders: [-5, -25], front: [10, 0], back: [-9, -2],
    elbow: [-7, -32], hand: [-10, -40], leadElbow: [1, -30], leadHand: [7, -32],
  }],
  [0, {
    hips: [0, -15], shoulders: [1, -27], front: [10, 0], back: [-9, -3],
    elbow: [6, -36], hand: [8, -45], leadElbow: [-4, -19], leadHand: [1, -17],
  }],
  [.19, {
    hips: [3, -13], shoulders: [6, -22], front: [10, 0], back: [-6, -8],
    elbow: [14, -19], hand: [8, -11], leadElbow: [0, -16], leadHand: [3, -11],
  }],
  [.4, {
    hips: [2, -13], shoulders: [3, -23], front: [9, 0], back: [1, -5],
    elbow: [11, -17], hand: [5, -12], leadElbow: [-4, -17], leadHand: [-3, -12],
  }],
  [.65, STANDING],
];

const THROW_RELEASE_POSE = {
  hips: [2, -14], shoulders: [4, -25], front: [11, 0], back: [-8, -2],
  elbow: [13, -29], hand: [21, -34], leadElbow: [0, -17], leadHand: [5, -16],
};
const THROW_FRAMES = [
  [0, GATHER],
  [.24, {
    hips: [-2, -13], shoulders: [-2, -24], front: [7, -3], back: [-7, 0],
    elbow: [-5, -26], hand: [-8, -34], leadElbow: [0, -22], leadHand: [10, -24],
  }],
  [.39, {
    hips: [0, -14], shoulders: [0, -26], front: [11, 0], back: [-8, 0],
    elbow: [3, -32], hand: [-1, -38], leadElbow: [1, -21], leadHand: [9, -22],
  }],
  [.5, THROW_RELEASE_POSE],
  [.76, {
    hips: [4, -12], shoulders: [7, -22], front: [11, 0], back: [-3, -5],
    elbow: [16, -19], hand: [12, -12], leadElbow: [1, -16], leadHand: [5, -13],
  }],
  [1, STANDING],
];

function blendPose(from, to, amount) {
  const pose = {};
  for (const joint of Object.keys(from)) {
    pose[joint] = [mix(from[joint][0], to[joint][0], amount), mix(from[joint][1], to[joint][1], amount)];
  }
  return pose;
}

function samplePose(frames, time) {
  const next = frames.findIndex(([at]) => time < at);
  if (next === 0) return frames[0][1];
  if (next < 0) return frames.at(-1)[1];
  const [start, from] = frames[next - 1];
  const [end, to] = frames[next];
  const amount = between(time, start, end);
  return blendPose(from, to, mix(amount, smooth(amount), .30));
}

function handAnchor(actor, pose, camera) {
  const size = actor.scale * camera.unit;
  return {x: actor.x + pose.hand[0] * actor.direction * size / camera.x,
    y: actor.y, height: -pose.hand[1] * size / camera.y};
}

function bowlerAt(t, active) {
  const approach = between(t, RUNUP, RELEASE - .14);
  const recovery = smooth(between(t, RELEASE + .18, RELEASE + .65));
  const relative = t - RELEASE;
  return {
    ...BOWLER,
    x: mix(310, BOWLER.x, approach) + 2 * recovery,
    y: mix(158, BOWLER.y, approach) + 10 * recovery,
    run: active && t > RUNUP && relative < -.43,
    action: active && relative >= -.58 && relative < .65 ? samplePose(BOWLING_FRAMES, relative) : null,
  };
}

function throwingPose(t, release, prepare) {
  const phase = t < release ? .5 * between(t, prepare, release) : .5 + .5 * between(t, release, release + .43);
  return samplePose(THROW_FRAMES, phase);
}

function ballBetween(from, to, progress, arc, returning = false) {
  return {x: mix(from.x, to.x, progress), y: mix(from.y, to.y, progress),
    height: mix(from.height, to.height, progress) + arc * 4 * progress * (1 - progress), returning};
}

function fieldExchange(t, shot, route, camera) {
  const land = CONTACT + route.flight;
  const send = fieldThrowAt(shot, route);
  const receive = SHOTS[shot].call - .08;
  const relay = SHOTS[shot].call + RETURN_RELEASE;
  const home = relay + RETURN_FLIGHT;
  const direction = route.x < KEEPER.x ? 1 : -1;
  const scale = route.fielder === 4 ? .60 : .55;
  const unit = camera.unit * scale;

  // Anchor the pickup at the exact point where the rolling ball stops.
  const fielder = {x: route.x - PICKUP.hand[0] * direction * unit / camera.x,
    y: route.y - PICKUP.hand[1] * unit / camera.y, scale, direction};
  const prepare = Math.max(land + .11, send - .27);
  if (t >= land - .22) {
    if (t < land) fielder.action = blendPose(STANDING, PICKUP, smooth(between(t, land - .22, land)));
    else if (t < prepare) fielder.action = blendPose(PICKUP, GATHER, smooth(between(t, land, prepare)));
    else fielder.action = throwingPose(t, send, prepare);
  }

  const keeper = {...KEEPER, action: null};
  const relayPrepare = relay - .24;
  if (t >= receive - .21) {
    if (t < receive) keeper.action = blendPose(STANDING, CATCH, smooth(between(t, receive - .21, receive)));
    else if (t < relayPrepare) keeper.action = blendPose(CATCH, GATHER, smooth(between(t, receive, relayPrepare)));
    else keeper.action = throwingPose(t, relay, relayPrepare);
  }

  const endBowler = bowlerAt(home, true);
  const receiver = t >= home - .24 ? blendPose(STANDING, CATCH, smooth(between(t, home - .24, home))) : null;
  let ball;
  if (t >= home) ball = {...handAnchor(endBowler, CATCH, camera), held: true};
  else if (t >= relay) {
    ball = ballBetween(handAnchor(keeper, THROW_RELEASE_POSE, camera), handAnchor(endBowler, CATCH, camera),
      between(t, relay, home), 18, true);
  } else if (t >= receive) ball = {...handAnchor(keeper, keeper.action, camera), held: true};
  else if (t >= send) {
    ball = ballBetween(handAnchor(fielder, THROW_RELEASE_POSE, camera), handAnchor(keeper, CATCH, camera),
      between(t, send, receive), 13);
  } else if (t >= land) ball = {...handAnchor(fielder, fielder.action, camera), held: true};
  return {fielder, keeper, receiver, ball};
}

function delivery(t, shot, route, camera, exchange) {
  if (t < RELEASE - .58) return null;
  if (t < RELEASE) {
    const bowler = bowlerAt(t, true);
    return {...handAnchor(bowler, bowler.action ?? GATHER, camera), held: true};
  }
  if (t < CONTACT) {
    const release = handAnchor(BOWLER, samplePose(BOWLING_FRAMES, 0), camera);
    const u = between(t, RELEASE, CONTACT);
    const height = u < .65 ? release.height * (1 - (u / .65) ** 1.7)
      : 9 * Math.sin((u - .65) / .35 * Math.PI);
    return {x: mix(release.x, 327, u), y: mix(release.y, 247, u), height};
  }
  if (!route) {
    const u = between(t, CONTACT, CONTACT + .68);
    return {x: mix(327, shot === "wicket" ? 365 : 345, u), y: mix(247, 265, u), height: 5 * Math.sin(u * Math.PI)};
  }
  if (exchange?.ball) return exchange.ball;
  const u = between(t, CONTACT, CONTACT + route.flight);
  if (shot === "6") {
    return {x: mix(327, route.x, u) + route.bend * Math.sin(u * Math.PI),
      y: mix(247, route.y, u), height: route.lift * Math.sin(u * Math.PI)};
  }
  return {x: mix(327, route.x, easeOut(u)) + route.bend * Math.sin(u * Math.PI),
    y: mix(247, route.y, u), height: Math.abs(Math.sin(u * Math.PI * 3.1)) * route.lift * (1 - u)};
}

export function sixCamera(t, state, width, height, focus) {
  const land = CONTACT + state.route.flight;
  const tracking = smooth(between(t, CONTACT + .12, CONTACT + .88));
  const settle = 1 - smooth(between(t, land + .27, SHOTS[6].end));
  const zoom = 1 + .83 * tracking * settle;
  const widthLimit = width * (1 - zoom);
  const heightLimit = height * (1 - zoom);
  return {zoom, x: clamp(width * .51 - focus.x * zoom, widthLimit, 0),
    y: clamp(height * .41 - focus.y * zoom, heightLimit, 0)};
}

export function shotFrame(shot, seconds, variant = 0, camera = WORLD_CAMERA) {
  const config = SHOTS[shot];
  const route = SHOT_ROUTES[shot]?.[variant];
  const t = clamp(seconds, 0, config?.end ?? 0);
  const infieldRuns = shot === "1" || shot === "2" || shot === "3" ? Number(shot) : 0;
  const bowler = bowlerAt(t, Boolean(shot));
  const exchange = infieldRuns ? fieldExchange(t, shot, route, camera) : null;
  if (exchange?.receiver) bowler.action = exchange.receiver;
  const hit = t >= CONTACT;
  const load = between(t, RELEASE - .17, CONTACT - .25);
  const swing = between(t, CONTACT - .25, CONTACT + (shot === "6" ? .62 : .46));
  const followThrough = -.31 * smooth(load) + 1.27 * (1 - (1 - swing) ** 1.45);
  return {
    t, route, exchange, ball: delivery(t, shot, route, camera, exchange), hit, followThrough,
    wicket: shot === "wicket" && hit,
    completeRuns: infieldRuns ? Math.floor(clamp((t - RUN_START) / RUN_LEG + 1e-8, 0, infieldRuns)) : 0,
    nearBatter: infieldRuns && t > RUN_START
      ? runner(t, infieldRuns, true) : {x: 306, y: NEAR, run: false, direction: 1, turn: false},
    farBatter: infieldRuns && t > RUN_START
      ? runner(t, infieldRuns, false) : {x: NON_STRIKER_X, y: FAR, run: false, direction: -1, turn: false},
    bowler,
  };
}

function rect(ctx, x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), width, height);
}

function poly(ctx, points, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(Math.round(x), Math.round(y));
  ctx.closePath();
  ctx.fill();
}

function pixelLine(ctx, head, tail, size, color) {
  const x = head[0], y = head[1];
  const dx = tail[0] - x, dy = tail[1] - y;
  const count = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2));
  ctx.fillStyle = color;
  for (let n = 0; n <= count; n++) ctx.fillRect(Math.round(x + dx * n / count), Math.round(y + dy * n / count), size, size);
}

function rng(seed) {
  let value = seed;
  return () => {
    value = (1664525 * value + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function fallbackStadium(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, 176);
  sky.addColorStop(0, "#0a102d");
  sky.addColorStop(1, "#50417a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const random = rng(22);
  for (let i = 0; i < 65; i++) rect(ctx, random() * WIDTH, random() * 76, 1, 1, "#b1a6d8");
  rect(ctx, 397, 26, 11, 11, "#ffe5a1");
  for (let row = 0; row < 5; row++) {
    const y = 90 + row * 13;
    rect(ctx, 0, y, WIDTH, 11, row % 2 ? "#30265b" : "#25204a");
    rect(ctx, 0, y + 10, WIDTH, 1, "#6e579a");
    for (let i = 0; i < 210; i++) rect(ctx, random() * WIDTH, y + random() * 9, 1, 1, CROWD[i % 4] + "77");
  }
  for (const x of [76, 540]) {
    rect(ctx, x + 14, 25, 5, 72, "#625e9d");
    rect(ctx, x, 24, 34, 20, "#677bb8");
    for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) rect(ctx, x + 2 + c * 6, 26 + r * 6, 4, 4, "#d1f5ff");
  }
  rect(ctx, 0, 155, WIDTH, 125, "#1a543b");
  for (let x = -3; x < 11; x++) {
    if (x % 2 === 0) poly(ctx, [[320 + x * 31,155],[351 + x * 31,155],[399 + x * 79,280],[320 + x * 79,280]], "#236448");
  }
  pixelLine(ctx, [0, 173], [640, 173], 1, "#92c6a2");
}

function drawPitch(ctx) {
  poly(ctx, [[302, 167], [343, 167], [377, 280], [265, 280]], "#77534d");
  poly(ctx, [[306, 170], [340, 170], [365, 280], [276, 280]], "#ab7d61");
  poly(ctx, [[320, 170], [340, 170], [365, 280], [310, 280]], "#b08768");
  const random = rng(56);
  for (let i = 0; i < 130; i++) {
    const y = 171 + random() * 108;
    const spread = mix(16, 42, (y - 171) / 109);
    const x = 322 + (random() * 2 - 1) * spread;
    rect(ctx, x, y, 1 + Math.round(random() * 2), 1, i % 2 ? "#825e505d" : "#e7b38e46");
  }
  for (const [x, y, width] of [[296,180,55], [302,174,44], [277,249,89], [284,258,77]]) {
    rect(ctx, x, y, width, y > 200 ? 2 : 1, "#f0d8b3");
  }
  pixelLine(ctx, [285, 242], [280, 267], 1, "#f0d8b3");
  pixelLine(ctx, [353, 242], [362, 267], 1, "#f0d8b3");
}

function stumps(ctx, x, y, scale, broken, t, camera) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale * camera.unit / camera.x, scale * camera.unit / camera.y);
  rect(ctx, -7, -1, 17, 2, "#4f3c3b7a");
  if (broken) {
    const u = between(t, CONTACT, CONTACT + .74);
    pixelLine(ctx, [-4, 0], [-6, -12], 2, "#f6d2a7");
    pixelLine(ctx, [0, 0], [9 * u, -11 + 9 * u], 2, "#fff0ad");
    pixelLine(ctx, [4, -1], [5 + 17 * u, -12 + 15 * u], 2, "#e5a985");
    for (const side of [-1, 1]) {
      const x = side * (4 + 24 * u);
      const y = -14 - 23 * Math.sin(u * Math.PI) + 22 * u;
      pixelLine(ctx, [x, y], [x + 4, y + side * 5 * u], 2, "#fff6ac");
    }
  } else {
    for (const x of [-4, 0, 4]) {
      rect(ctx, x - 1, -14, 3, 14, "#6a413f");
      rect(ctx, x - 1, -14, 2, 13, "#f5d7ad");
    }
    rect(ctx, -5, -15, 11, 2, "#fff0bd");
  }
  ctx.restore();
}

function jointLine(ctx, from, to, size, color) {
  const offset = (size - 1) / 2;
  pixelLine(ctx, [from[0] - offset, from[1] - offset], [to[0] - offset, to[1] - offset], size, color);
}

function drawActionPlayer(ctx, actor, camera) {
  const {x, y, scale, direction, palette, action, gloves} = actor;
  const [edge, shadow, jersey, light, skin, glove] = palette;
  const {hips, shoulders, front, back, elbow, hand, leadElbow, leadHand} = action;
  const leadingShoulder = [shoulders[0] - 4, shoulders[1] + 1];
  const throwingShoulder = [shoulders[0] + 4, shoulders[1] + 1];

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction * scale * camera.unit / camera.x, scale * camera.unit / camera.y);
  rect(ctx, -11, -1, 28, 3, "#09192593");

  for (const [foot, side] of [[back, -1], [front, 1]]) {
    const hip = [hips[0] + side * 3, hips[1]];
    const knee = [mix(hip[0], foot[0], .52) + side * 1.4, mix(hip[1], foot[1], .55)];
    jointLine(ctx, hip, knee, 7, edge);
    jointLine(ctx, knee, foot, 6, edge);
    jointLine(ctx, hip, knee, 4, side === 1 ? jersey : shadow);
    jointLine(ctx, knee, foot, 3, side === 1 ? jersey : shadow);
    rect(ctx, foot[0] - 2, foot[1] - 2, 7, 3, glove);
  }

  jointLine(ctx, leadingShoulder, leadElbow, 5, edge);
  jointLine(ctx, leadElbow, leadHand, 5, edge);
  jointLine(ctx, leadingShoulder, leadElbow, 3, shadow);
  jointLine(ctx, leadElbow, leadHand, 3, skin);
  rect(ctx, leadHand[0] - 1, leadHand[1] - 1, gloves ? 5 : 3, gloves ? 5 : 3, gloves ? glove : skin);

  const [hx, hy] = hips;
  const [sx, sy] = shoulders;
  poly(ctx, [[sx - 8, sy + 3], [sx - 4, sy - 2], [sx + 6, sy - 2], [sx + 10, sy + 2],
    [hx + 8, hy + 3], [hx - 8, hy + 3]], edge);
  poly(ctx, [[sx - 6, sy + 2], [sx + 6, sy], [sx + 7, sy + 4], [hx + 6, hy + 1], [hx - 6, hy + 1]], jersey);
  jointLine(ctx, [sx - 5, sy + 2], [sx + 7, sy + 2], 2, light);
  rect(ctx, hx - 6, hy - 1, 12, 2, shadow);

  const headX = sx + 1;
  const headY = sy - 10;
  rect(ctx, headX - 5, headY + 2, 12, 9, edge);
  rect(ctx, headX - 4, headY + 5, 10, 6, skin);
  rect(ctx, headX - 5, headY - 1, 11, 5, shadow);
  rect(ctx, headX - 3, headY - 1, 7, 2, light);
  rect(ctx, headX + 3, headY + 3, 7, 2, jersey);
  rect(ctx, headX + 3, headY + 6, 2, 2, edge);

  jointLine(ctx, throwingShoulder, elbow, 6, edge);
  jointLine(ctx, elbow, hand, 5, edge);
  jointLine(ctx, throwingShoulder, elbow, 3, jersey);
  jointLine(ctx, elbow, hand, 3, skin);
  rect(ctx, hand[0] - 1, hand[1] - 1, gloves ? 5 : 3, gloves ? 5 : 3, gloves ? glove : skin);
  ctx.restore();
}

function sprite(ctx, x, y, options) {
  const {palette, stride, direction, swing, role, pose, time, camera, stroke} = options;
  const [edge, shadow, jersey, light, skin, glove] = palette;
  const scale = options.scale;
  const facing = direction || 1;
  const step = stride ? Math.sin(time * 14) : 0;
  const lean = stride ? 3 : pose === "follow" ? 1.5 : 0;
  const bend = pose === "ready" ? 4 : pose === "dive" ? 7 : pose === "turn" ? 3 : 0;
  const bob = stride ? 1.5 * Math.cos(time * 28) : (1 + Math.sin(time * 2.4)) * .65;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing * scale * camera.unit / camera.x, scale * camera.unit / camera.y);
  rect(ctx, -12, -1, 25, 4, "#09192574");
  rect(ctx, -8, 1, 17, 3, "#0919259b");
  if (pose === "dive") ctx.rotate(Math.PI / 3);
  if (pose === "follow") ctx.rotate(stroke?.lean ?? -.11);

  const hip = -14 + bob + bend;
  for (const side of [-1, 1]) {
    const foot = side * (4 + step * 6);
    const toeY = -Math.max(0, step * side * 6);
    const knee = [side * 5 + step * side * 3, -7 + bend * .25];
    pixelLine(ctx, [lean - 2, hip], knee, 6, edge);
    pixelLine(ctx, knee, [foot - 2, toeY - 2], 6, edge);
    pixelLine(ctx, [lean - 1, hip + 1], [knee[0] + 1, knee[1]], 4, shadow);
    pixelLine(ctx, [knee[0] + 1, knee[1]], [foot, toeY - 2], 4, role === "bat" ? light : jersey);
    rect(ctx, foot - 2, toeY - 1, 7, 3, glove);
  }
  const top = -29 + bob + bend;
  poly(ctx, [[-8+lean, top+2],[-4+lean,top],[6+lean,top],[10+lean,top+3],[8+lean,hip+5],[-6+lean,hip+5]], edge);
  rect(ctx, -6+lean, top+2, 14, 14, shadow);
  rect(ctx, -6+lean, top+2, 11, 11, jersey);
  rect(ctx, -5+lean, top+3, 10, 2, light);
  rect(ctx, lean-6, hip+1, 13, 2, light);

  const headY = top - 10;
  rect(ctx, lean-5, headY+2, 12, 9, edge);
  rect(ctx, lean-4, headY+5, 10, 6, skin);
  rect(ctx, lean-6, headY, 13, 5, edge);
  rect(ctx, lean-5, headY-1, 10, 4, shadow);
  rect(ctx, lean-3, headY-1, 7, 2, light);
  rect(ctx, lean+3, headY+3, 7, 2, jersey);
  rect(ctx, lean+3, headY+6, 2, 2, edge);
  if (role === "bat") {
    rect(ctx, lean+6, headY+5, 2, 5, light);
    rect(ctx, lean+4, headY+9, 4, 1, light);
  }

  let hand;
  if (role === "bat") hand = [10 + 8 * (stroke?.reach ?? 1) * Math.sin(Math.PI * swing), top + 12 - swing * 13];
  else if (pose === "celebrate") hand = [13, top - 10];
  else hand = [10 + step * 5, top + 13];
  for (const side of [-1, 1]) {
    const shoulder = [lean + side * 5, top + 4];
    const end = side === 1 ? hand : role === "bat" ? [hand[0] - 3, hand[1] + 2]
      : [-10 - step * 5, top + (pose === "celebrate" ? -6 : 10)];
    pixelLine(ctx, shoulder, end, 5, edge);
    pixelLine(ctx, shoulder, end, 3, side === 1 ? skin : jersey);
    if (role === "bat" || pose === "ready") rect(ctx, end[0] - 1, end[1], 5, 4, glove);
  }

  if (role === "bat") {
    const angle = stride ? .68 + step * .24 : 1.04 - swing * (stroke?.range ?? 3.45);
    const tip = [hand[0] + Math.cos(angle) * 21, hand[1] + Math.sin(angle) * 21];
    const handle = [mix(hand[0], tip[0], .22), mix(hand[1], tip[1], .22)];
    pixelLine(ctx, hand, tip, 5, "#382c3a");
    pixelLine(ctx, handle, tip, 3, "#d7a668");
    pixelLine(ctx, [handle[0] + 1, handle[1] - 1], [tip[0] + 1, tip[1] - 1], 2, "#ffdfa0");
  }
  ctx.restore();
}

function drawBall(ctx, point, camera, tracked) {
  if (!point.held) rect(ctx, point.x - 3, point.y + 1, 5, 2, "#102c2a86");
  ctx.save();
  ctx.translate(point.x, point.y - point.height);
  ctx.scale(camera.unit / camera.x, camera.unit / camera.y);
  if (tracked) rect(ctx, -4, -4, 9, 9, "#ae70fa70");
  rect(ctx, -2, -2, 5, 5, tracked ? "#c88dff" : "#574052");
  rect(ctx, -1, -2, 3, 4, tracked ? "#f6d7ff" : "#fff3bd");
  rect(ctx, 0, -2, 2, 2, "#fffbe7");
  ctx.restore();
}

function sparks(ctx, x, y, time, strength, seed, colors = PARTICLES) {
  if (time < 0 || time >= .82) return;
  const random = rng(seed);
  for (let i = 0; i < strength; i++) {
    const angle = random() * 2 * Math.PI;
    const velocity = 20 + random() * 88;
    const dx = Math.cos(angle) * velocity * time;
    const dy = Math.sin(angle) * velocity * time + 60 * time ** 2;
    if (random() < time) continue;
    rect(ctx, x + dx, y + dy, i % 3 ? 2 : 3, 2, colors[i % colors.length]);
  }
}

function renderFrame(ctx, image, sourceGround, camera, field, shot, state, phase, reduce) {
  const {t, wicket, ball, nearBatter, farBatter, bowler, exchange, followThrough, route, hit} = state;
  const {width, height, horizon} = camera;
  const impact = hit && t < CONTACT + .22 && !reduce && (shot === "6" || wicket);
  const shift = impact ? Math.sin((t - CONTACT) * 65) * 2.7 * (1 - (t - CONTACT) / .22) : 0;
  const boundary = Math.round(image.height * sourceGround);
  ctx.save();
  const heightOffset = horizon - GROUND * camera.y;
  const tracksSix = shot === "6" && hit && !reduce && t < CONTACT + route.flight + .13;
  if (shot === "6" && hit && !reduce) {
    const focus = {x: ball.x * camera.x, y: heightOffset + (ball.y - ball.height) * camera.y};
    const move = sixCamera(t, state, width, height, focus);
    ctx.translate(move.x, move.y);
    ctx.scale(move.zoom, move.zoom);
  }
  ctx.translate(shift, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 0, 0, image.width, boundary, -4, 0, width + 8, horizon);
  ctx.drawImage(image, 0, boundary, image.width, image.height - boundary, -4, horizon, width + 8, height - horizon);

  if (!reduce) {
    const random = rng(211);
    for (let i = 0; i < 40; i++) {
      const x = width * (.035 + random() * .93);
      const y = horizon * (.73 + random() * .255);
      if (Math.sin(phase * 1.65 + i * 6) > .85) rect(ctx, x, y, i % 4 ? 1 : 2, 1, CROWD[i % 4]);
    }
  }

  ctx.translate(0, heightOffset);
  ctx.scale(camera.x, camera.y);
  drawPitch(ctx);
  stumps(ctx, 324, 177, .62, false, t, camera);

  const participants = field.map(([x, y], i) => {
    const chasing = i === route?.fielder && hit;
    const moving = chasing ? smooth(between(t, CONTACT + .12, CONTACT + route.flight)) : 0;
    const fielder = chasing ? exchange?.fielder : null;
    const targetX = fielder ? fielder.x : chasing ? route.x + (route.x < 327 ? 13 : -13) : x;
    const targetY = fielder ? fielder.y : chasing ? route.y + 8 : y;
    return {
      x: mix(x, targetX, moving), y: mix(y, targetY, moving), palette: FIELD,
      scale: fielder?.scale ?? (i === 4 ? .6 : .55),
      stride: moving > 0 && moving < .96,
      direction: fielder?.action ? fielder.direction : targetX < x ? -1 : 1,
      action: fielder?.action, role: "field", swing: 0,
      pose: chasing && shot === "4" && moving > .85 ? "dive" : "ready",
    };
  });

  participants.push(
    {...bowler, palette: FIELD, role: "field", pose: wicket ? "celebrate" : "",
      swing: 0, stride: bowler.run},
    {...farBatter, palette: BAT, role: "bat", swing: 0, pose: "", stride: farBatter.run,
      scale: mix(.69, 1.04, between(farBatter.y, FAR, NEAR))},
    {...nearBatter, palette: BAT, role: "bat", swing: wicket ? .09 : exchange && t > RUN_START ? 0 : followThrough,
      stroke: STROKES[route?.stroke],
      pose: nearBatter.turn && nearBatter.run ? "turn" : hit && !wicket && (!exchange || t < RUN_START) ? "follow" : "",
      stride: nearBatter.run, scale: mix(.69, 1.18, between(nearBatter.y, FAR, NEAR))},
    {...(exchange?.keeper ?? KEEPER), palette: FIELD, role: "field", gloves: true,
      pose: wicket ? "celebrate" : "ready", stride: false, swing: 0},
  );
  const wicketLine = {y: 252};
  participants.push(wicketLine);
  for (const person of participants.sort((a, b) => a.y - b.y)) {
    if (person === wicketLine) stumps(ctx, 330, 254, 1.04, wicket, t, camera);
    else if (person.action) drawActionPlayer(ctx, person, camera);
    else {
      if (person.turn && person.stride && !reduce) {
        rect(ctx, person.x - 8, person.y - 2, 4, 2, "#f1ce9d9e");
        rect(ctx, person.x + 10, person.y + 1, 3, 2, "#f1ce9d70");
      }
      sprite(ctx, person.x, person.y, {...person, camera, time: shot ? t : phase});
    }
  }

  if (ball) {
    const trail = !ball.held && (t < CONTACT + (route?.flight ?? .68) + .13 || ball.returning);
    if (trail && !reduce) {
      for (let i = 7; i > 0; i--) {
        const previousTime = t - i * .024;
        const previousExchange = exchange && previousTime >= CONTACT ? fieldExchange(previousTime, shot, route, camera) : null;
        const previous = delivery(previousTime, shot, route, camera, previousExchange);
        if (previous && !previous.held) rect(ctx, previous.x - 1, previous.y - previous.height, i <= 3 ? 3 : 2, 2,
          tracksSix ? "#e2b2f8bb" : i <= 3 ? "#fff5c5c4" : "#f6cc8870");
      }
    }
    drawBall(ctx, ball, camera, tracksSix);
  }

  if (hit && !reduce) {
    sparks(ctx, 327, 243, t - CONTACT, wicket ? 28 : 12, 46);
    const color = SCORE_PARTICLES[shot];
    if (color) {
      sparks(ctx, route?.x ?? 330, route?.y ?? 246, t - SHOTS[shot].call,
        shot === "6" ? 56 : shot === "4" ? 30 : 26, 44, color);
    }
  }
  ctx.restore();
}

export function createStadium(canvas, onFrame) {
  const ctx = canvas.getContext("2d", {alpha: false});
  if (!ctx) return {
    play(shot) { onFrame({shot, hit: false, call: true, caption: SHOTS[shot].caption}); },
    reset() {},
    setField() {},
  };
  const backdrop = document.createElement("canvas");
  backdrop.width = WIDTH;
  backdrop.height = HEIGHT;
  fallbackStadium(backdrop.getContext("2d"));
  const landscape = new Image();
  const portrait = new Image();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let camera;
  let portraitRequested = false;
  let played;
  let frameId = 0;
  let lastPaint = 0;
  let field = fieldPlacement();
  const lastRoutes = new Map();

  function resize() {
    const width = Math.max(1, Math.round(canvas.clientWidth / 2));
    const height = Math.max(1, Math.round(canvas.clientHeight / 2));
    if (camera && width === camera.width && height === camera.height) return;
    const tall = width / height < .86;
    const horizon = Math.round(height * (tall ? .445 : .46));
    const x = width / WIDTH;
    const fill = tall ? .75 : .79;
    const y = (height * fill - horizon) / (HEIGHT - GROUND);
    const unit = tall ? clamp(width / 402, .34, .81) : clamp(Math.min(x, y) * 1.06, .4, 1.66);
    camera = {width, height, horizon, tall, x, y, unit};
    canvas.width = width;
    canvas.height = height;
    if (tall && !portraitRequested) {
      portraitRequested = true;
      portrait.src = new URL("./assets/night-stadium-portrait.webp", import.meta.url).href;
    }
    lastPaint = 0;
    queue();
  }

  function frame(now) {
    frameId = 0;
    if (!camera) return;
    const phase = reduce.matches ? 0 : now / 1000;
    const shot = played?.shot;
    const config = SHOTS[shot];
    const moving = played && !reduce.matches && !played.settled;
    if (moving || now - lastPaint >= 38 || !lastPaint) {
      lastPaint = now;
      const t = played ? reduce.matches ? config.end : (now - played.start) / 1000 : 0;
      const state = shotFrame(shot, t, played?.variant, camera);
      if (played) {
        played.settled = t >= config.end;
        const hit = !played.hit && state.hit && !reduce.matches && t < config.call;
        const call = !played.called && t >= config.call;
        if (hit || call) {
          played.hit ||= hit;
          played.called ||= call;
          onFrame({shot, hit, call, caption: state.route?.caption ?? config.caption});
        }
      }
      const usePortrait = camera.tall && portrait.naturalWidth > 0;
      const image = usePortrait ? portrait : landscape.naturalWidth > 0 ? landscape : backdrop;
      const sourceGround = usePortrait ? .49 : .554;
      renderFrame(ctx, image, sourceGround, camera, field, shot, state, phase, reduce.matches);
    }
    if (!reduce.matches || (played && !played.called)) queue();
  }

  function queue() {
    if (!frameId && !document.hidden) frameId = requestAnimationFrame(frame);
  }

  function repaint() {
    lastPaint = 0;
    queue();
  }

  landscape.addEventListener("load", repaint);
  portrait.addEventListener("load", repaint);
  landscape.src = new URL("./assets/night-stadium.webp", import.meta.url).href;
  document.addEventListener("visibilitychange", queue);
  reduce.addEventListener("change", repaint);
  new ResizeObserver(resize).observe(canvas);
  resize();

  return {
    play(shot) {
      const routes = SHOT_ROUTES[shot];
      const previous = lastRoutes.get(shot);
      let variant = 0;
      if (routes) {
        variant = Math.floor(Math.random() * (routes.length - Number(previous !== undefined)));
        if (previous !== undefined && variant >= previous) variant++;
        lastRoutes.set(shot, variant);
      }
      played = {shot, variant, start: performance.now()};
      repaint();
    },
    reset() {
      played = undefined;
      repaint();
    },
    setField() {
      field = fieldPlacement();
      repaint();
    },
  };
}
