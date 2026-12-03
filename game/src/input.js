// input.js — keyboard state for the rally game.
// One job: remember which keys are down, and report driving input.

(function () {
  'use strict';

  var keys = {};
  var pressed = {}; // keys pressed since last poll (edge-triggered)

  window.addEventListener('keydown', function (e) {
    if (!keys[e.code]) pressed[e.code] = true;
    keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', function (e) {
    keys[e.code] = false;
  });
  window.addEventListener('blur', function () {
    keys = {};
  });

  function down(code) { return !!keys[code]; }

  // True once after the key goes down, then consumed.
  function wasPressed(code) {
    if (pressed[code]) { pressed[code] = false; return true; }
    return false;
  }

  function endFrame() { pressed = {}; }

  // Driving input from arrows / WASD / space handbrake.
  function driveInput() {
    var throttle = (down('ArrowUp') || down('KeyW')) ? 1 : 0;
    var brake = (down('ArrowDown') || down('KeyS')) ? 1 : 0;
    var steer = 0;
    if (down('ArrowLeft') || down('KeyA')) steer -= 1;
    if (down('ArrowRight') || down('KeyD')) steer += 1;
    return {
      throttle: throttle,
      brake: brake,
      steer: steer,
      handbrake: down('Space')
    };
  }

  window.MudlineInput = {
    down: down,
    wasPressed: wasPressed,
    endFrame: endFrame,
    driveInput: driveInput
  };
})();
