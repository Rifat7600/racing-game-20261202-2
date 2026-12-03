// track.js — the rally circuit: centreline spline, surfaces, jumps, checkpoints.
// One job: describe the world the cars drive on. No rendering, no input.

(function () {
  'use strict';

  // World size in pixels.
  var WORLD_W = 2400;
  var WORLD_H = 1600;

  // Half-width of the dirt track.
  var TRACK_HALF = 48;

  // Control points of the closed loop. A rally shape: fast sweepers,
  // one hairpin, one S-bend and a long start straight.
  var CONTROL = [
    [340, 1180], [760, 1330], [1240, 1300], [1680, 1400],
    [2050, 1240], [2140, 900], [1960, 640], [2080, 380],
    [1720, 210], [1280, 300], [880, 190], [520, 330],
    [380, 640], [560, 880], [360, 1010]
  ];

  // Catmull-Rom sample of a closed loop. Returns points [{x, y}] about
  // every 8 px along the spline.
  function sampleLoop(points, step) {
    var n = points.length;
    var out = [];
    var p = function (i) { return points[((i % n) + n) % n]; };
    for (var i = 0; i < n; i++) {
      var p0 = p(i - 1), p1 = p(i), p2 = p(i + 1), p3 = p(i + 2);
      var segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      var count = Math.max(4, Math.round(segLen / step));
      for (var j = 0; j < count; j++) {
        var t = j / count;
        var t2 = t * t, t3 = t2 * t;
        var x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        var y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        out.push({ x: x, y: y });
      }
    }
    return out;
  }

  // Mud patches: slow, slidey ellipses sitting on the dirt.
  var MUD = [
    { x: 1050, y: 1320, rx: 130, ry: 46 },
    { x: 1990, y: 1060, rx: 90, ry: 120 },
    { x: 1520, y: 250, rx: 140, ry: 48 },
    { x: 470, y: 820, rx: 80, ry: 110 }
  ];

  // Jump ramps: cross one fast and the car flies for a beat.
  var JUMPS = [
    { x: 1880, y: 1330, angle: -0.35, w: 120, h: 34 },
    { x: 700, y: 240, angle: 0.15, w: 120, h: 34 }
  ];

  // Build the sampled centreline once, with cumulative distances.
  var pts = sampleLoop(CONTROL, 8);
  var dist = new Array(pts.length + 1);
  dist[0] = 0;
  for (var i = 1; i <= pts.length; i++) {
    var a = pts[i - 1], b = pts[i % pts.length];
    dist[i] = dist[i - 1] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  var LENGTH = dist[pts.length];

  // Heading (radians) of the centreline at sample i.
  function headingAt(i) {
    var a = pts[(i - 1 + pts.length) % pts.length];
    var b = pts[(i + 1) % pts.length];
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  // Nearest centreline sample to (x, y). Scans the whole line; cheap
  // enough at ~350 samples and a handful of cars.
  function nearestIndex(x, y) {
    var best = 0, bestD = Infinity;
    for (var i = 0; i < pts.length; i++) {
      var dx = pts[i].x - x, dy = pts[i].y - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }

  // Distance along the track (0..LENGTH) of the nearest sample.
  function alongTrack(x, y) {
    var n = nearestIndex(x, y);
    return dist[n.index];
  }

  // Surface under a point: 'mud' inside a patch, 'dirt' on the track,
  // 'grass' anywhere else.
  function surfaceAt(x, y) {
    for (var m = 0; m < MUD.length; m++) {
      var p = MUD[m];
      var ex = (x - p.x) / p.rx, ey = (y - p.y) / p.ry;
      if (ex * ex + ey * ey <= 1) return 'mud';
    }
    if (nearestIndex(x, y).dist <= TRACK_HALF) return 'dirt';
    return 'grass';
  }

  // Is the point on a jump ramp? Returns the ramp or null.
  function jumpAt(x, y) {
    for (var j = 0; j < JUMPS.length; j++) {
      var r = JUMPS[j];
      var dx = x - r.x, dy = y - r.y;
      var c = Math.cos(-r.angle), s = Math.sin(-r.angle);
      var lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (Math.abs(lx) <= r.w / 2 && Math.abs(ly) <= r.h / 2) return r;
    }
    return null;
  }

  // Checkpoints at 25/50/75% of the lap, plus the start/finish line.
  var CHECKPOINTS = [0.25 * LENGTH, 0.5 * LENGTH, 0.75 * LENGTH];

  window.MudlineTrack = {
    WORLD_W: WORLD_W,
    WORLD_H: WORLD_H,
    TRACK_HALF: TRACK_HALF,
    LENGTH: LENGTH,
    points: pts,
    dist: dist,
    mud: MUD,
    jumps: JUMPS,
    checkpoints: CHECKPOINTS,
    headingAt: headingAt,
    nearestIndex: nearestIndex,
    alongTrack: alongTrack,
    surfaceAt: surfaceAt,
    jumpAt: jumpAt
  };
})();
