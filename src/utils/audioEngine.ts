import { CustomAudio } from "../types";
import { useAppStore } from "../store/useAppStore";

// --- SERVIÇO DE ÁUDIO (Web Audio API) ---
const audioCtx =
  typeof window !== "undefined"
    ? new (window.AudioContext || (window as any).webkitAudioContext)()
    : null;

const setupClipping = (audio: HTMLAudioElement, startTime?: number, endTime?: number) => {
  if (startTime !== undefined) {
    audio.currentTime = startTime;
  }
  if (endTime !== undefined) {
    const checkEnd = () => {
      if (audio.currentTime >= endTime) {
        audio.pause();
        audio.removeEventListener('timeupdate', checkEnd);
      }
    };
    audio.addEventListener('timeupdate', checkEnd);
  }
};

export const playTickSound = (
  baseVolume = 0.5,
  type = "click",
  customAudio: CustomAudio | null = null,
  masterVolume = 1,
) => {
  if (masterVolume === 0) return;
  
  if (customAudio && customAudio.audioObj) {
    const obj = customAudio.audioObj;
    const finalVol = (customAudio.volume !== undefined ? customAudio.volume / 100 : 1) * masterVolume;
    
    // Check if it's our YouTubeAudio class (has destroy/play methods but not instanceof HTMLAudioElement)
    if (typeof obj.play === 'function' && !(obj instanceof HTMLAudioElement)) {
      if (customAudio.startTime !== undefined) obj.startTime = customAudio.startTime;
      if (customAudio.endTime !== undefined) obj.endTime = customAudio.endTime;
      obj.volume = finalVol;
      obj.play();
    } else if (obj instanceof HTMLAudioElement) {
      const clone = obj.cloneNode() as HTMLAudioElement;
      clone.volume = Math.min(finalVol * 1.5, 1);
      setupClipping(clone, customAudio.startTime, customAudio.endTime);
      clone.play().catch(() => {});
    }
    return;
  }

  const volume = baseVolume * masterVolume;
  const knownTickTypes = ["click", "beep", "pop", "madeira", "metal", "synth", "drum", "bambu", "vidro"];
  if (!knownTickTypes.includes(type) || volume === 0 || !audioCtx) return;

  if (audioCtx.state === "suspended") audioCtx.resume();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  let finalVolume = volume;
  if (type === "beep") {
    osc.type = "square";
    osc.frequency.setValueAtTime(600, audioCtx.currentTime);
    finalVolume = volume * 0.3;
  } else if (type === "pop") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(300, audioCtx.currentTime);
  } else if (type === "madeira") {
    osc.type = "square";
    osc.frequency.setValueAtTime(150, audioCtx.currentTime);
    finalVolume = volume * 0.4;
  } else if (type === "metal") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
  } else if (type === "synth") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(400, audioCtx.currentTime);
    finalVolume = volume * 0.2;
  } else if (type === "drum") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(100, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
    finalVolume = volume * 0.8;
  } else if (type === "bambu") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(450, audioCtx.currentTime);
  } else if (type === "vidro") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(2000, audioCtx.currentTime);
    finalVolume = volume * 0.3;
  } else {
    osc.type = "sine";
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
  }

  gain.gain.setValueAtTime(finalVolume, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.05);
};

let activeWinAudio: any = null;

export const playWinSound = (
  baseVolume = 0.6,
  type = "tada",
  customAudioParam: any = null,
  masterVolume = 1,
) => {
  if (masterVolume === 0) return;

  if (activeWinAudio) {
    try {
      activeWinAudio.pause();
      if (activeWinAudio.currentTime !== undefined) activeWinAudio.currentTime = 0;
    } catch (_) {}
    activeWinAudio = null;
  }

  let customAudio: CustomAudio | null = null;
  let audioObj: any = null;

  if (customAudioParam) {
    if (customAudioParam.audioObj) {
      customAudio = customAudioParam as CustomAudio;
      audioObj = customAudioParam.audioObj;
    } else {
      audioObj = customAudioParam;
    }
  }

  if (!audioObj && type) {
    try {
      const storeState = useAppStore.getState();
      const found = storeState.customWinAudios?.find((a) => a.id === type);
      if (found) {
        customAudio = found;
        audioObj = found.audioObj;
      }
    } catch (_) {}
  }

  if (audioObj) {
    const customVol = customAudio && customAudio.volume !== undefined ? customAudio.volume / 100 : 1;
    const finalVol = baseVolume * masterVolume * customVol;
    const startTime = customAudio?.startTime;
    const endTime = customAudio?.endTime;

    if (typeof audioObj.play === 'function' && !(audioObj instanceof HTMLAudioElement)) {
      if (startTime !== undefined) audioObj.startTime = startTime;
      if (endTime !== undefined) audioObj.endTime = endTime;
      audioObj.volume = finalVol;
      audioObj.play();
      activeWinAudio = audioObj;
    } else if (audioObj instanceof HTMLAudioElement) {
      const clone = audioObj.cloneNode() as HTMLAudioElement;
      clone.volume = Math.min(finalVol * 1.5, 1);
      setupClipping(clone, startTime, endTime);
      clone.play().catch(() => {});
      activeWinAudio = clone;
    }
    return;
  }

  const mixkitMap: Record<string, string> = {
    "aplausos-suaves": "https://assets.mixkit.co/active_storage/sfx/2012/2012-preview.mp3",
    "aplausos-fortes": "https://assets.mixkit.co/active_storage/sfx/2013/2013-preview.mp3",
    trombeta: "https://assets.mixkit.co/active_storage/sfx/2598/2598-preview.mp3",
    "sino-vitoria": "https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3",
    surpresa: "https://assets.mixkit.co/active_storage/sfx/2018/2018-preview.mp3",
  };

  const volume = baseVolume * masterVolume;

  if (mixkitMap[type]) {
    const audio = new Audio(mixkitMap[type]);
    audio.volume = volume;
    audio.play().catch(() => {});
    activeWinAudio = audio;
    return;
  }

  const knownTypes = ["tada", "fanfarra", "sino", "harpa", "magia", "orquestra"];
  if (!knownTypes.includes(type) || volume === 0 || !audioCtx) return;

  if (audioCtx.state === "suspended") audioCtx.resume();
  let frequencies = [523.25, 659.25, 783.99, 1046.5];
  let waveType: OscillatorType = "triangle";
  let finalVolume = volume;

  if (type === "fanfarra") {
    frequencies = [440, 554.37, 659.25, 880];
    waveType = "square";
    finalVolume = volume * 0.3;
  } else if (type === "sino") {
    frequencies = [1046.5, 1318.51, 1567.98];
    waveType = "sine";
  } else if (type === "harpa") {
    frequencies = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    waveType = "sine";
    finalVolume = volume * 0.5;
  } else if (type === "magia") {
    frequencies = [1046.5, 1567.98, 2093.0, 3135.96];
    waveType = "sine";
    finalVolume = volume * 0.3;
  } else if (type === "orquestra") {
    frequencies = [261.63, 329.63, 392.0, 523.25];
    waveType = "square";
    finalVolume = volume * 0.2;
  }

  frequencies.forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = waveType;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, audioCtx.currentTime);
    const speed = type === "harpa" ? 0.05 : 0.1;
    const sustain = type === "harpa" ? 0.5 : 1.5;
    gain.gain.linearRampToValueAtTime(finalVolume, audioCtx.currentTime + speed + i * speed);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + sustain + i * speed);
    osc.start(audioCtx.currentTime + i * speed);
    osc.stop(audioCtx.currentTime + sustain + i * speed);
  });
};

