// main.js — the rally itself: states, loop, camera, dust, results, scenes.
// One job: run the game. It wires track, cars, rivals, input and render.

(function () {
  'use strict';

  var track = window.MudlineTrack;
  var Car = window.MudlineCar;
  var Rivals = window.MudlineRivals;
  var Input = window.MudlineInput;
  var Render = window.MudlineRender;
  var Audio = window.MudlineAudio;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var VIEW_W = 1280, VIEW_H = 720;
  var TOTAL_LAPS = 3;

  var state = {
    phase: 'menu', // menu | countdown | racing | paused | finished
    countdownText: '3',
    countdownLeft: 0,
    raceTime: 0,
    position: 4,
    frozen: false, // scene mode: render one fixed frame forever
    track: track,
    player: null,
    rivals: [],
    dust: [],
    cam: { x: 0, y: 0, w: VIEW_W, h: VIEW_H }
  };

  function resetRace() {
    state.player = Car.makeCar({ name: 'You', color: '#e8481f', number: 1 });
    state.rivals = Rivals.makeRivals();
    var cars = [state.player].concat(state.rivals);
    for (var i = 0; i < cars.length; i++) Car.placeOnGrid(cars[i], track, i);
    state.dust = [];
    state.raceTime = 0;
    state.position = 4;
    state.phase = 'countdown';
    state.countdownLeft = 3.2;
    state.countdownText = '3';
  }

  function updatePosition() {
    var cars = [state.player].concat(state.rivals);
    var pos = 1;
    for (var i = 0; i < cars.length; i++) {
      if (cars[i] !== state.player && cars[i].progress > state.player.progress) pos++;
    }
    state.position = pos;
  }

  function spawnDust(car, amount, spread) {
    for (var i = 0; i < amount; i++) {
      var a = car.angle + Math.PI + (Math.random() - 0.5) * 1.2;
      var d = 14 + Math.random() * 10;
      state.dust.push({
        x: car.x + Math.cos(a) * d + (Math.random() - 0.5) * spread,
        y: car.y + Math.sin(a) * d + (Math.random() - 0.5) * spread,
        vx: (Math.random() - 0.5) * 30,
        vy: (Math.random() - 0.5) * 30 - 12,
        size: 6 + Math.random() * 10,
        life: 0.7 + Math.random() * 0.5,
        maxLife: 1.2
      });
    }
    if (state.dust.length > 320) state.dust.splice(0, state.dust.length - 320);
  }

  function updateDust(dt) {
    for (var i = state.dust.length - 1; i >= 0; i--) {
      var d = state.dust[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
      if (d.life <= 0) state.dust.splice(i, 1);
    }
  }

  // Push two overlapping cars apart so they cannot drive through each other.
  function collide(a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var d = Math.hypot(dx, dy);
    if (d > 0.01 && d < 40) {
      var push = (40 - d) / 2;
      var nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      var avg = (a.speed + b.speed) / 2;
      a.speed = avg * 0.92;
      b.speed = avg * 0.92;
    }
  }

  function step(dt) {
    if (state.phase === 'racing') {
      state.raceTime += dt;
      var input = Input.driveInput();
      var prevAir = state.player.air;
      Car.drive(state.player, input, dt, track);
      if (prevAir > 0 && state.player.air <= 0) {
        Audio.thump();
        spawnDust(state.player, 14, 26);
      }
      var ev = Car.updateRace(state.player, track, state.raceTime);
      if (ev === 'lap' && state.player.lap >= TOTAL_LAPS) {
        state.player.finished = true;
        state.phase = 'finished';
      }
      for (var r = 0; r < state.rivals.length; r++) {
        Rivals.driveRival(state.rivals[r], track, dt, state.player.progress);
        Car.updateRace(state.rivals[r], track, state.raceTime);
      }
      var cars = [state.player].concat(state.rivals);
      for (var i = 0; i < cars.length; i++) {
        for (var j = i + 1; j < cars.length; j++) collide(cars[i], cars[j]);
      }
      // Dust: drifting, mud, grass and landings kick it up.
      var p = state.player;
      if (p.drifting) spawnDust(p, 2, 8);
      else if (track.surfaceAt(p.x, p.y) !== 'dirt' && Math.abs(p.speed) > 120) spawnDust(p, 1, 8);
      for (var k = 0; k < state.rivals.length; k++) {
        if (state.rivals[k].drifting) spawnDust(state.rivals[k], 1, 8);
      }
      updatePosition();
      Audio.update(
        Math.abs(p.speed) / 530,
        input.throttle,
        p.drifting,
        true
      );
    } else if (state.phase === 'countdown') {
      state.countdownLeft -= dt;
      var n = Math.ceil(state.countdownLeft - 0.2);
      state.countdownText = state.countdownLeft <= 0.2 ? 'GO!' : String(Math.max(1, n));
      if (state.countdownLeft <= -0.4) {
        state.phase = 'racing';
        state.player.lapStart = 0;
        state.raceTime = 0;
      }
    }
    updateDust(dt);
  }

  function draw() {
    // Camera follows the player, clamped to the world.
    var px = state.player ? state.player.x : track.points[0].x;
    var py = state.player ? state.player.y : track.points[0].y;
    var cx = Math.max(0, Math.min(track.WORLD_W - VIEW_W, px - VIEW_W / 2));
    var cy = Math.max(0, Math.min(track.WORLD_H - VIEW_H, py - VIEW_H / 2));
    state.cam.x = cx; state.cam.y = cy;
    ctx.save();
    ctx.translate(-cx, -cy);
    Render.drawGround(ctx, state.cam);
    Render.drawTrack(ctx, track);
    Render.drawDust(ctx, state.dust);
    var cars = state.rivals.concat([state.player]);
    // Draw rivals first so the player is on top.
    for (var i = 0; i < cars.length; i++) {
      if (cars[i]) Render.drawCar(ctx, cars[i], cars[i] === state.player);
    }
    ctx.restore();
    if (state.phase === 'menu') Render.drawMenu(ctx, state);
    else Render.drawHud(ctx, state);
  }

  // ---- deterministic scenes for screenshots (?scene=cover|race|crash|menu) ----

  function seededDust(seed, count, cx, cy) {
    var s = seed;
    var next = function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    var out = [];
    for (var i = 0; i < count; i++) {
      out.push({
        x: cx + (next() - 0.5) * 260,
        y: cy + (next() - 0.5) * 160,
        vx: 0, vy: 0,
        size: 8 + next() * 14,
        life: 0.5 + next() * 0.6,
        maxLife: 1.2
      });
    }
    return out;
  }

  function applyScene(name) {
    resetRace();
    state.frozen = true;
    var cars = [state.player].concat(state.rivals);
    if (name === 'menu') {
      state.phase = 'menu';
      return;
    }
    state.phase = 'racing';
    if (name === 'cover') {
      // Mid-race bunch on the diagonal sweeper, player hunting 2nd.
      var s1 = track.alongTrack(2050, 1000);
      var idx = 0;
      while (track.dist[idx] < s1) idx++;
      var put = function (car, back, side) {
        var p = track.points[(idx - Math.round(back / 8) + track.points.length) % track.points.length];
        var h = track.headingAt((idx - Math.round(back / 8) + track.points.length) % track.points.length);
        car.x = p.x - Math.sin(h) * side;
        car.y = p.y + Math.cos(h) * side;
        car.angle = h + (side > 0 ? 0.12 : -0.08);
        car.speed = 380;
        car.progress = track.dist[(idx - Math.round(back / 8) + track.points.length) % track.points.length];
        car.lap = 1;
        car.prevS = car.progress;
      };
      put(state.rivals[1], 0, -14);
      put(state.player, 46, 10);
      put(state.rivals[0], 92, -20);
      put(state.rivals[2], 140, 16);
      state.player.lap = 1;
      state.raceTime = 74.6;
      state.player.bestLap = 38.2;
      state.player.lapStart = 36.4;
      state.dust = seededDust(42, 26, state.player.x - 40, state.player.y + 20);
      updatePosition();
    } else if (name === 'race') {
      // Player leading down the mud straight, a jump just ahead.
      var s2 = track.alongTrack(1500, 1330);
      var j = 0;
      while (track.dist[j] < s2) j++;
      var put2 = function (car, back, side) {
        var k = (j - Math.round(back / 8) + track.points.length) % track.points.length;
        var p = track.points[k];
        var h = track.headingAt(k);
        car.x = p.x - Math.sin(h) * side;
        car.y = p.y + Math.cos(h) * side;
        car.angle = h;
        car.speed = 460;
        car.progress = track.dist[k];
        car.lap = 2;
        car.prevS = car.progress;
      };
      put2(state.player, 0, 0);
      put2(state.rivals[0], 90, -18);
      put2(state.rivals[1], 150, 14);
      put2(state.rivals[2], 210, -8);
      state.player.lap = 2;
      state.raceTime = 122.3;
      state.player.bestLap = 37.4;
      state.dust = seededDust(7, 18, state.player.x - 60, state.player.y);
      updatePosition();
    } else if (name === 'crash') {
      // Player spun sideways into a mud patch, rival sweeping past.
      var mud = track.mud[0];
      state.player.x = mud.x + 30;
      state.player.y = mud.y - 10;
      state.player.angle = 2.4;
      state.player.speed = 0;
      state.player.drifting = true;
      state.player.lap = 0;
      state.player.progress = track.alongTrack(state.player.x, state.player.y);
      state.player.prevS = state.player.progress;
      var near = track.nearestIndex(mud.x, mud.y);
      var rk = (near.index + 14) % track.points.length;
      state.rivals[0].x = track.points[rk].x;
      state.rivals[0].y = track.points[rk].y;
      state.rivals[0].angle = track.headingAt(rk);
      state.rivals[0].speed = 420;
      state.rivals[0].progress = track.dist[rk];
      state.rivals[0].prevS = state.rivals[0].progress;
      state.rivals[1].x = track.points[(rk + 12) % track.points.length].x;
      state.rivals[1].y = track.points[(rk + 12) % track.points.length].y;
      state.rivals[1].angle = track.headingAt((rk + 12) % track.points.length);
      state.rivals[1].speed = 400;
      state.rivals[2].x = track.points[(rk + 24) % track.points.length].x;
      state.rivals[2].y = track.points[(rk + 24) % track.points.length].y;
      state.rivals[2].angle = track.headingAt((rk + 24) % track.points.length);
      state.rivals[2].speed = 390;
      state.raceTime = 52.8;
      state.player.bestLap = 0;
      state.dust = seededDust(99, 40, state.player.x, state.player.y);
      updatePosition();
    }
  }

  // ---- boot ----

  var params = new URLSearchParams(window.location.search);
  var scene = params.get('scene');
  if (scene) {
    applyScene(scene);
  } else {
    resetRace();
    state.phase = 'menu';
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.frozen) {
      if (Input.wasPressed('Enter') && state.phase === 'menu') {
        Audio.ensure();
        resetRace();
      }
      if (Input.wasPressed('KeyP') && (state.phase === 'racing' || state.phase === 'paused')) {
        state.phase = state.phase === 'racing' ? 'paused' : 'racing';
      }
      if (Input.wasPressed('KeyM')) Audio.toggleMute();
      if (Input.wasPressed('KeyR') && state.phase === 'finished') resetRace();
      if (state.phase !== 'paused') step(dt);
    }
    draw();
    Input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
