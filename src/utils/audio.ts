import type {
  ActiveStreetEncounter,
  BossOperationType,
  DilemmaEvent,
  DiplomacyAction,
  EraId,
  SyndicateArchetype,
} from '../types/game';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let isMuted = false;
let currentEra: EraId = '1920s';
let currentArchetype: SyndicateArchetype = 'mafia';
let lastSoundAt = 0;

const MUTE_KEY = 'omerta_audio_muted_v1';

try {
  isMuted = localStorage.getItem(MUTE_KEY) === 'true';
} catch {
  isMuted = false;
}

function markSoundPlayed(): void {
  lastSoundAt = Date.now();
}

function getContext(): AudioContext | null {
  if (isMuted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext})
        .webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.6);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buf;
  return buf;
}

function playTone(
  ctx: AudioContext,
  opts: {
    type?: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    delay?: number;
    duration: number;
    volume: number;
    filterFreq?: number;
    filterType?: BiquadFilterType;
  },
): void {
  const start = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(Math.max(20, opts.freqStart), start);
  if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, opts.freqEnd),
      start + opts.duration,
    );
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(opts.volume, start + Math.min(0.012, opts.duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);

  if (opts.filterFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'lowpass';
    filter.frequency.setValueAtTime(opts.filterFreq, start);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + opts.duration + 0.02);
}

function playNoiseBurst(
  ctx: AudioContext,
  opts: {
    delay?: number;
    duration: number;
    volume: number;
    filterType: BiquadFilterType;
    filterFreq: number;
    filterEndFreq?: number;
    q?: number;
  },
): void {
  const start = ctx.currentTime + (opts.delay ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.frequency.setValueAtTime(opts.filterFreq, start);
  if (opts.filterEndFreq) {
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, opts.filterEndFreq),
      start + opts.duration,
    );
  }
  if (opts.q) filter.Q.value = opts.q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(opts.volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(start);
  src.stop(start + opts.duration + 0.02);
}

// Historical Faction Musical Scales (root + intervals)
function getFactionChord(archetype: SyndicateArchetype): number[] {
  if (archetype === 'yakuza') {
    // Japanese Hirajoshi / Yo pentatonic interval (D4, E4, A4, Bb4)
    return [293.66, 329.63, 440, 466.16];
  }
  if (archetype === 'camorra') {
    // Neapolitan minor tension (E4, F4, G#4, B4)
    return [329.63, 349.23, 415.3, 493.88];
  }
  if (archetype === 'cartel') {
    // Latin Andalusian cadence (A3, C4, E4, F4)
    return [220, 261.63, 329.63, 349.23];
  }
  // Mafia: classic Sicilian / Chicago noir minor 6th (C4, Eb4, G4, A4)
  return [261.63, 311.13, 392, 440];
}

export function setAudioTheme(
  eraId: EraId,
  archetype: SyndicateArchetype,
): void {
  currentEra = eraId;
  currentArchetype = archetype;
}

export function getAudioMuted(): boolean {
  return isMuted;
}

export function setAudioMuted(muted: boolean): void {
  isMuted = muted;
  try {
    localStorage.setItem(MUTE_KEY, String(muted));
  } catch {
    // ignore storage restriction
  }
}

export function playTypewriterTick(): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();

  if (currentEra === '1920s') {
    // Mechanical Remington typewriter strike + faint carriage metal
    playNoiseBurst(ctx, {
      duration: 0.026,
      volume: 0.055,
      filterType: 'bandpass',
      filterFreq: 2100,
      q: 2.4,
    });
    playTone(ctx, {
      type: 'triangle',
      freqStart: 540,
      freqEnd: 170,
      duration: 0.032,
      volume: 0.045,
    });
  } else if (currentEra === '1970s') {
    // Heavy IBM Selectric ball-head clack
    playNoiseBurst(ctx, {
      duration: 0.022,
      volume: 0.05,
      filterType: 'bandpass',
      filterFreq: 1650,
      q: 2.0,
    });
    playTone(ctx, {
      type: 'square',
      freqStart: 380,
      freqEnd: 140,
      duration: 0.026,
      volume: 0.028,
      filterFreq: 1200,
    });
  } else {
    // 1990s crisp tactical keypad / pager switch click
    playTone(ctx, {
      type: 'sine',
      freqStart: 1180,
      freqEnd: 520,
      duration: 0.024,
      volume: 0.042,
    });
    playNoiseBurst(ctx, {
      duration: 0.015,
      volume: 0.03,
      filterType: 'highpass',
      filterFreq: 2800,
    });
  }

  // Subtle faction resonance on confirm clicks
  if (currentArchetype === 'yakuza') {
    playTone(ctx, {
      type: 'triangle',
      freqStart: 780,
      freqEnd: 620,
      delay: 0.008,
      duration: 0.022,
      volume: 0.018,
    });
  }
}