export const playFailureSound = (masterVolume = 1, type: string = "failure", customAudioParam: any = null) => {
  if (masterVolume === 0) return;
  if (activeWinAudio) {
    try {
      activeWinAudio.pause();
      if (activeWinAudio.currentTime !== undefined) activeWinAudio.currentTime = 0;
    } catch (_) {}
    activeWinAudio = null;
  }

  let customAudio: CustomAudio | null = null;
  let audioObj: any = null;

  if (customAudioParam) {
    if (customAudioParam.audioObj) {
      customAudio = customAudioParam as CustomAudio;
      audioObj = customAudioParam.audioObj;
    } else {
      audioObj = customAudioParam;
    }
  }

  if (!audioObj && type) {
    try {
      const storeState = useAppStore.getState();
      const found = storeState.customWinAudios?.find((a) => a.id === type);
      if (found) {
        customAudio = found;
        audioObj = found.audioObj;
      }
    } catch (_) {}
  }

  if (audioObj) {
    const customVol = customAudio && customAudio.volume !== undefined ? customAudio.volume / 100 : 1;
    const finalVol = masterVolume * customVol;
    const startTime = customAudio?.startTime;
    const endTime = customAudio?.endTime;

    if (typeof audioObj.play === 'function' && !(audioObj instanceof HTMLAudioElement)) {
      if (startTime !== undefined) audioObj.startTime = startTime;
      if (endTime !== undefined) audioObj.endTime = endTime;
      audioObj.volume = finalVol;
      audioObj.play();
      activeWinAudio = audioObj;
    } else if (audioObj instanceof HTMLAudioElement) {
      const clone = audioObj.cloneNode() as HTMLAudioElement;
      clone.volume = finalVol;
      setupClipping(clone, startTime, endTime);
      clone.play().catch(() => {});
      activeWinAudio = clone;
    }
    return;
  }

  let audioUrl = "https://assets.mixkit.co/active_storage/sfx/2834/2834-preview.mp3";
  if (type === "sad_trombone") {
    audioUrl = "https://assets.mixkit.co/active_storage/sfx/2974/2974-preview.mp3";
  } else if (type === "buzzer") {
    audioUrl = "https://assets.mixkit.co/active_storage/sfx/2828/2828-preview.mp3";
  }

  const audio = new Audio(audioUrl);
  audio.volume = masterVolume;
  audio.play().catch(() => {});
  activeWinAudio = audio;
};

export const stopWinSound = () => {
  if (activeWinAudio) {
    try {
      activeWinAudio.pause();
      if (activeWinAudio.currentTime !== undefined) activeWinAudio.currentTime = 0;
    } catch (_) {}
    activeWinAudio = null;
  }
};

export const playStartLightBeep = (masterVolume = 1) => {
  if (masterVolume === 0 || !audioCtx) return;
  if (audioCtx.state === "suspended") audioCtx.resume();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "square";
  // Classic motorsport start light beep
  osc.frequency.setValueAtTime(1000, audioCtx.currentTime);

  const vol = 0.15 * masterVolume;
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime + 0.1);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);

  // Add lowpass filter to make it less harsh
  const filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(3000, audioCtx.currentTime);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.15);
};

export const playLightsOutGoSound = (
  masterVolume = 1,
  trackStyle: "interlagos" | "daytona" = "interlagos"
) => {
  if (masterVolume === 0 || !audioCtx) return;
  if (audioCtx.state === "suspended") audioCtx.resume();

  const now = audioCtx.currentTime;
  const isDaytona = trackStyle === "daytona";

  // High pitch GO signal (F1 beep vs NASCAR green flag starter horn chime)
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = isDaytona ? "sawtooth" : "square";
  osc.frequency.setValueAtTime(isDaytona ? 880 : 1500, now);

  const vol = 0.16 * masterVolume;
  gain.gain.setValueAtTime(vol, now);
  gain.gain.setValueAtTime(vol, now + 0.32);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

  const toneFilter = audioCtx.createBiquadFilter();
  toneFilter.type = "lowpass";
  toneFilter.frequency.setValueAtTime(isDaytona ? 2400 : 3800, now);

  osc.connect(toneFilter);
  toneFilter.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.48);

  // Full-grid launch roar burst tailored by category
  try {
    const bufferSize = Math.floor(audioCtx.sampleRate * 0.75);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 2.2 + white * 0.35;
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = isDaytona ? 1.2 : 1.6;
    filter.frequency.setValueAtTime(isDaytona ? 140 : 280, now);
    filter.frequency.exponentialRampToValueAtTime(isDaytona ? 520 : 1400, now + 0.65);

    const noiseGain = audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.01, now);
    noiseGain.gain.linearRampToValueAtTime(0.32 * masterVolume, now + 0.08);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(audioCtx.destination);
    noise.start(now);
  } catch (_) {}
};

