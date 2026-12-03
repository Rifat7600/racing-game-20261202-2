// audio.js — synthesized rally sound: engine hum, skid, jump whoosh.
// One job: make noise. No samples, no files, everything from oscillators.

(function () {
  'use strict';

  var ctx = null;
  var master = null;
  var engineOsc = null;
  var engineOsc2 = null;
  var engineGain = null;
  var skidGain = null;
  var muted = false;
  var started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);

      // Engine: two detuned saws through a lowpass, pitch follows speed.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 70;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'sawtooth';
      engineOsc2.frequency.value = 105;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineOsc2.start();

      // Skid: looped noise through a bandpass.
      var len = ctx.sampleRate;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      var noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      var band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1100;
      band.Q.value = 0.8;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(band);
      band.connect(skidGain);
      skidGain.connect(master);
      noise.start();
    } catch (e) {
      ctx = null;
    }
  }

  // Call every frame with the player's state.
  function update(speedRatio, throttle, drifting, racing) {
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    var t = ctx.currentTime;
    var target = racing ? 0.05 + throttle * 0.06 + speedRatio * 0.05 : 0;
    engineGain.gain.setTargetAtTime(target, t, 0.08);
    var freq = 65 + speedRatio * 170 + throttle * 25;
    engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.05);
    skidGain.gain.setTargetAtTime(drifting ? 0.09 : 0, t, 0.06);
  }

  // Short landing thump after a jump.
  function thump() {
    if (!ctx) return;
    try {
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.15);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.25, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.connect(g);
      g.connect(master);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch (e) { /* sound is optional */ }
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  window.MudlineAudio = {
    ensure: ensure,
    update: update,
    thump: thump,
    toggleMute: toggleMute,
    isMuted: function () { return muted; }
  };
})();
