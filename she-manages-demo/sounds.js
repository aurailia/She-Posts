// She Manages sounds, made right here with Web Audio. No sound files, nothing downloaded.
var SMS = (function () {
  var ctx = null;
  function ac() { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") { try { var r = ctx.resume(); if (r && r.catch) r.catch(function () {}); } catch (e) {} } return ctx; }
  // One soft note: frequency, when it starts, how long, how loud, wave shape
  function tone(f, at, dur, vol, type, slideTo) {
    var c = ac(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(at, dur, vol, hp) { // a little shimmer, like coins
    var c = ac(), n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
    f.type = "highpass"; f.frequency.value = hp || 5000; g.gain.value = vol || 0.12;
    s.buffer = b; s.connect(f); f.connect(g); g.connect(c.destination); s.start(t);
  }
  var SOUNDS = {
    // 💸 Cha-ching: the drawer clunk, then a big bright register bell and coins
    ref: function () {
      noise(0, 0.07, 0.55, 2500);           // "cha"
      tone(180, 0, 0.08, 0.35, "square", 90); // drawer clunk
      // "ching": bell partials that ring out
      tone(1568, 0.12, 1.3, 0.34, "sine");
      tone(2352, 0.12, 1.0, 0.16, "sine");
      tone(3136, 0.12, 0.9, 0.14, "triangle");
      tone(4327, 0.12, 0.6, 0.08, "sine");
      tone(2093, 0.16, 1.1, 0.14, "sine");
      noise(0.14, 0.9, 0.28, 6000);         // coins
    },
    // 🎉 Upgrade: a rising "level up" run into a big ringing bell and coins
    upgrade: function () {
      noise(0, 0.06, 0.4, 2500); tone(200, 0, 0.07, 0.28, "square", 110); // quick clunk
      [1046, 1318, 1568].forEach(function (f, i) { tone(f, 0.08 + i * 0.09, 0.22, 0.26, "triangle"); });
      tone(2093, 0.36, 1.4, 0.34, "sine");          // the big bell
      tone(3136, 0.36, 1.0, 0.14, "triangle");
      tone(4186, 0.36, 0.7, 0.08, "sine");
      tone(2637, 0.42, 1.1, 0.12, "sine");
      noise(0.38, 1.0, 0.26, 6000);                 // coins
    },
    // 👋 New member: a classic ding-dong doorbell. Someone's at the door.
    paidjoin: function () { SOUNDS.upgrade(); },
    join: function () { tone(659, 0, 1.1, 0.24, "sine"); tone(1318, 0, 0.6, 0.05, "sine"); tone(523, 0.45, 1.4, 0.24, "sine"); tone(1046, 0.45, 0.7, 0.05, "sine"); },
    // 🎁 Perk: soft, sparkly wind chimes
    perk: function () { [2093, 2637, 3136, 2349, 2794, 3520].forEach(function (f, i) { tone(f, i * 0.11 + Math.random() * 0.03, 1.6, 0.07, "sine"); }); },
    // 🏆 Giveaway entry: a gentle rising harp sweep with a soft glow
    giveaway: function () { [523, 659, 784, 988, 1175, 1568].forEach(function (f, i) { tone(f, i * 0.06, 0.9, 0.1, "triangle"); }); tone(1568, 0.4, 1.4, 0.08, "sine"); tone(2093, 0.4, 1.2, 0.04, "sine"); },
    // 🎯 Goal: a trophy fanfare with a big finish
    goal: function () { [[523, 0, 0.12], [523, 0.13, 0.12], [523, 0.26, 0.12], [784, 0.4, 0.5], [659, 0.75, 0.15], [784, 0.92, 1.2]].forEach(function (x) { tone(x[0], x[1], x[2], 0.09, "sawtooth"); tone(x[0], x[1], x[2], 0.1, "triangle"); tone(x[0] * 2, x[1], x[2], 0.03, "sine"); }); tone(1046, 0.92, 1.2, 0.06, "triangle"); }
  };
  // Money sounds use your real cash register "ka-ching" recording. If it can't play, the made-up one plays instead.
  var FILES = { ref: "sounds/kaching.mp3", upgrade: "sounds/kaching.mp3" };
  function play(kind) {
    if (FILES[kind]) {
      try {
        var a = new Audio(FILES[kind]); a.volume = 1;
        var p = a.play(); if (p && p.catch) p.catch(function () { try { SOUNDS[kind](); } catch (e) {} });
        return;
      } catch (e) {}
    }
    try { (SOUNDS[kind] || SOUNDS.join)(); } catch (e) {}
  }
  // Several at once: play each kind once, one after another
  function playAll(kinds) { var seen = {}, i = 0; (kinds || []).forEach(function (k) { if (seen[k]) return; seen[k] = 1; setTimeout(function () { play(k); }, i++ * 1700); }); }
  return { play: play, playAll: playAll };
})();
