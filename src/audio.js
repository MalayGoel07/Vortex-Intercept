import * as THREE from 'three';
import {createStormAudio} from './stormaudio.js';

const VEHICLE_TUNING = {
  DOM1: { pitch: 0.94, grit: 1.08, exhaust: 0.92 },
  DOM2: { pitch: 1.00, grit: 0.94, exhaust: 1.04 },
  DOM3: { pitch: 1.055, grit: 1.16, exhaust: 1.12 }
};

export function createAudio() {
  let a, n, sky, mute = false;
  let bodyProfile = { pitch: 1, grit: 1, exhaust: 1, resonance: 330 };

  function init() {
    a = new AudioContext();
    const buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const out = a.createGain();
    out.connect(a.destination);
    const chain = (src, type, freq, q) => {
      const f = a.createBiquadFilter();
      const g = a.createGain();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      g.gain.value = 0;
      src.connect(f).connect(g).connect(out);
      src.start();
      return { src, f, g };
    };
    const osc = (type, hz) => {
      const o = a.createOscillator();
      o.type = type;
      o.frequency.value = hz;
      return o;
    };
    const noise = () => {
      const s = a.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      return s;
    };

    n = {
      out,
      low: chain(osc('sawtooth', 34), 'lowpass', 420, 1.2),
      pulse: chain(osc('square', 17), 'lowpass', 280, 0.8),
      harmonics: chain(osc('triangle', 68), 'bandpass', 420, 1.1),
      exhaust: chain(noise(), 'bandpass', bodyProfile.resonance, 1.4),
      tyre: chain(noise(), 'lowpass', 600, 0.5),
      wind: chain(noise(), 'bandpass', 400, 1.5)
    };
    sky = createStormAudio(a, out);
  }

  addEventListener('keydown', e => {
    if (!a) init();
    a.resume();
    if (e.code === 'KeyM') {
      mute = !mute;
      n.out.gain.setTargetAtTime(mute ? 0 : 1, a.currentTime, 0.025);
    }
  });

  const set = (param, value, time = 0.07) => param.setTargetAtTime(value, a.currentTime, time);

  function setVehicle(model) {
    const body = model?.userData?.devDeploymentBody ?? model;
    if (!body) return;

    body.updateWorldMatrix(true, true);
    const bounds = new THREE.Box3().setFromObject(body);
    const size = bounds.getSize(new THREE.Vector3());
    const volume = Math.max(size.x * size.y * size.z, 1);
    const preset = VEHICLE_TUNING[model?.userData?.vehicleType] ?? VEHICLE_TUNING.DOM2;

    // Larger and taller shells deepen the exhaust cavity and slightly lower the engine pitch.
    const shellPitch = THREE.MathUtils.clamp(Math.sqrt(68 / volume), 0.88, 1.12);
    const shellResonance = THREE.MathUtils.clamp(165 + size.z * 19 + size.x / Math.max(size.y, 0.1) * 34, 220, 520);
    bodyProfile = {
      pitch: preset.pitch * shellPitch,
      grit: preset.grit * THREE.MathUtils.clamp(size.x / 3.2, 0.86, 1.18),
      exhaust: preset.exhaust,
      resonance: shellResonance
    };
    if (a && n) set(n.exhaust.f.frequency, bodyProfile.resonance, 0.25);
  }

  return {
    setVehicle,
    update(speed, drive, away, power) {
      if (!a) return;
      const s = Math.abs(speed);
      const load = Math.min(1, Math.abs(drive));
      const gear = Math.min(4, Math.floor(s / 11));
      const sweep = (s - gear * 11) / 11;
      const rev = (34 + gear * 7 + sweep * 37 + load * 20) * bodyProfile.pitch;
      const grit = bodyProfile.grit;

      set(n.low.src.frequency, rev);
      set(n.pulse.src.frequency, rev * 0.5);
      set(n.harmonics.src.frequency, rev * 1.98);
      set(n.low.f.frequency, 250 + rev * 4.2 + load * 330);
      set(n.pulse.f.frequency, 170 + rev * 2.4 + load * 170);
      set(n.harmonics.f.frequency, 260 + rev * 4.8);
      set(n.exhaust.f.frequency, bodyProfile.resonance + sweep * 85 + load * 45);
      set(n.low.g.gain, (0.045 + load * 0.055) * grit);
      set(n.pulse.g.gain, (0.025 + load * 0.048) * grit);
      set(n.harmonics.g.gain, (0.008 + load * 0.024) * grit);
      set(n.exhaust.g.gain, (0.008 + load * 0.034) * bodyProfile.exhaust);

      set(n.tyre.f.frequency, 300 + s * 25);
      set(n.tyre.g.gain, Math.min(0.25, s * 0.007));
      const near = Math.max(0, 1 - away / 500) * power;
      set(n.wind.f.frequency, 250 + near * 500 + Math.sin(a.currentTime * 1.7) * 90);
      set(n.wind.g.gain, near * 0.9);
    },
    rain(amt) { sky?.rain(amt); },
    thunder(d) { sky?.thunder(d); },
    crash(k) {
      if (!a) return;
      const s = a.createBufferSource();
      const f = a.createBiquadFilter();
      const g = a.createGain();
      s.buffer = n.exhaust.src.buffer;
      f.type = 'lowpass';
      f.frequency.value = 900;
      g.gain.setValueAtTime(k, a.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.5);
      s.connect(f).connect(g).connect(n.out);
      s.start();
      s.stop(a.currentTime + 0.5);
    }
  };
}
