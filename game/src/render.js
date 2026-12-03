// render.js — everything the player sees: dirt, mud, cars, dust, HUD.
// One job: draw a frame from game state. It changes no state.

(function () {
  'use strict';

  var clamp = window.MudlineCar.clamp;

  // Fixed-seed speckle, so the grass looks the same every run.
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rand = mulberry32(1337);
  var SPECKLES = [];
  for (var i = 0; i < 900; i++) {
    SPECKLES.push({
      x: rand() * 2400, y: rand() * 1600,
      r: 2 + rand() * 9, dark: rand() < 0.5
    });
  }
  var TUFTS = [];
  for (var j = 0; j < 260; j++) {
    TUFTS.push({ x: rand() * 2400, y: rand() * 1600, a: rand() * Math.PI });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function fmtTime(sec) {
    if (!isFinite(sec) || sec <= 0) return '--:--.-';
    var m = Math.floor(sec / 60), s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  }

  function ordinal(n) {
    return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : n + 'th';
  }

  // ---- world ----

  function drawGround(ctx, cam) {
    ctx.fillStyle = '#5d8a3c';
    ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (var i = 0; i < SPECKLES.length; i++) {
      var s = SPECKLES[i];
      if (s.x < cam.x - 20 || s.x > cam.x + cam.w + 20 ||
          s.y < cam.y - 20 || s.y > cam.y + cam.h + 20) continue;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.dark ? 'rgba(40,70,20,0.16)' : 'rgba(180,220,120,0.10)';
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(30,60,15,0.35)';
    ctx.lineWidth = 2;
    for (var j = 0; j < TUFTS.length; j++) {
      var t = TUFTS[j];
      if (t.x < cam.x - 20 || t.x > cam.x + cam.w + 20 ||
          t.y < cam.y - 20 || t.y > cam.y + cam.h + 20) continue;
      ctx.beginPath();
      ctx.moveTo(t.x - 5 * Math.cos(t.a), t.y - 5 * Math.sin(t.a));
      ctx.lineTo(t.x + 5 * Math.cos(t.a), t.y + 5 * Math.sin(t.a));
      ctx.stroke();
    }
  }

  function tracePath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  }

  function drawTrack(ctx, track) {
    var pts = track.points;
    // Dirt bed.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    tracePath(ctx, pts);
    ctx.strokeStyle = '#8a6a44';
    ctx.lineWidth = 100;
    ctx.stroke();
    tracePath(ctx, pts);
    ctx.strokeStyle = '#a87c50';
    ctx.lineWidth = 90;
    ctx.stroke();
    // Worn driving line.
    tracePath(ctx, pts);
    ctx.strokeStyle = '#bb9264';
    ctx.lineWidth = 52;
    ctx.stroke();
    // Edge lines.
    tracePath(ctx, pts);
    ctx.strokeStyle = 'rgba(60,40,20,0.55)';
    ctx.lineWidth = 96;
    ctx.setLineDash([26, 30]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Tire marks: two dashed ribbons either side of the centre.
    ctx.strokeStyle = 'rgba(70,45,20,0.35)';
    ctx.lineWidth = 7;
    ctx.setLineDash([18, 22]);
    for (var k = -1; k <= 1; k += 2) {
      ctx.beginPath();
      for (var i = 0; i < pts.length; i++) {
        var h = track.headingAt(i);
        var px = pts[i].x - Math.sin(h) * 20 * k;
        var py = pts[i].y + Math.cos(h) * 20 * k;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Mud patches.
    for (var m = 0; m < track.mud.length; m++) {
      var p = track.mud[m];
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#6b4527';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx * 0.62, p.ry * 0.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#5a3a20';
      ctx.fill();
    }

    // Jump ramps: chevron stripes.
    for (var r = 0; r < track.jumps.length; r++) {
      var jp = track.jumps[r];
      ctx.save();
      ctx.translate(jp.x, jp.y);
      ctx.rotate(jp.angle);
      ctx.fillStyle = '#e8e4da';
      ctx.fillRect(-jp.w / 2, -jp.h / 2, jp.w, jp.h);
      ctx.fillStyle = '#e8481f';
      for (var s = -jp.w / 2; s < jp.w / 2; s += 24) {
        ctx.fillRect(s, -jp.h / 2, 12, jp.h);
      }
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 2;
      ctx.strokeRect(-jp.w / 2, -jp.h / 2, jp.w, jp.h);
      ctx.restore();
    }

    // Start / finish: checkered band across the track at sample 0.
    var p0 = pts[0], h0 = track.headingAt(0);
    var nx = -Math.sin(h0), ny = Math.cos(h0);
    var cell = 12;
    for (var c = -4; c < 4; c++) {
      for (var d = 0; d < 2; d++) {
        ctx.fillStyle = ((c + d) % 2 === 0) ? '#f2f2f2' : '#161616';
        var cx = p0.x + nx * c * cell + Math.cos(h0) * (d * cell - cell);
        var cy = p0.y + ny * c * cell + Math.sin(h0) * (d * cell - cell);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(h0);
        ctx.fillRect(-cell / 2, -cell / 2, cell, cell);
        ctx.restore();
      }
    }
  }

  function drawCar(ctx, car, isPlayer) {
    var lift = car.air > 0 ? (1 - car.air / car.airTotal) * 26 : 0;
    // Ground shadow.
    ctx.beginPath();
    ctx.ellipse(car.x, car.y + 4, 26, 14, car.angle, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();

    ctx.save();
    ctx.translate(car.x, car.y - lift);
    ctx.rotate(car.angle);
    var scale = 1 + (car.air > 0 ? 0.07 : 0);
    ctx.scale(scale, scale);
    // Body.
    roundRect(ctx, -24, -13, 48, 26, 7);
    ctx.fillStyle = car.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.stroke();
    // Nose stripe.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(14, -13, 4, 26);
    // Cabin + windshield.
    roundRect(ctx, -6, -10, 18, 20, 4);
    ctx.fillStyle = '#20262e';
    ctx.fill();
    ctx.fillStyle = 'rgba(160,210,255,0.8)';
    ctx.fillRect(8, -9, 3, 18);
    // Rear wing.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-24, -14, 5, 28);
    // Number.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), 2, 0);
    // Headlights.
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(22, -10, 3, 5);
    ctx.fillRect(22, 5, 3, 5);
    ctx.restore();

    if (isPlayer) {
      ctx.beginPath();
      ctx.arc(car.x, car.y - lift, 30, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawDust(ctx, dust) {
    for (var i = 0; i < dust.length; i++) {
      var d = dust[i];
      var a = clamp(d.life / d.maxLife, 0, 1) * 0.5;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size * (1.6 - a), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(196,164,120,' + a.toFixed(3) + ')';
      ctx.fill();
    }
  }

  // ---- HUD ----

  function panel(ctx, x, y, w, h) {
    roundRect(ctx, x, y, w, h, 10);
    ctx.fillStyle = 'rgba(12,16,12,0.72)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.stroke();
  }

  function drawHud(ctx, state) {
    var W = 1280, H = 720;
    var player = state.player;
    ctx.textBaseline = 'alphabetic';

    // Top-left: lap, position, time.
    panel(ctx, 16, 14, 250, 108);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LAP', 32, 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(Math.min(player.lap + 1, 3) + ' / 3', 92, 42);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('POS', 32, 76);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(ordinal(state.position), 92, 78);
    ctx.fillStyle = '#cfe3b8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('TIME  ' + fmtTime(state.raceTime), 32, 106);
    ctx.fillText('BEST  ' + fmtTime(player.bestLap), 150, 106);

    // Top-right: speed.
    panel(ctx, W - 216, 14, 200, 86);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.textAlign = 'right';
    var kmh = Math.round(Math.abs(player.speed) * 0.9);
    ctx.fillText(String(kmh), W - 66, 62);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('km/h', W - 32, 62);
    ctx.fillStyle = player.offTrack ? '#ff9a7a' : '#cfe3b8';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(player.offTrack ? 'OFF TRACK — SLOW' : 'MUDLINE RALLY', W - 32, 88);

    // Bottom-right: minimap.
    var mw = 210, mh = 132, mx = W - mw - 16, my = H - mh - 16;
    panel(ctx, mx, my, mw, mh);
    var track = state.track;
    var sx = (mw - 24) / track.WORLD_W, sy = (mh - 24) / track.WORLD_H;
    var sc = Math.min(sx, sy);
    var ox = mx + 12 + ((mw - 24) - track.WORLD_W * sc) / 2;
    var oy = my + 12 + ((mh - 24) - track.WORLD_H * sc) / 2;
    ctx.beginPath();
    for (var i = 0; i < track.points.length; i++) {
      var px = ox + track.points[i].x * sc, py = oy + track.points[i].y * sc;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = '#d8c49a';
    ctx.lineWidth = 3;
    ctx.stroke();
    var cars = [player].concat(state.rivals);
    for (var c = 0; c < cars.length; c++) {
      ctx.beginPath();
      ctx.arc(ox + cars[c].x * sc, oy + cars[c].y * sc, c === 0 ? 5 : 4, 0, Math.PI * 2);
      ctx.fillStyle = cars[c].color;
      ctx.fill();
      if (c === 0) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      }
    }

    // Bottom-left: controls hint.
    ctx.fillStyle = 'rgba(12,16,12,0.6)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD / Arrows — drive    SPACE — handbrake    P — pause    M — mute', 18, H - 18);

    // Countdown.
    if (state.phase === 'countdown') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = state.countdownText === 'GO!' ? '#7ddc5f' : '#fff';
      ctx.font = 'bold 120px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.countdownText, W / 2, H / 2 - 20);
      ctx.textBaseline = 'alphabetic';
    }

    // Pause.
    if (state.phase === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 56px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', W / 2, H / 2 - 10);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillStyle = '#cfe3b8';
      ctx.fillText('Press P to keep racing', W / 2, H / 2 + 34);
    }

    // Finish.
    if (state.phase === 'finished') {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 52px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.position === 1 ? 'YOU WIN THE RALLY!' : 'RACE OVER', W / 2, H / 2 - 90);
      ctx.fillStyle = '#fff';
      ctx.font = '28px system-ui, sans-serif';
      ctx.fillText('Finished ' + ordinal(state.position) + ' of 4', W / 2, H / 2 - 30);
      ctx.fillText('Total time  ' + fmtTime(state.raceTime), W / 2, H / 2 + 12);
      ctx.fillText('Best lap  ' + fmtTime(player.bestLap), W / 2, H / 2 + 52);
      ctx.fillStyle = '#cfe3b8';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText('Press R to race again', W / 2, H / 2 + 100);
    }
  }

  function drawMenu(ctx, state) {
    var W = 1280, H = 720;
    ctx.fillStyle = 'rgba(8,12,8,0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('OFF-ROAD RALLY  •  3 LAPS  •  4 CARS', W / 2, 168);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.fillText('MUDLINE', W / 2, 268);
    ctx.fillStyle = '#ff7a1a';
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.fillText('RALLY', W / 2, 368);
    ctx.fillStyle = '#e8f0dc';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Dirt, mud, jumps and dust — brake early, drift the hairpin,', W / 2, 428);
    ctx.fillText('and beat three rivals to the line.', W / 2, 460);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER to race', W / 2, 540);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('WASD or Arrows — drive      SPACE — handbrake      P — pause      M — mute', W / 2, 592);
  }

  window.MudlineRender = {
    drawGround: drawGround,
    drawTrack: drawTrack,
    drawCar: drawCar,
    drawDust: drawDust,
    drawHud: drawHud,
    drawMenu: drawMenu,
    fmtTime: fmtTime,
    ordinal: ordinal
  };
})();