export function playButtonSound(
  variant: 'tap' | 'confirm' | 'tab' | 'cancel' = 'tap',
): void {
  if (variant === 'confirm') {
    playStampSound();
    return;
  }
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();

  if (variant === 'cancel') {
    playTone(ctx, {
      type: 'triangle',
      freqStart: 320,
      freqEnd: 190,
      duration: 0.055,
      volume: 0.045,
    });
    return;
  }

  if (variant === 'tab') {
    // Paper ledger folio rustle + key click
    playNoiseBurst(ctx, {
      duration: 0.05,
      volume: 0.038,
      filterType: 'bandpass',
      filterFreq: currentEra === '1920s' ? 1400 : 1900,
      q: 1.2,
    });
    playTypewriterTick();
    return;
  }

  playTypewriterTick();
}

export function playStampSound(): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();

  if (currentArchetype === 'yakuza') {
    // Traditional wooden Hyoshigi double clack + deep ink seal thud
    playTone(ctx, {
      type: 'triangle',
      freqStart: 1080,
      freqEnd: 740,
      duration: 0.045,
      volume: 0.075,
    });
    playTone(ctx, {
      type: 'triangle',
      freqStart: 1220,
      freqEnd: 820,
      delay: 0.065,
      duration: 0.05,
      volume: 0.065,
    });
    playTone(ctx, {
      type: 'sine',
      freqStart: 110,
      freqEnd: 46,
      duration: 0.11,
      volume: 0.13,
    });
    return;
  }

  if (currentEra === '1990s') {
    // Encrypted ledger confirmation beep + heavy binder snap
    playTone(ctx, {
      type: 'sine',
      freqStart: 160,
      freqEnd: 54,
      duration: 0.095,
      volume: 0.14,
    });
    playTone(ctx, {
      type: 'triangle',
      freqStart: 960,
      freqEnd: 1280,
      delay: 0.02,
      duration: 0.055,
      volume: 0.035,
    });
    return;
  }

  if (currentEra === '1970s') {
    // Rotary briefcase latch + notary stamp
    playNoiseBurst(ctx, {
      duration: 0.04,
      volume: 0.05,
      filterType: 'bandpass',
      filterFreq: 1300,
    });
    playTone(ctx, {
      type: 'sine',
      freqStart: 150,
      freqEnd: 52,
      duration: 0.115,
      volume: 0.15,
    });
    return;
  }

  // 1920s heavy brass wax-seal / precinct ink-stamp thud
  playNoiseBurst(ctx, {
    duration: 0.035,
    volume: 0.045,
    filterType: 'lowpass',
    filterFreq: 950,
  });
  playTone(ctx, {
    type: 'sine',
    freqStart: 138,
    freqEnd: 44,
    duration: 0.125,
    volume: 0.165,
  });
}

export function playCoinChime(): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();
  const chord = getFactionChord(currentArchetype);

  if (currentEra === '1920s') {
    // Silver coin / brass cash-register bell
    [chord[2] * 2, chord[3] * 2].forEach((freq, idx) => {
      playTone(ctx, {
        type: 'sine',
        freqStart: freq,
        delay: idx * 0.06,
        duration: 0.2,
        volume: 0.06,
      });
    });
  } else if (currentEra === '1970s') {
    // Crisp bill flutter + briefcase chime
    playNoiseBurst(ctx, {
      duration: 0.06,
      volume: 0.038,
      filterType: 'bandpass',
      filterFreq: 2600,
    });
    [chord[1] * 2, chord[2] * 2].forEach((freq, idx) => {
      playTone(ctx, {
        type: 'triangle',
        freqStart: freq,
        delay: idx * 0.05,
        duration: 0.16,
        volume: 0.055,
      });
    });
  } else {
    // 1990s offshore wire transfer dual-tone + soft flutter
    [880, 1174.66, 1567.98].forEach((freq, idx) => {
      playTone(ctx, {
        type: 'sine',
        freqStart: freq,
        delay: idx * 0.042,
        duration: 0.14,
        volume: 0.048,
      });
    });
  }
}