const makeDistortionCurve = (amount: number) => {
  const k = typeof amount === "number" ? amount : 50;
  const n_samples = 44100;
  const curve = new Float32Array(n_samples);
  const deg = Math.PI / 180;
  let max = 0;
  for (let i = 0; i < n_samples; ++i) {
    const x = (i * 2) / n_samples - 1;
    // Slight asymmetry for authentic exhaust manifold even-harmonic warmth
    const asym = x + 0.09 * x * x;
    curve[i] = ((3 + k) * asym * 20 * deg) / (Math.PI + k * Math.abs(asym));
    if (Math.abs(curve[i]) > max) max = Math.abs(curve[i]);
  }
  if (max > 0) {
    for (let i = 0; i < n_samples; ++i) {
      curve[i] /= max;
    }
  }
  return curve;
};

export const playEngineRevBeep = (
  intensity = 0.5,
  masterVolume = 1,
  trackStyle: "interlagos" | "daytona" = "interlagos"
) => {
  if (masterVolume === 0 || !audioCtx) return;
  if (audioCtx.state === "suspended") audioCtx.resume();

  const now = audioCtx.currentTime;
  const isDaytona = trackStyle === "daytona";

  const osc1 = audioCtx.createOscillator();
  const osc2 = audioCtx.createOscillator();
  const turbo = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const turboGain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();
  const distortion = audioCtx.createWaveShaper();
  distortion.curve = makeDistortionCurve(isDaytona ? 26 : 18);

  const real = new Float32Array(32);
  const imag = new Float32Array(32);
  if (isDaytona) {
    // Deep V8 pushrod pre-race cam chop
    real[1] = 1.0;
    real[2] = 0.85;
    real[3] = 0.45;
    real[4] = 0.72;
    real[5] = 0.3;
    real[6] = 0.25;
    real[8] = 0.22;
  } else {
    // F1 V6 Hybrid collector growl
    real[1] = 0.85;
    real[2] = 0.55;
    real[3] = 1.0;
    real[4] = 0.35;
    real[6] = 0.62;
    real[9] = 0.28;
  }
  const engineWave = audioCtx.createPeriodicWave(real, imag);

  osc1.setPeriodicWave(engineWave);
  osc2.type = isDaytona ? "sawtooth" : "triangle";

  const baseFreq = isDaytona ? 34 + intensity * 38 : 66 + intensity * 72;
  const peakFreq = baseFreq * (isDaytona ? 2.15 : 2.35);
  const dur = 0.38;

  osc1.frequency.setValueAtTime(baseFreq, now);
  osc1.frequency.exponentialRampToValueAtTime(peakFreq, now + 0.14);
  osc1.frequency.exponentialRampToValueAtTime(baseFreq * 1.12, now + dur);

  osc2.frequency.setValueAtTime(isDaytona ? baseFreq * 0.5 : baseFreq * 1.5, now);
  osc2.frequency.exponentialRampToValueAtTime(
    isDaytona ? peakFreq * 0.5 : peakFreq * 1.5,
    now + 0.14
  );
  osc2.frequency.exponentialRampToValueAtTime(
    isDaytona ? baseFreq * 0.56 : baseFreq * 1.68,
    now + dur
  );

  // Turbo MGU-H spool in F1 grid launch
  turbo.type = "sine";
  turbo.frequency.setValueAtTime(isDaytona ? 950 : 1850, now);
  turbo.frequency.exponentialRampToValueAtTime(isDaytona ? 1400 : 3900, now + 0.16);
  turboGain.gain.setValueAtTime(isDaytona ? 0.008 * masterVolume : 0.032 * masterVolume, now);
  turboGain.gain.exponentialRampToValueAtTime(0.0005, now + dur);

  filter.type = "lowpass";
  filter.Q.value = isDaytona ? 2.6 : 2.2;
  filter.frequency.setValueAtTime(isDaytona ? 340 : 620, now);
  filter.frequency.exponentialRampToValueAtTime(isDaytona ? 1350 : 2600, now + 0.14);
  filter.frequency.exponentialRampToValueAtTime(isDaytona ? 480 : 900, now + dur);

  const vol = (isDaytona ? 0.19 : 0.16) * masterVolume;
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  osc1.connect(distortion);
  osc2.connect(distortion);
  distortion.connect(filter);
  filter.connect(gain);
  turbo.connect(turboGain);
  turboGain.connect(audioCtx.destination);
  gain.connect(audioCtx.destination);

  osc1.start(now);
  osc2.start(now);
  turbo.start(now);
  osc1.stop(now + dur);
  osc2.stop(now + dur);
  turbo.stop(now + dur);
};

export const getAudioCtx = () => audioCtx;

// --- HYBRID DSP RACE AUDIO ENGINE (F1 V6 HYBRID & NASCAR V8 + PACK ROAR + DOPPLER) ---

export interface RaceEngineAudioInput {
  speedKmh: number;
  distToCam: number;
  cameraMode: string;
  deltaTime: number;
  masterVolume?: number;
  isRacing?: boolean;
  trackStyle?: "interlagos" | "daytona";
  gear?: number;
  rpmRatio?: number;
  isBraking?: boolean;
  drsActive?: boolean;
  inSlipstream?: boolean;
  longAccel?: number;
  packDensity?: number; // 0..1 nearby pack intensity
  stereoPan?: number; // -1 (left) .. +1 (right)
  timeScale?: number;
}

interface EngineGraph {
  // Primary harmonic engine bank
  oscPrimary: OscillatorNode;
  oscSecondary: OscillatorNode;
  oscSub: OscillatorNode;
  oscPrimaryGain: GainNode;
  oscSecondaryGain: GainNode;
  oscSubGain: GainNode;

  // Cross-plane V8 asymmetric chop LFO
  v8ChopLfo: OscillatorNode;
  v8ChopGain: GainNode;

  // F1 Turbo/MGU-H & straight-cut gearbox whine
  whineOsc: OscillatorNode;
  whineFilter: BiquadFilterNode;
  whineGain: GainNode;

  // Pre-synthesized combustion grain & turbo air loops
  combustionSrc: AudioBufferSourceNode;
  combustionFilter: BiquadFilterNode;
  combustionGain: GainNode;

  turboAirSrc: AudioBufferSourceNode;
  turboAirFilter: BiquadFilterNode;
  turboAirGain: GainNode;

  // Multi-car Pelotão / Pack Roar layer
  packSrc: AudioBufferSourceNode;
  packOsc: OscillatorNode;
  packFilter: BiquadFilterNode;
  packGain: GainNode;

  // Exhaust formant & saturation shaping
  manifoldShaper: WaveShaperNode;
  exhaustLowShelf: BiquadFilterNode;
  exhaustBodyPeak: BiquadFilterNode;
  airAbsorptionFilter: BiquadFilterNode;

