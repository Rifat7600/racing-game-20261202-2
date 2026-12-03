// rivals.js — the three AI rally cars.
// One job: decide throttle and steering for a rival each step, so the
// field stays close for a whole race.

(function () {
  'use strict';

  var clamp = window.MudlineCar.clamp;
  var wrapAngle = window.MudlineCar.wrapAngle;

  // Each rival gets a pace (fraction of the player's top speed) and a
  // favourite line across the track.
  var RIVALS = [
    { name: 'Ash', color: '#2f6fd0', number: 7, pace: 0.94, offset: -18, wobble: 0.6 },
    { name: 'Rin', color: '#2fae5f', number: 12, pace: 0.97, offset: 16, wobble: 0.9 },
    { name: 'Vex', color: '#7a4fd0', number: 23, pace: 0.91, offset: 0, wobble: 1.2 }
  ];

  function makeRivals() {
    return RIVALS.map(function (r) {
      var car = window.MudlineCar.makeCar({
        name: r.name, color: r.color, number: r.number
      });
      car.pace = r.pace;
      car.offset = r.offset;
      car.wobble = r.wobble;
      return car;
    });
  }

  // Steer a rival toward a lookahead point on the centreline.
  function driveRival(car, track, dt, playerProgress) {
    var near = track.nearestIndex(car.x, car.y);
    var L = track.LENGTH;
    var s = track.dist[near.index];

    // Look ahead: further when fast, nearer in the twisty bits.
    var look = 90 + Math.abs(car.speed) * 0.35;
    var targetS = s + look;
    if (targetS >= L) targetS -= L;
    // Find the sample nearest targetS.
    var idx = near.index;
    while (track.dist[idx] < targetS && idx < track.points.length - 1) idx++;
    var tp = track.points[idx % track.points.length];

    // Lateral offset: favourite line plus a slow wobble, so no two
    // rivals sit on the same ribbon.
    var heading = track.headingAt(idx);
    var px = -Math.sin(heading), py = Math.cos(heading);
    var sway = Math.sin(s * 0.004 + car.number) * 14 * car.wobble;
    var tx = tp.x + px * (car.offset + sway);
    var ty = tp.y + py * (car.offset + sway);

    var want = Math.atan2(ty - car.y, tx - car.x);
    var diff = wrapAngle(want - car.angle);
    var steer = clamp(diff * 2.2, -1, 1);

    // Brake for sharp corners: look at how much the line turns ahead.
    var aheadIdx = (idx + 26) % track.points.length;
    var turnAhead = Math.abs(wrapAngle(track.headingAt(aheadIdx) - heading));
    var cornerSpeed = 520 - turnAhead * 260;

    // Rubber band: reel a rival in when it falls behind the player,
    // ease off when it pulls away, so the field stays close.
    var gap = playerProgress - car.progress;
    var pace = car.pace;
    if (gap > 300) pace += 0.07;
    else if (gap < -300) pace -= 0.05;

    var targetSpeed = 530 * pace;
    if (targetSpeed > cornerSpeed) targetSpeed = cornerSpeed;
    var throttle = car.speed < targetSpeed ? 1 : 0;
    var brake = car.speed > targetSpeed + 60 ? 0.8 : 0;

    return window.MudlineCar.drive(car, {
      throttle: throttle,
      brake: brake,
      steer: steer,
      handbrake: false
    }, dt, track);
  }

  window.MudlineRivals = {
    makeRivals: makeRivals,
    driveRival: driveRival
  };
})();
