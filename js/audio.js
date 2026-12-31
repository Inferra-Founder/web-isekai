/* =========================================================
   RETRO SES MOTORU — WebAudio ile sentezlenen 8-bit sesler
   ========================================================= */
(function () {
  'use strict';

  var ctx = null;
  var master = null;
  var enabled = true;
  var noiseBuffer = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      // Gürültü tamponu (vuruş/patlama sesleri için)
      var len = ctx.sampleRate * 0.5;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!enabled || !ensure()) return;
    var t = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, delay, freq) {
    if (!enabled || !ensure()) return;
    var t = ctx.currentTime + (delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    var g = ctx.createGain();
    var f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq || 1600;
    g.gain.setValueAtTime(vol || 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  var Sfx = {
    init: function () { ensure(); },
    toggle: function () {
      enabled = !enabled;
      return enabled;
    },
    isEnabled: function () { return enabled; },

    click: function () { tone(660, 0.07, 'square', 0.18, 880); },
    swing: function () { noise(0.12, 0.12, 0, 3200); },
    hit: function () { noise(0.1, 0.3, 0, 900); tone(160, 0.09, 'square', 0.22, 70); },
    crit: function () { noise(0.14, 0.4, 0, 1400); tone(880, 0.12, 'square', 0.25, 220); },
    hurt: function () { tone(220, 0.16, 'sawtooth', 0.3, 90); },
    enemyDie: function () { tone(300, 0.18, 'square', 0.22, 50); noise(0.15, 0.2, 0, 700); },
    castFire: function () { tone(320, 0.22, 'sawtooth', 0.2, 900); noise(0.18, 0.18, 0, 2400); },
    castIce: function () { tone(1200, 0.2, 'square', 0.16, 2400); tone(1800, 0.15, 'square', 0.1, 3000, 0.03); },
    castLightning: function () { noise(0.25, 0.45, 0, 4000); tone(1400, 0.18, 'sawtooth', 0.25, 120); },
    castHeal: function () { tone(523, 0.15, 'sine', 0.25); tone(659, 0.15, 'sine', 0.25, 0, 0.09); tone(784, 0.25, 'sine', 0.25, 0, 0.18); },
    castNova: function () { tone(120, 0.4, 'sawtooth', 0.35, 40); noise(0.35, 0.4, 0, 1100); },
    castMeteor: function () { tone(200, 0.35, 'sine', 0.3, 800); },
    explosion: function () { noise(0.45, 0.5, 0, 800); tone(90, 0.4, 'sine', 0.45, 35); },
    dash: function () { noise(0.16, 0.18, 0, 2800); },
    pickup: function () { tone(880, 0.08, 'square', 0.2, 1320); },
    coin: function () { tone(1320, 0.07, 'square', 0.2); tone(1760, 0.16, 'square', 0.2, 0, 0.06); },
    heart: function () { tone(660, 0.1, 'sine', 0.25, 990); },
    chest: function () {
      tone(392, 0.12, 'square', 0.2); tone(523, 0.12, 'square', 0.2, 0, 0.1);
      tone(659, 0.12, 'square', 0.2, 0, 0.2); tone(784, 0.3, 'square', 0.22, 0, 0.3);
    },
    levelup: function () {
      var notes = [523, 659, 784, 1046, 784, 1046, 1318];
      for (var i = 0; i < notes.length; i++) {
        tone(notes[i], 0.16, 'square', 0.22, 0, i * 0.09);
      }
      tone(262, 0.7, 'triangle', 0.18, 0, 0);
    },
    portal: function () {
      tone(440, 0.5, 'sine', 0.2, 880);
      tone(554, 0.5, 'sine', 0.15, 1108, 0.12);
      tone(659, 0.6, 'sine', 0.15, 1318, 0.24);
    },
    bossRoar: function () {
      tone(80, 0.7, 'sawtooth', 0.45, 45);
      noise(0.6, 0.35, 0, 500);
      tone(160, 0.5, 'sawtooth', 0.3, 70, 0.15);
    },
    bossDie: function () {
      noise(0.8, 0.5, 0, 700);
      tone(200, 0.8, 'sawtooth', 0.35, 30);
      tone(1046, 0.2, 'square', 0.2, 0, 0.5);
      tone(1318, 0.4, 'square', 0.2, 0, 0.65);
    },
    death: function () {
      var notes = [392, 330, 262, 196];
      for (var i = 0; i < notes.length; i++) {
        tone(notes[i], 0.35, 'triangle', 0.3, 0, i * 0.28);
      }
    },
    shoot: function () { tone(700, 0.12, 'square', 0.14, 300); },
    locked: function () { tone(160, 0.12, 'square', 0.2, 120); }
  };

  window.Sfx = Sfx;
})();
