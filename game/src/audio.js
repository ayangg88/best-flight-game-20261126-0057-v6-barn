// audio.js — procedural WebAudio only: the Jenny's puttering engine,
// wind rush, spray hiss and a little success chime. No audio files.
export function createAudio() {
  let ac = null, engineGain = null, engineOsc = null, putter = null,
    windGain = null, windSrc = null, sprayGain = null, spraySrc = null,
    started = false;

  function ensure() {
    if (ac) return ac;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return null; }
    const master = ac.createGain();
    master.gain.value = 0.5;
    master.connect(ac.destination);

    // Engine: a low sawtooth puttering at ~11 Hz through an LFO.
    engineOsc = ac.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 68;
    putter = ac.createOscillator();
    putter.type = 'square';
    putter.frequency.value = 11;
    const putterGain = ac.createGain();
    putterGain.gain.value = 0.5;
    putter.connect(putterGain);
    putterGain.connect(engineOsc.frequency);
    const engineFilter = ac.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ac.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start(); putter.start();

    // Wind: looped noise through a bandpass.
    windSrc = ac.createBufferSource();
    windSrc.buffer = noiseBuffer(ac, 2);
    windSrc.loop = true;
    const windFilter = ac.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 500;
    windGain = ac.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();

    // Spray hiss: looped noise through a highpass.
    spraySrc = ac.createBufferSource();
    spraySrc.buffer = noiseBuffer(ac, 2);
    spraySrc.loop = true;
    const sprayFilter = ac.createBiquadFilter();
    sprayFilter.type = 'highpass';
    sprayFilter.frequency.value = 2400;
    sprayGain = ac.createGain();
    sprayGain.gain.value = 0;
    spraySrc.connect(sprayFilter);
    sprayFilter.connect(sprayGain);
    sprayGain.connect(master);
    spraySrc.start();
    return ac;
  }

  function noiseBuffer(ac2, seconds) {
    const buf = ac2.createBuffer(1, ac2.sampleRate * seconds, ac2.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  return {
    // Call on the first user gesture; browsers demand it.
    unlock() {
      const a = ensure();
      if (a && a.state === 'suspended') a.resume();
      started = true;
    },
    update(p, dt) {
      if (!ac || !started) return;
      const t = ac.currentTime;
      const target = p.grounded && p.speed < 1 ? 0.02 : 0.05 + p.throttle * 0.11 + p.speed * 0.0006;
      engineGain.gain.setTargetAtTime(target, t, 0.1);
      engineOsc.frequency.setTargetAtTime(58 + p.throttle * 46 + p.speed * 0.35, t, 0.1);
      putter.frequency.setTargetAtTime(9 + p.throttle * 6, t, 0.1);
      windGain.gain.setTargetAtTime(Math.min(0.14, p.speed * 0.0022), t, 0.15);
      sprayGain.gain.setTargetAtTime(p.spray ? 0.07 : 0, t, 0.05);
    },
    chime(win) {
      if (!ac || !started) return;
      const notes = win ? [523, 659, 784, 1047] : [220, 174, 138];
      notes.forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, ac.currentTime + i * 0.13);
        g.gain.exponentialRampToValueAtTime(0.22, ac.currentTime + i * 0.13 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + i * 0.13 + 0.5);
        o.connect(g); g.connect(ac.destination);
        o.start(ac.currentTime + i * 0.13);
        o.stop(ac.currentTime + i * 0.13 + 0.55);
      });
    },
    thud() {
      if (!ac || !started) return;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(90, ac.currentTime);
      o.frequency.exponentialRampToValueAtTime(30, ac.currentTime + 0.4);
      g.gain.setValueAtTime(0.5, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.45);
      o.connect(g); g.connect(ac.destination);
      o.start(); o.stop(ac.currentTime + 0.5);
    },
  };
}