export function playStealthAlarm(): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();

  if (currentEra === '1920s') {
    // Prohibition precinct whistle + brass horn warning
    playTone(ctx, {
      type: 'triangle',
      freqStart: 1320,
      freqEnd: 1580,
      duration: 0.14,
      volume: 0.048,
    });
    playTone(ctx, {
      type: 'sawtooth',
      freqStart: 310,
      freqEnd: 240,
      delay: 0.12,
      duration: 0.22,
      volume: 0.045,
      filterFreq: 950,
    });
  } else if (currentEra === '1970s') {
    // Analog patrol siren warble
    playTone(ctx, {
      type: 'sawtooth',
      freqStart: 440,
      freqEnd: 680,
      duration: 0.14,
      volume: 0.045,
      filterFreq: 1400,
    });
    playTone(ctx, {
      type: 'sawtooth',
      freqStart: 680,
      freqEnd: 410,
      delay: 0.14,
      duration: 0.16,
      volume: 0.042,
      filterFreq: 1200,
    });
  } else {
    // 1990s federal dispatch squelch + digital alarm chirp
    playNoiseBurst(ctx, {
      duration: 0.055,
      volume: 0.045,
      filterType: 'bandpass',
      filterFreq: 2200,
      q: 3,
    });
    playTone(ctx, {
      type: 'square',
      freqStart: 780,
      freqEnd: 520,
      delay: 0.05,
      duration: 0.16,
      volume: 0.036,
      filterFreq: 1600,
    });
  }
}

export function playTurnAdvanceSound(horizon: 'day' | 'week' | 'month'): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();

  if (horizon === 'day') {
    // Pocket-watch escapement / calendar page flip
    playNoiseBurst(ctx, {
      duration: 0.045,
      volume: 0.04,
      filterType: 'bandpass',
      filterFreq: 1600,
    });
    playTone(ctx, {
      type: 'triangle',
      freqStart: currentEra === '1990s' ? 920 : 640,
      freqEnd: 320,
      duration: 0.045,
      volume: 0.05,
    });
    return;
  }

  if (horizon === 'week') {
    // Weekly route tally double-tick + soft brass bell
    playNoiseBurst(ctx, {
      duration: 0.06,
      volume: 0.045,
      filterType: 'bandpass',
      filterFreq: 1500,
    });
    const chord = getFactionChord(currentArchetype);
    playTone(ctx, {
      type: 'triangle',
      freqStart: chord[0],
      duration: 0.12,
      volume: 0.05,
    });
    playTone(ctx, {
      type: 'sine',
      freqStart: chord[2],
      delay: 0.075,
      duration: 0.16,
      volume: 0.05,
    });
    return;
  }

  // Monthly ledger close: solemn brass/taiko + faction chime
  const chord = getFactionChord(currentArchetype);
  if (currentArchetype === 'yakuza') {
    playTone(ctx, {
      type: 'sine',
      freqStart: 98,
      freqEnd: 54,
      duration: 0.24,
      volume: 0.12,
    });
    playTone(ctx, {
      type: 'triangle',
      freqStart: chord[2],
      delay: 0.06,
      duration: 0.25,
      volume: 0.055,
    });
  } else {
    playStampSound();
    playTone(ctx, {
      type: 'triangle',
      freqStart: chord[0],
      delay: 0.06,
      duration: 0.22,
      volume: 0.05,
    });
    playTone(ctx, {
      type: 'sine',
      freqStart: chord[2],
      delay: 0.13,
      duration: 0.24,
      volume: 0.048,
    });
  }
}