  // Trackside stadium/barrier slapback delay
  slapDelay: DelayNode;
  slapFilter: BiquadFilterNode;
  slapGain: GainNode;

  // 3D Stereo output stage
  panner: StereoPannerNode;
  masterGain: GainNode;

  // Periodic waves per category
  f1Wave: PeriodicWave;
  nascarWave: PeriodicWave;
  popBuffer: AudioBuffer;
  activeWaveMode: "interlagos" | "daytona" | null;
}

let engineGraph: EngineGraph | null = null;

let tireSquealNoise: AudioBufferSourceNode | null = null;
let tireSquealGain: GainNode | null = null;
let tireSquealFilter: BiquadFilterNode | null = null;

let lastDistToCam: number | null = null;
let lastKerbSoundTime = 0;

// Mechanical event tracking across 60fps frames (Zero-GC primitives)
let prevGear = 0;
let prevRpmRatio = 0;
let prevBraking = false;
let shiftDipUntil = 0;
let blipBoostUntil = 0;
let lastShiftTime = 0;
let lastPopTime = 0;

function createCombustionNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 2.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    // Pink/brownish exhaust turbulence with micro-impulses
    b0 = 0.992 * b0 + white * 0.085;
    b1 = 0.96 * b1 + white * 0.14;
    b2 = 0.72 * b2 + white * 0.25;
    const pulse = (i % 137 === 0 ? (Math.random() - 0.5) * 0.5 : 0);
    data[i] = Math.max(-1, Math.min(1, (b0 * 1.4 + b1 * 0.8 + b2 * 0.4 + pulse) * 0.65));
  }
  return buffer;
}

function createTurboAirBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 2.0);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let prev = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    // High-pass differentiated air rush for turbo compressor & aero wind
    const hp = white - prev * 0.65;
    prev = white;
    data[i] = Math.max(-1, Math.min(1, hp * 0.45));
  }
  return buffer;
}

function createPackRoarBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 3.0);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const sr = ctx.sampleRate;
  let b0 = 0;
  for (let i = 0; i < length; i++) {
    const t = i / sr;
    const white = Math.random() * 2 - 1;
    b0 = 0.985 * b0 + white * 0.12;
    // Subtle multi-car beating harmonics baked into broadband roar
    const chorus =
      Math.sin(t * 2 * Math.PI * 112) * 0.14 +
      Math.sin(t * 2 * Math.PI * 117.5) * 0.13 +
      Math.sin(t * 2 * Math.PI * 124) * 0.11;
    data[i] = Math.max(-1, Math.min(1, b0 * 1.35 + chorus * 0.45));
  }
  return buffer;
}

function createExhaustPopBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 0.16);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const sr = ctx.sampleRate;
  for (let i = 0; i < length; i++) {
    const t = i / sr;
    const env = Math.exp(-t * 42);
    const snap = (Math.random() * 2 - 1) * env;
    const thump = Math.sin(t * 2 * Math.PI * 125 * Math.exp(-t * 8)) * Math.exp(-t * 28);
    data[i] = Math.max(-1, Math.min(1, snap * 0.72 + thump * 0.68));
  }
  return buffer;
}

function triggerExhaustPop(
  isDaytona: boolean,
  volume: number,
  pan: number,
  intensity = 1.0
) {
  if (!audioCtx || !engineGraph || volume <= 0.002) return;
  const now = audioCtx.currentTime;
  try {
    const src = audioCtx.createBufferSource();
    src.buffer = engineGraph.popBuffer;
    src.playbackRate.value = (isDaytona ? 0.84 : 1.24) + (Math.random() - 0.5) * 0.28;

    const bp = audioCtx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime((isDaytona ? 290 : 540) + Math.random() * 220, now);
    bp.Q.value = isDaytona ? 1.4 : 2.1;

    const g = audioCtx.createGain();
    g.gain.setValueAtTime(Math.min(0.45, volume * intensity), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    const p = audioCtx.createStereoPanner();
    p.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, pan)), now);

    src.connect(bp);
    bp.connect(g);
    g.connect(p);
    p.connect(audioCtx.destination);
    src.start(now);
    src.stop(now + 0.15);
  } catch (_) {}
}

/**
 * Initializes the hybrid DSP continuous race audio graph & tire squeal nodes.
 */
