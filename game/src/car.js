// car.js — one rally car: throttle, steering, drift, surfaces, jumps.
// One job: move a car. It knows nothing about the race or the screen.

(function () {
  'use strict';

  var TAU = Math.PI * 2;

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  // Surface tuning: how each ground treats a car.
  var SURFACE = {
    dirt: { accel: 430, maxSpeed: 530, grip: 1.0, drag: 0.35 },
    mud: { accel: 250, maxSpeed: 330, grip: 0.62, drag: 0.9 },
    grass: { accel: 300, maxSpeed: 370, grip: 0.8, drag: 1.1 }
  };

  function makeCar(opts) {
    return {
      name: opts.name,
      color: opts.color,
      number: opts.number,
      x: opts.x || 0,
      y: opts.y || 0,
      angle: opts.angle || 0,
      speed: 0,
      air: 0,          // seconds left airborne after a jump
      airTotal: 0,
      drifting: false,
      offTrack: false,
      dust: 0,         // dust spawn accumulator
      lap: 0,
      checkpoint: 0,   // next checkpoint index (0..3); 3 means finish line
      prevS: 0,        // along-track distance last frame
      progress: 0,     // lap * LENGTH + along-track distance
      finished: false,
      finishTime: 0,
      lapStart: 0,
      lastLap: 0,
      bestLap: 0
    };
  }

  // Drive the car one fixed step. input: {throttle: 0..1, brake: 0..1,
  // steer: -1..1, handbrake: bool}. dt in seconds.
  function drive(car, input, dt, track) {
    var surface = track.surfaceAt(car.x, car.y);
    var tune = SURFACE[surface];
    car.offTrack = surface !== 'dirt';

    // Jumps: crossing a ramp fast launches the car.
    if (car.air <= 0) {
      var ramp = track.jumpAt(car.x, car.y);
      if (ramp && car.speed > 260) {
        car.air = 0.55;
        car.airTotal = 0.55;
      }
    }

    if (car.air > 0) {
      car.air -= dt;
      // Airborne: keep speed, no grip, no surface drag.
      car.x += Math.cos(car.angle) * car.speed * dt;
      car.y += Math.sin(car.angle) * car.speed * dt;
      car.speed -= 12 * dt;
      return surface;
    }

    // Throttle / brake.
    if (input.throttle > 0) {
      car.speed += tune.accel * input.throttle * dt;
    }
    if (input.brake > 0) {
      if (car.speed > 20) car.speed -= 720 * input.brake * dt;
      else car.speed -= 260 * input.brake * dt; // reverse
    }
    // Rolling drag, heavier off the dirt.
    car.speed -= car.speed * tune.drag * dt;
    if (!input.throttle && !input.brake) car.speed -= car.speed * 0.5 * dt;
    car.speed = clamp(car.speed, -170, tune.maxSpeed);

    // Steering: sharper at low speed, lazier flat-out; handbrake slides.
    var steerAuthority = clamp(Math.abs(car.speed) / 170, 0, 1);
    var turnRate = 2.5 * steerAuthority * (1 - Math.abs(car.speed) / tune.maxSpeed * 0.38);
    car.drifting = !!input.handbrake && Math.abs(car.speed) > 180;
    if (car.drifting) turnRate *= 1.65;
    var dir = car.speed >= 0 ? 1 : -1;
    car.angle += input.steer * turnRate * tune.grip * dir * dt;
    if (car.drifting) {
      // The tail steps out: slide sideways a little while turning.
      var slide = input.steer * 55 * dt;
      car.x += Math.cos(car.angle + Math.PI / 2) * slide;
      car.y += Math.sin(car.angle + Math.PI / 2) * slide;
      car.speed -= 60 * dt;
    }

    car.x += Math.cos(car.angle) * car.speed * dt;
    car.y += Math.sin(car.angle) * car.speed * dt;

    // Keep the car inside the world.
    car.x = clamp(car.x, 30, track.WORLD_W - 30);
    car.y = clamp(car.y, 30, track.WORLD_H - 30);
    return surface;
  }

  // Advance lap / checkpoint state from the car's along-track position.
  // now: race clock in seconds. Returns 'lap' when a lap completes.
  function updateRace(car, track, now) {
    var s = track.alongTrack(car.x, car.y);
    var L = track.LENGTH;
    var prev = car.prevS;
    // Forward crossing of a checkpoint boundary (handles the wrap).
    function crossed(target) {
      if (prev < target && s >= target) return true;
      if (prev > L - 120 && s < 120 && target < 120) return true; // wrap past line
      return false;
    }
    var event = null;
    if (car.checkpoint < 3) {
      var cp = track.checkpoints[car.checkpoint];
      if (crossed(cp)) car.checkpoint++;
    } else if (crossed(40) || (prev > L - 120 && s < 120)) {
      // Crossed the start/finish line with every checkpoint done.
      var lapTime = now - car.lapStart;
      car.lastLap = lapTime;
      if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lap++;
      car.checkpoint = 0;
      car.lapStart = now;
      event = 'lap';
    }
    car.prevS = s;
    car.progress = car.lap * L + s;
    return event;
  }

  // Place a car on the starting grid: slot 0 is pole.
  function placeOnGrid(car, track, slot) {
    var startIdx = 0;
    var p = track.points[startIdx];
    var heading = track.headingAt(startIdx);
    var px = -Math.sin(heading), py = Math.cos(heading); // left normal
    var row = Math.floor(slot / 2), col = slot % 2;
    var back = 46 + row * 42;
    var side = (col === 0 ? -1 : 1) * 24;
    car.x = p.x - Math.cos(heading) * back + px * side;
    car.y = p.y - Math.sin(heading) * back + py * side;
    car.angle = heading;
    car.speed = 0;
    car.lap = 0;
    car.checkpoint = 0;
    car.prevS = track.alongTrack(car.x, car.y);
    car.progress = car.prevS;
    car.lapStart = 0;
    car.finished = false;
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  }

  window.MudlineCar = {
    makeCar: makeCar,
    drive: drive,
    updateRace: updateRace,
    placeOnGrid: placeOnGrid,
    wrapAngle: wrapAngle,
    clamp: clamp
  };
})();