export function playEventCue(
  category:
    | DilemmaEvent['category']
    | ActiveStreetEncounter['category'],
  stage: 1 | 2 = 1,
): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();

  const chord = getFactionChord(currentArchetype);

  if (
    category === 'Law Enforcement' ||
    category === 'Patrol Stop' ||
    category === 'Task-Force Sting'
  ) {
    playStealthAlarm();
    if (stage === 2) {
      playTone(ctx, {
        type: 'sawtooth',
        freqStart: 220,
        freqEnd: 165,
        delay: 0.18,
        duration: 0.24,
        volume: 0.045,
        filterFreq: 800,
      });
    }
    return;
  }

  if (category === 'Rival Ambush') {
    // Sharp metallic snap + faction minor/taiko sting
    playNoiseBurst(ctx, {
      duration: 0.05,
      volume: 0.06,
      filterType: 'highpass',
      filterFreq: 2400,
    });
    playTone(ctx, {
      type: 'sine',
      freqStart: currentArchetype === 'yakuza' ? 92 : 120,
      freqEnd: 46,
      duration: 0.22,
      volume: 0.12,
    });
    playTone(ctx, {
      type: 'sawtooth',
      freqStart: chord[1],
      freqEnd: chord[0],
      delay: 0.04,
      duration: 0.28,
      volume: 0.042,
      filterFreq: 1100,
    });
    return;
  }

  if (category === 'Smuggling' || category === 'Street Opportunity') {
    // Distant harbor brass foghorn / bullion gleam
    playTone(ctx, {
      type: 'triangle',
      freqStart: 146.83,
      freqEnd: 138.59,
      duration: 0.28,
      volume: 0.06,
      filterFreq: 700,
    });
    playTone(ctx, {
      type: 'sine',
      freqStart: chord[2] * 2,
      delay: 0.1,
      duration: 0.18,
      volume: 0.045,
    });
    return;
  }

  if (category === 'Secret Society') {
    // Mysterious lodge chime
    [chord[0] * 1.5, chord[3] * 1.5].forEach((f, idx) => {
      playTone(ctx, {
        type: 'sine',
        freqStart: f,
        delay: idx * 0.12,
        duration: 0.35,
        volume: 0.05,
      });
    });
    return;
  }

  // Dynasty / Syndicate / Insider Crisis: dramatic noir dossier sting
  playTone(ctx, {
    type: 'triangle',
    freqStart: chord[0],
    duration: 0.22,
    volume: 0.055,
    filterFreq: 1200,
  });
  playTone(ctx, {
    type: 'triangle',
    freqStart: stage === 2 ? chord[3] : chord[1],
    delay: 0.09,
    duration: 0.28,
    volume: 0.052,
    filterFreq: 1300,
  });
}

export function playBossOpSound(
  type: BossOperationType,
  success: boolean,
): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();

  if (type === 'hit' || type === 'shootout') {
    const shots =
      type === 'shootout'
        ? currentEra === '1920s'
          ? 3
          : currentEra === '1990s'
            ? 3
            : 2
        : 1;
    for (let i = 0; i < shots; i++) {
      const delay = i * 0.085;
      // Suppressed crack in 1990s vs heavy revolver/Thompson bark in 1920s/1970s
      playNoiseBurst(ctx, {
        delay,
        duration: currentEra === '1990s' ? 0.05 : 0.09,
        volume: currentEra === '1990s' ? 0.065 : 0.095,
        filterType: 'bandpass',
        filterFreq: currentEra === '1990s' ? 2200 : 1250,
        filterEndFreq: 350,
      });
      playTone(ctx, {
        type: 'sine',
        freqStart: currentEra === '1920s' ? 190 : 160,
        freqEnd: 48,
        delay,
        duration: 0.08,
        volume: 0.11,
      });
    }
    if (!success) {
      playStealthAlarm();
    }
    return;
  }

  if (type === 'bombing') {
    // Low demolition charge boom + debris crackle
    playTone(ctx, {
      type: 'sine',
      freqStart: 95,
      freqEnd: 28,
      duration: 0.42,
      volume: 0.17,
    });
    playNoiseBurst(ctx, {
      duration: 0.36,
      volume: 0.11,
      filterType: 'lowpass',
      filterFreq: 1100,
      filterEndFreq: 180,
    });
    return;
  }

  if (type === 'kidnapping') {
    // Heavy car-door slam + tense minor stab
    playTone(ctx, {
      type: 'sine',
      freqStart: 130,
      freqEnd: 42,
      duration: 0.14,
      volume: 0.14,
    });
    playNoiseBurst(ctx, {
      duration: 0.06,
      volume: 0.07,
      filterType: 'lowpass',
      filterFreq: 800,
    });
    const chord = getFactionChord(currentArchetype);
    playTone(ctx, {
      type: 'triangle',
      freqStart: chord[1],
      delay: 0.1,
      duration: 0.2,
      volume: 0.048,
    });
    return;
  }

  if (type === 'fight') {
    // Heavy impact thud + leather/brass snap
    playTone(ctx, {
      type: 'sine',
      freqStart: 155,
      freqEnd: 45,
      duration: 0.1,
      volume: 0.14,
    });
    playNoiseBurst(ctx, {
      delay: 0.07,
      duration: 0.045,
      volume: 0.065,
      filterType: 'bandpass',
      filterFreq: 1100,
    });
    return;
  }

  if (type === 'bribe') {
    // Envelope paper slide + clean chime
    playNoiseBurst(ctx, {
      duration: 0.07,
      volume: 0.045,
      filterType: 'bandpass',
      filterFreq: 2400,
    });
    if (success) {
      playCoinChime();
    } else {
      playStealthAlarm();
    }
    return;
  }

  // shakedown
  if (success) {
    playCoinChime();
  } else {
    playStealthAlarm();
  }
}