const initRaceAudioNodes = () => {
  if (!audioCtx) return;
  if (audioCtx.state === "suspended") audioCtx.resume();

  if (!engineGraph) {
    try {
      const now = audioCtx.currentTime;

      // 1. Category-specific Fourier PeriodicWaves
      // F1 1.6L V6 Turbo Hybrid: tight collector firing order (1, 1.5/2, 3, 6) + crisp upper grit
      const f1Real = new Float32Array(32);
      const f1Imag = new Float32Array(32);
      f1Real[1] = 0.78;
      f1Real[2] = 0.56;
      f1Real[3] = 1.0;
      f1Real[4] = 0.34;
      f1Real[5] = 0.22;
      f1Real[6] = 0.62;
      f1Real[7] = 0.16;
      f1Real[8] = 0.24;
      f1Real[9] = 0.32;
      f1Real[12] = 0.18;
      for (let i = 13; i < 28; i++) {
        f1Real[i] = 0.08 / (i * 0.28);
      }
      const f1Wave = audioCtx.createPeriodicWave(f1Real, f1Imag);

      // NASCAR 5.8L Pushrod Cross-Plane V8: muscular low-order growl + metallic mid-bite
      const nasReal = new Float32Array(32);
      const nasImag = new Float32Array(32);
      nasReal[1] = 1.0;
      nasReal[2] = 0.88;
      nasReal[3] = 0.42;
      nasReal[4] = 0.74;
      nasReal[5] = 0.36;
      nasReal[6] = 0.28;
      nasReal[7] = 0.24;
      nasReal[8] = 0.34;
      nasImag[2] = 0.18;
      nasImag[3] = -0.14;
      nasImag[5] = 0.12;
      for (let i = 9; i < 24; i++) {
        nasReal[i] = 0.12 / (i * 0.32);
      }
      const nascarWave = audioCtx.createPeriodicWave(nasReal, nasImag);

      // 2. Oscillators
      const oscPrimary = audioCtx.createOscillator();
      oscPrimary.setPeriodicWave(f1Wave);

      const oscSecondary = audioCtx.createOscillator();
      oscSecondary.setPeriodicWave(f1Wave);

      const oscSub = audioCtx.createOscillator();
      oscSub.type = "triangle";

      const oscPrimaryGain = audioCtx.createGain();
      oscPrimaryGain.gain.setValueAtTime(0.65, now);

      const oscSecondaryGain = audioCtx.createGain();
      oscSecondaryGain.gain.setValueAtTime(0.38, now);

      const oscSubGain = audioCtx.createGain();
      oscSubGain.gain.setValueAtTime(0.42, now);

      // Cross-plane V8 asymmetric chop modulation
      const v8ChopLfo = audioCtx.createOscillator();
      v8ChopLfo.type = "sine";
      v8ChopLfo.frequency.setValueAtTime(24, now);
      const v8ChopGain = audioCtx.createGain();
      v8ChopGain.gain.setValueAtTime(0, now);

      // 3. Exhaust manifold saturation + body formant EQ bank
      const manifoldShaper = audioCtx.createWaveShaper();
      manifoldShaper.curve = makeDistortionCurve(18);
      manifoldShaper.oversample = "4x";

      const exhaustLowShelf = audioCtx.createBiquadFilter();
      exhaustLowShelf.type = "lowshelf";
      exhaustLowShelf.frequency.setValueAtTime(160, now);
      exhaustLowShelf.gain.setValueAtTime(4.0, now);

      const exhaustBodyPeak = audioCtx.createBiquadFilter();
      exhaustBodyPeak.type = "peaking";
      exhaustBodyPeak.frequency.setValueAtTime(420, now);
      exhaustBodyPeak.Q.setValueAtTime(1.6, now);
      exhaustBodyPeak.gain.setValueAtTime(4.5, now);

      const airAbsorptionFilter = audioCtx.createBiquadFilter();
      airAbsorptionFilter.type = "lowpass";
      airAbsorptionFilter.Q.setValueAtTime(1.1, now);
      airAbsorptionFilter.frequency.setValueAtTime(2400, now);

      // 4. Turbo / MGU-H / Straight-cut Gearbox whine
      const whineOsc = audioCtx.createOscillator();
      whineOsc.type = "sine";
      const whineFilter = audioCtx.createBiquadFilter();
      whineFilter.type = "bandpass";
      whineFilter.frequency.setValueAtTime(2600, now);
      whineFilter.Q.setValueAtTime(1.8, now);
      const whineGain = audioCtx.createGain();
      whineGain.gain.setValueAtTime(0, now);

      // 5. Combustion texture grain buffer
      const combustionBuffer = createCombustionNoiseBuffer(audioCtx);
      const combustionSrc = audioCtx.createBufferSource();
      combustionSrc.buffer = combustionBuffer;
      combustionSrc.loop = true;
      const combustionFilter = audioCtx.createBiquadFilter();
      combustionFilter.type = "bandpass";
      combustionFilter.frequency.setValueAtTime(340, now);
      combustionFilter.Q.setValueAtTime(1.5, now);
      const combustionGain = audioCtx.createGain();
      combustionGain.gain.setValueAtTime(0.18, now);

      // 6. Turbo compressor / Aero draft rush buffer
      const turboAirBuffer = createTurboAirBuffer(audioCtx);
      const turboAirSrc = audioCtx.createBufferSource();
      turboAirSrc.buffer = turboAirBuffer;
      turboAirSrc.loop = true;
      const turboAirFilter = audioCtx.createBiquadFilter();
      turboAirFilter.type = "bandpass";
      turboAirFilter.frequency.setValueAtTime(2800, now);
      turboAirFilter.Q.setValueAtTime(2.2, now);
      const turboAirGain = audioCtx.createGain();
      turboAirGain.gain.setValueAtTime(0, now);

      // 7. Multi-car Pelotão / Pack Roar layer
      const packBuffer = createPackRoarBuffer(audioCtx);
      const packSrc = audioCtx.createBufferSource();
      packSrc.buffer = packBuffer;
      packSrc.loop = true;
      const packOsc = audioCtx.createOscillator();
      packOsc.type = "sawtooth";
      packOsc.frequency.setValueAtTime(115, now);
      const packFilter = audioCtx.createBiquadFilter();
      packFilter.type = "lowpass";
      packFilter.frequency.setValueAtTime(520, now);
      packFilter.Q.setValueAtTime(1.3, now);
      const packGain = audioCtx.createGain();
      packGain.gain.setValueAtTime(0, now);

      // 8. Trackside wall/grandstand slapback delay
      const slapDelay = audioCtx.createDelay(0.5);
      slapDelay.delayTime.setValueAtTime(0.085, now);
      const slapFilter = audioCtx.createBiquadFilter();
      slapFilter.type = "lowpass";
      slapFilter.frequency.setValueAtTime(1300, now);
      const slapGain = audioCtx.createGain();
      slapGain.gain.setValueAtTime(0, now);

      // 9. 3D Stereo Panner & Master Output
      const panner = audioCtx.createStereoPanner();
      panner.pan.setValueAtTime(0, now);
      const masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0, now);

      // Routing
      oscPrimary.connect(oscPrimaryGain);
      oscSecondary.connect(oscSecondaryGain);
      oscSub.connect(oscSubGain);

      oscPrimaryGain.connect(manifoldShaper);
      oscSecondaryGain.connect(manifoldShaper);
      oscSubGain.connect(manifoldShaper);

      v8ChopLfo.connect(v8ChopGain);
      v8ChopGain.connect(oscPrimaryGain.gain);

      combustionSrc.connect(combustionFilter);
      combustionFilter.connect(combustionGain);
      combustionGain.connect(manifoldShaper);

      manifoldShaper.connect(exhaustLowShelf);
      exhaustLowShelf.connect(exhaustBodyPeak);
      exhaustBodyPeak.connect(airAbsorptionFilter);
      airAbsorptionFilter.connect(masterGain);

      whineOsc.connect(whineFilter);
      whineFilter.connect(whineGain);
      whineGain.connect(masterGain);

      turboAirSrc.connect(turboAirFilter);
      turboAirFilter.connect(turboAirGain);
      turboAirGain.connect(masterGain);

      packSrc.connect(packFilter);
      packOsc.connect(packFilter);
      packFilter.connect(packGain);
      packGain.connect(masterGain);

      // Dry + trackside slapback echo -> Stereo Panner -> Destination
      masterGain.connect(panner);
      masterGain.connect(slapDelay);
      slapDelay.connect(slapFilter);
      slapFilter.connect(slapGain);
      slapGain.connect(panner);
      panner.connect(audioCtx.destination);

      oscPrimary.start(now);
      oscSecondary.start(now);
      oscSub.start(now);
      v8ChopLfo.start(now);
      whineOsc.start(now);
      combustionSrc.start(now);
      turboAirSrc.start(now);
      packSrc.start(now);
      packOsc.start(now);

      engineGraph = {
        oscPrimary,
        oscSecondary,
        oscSub,
        oscPrimaryGain,
        oscSecondaryGain,
        oscSubGain,
        v8ChopLfo,
        v8ChopGain,
        whineOsc,
        whineFilter,
        whineGain,
        combustionSrc,
        combustionFilter,
        combustionGain,
        turboAirSrc,
        turboAirFilter,
        turboAirGain,
        packSrc,
        packOsc,
        packFilter,
        packGain,
        manifoldShaper,
        exhaustLowShelf,
        exhaustBodyPeak,
        airAbsorptionFilter,
        slapDelay,
        slapFilter,
        slapGain,
        panner,
        masterGain,
        f1Wave,
        nascarWave,
        popBuffer: createExhaustPopBuffer(audioCtx),
        activeWaveMode: null,
      };
    } catch (_) {}
  }

  if (!tireSquealGain) {
    try {
      const bufferSize = audioCtx.sampleRate * 2.0;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      tireSquealNoise = audioCtx.createBufferSource();
      tireSquealNoise.buffer = buffer;
      tireSquealNoise.loop = true;

      tireSquealFilter = audioCtx.createBiquadFilter();
      tireSquealFilter.type = "bandpass";
      tireSquealFilter.frequency.setValueAtTime(2200, audioCtx.currentTime);
      tireSquealFilter.Q.setValueAtTime(8.0, audioCtx.currentTime);

      tireSquealGain = audioCtx.createGain();
      tireSquealGain.gain.setValueAtTime(0, audioCtx.currentTime);

      tireSquealNoise.connect(tireSquealFilter);
      tireSquealFilter.connect(tireSquealGain);
      tireSquealGain.connect(audioCtx.destination);

      tireSquealNoise.start();
    } catch (_) {}
  }
};

/**
 * Updates 3D category-faithful hybrid DSP engine audio with gearshifts, rev limiter,
 * decel exhaust pops, pack roar, Doppler shift, perspective EQ, and stereo panning.
 */
export const updateRaceEngineAudio = (
  inputOrSpeed: RaceEngineAudioInput | number,
  distToCamArg = 12,
  cameraModeArg = "tvpod",
  deltaTimeArg = 0.016,
  masterVolumeArg = 1.0,
  isRacingArg = true,
  gearArg = 0,
  rpmRatioArg = 0,
  isBrakingArg = false
) => {
  const params: RaceEngineAudioInput =
    typeof inputOrSpeed === "number"
      ? {
          speedKmh: inputOrSpeed,
          distToCam: distToCamArg,
          cameraMode: cameraModeArg,
          deltaTime: deltaTimeArg,
          masterVolume: masterVolumeArg,
          isRacing: isRacingArg,
          gear: gearArg,
          rpmRatio: rpmRatioArg,
          isBraking: isBrakingArg,
        }
      : inputOrSpeed;

  const masterVolume = params.masterVolume ?? 1.0;
  const isRacing = params.isRacing ?? true;

  if (!audioCtx || masterVolume === 0 || !isRacing) {
    stopRaceAudio();
    return;
  }

  initRaceAudioNodes();
  if (!engineGraph) return;

  const g = engineGraph;
  const now = audioCtx.currentTime;
  const isDaytona = params.trackStyle === "daytona";
  const speedKmh = params.speedKmh;
  const distToCam = params.distToCam;
  const cameraMode = params.cameraMode;
  const deltaTime = Math.max(0.001, params.deltaTime);
  const gear = params.gear ?? 0;
  const rawRpmRatio = params.rpmRatio ?? Math.min(1, speedKmh / 310);
  const isBraking = params.isBraking ?? false;
  const drsActive = params.drsActive ?? false;
  const inSlipstream = params.inSlipstream ?? false;
  const longAccel = params.longAccel ?? 0;
  const packDensity = Math.max(0, Math.min(1, params.packDensity ?? 0));
  const stereoPan = Math.max(-0.9, Math.min(0.9, params.stereoPan ?? 0));
  const timeScale = params.timeScale ?? 1;

  // Switch PeriodicWave & manifold shaping cleanly when category changes
  const desiredMode = isDaytona ? "daytona" : "interlagos";
  if (g.activeWaveMode !== desiredMode) {
    g.activeWaveMode = desiredMode;
    const wave = isDaytona ? g.nascarWave : g.f1Wave;
    g.oscPrimary.setPeriodicWave(wave);
    g.oscSecondary.setPeriodicWave(wave);
    g.manifoldShaper.curve = makeDistortionCurve(isDaytona ? 24 : 15);
    g.exhaustLowShelf.frequency.setValueAtTime(isDaytona ? 135 : 175, now);
    g.exhaustLowShelf.gain.setValueAtTime(isDaytona ? 6.5 : 3.2, now);
    g.exhaustBodyPeak.frequency.setValueAtTime(isDaytona ? 560 : 410, now);
    g.exhaustBodyPeak.gain.setValueAtTime(isDaytona ? 5.2 : 4.2, now);
  }

  // Classify camera acoustic perspective
  const isTrackside = [
    "tv",
    "trackside",
    "wallcam",
    "low_side",
    "crane",
    "finish",
    "photofinish",
  ].includes(cameraMode);
  const isAerial = ["helicopter", "blimp"].includes(cameraMode);
  const isRearOnboard = ["rearwing", "rearbumper"].includes(cameraMode);

  // Doppler pitch shift for stationary trackside / wall / finish cameras
  let rateOfChange = 0;
  if (lastDistToCam !== null && deltaTime > 0.001) {
    rateOfChange = (distToCam - lastDistToCam) / deltaTime;
  }
  lastDistToCam = distToCam;

  let dopplerFactor = 1.0;
  if (isTrackside) {
    dopplerFactor = 1.0 - rateOfChange / 225;
    dopplerFactor = Math.max(0.62, Math.min(1.48, dopplerFactor));
  } else if (isAerial) {
    dopplerFactor = 1.0 - rateOfChange / 480;
    dopplerFactor = Math.max(0.88, Math.min(1.14, dopplerFactor));
  }

  // Detect Gear Shifts & Decel Exhaust Pops
  if (prevGear > 0 && gear > 0 && now - lastShiftTime > 0.14) {
    if (gear > prevGear) {
      // Upshift: brief ignition cut dip + exhaust bark
      shiftDipUntil = now + 0.044;
      lastShiftTime = now;
      if (speedKmh > 40) {
        triggerExhaustPop(
          isDaytona,
          masterVolume * (isRearOnboard ? 0.34 : isTrackside ? 0.28 : 0.2),
          isTrackside ? stereoPan : 0,
          isDaytona ? 1.15 : 0.9
        );
      }
    } else if (gear < prevGear && speedKmh > 55) {
      // Downshift: aggressive throttle-blip rev-match + pop
      blipBoostUntil = now + 0.09;
      lastShiftTime = now;
      triggerExhaustPop(
        isDaytona,
        masterVolume * (isRearOnboard ? 0.4 : isTrackside ? 0.34 : 0.25),
        isTrackside ? stereoPan : 0,
        1.25
      );
    }
  }

  // Decel / lift-off crackles & overrun exhaust pops
  const rpmDrop = prevRpmRatio - rawRpmRatio;
  const justStartedBraking = !prevBraking && isBraking;
  const isLiftingOrBraking = isBraking || longAccel < -0.18 || rpmDrop > 0.025;
  const popInterval = isDaytona ? 0.11 : 0.16;
  if (
    isLiftingOrBraking &&
    speedKmh > 75 &&
    timeScale > 0.2 &&
    (justStartedBraking || now - lastPopTime > popInterval + Math.random() * 0.12)
  ) {
    lastPopTime = now;
    const distAtten = isTrackside ? 1 / (1 + Math.pow(distToCam / 24, 1.5)) : 1.0;
    const popChance = justStartedBraking ? 0.9 : isDaytona ? 0.72 : 0.52;
    if (Math.random() < popChance) {
      triggerExhaustPop(
        isDaytona,
        masterVolume * distAtten * (isRearOnboard ? 0.36 : 0.24),
        isTrackside ? stereoPan : 0,
        isDaytona ? 1.1 : 0.8
      );
    }
  }

  prevGear = gear;
  prevRpmRatio = rawRpmRatio;
  prevBraking = isBraking;

  // Compute Category Fundamental Frequency
  const clampedRpm = Math.max(0.16, Math.min(1.0, rawRpmRatio));
  let baseFreq: number;
  if (isDaytona) {
    // NASCAR 5.8L Pushrod V8 (~4,200 - 9,000 RPM): deep chesty rumble -> howling V8 top end
    const gearWeight = gear > 0 ? 0.74 + (gear / 5) * 0.26 : 1.0;
    baseFreq = 52 + clampedRpm * gearWeight * 98;
  } else {
    // F1 1.6L V6 Turbo Hybrid (~9,200 - 12,800 RPM): punchy collector growl + scream
    const gearWeight = gear > 0 ? 0.75 + (gear / 8) * 0.25 : 1.0;
    baseFreq = 86 + clampedRpm * gearWeight * 124;
  }

  // Throttle blip & rev-limiter modulation
  if (now < blipBoostUntil) {
    baseFreq *= isDaytona ? 1.12 : 1.16;
  }
  const atLimiter = clampedRpm > 0.965 && !isBraking && timeScale > 0.35;
  const limiterStutter = atLimiter ? (Math.sin(now * (isDaytona ? 155 : 210)) > 0 ? 1.02 : 0.88) : 1.0;
  const finalFreq = baseFreq * dopplerFactor * limiterStutter;

  // Pitch layers
  g.oscPrimary.frequency.setTargetAtTime(finalFreq, now, 0.018);
  // F1 uses 1.5x (V6 third-order collector interval) + 0.5x sub; NASCAR uses twin-pipe detuned unison + 0.5x sub
  g.oscSecondary.frequency.setTargetAtTime(
    finalFreq * (isDaytona ? 1.007 : 1.503),
    now,
    0.018
  );
  g.oscSub.frequency.setTargetAtTime(finalFreq * 0.5, now, 0.02);

  // Layer mix balance (rear onboard emphasizes deep exhaust sub)
  g.oscPrimaryGain.gain.setTargetAtTime(isDaytona ? 0.72 : 0.64, now, 0.03);
  g.oscSecondaryGain.gain.setTargetAtTime(isDaytona ? 0.52 : 0.38, now, 0.03);
  g.oscSubGain.gain.setTargetAtTime(
    (isDaytona ? 0.55 : 0.34) * (isRearOnboard ? 1.35 : 1.0),
    now,
    0.04
  );

  // Cross-plane V8 asymmetric chop at low/mid RPM (smooths out at peak Tri-Oval speed)
  if (isDaytona) {
    const chopRate = Math.max(16, finalFreq * 0.34);
    const chopDepth = (1 - clampedRpm * 0.58) * 0.16;
    g.v8ChopLfo.frequency.setTargetAtTime(chopRate, now, 0.04);
    g.v8ChopGain.gain.setTargetAtTime(chopDepth, now, 0.05);
  } else {
    g.v8ChopGain.gain.setTargetAtTime(0, now, 0.04);
  }

  // F1 Turbo/MGU-H Whine vs NASCAR Straight-Cut Gearbox Whine
  const boostFactor = (drsActive ? 0.22 : 0) + (inSlipstream ? 0.12 : 0);
  const whineBase = isDaytona
    ? 880 + clampedRpm * 1750 + (gear / 5) * 420
    : 1900 + clampedRpm * 3400 + boostFactor * 900;
  const whineFreq = whineBase * dopplerFactor;
  g.whineOsc.frequency.setTargetAtTime(whineFreq, now, 0.025);
  g.whineFilter.frequency.setTargetAtTime(whineFreq, now, 0.03);

  const whinePerspectiveMult = isTrackside ? 0.32 : isAerial ? 0.2 : isRearOnboard ? 0.45 : 1.0;
  const whineTarget =
    (isDaytona ? 0.018 + clampedRpm * 0.022 : 0.028 + clampedRpm * 0.058 + boostFactor * 0.035) *
    whinePerspectiveMult;
  g.whineGain.gain.setTargetAtTime(whineTarget, now, 0.04);

  // Combustion grain & Turbo air loops
  g.combustionSrc.playbackRate.setTargetAtTime(0.65 + clampedRpm * 1.15, now, 0.04);
  g.combustionFilter.frequency.setTargetAtTime(
    (isDaytona ? 210 : 320) + clampedRpm * (isDaytona ? 650 : 950),
    now,
    0.04
  );
  g.combustionGain.gain.setTargetAtTime(
    (isDaytona ? 0.26 : 0.19) * (isRearOnboard ? 1.25 : 1.0),
    now,
    0.04
  );

  // Turbo intake / DRS air rush (primarily F1 onboard + high-speed draft)
  const airTarget =
    (!isDaytona
      ? 0.02 + clampedRpm * 0.045 + (drsActive ? 0.065 : 0)
      : 0.015 + (inSlipstream ? 0.05 : 0)) * (isTrackside ? 0.45 : isAerial ? 0.25 : 1.0);
  g.turboAirFilter.frequency.setTargetAtTime(1900 + clampedRpm * 2800, now, 0.05);
  g.turboAirGain.gain.setTargetAtTime(airTarget, now, 0.05);

  // Multi-car Pelotão / Pack Roar layer
  const packPitch = (isDaytona ? 88 : 138) + clampedRpm * (isDaytona ? 72 : 110);
  g.packOsc.frequency.setTargetAtTime(packPitch * dopplerFactor, now, 0.06);
  g.packSrc.playbackRate.setTargetAtTime(0.78 + clampedRpm * 0.55, now, 0.06);
  g.packFilter.frequency.setTargetAtTime(
    (isDaytona ? 480 : 760) + packDensity * 650,
    now,
    0.06
  );
  g.packGain.gain.setTargetAtTime(
    packDensity * (isDaytona ? 0.34 : 0.24) * (isAerial ? 0.75 : 1.0),
    now,
    0.08
  );

  // Air absorption / Perspective lowpass filter
  let airCutoff: number;
  if (isTrackside) {
    const proxFactor = Math.max(0.15, Math.min(1, 1 - distToCam / 140));
    airCutoff = 520 + proxFactor * (isDaytona ? 3400 : 4600);
  } else if (isAerial) {
    airCutoff = isDaytona ? 1450 : 1950;
  } else if (isRearOnboard) {
    airCutoff = (isDaytona ? 1850 : 2500) + clampedRpm * 1400;
  } else {
    airCutoff = (isDaytona ? 1650 : 2250) + clampedRpm * 1950 + (now < blipBoostUntil ? 750 : 0);
  }
  g.airAbsorptionFilter.frequency.setTargetAtTime(airCutoff, now, 0.035);

  // Trackside stereo pan & grandstand/wall slapback echo
  g.panner.pan.setTargetAtTime(isTrackside ? stereoPan : 0, now, 0.03);
  g.slapGain.gain.setTargetAtTime(isTrackside ? 0.18 : 0.02, now, 0.05);

  // Master envelope with ignition-cut dip on upshift & rev-limiter micro-cut
  const shiftCutMult = now < shiftDipUntil ? 0.28 : 1.0;
  const limiterGainMult = atLimiter ? 0.86 : 1.0;
  let targetVol = 0;

  if (isTrackside) {
    const prox = 1 / (1 + Math.pow(distToCam / 26, 1.55));
    targetVol = Math.min(0.46, prox * 0.62) * masterVolume;
  } else if (isAerial) {
    targetVol = (0.16 + clampedRpm * 0.08) * masterVolume;
  } else {
    // Onboard broadcast balance
    targetVol = (0.24 + clampedRpm * 0.1 + (isDaytona ? 0.03 : 0)) * masterVolume;
  }

  g.masterGain.gain.setTargetAtTime(
    targetVol * shiftCutMult * limiterGainMult,
    now,
    now < shiftDipUntil ? 0.008 : 0.032
  );
};