export function playDiplomacyCue(action: DiplomacyAction): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();
  const chord = getFactionChord(currentArchetype);

  if (
    action === 'vendetta' ||
    action === 'extort' ||
    action === 'hostile_takeover' ||
    action === 'annex_turf'
  ) {
    // Grim war-declaration sting
    playTone(ctx, {
      type: 'sine',
      freqStart: 105,
      freqEnd: 42,
      duration: 0.28,
      volume: 0.14,
    });
    playTone(ctx, {
      type: 'sawtooth',
      freqStart: chord[0] * 0.75,
      freqEnd: chord[0] * 0.65,
      delay: 0.05,
      duration: 0.34,
      volume: 0.048,
      filterFreq: 750,
    });
    return;
  }

  if (
    action === 'blood_pact' ||
    action === 'alliance' ||
    action === 'peace_summit' ||
    action === 'peace_agreement' ||
    action === 'truce'
  ) {
    // Ceremonial accord
    if (currentArchetype === 'yakuza') {
      playStampSound();
    }
    [chord[0], chord[2], chord[3]].forEach((f, idx) => {
      playTone(ctx, {
        type: 'triangle',
        freqStart: f,
        delay: idx * 0.08,
        duration: 0.26,
        volume: 0.052,
      });
    });
    return;
  }

  playCoinChime();
}

export function playPromotionCue(): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();
  const chord = getFactionChord(currentArchetype);

  if (currentArchetype === 'yakuza') {
    // Hyoshigi clack + ceremonial gong swell
    playStampSound();
    playTone(ctx, {
      type: 'triangle',
      freqStart: chord[2],
      delay: 0.12,
      duration: 0.35,
      volume: 0.055,
    });
    return;
  }

  [chord[0], chord[2], chord[0] * 2].forEach((f, idx) => {
    playTone(ctx, {
      type: 'triangle',
      freqStart: f,
      delay: idx * 0.075,
      duration: 0.28,
      volume: 0.055,
    });
  });
}

export function playGearEquipSound(): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();
  // Metallic slide / holster latch click
  playNoiseBurst(ctx, {
    duration: 0.035,
    volume: 0.05,
    filterType: 'highpass',
    filterFreq: 2600,
  });
  playTone(ctx, {
    type: 'triangle',
    freqStart: 620,
    freqEnd: 940,
    delay: 0.025,
    duration: 0.045,
    volume: 0.045,
  });
}

export function playSuccessionCue(): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();
  const chord = getFactionChord(currentArchetype);
  // Deep tolling bell / taiko drum + somber chord
  playTone(ctx, {
    type: 'sine',
    freqStart: 88,
    freqEnd: 40,
    duration: 0.5,
    volume: 0.15,
  });
  playTone(ctx, {
    type: 'triangle',
    freqStart: chord[0] * 0.5,
    delay: 0.08,
    duration: 0.55,
    volume: 0.06,
    filterFreq: 680,
  });
  playTone(ctx, {
    type: 'sine',
    freqStart: chord[1] * 0.5,
    delay: 0.18,
    duration: 0.5,
    volume: 0.05,
  });
}

export function playGavelSound(): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();
  // Double oak courtroom gavel knock
  [0, 0.14].forEach((delay) => {
    playNoiseBurst(ctx, {
      delay,
      duration: 0.032,
      volume: 0.06,
      filterType: 'bandpass',
      filterFreq: 950,
    });
    playTone(ctx, {
      type: 'triangle',
      freqStart: 220,
      freqEnd: 78,
      delay,
      duration: 0.09,
      volume: 0.15,
    });
  });
}

export function playPrisonGateSound(): void {
  const ctx = getContext();
  if (!ctx) return;
  markSoundPlayed();
  // Heavy iron cellblock bar slide & metallic bolt slam
  playNoiseBurst(ctx, {
    duration: 0.08,
    volume: 0.065,
    filterType: 'bandpass',
    filterFreq: 1850,
    filterEndFreq: 640,
  });
  playTone(ctx, {
    type: 'sine',
    freqStart: 128,
    freqEnd: 48,
    delay: 0.06,
    duration: 0.2,
    volume: 0.16,
  });
}

export function installGlobalButtonAudio(): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = (ev: MouseEvent) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    const btn = target.closest('button');
    if (!btn || btn.hasAttribute('disabled')) return;
    window.setTimeout(() => {
      if (isMuted) return;
      if (Date.now() - lastSoundAt < 50) return;
      playButtonSound('tap');
    }, 10);
  };
  document.addEventListener('click', handler, false);
  return () => document.removeEventListener('click', handler, false);
}