/**
 * Updates tire squeal audio based on cornering load (G-force in turns).
 */
export const updateTireSquealAudio = (
  corneringLoad: number, // 0.0 (straight) to 1.0 (extreme hard cornering)
  speedKmh: number,
  masterVolume = 1.0
) => {
  if (!audioCtx || masterVolume === 0 || !tireSquealGain || !tireSquealFilter) return;

  const now = audioCtx.currentTime;
  const threshold = 0.32;
  if (corneringLoad > threshold && speedKmh > 35) {
    const intensity = (corneringLoad - threshold) / (1 - threshold);
    const targetVol = Math.min(0.24, intensity * 0.21) * masterVolume;
    const squealFreq = 1950 + intensity * 720 + Math.sin(now * 15) * 75;

    tireSquealGain.gain.setTargetAtTime(targetVol, now, 0.03);
    tireSquealFilter.frequency.setTargetAtTime(squealFreq, now, 0.03);
  } else {
    tireSquealGain.gain.setTargetAtTime(0, now, 0.05);
  }
};

/**
 * Triggers a metallic / sub-bass kerb impact thud ("impacto nas zebras").
 */
export const playKerbImpactSound = (masterVolume = 1.0) => {
  if (!audioCtx || masterVolume === 0) return;
  if (audioCtx.state === "suspended") audioCtx.resume();

  const now = audioCtx.currentTime;
  if (now - lastKerbSoundTime < 0.12) return;
  lastKerbSoundTime = now;

  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.09);

    const vol = 0.28 * masterVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.09);

    const bufferSize = Math.floor(audioCtx.sampleRate * 0.05);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(460, now);

    const noiseGain = audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.18 * masterVolume, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(audioCtx.destination);

    noise.start(now);
  } catch (_) {}
};

/**
 * Cleans up and silences continuous race audio nodes.
 */
export const stopRaceAudio = () => {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;

  if (engineGraph) {
    try {
      engineGraph.masterGain.gain.setTargetAtTime(0, now, 0.045);
      engineGraph.whineGain.gain.setTargetAtTime(0, now, 0.045);
      engineGraph.packGain.gain.setTargetAtTime(0, now, 0.045);
    } catch (_) {}
  }
  if (tireSquealGain) {
    try {
      tireSquealGain.gain.setTargetAtTime(0, now, 0.045);
    } catch (_) {}
  }
  lastDistToCam = null;
  prevGear = 0;
  prevRpmRatio = 0;
  prevBraking = false;
  shiftDipUntil = 0;
  blipBoostUntil = 0;
};
