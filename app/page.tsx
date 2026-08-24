'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

type Direction = 'common' | 'black';
type VoiceState = 'idle' | 'loading' | 'speaking' | 'error';

type OrcSpeechEngine = {
  worker: Worker;
  set_rate: (value: number) => void;
  set_pitch: (value: number) => void;
  set_voice: (value: string) => void;
  synthesize: (text: string, callback: (samples: ArrayBuffer | null) => void) => void;
};

declare global {
  interface Window {
    eSpeakNG?: new (workerPath: string, ready: () => void) => OrcSpeechEngine;
    webkitAudioContext?: typeof AudioContext;
  }
}

const commonToBlack: Record<string, string> = {
  'one ring': 'ash nazg', 'dark lord': 'durbûrz', 'middle earth': 'Ambar-mat',
  'rule them all': 'durbatulûk', 'find them': 'gimbatul', 'bring them all': 'thrakatulûk',
  'bring them': 'thrakatul', 'bind them': 'krimpatul', 'in the darkness': 'burzum-ishi',
  'one': 'ash', 'ring': 'nazg', 'rings': 'nazg', 'darkness': 'burzum', 'dark': 'búrz',
  'fire': 'ghâsh', 'tower': 'lug', 'towers': 'lug', 'land': 'hai', 'earth': 'amar',
  'orc': 'uruk', 'orcs': 'uruk-hai', 'slave': 'snaga', 'slaves': 'snaga-hai',
  'lord': 'durb', 'master': 'durb', 'eye': 'auga', 'blood': 'glob', 'iron': 'shara',
  'war': 'búbhosh', 'and': 'agh', 'in': 'ishi', 'all': 'ûk', 'them': 'atul',
  'you': 'sha', 'your': 'shara', 'no': 'mau', 'yes': 'za', 'come': 'thrak',
  'go': 'gûl', 'see': 'gimb', 'find': 'gimb', 'bring': 'thrak', 'bind': 'krimp',
  'rule': 'durb', 'die': 'gur', 'death': 'gurth', 'friend': 'sharkû', 'enemy': 'krag',
};

const blackToCommon = Object.entries(commonToBlack).reduce<Record<string, string>>(
  (dictionary, [common, black]) => {
    const key = black.toLowerCase();
    if (!dictionary[key] || common.split(' ').length > dictionary[key].split(' ').length) dictionary[key] = common;
    return dictionary;
  },
  { 'burzum-ishi': 'in the darkness', 'durbatulûk': 'rule them all', 'gimbatul': 'find them', 'thrakatul': 'bring them', 'krimpatul': 'bind them' },
);

const samples = ['One ring to rule them all', 'Fire and darkness', 'Bring them all'];

function translateText(text: string, direction: Direction) {
  if (!text.trim()) return '';
  const dictionary = direction === 'common' ? commonToBlack : blackToCommon;
  const phrases = Object.keys(dictionary).sort((a, b) => b.length - a.length);
  let working = text.toLowerCase().trim();
  const protectedWords: string[] = [];

  for (const phrase of phrases) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    working = working.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), () => {
      const token = `__token${protectedWords.length}__`;
      protectedWords.push(dictionary[phrase]);
      return token;
    });
  }

  working = working.split(/(\s+|[,.!?;:—–-])/).map((part) => {
    const match = part.match(/^__token(\d+)__$/);
    if (match) return protectedWords[Number(match[1])];
    if (!part.trim() || /^[,.!?;:—–-]$/.test(part)) return part;
    if (direction === 'black') return `[${part}]`;
    if (/^(the|a|an|to|of|is|are|will|shall|my|our)$/.test(part)) return '';
    return `${part.replace(/[^a-z']/g, '') || part}ûk`;
  }).join('').replace(/\s{2,}/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trim();

  return working.charAt(0).toUpperCase() + working.slice(1);
}

function FlameMark() {
  return <span className="flame-mark" aria-hidden="true"><i /><i /><i /></span>;
}

export default function Home() {
  const [direction, setDirection] = useState<Direction>('common');
  const [input, setInput] = useState('One ring to rule them all');
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const engineRef = useRef<OrcSpeechEngine | null>(null);
  const enginePromiseRef = useRef<Promise<OrcSpeechEngine> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const activeStopsRef = useRef<Array<() => void>>([]);
  const output = useMemo(() => translateText(input, direction), [input, direction]);

  useEffect(() => () => {
    activeStopsRef.current.forEach((stop) => stop());
    engineRef.current?.worker.terminate();
    void audioContextRef.current?.close();
  }, []);

  function swapDirection() {
    setDirection((current) => current === 'common' ? 'black' : 'common');
    setInput(output.replace(/^\[|\]$/g, ''));
  }

  function stopVoice() {
    activeStopsRef.current.forEach((stop) => stop());
    activeStopsRef.current = [];
    setVoiceState('idle');
  }

  function loadOrcEngine() {
    if (engineRef.current) return Promise.resolve(engineRef.current);
    if (enginePromiseRef.current) return enginePromiseRef.current;

    enginePromiseRef.current = new Promise<OrcSpeechEngine>((resolve, reject) => {
      const initialize = () => {
        if (!window.eSpeakNG) {
          reject(new Error('The voice engine did not load.'));
          return;
        }

        let settled = false;
        const timeout = window.setTimeout(() => {
          if (!settled) reject(new Error('The voice engine took too long to awaken.'));
        }, 15000);

        const engine = new window.eSpeakNG('/voice/espeakng.worker.js', () => {
          settled = true;
          window.clearTimeout(timeout);
          engine.set_voice('en-sc');
          engine.set_rate(122);
          engine.set_pitch(9);
          engineRef.current = engine;
          resolve(engine);
        });
      };

      if (window.eSpeakNG) {
        initialize();
        return;
      }

      const existing = document.querySelector<HTMLScriptElement>('script[data-orc-engine]');
      if (existing) {
        existing.addEventListener('load', initialize, { once: true });
        existing.addEventListener('error', () => reject(new Error('The voice engine could not be summoned.')), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = '/voice/espeakng.min.js';
      script.async = true;
      script.dataset.orcEngine = 'true';
      script.addEventListener('load', initialize, { once: true });
      script.addEventListener('error', () => reject(new Error('The voice engine could not be summoned.')), { once: true });
      document.head.appendChild(script);
    });

    enginePromiseRef.current.catch(() => { enginePromiseRef.current = null; });
    return enginePromiseRef.current;
  }

  function synthesize(engine: OrcSpeechEngine, text: string) {
    return new Promise<Float32Array<ArrayBuffer>>((resolve, reject) => {
      const chunks: Float32Array<ArrayBuffer>[] = [];
      const timeout = window.setTimeout(() => reject(new Error('The voice fell silent.')), 20000);

      engine.synthesize(text, (samples) => {
        if (samples) {
          chunks.push(new Float32Array(samples));
          return;
        }

        window.clearTimeout(timeout);
        const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
        if (!totalLength) {
          reject(new Error('No voice was returned.'));
          return;
        }
        const combined = new Float32Array(totalLength);
        let offset = 0;
        for (const chunk of chunks) {
          combined.set(chunk, offset);
          offset += chunk.length;
        }
        resolve(combined);
      });
    });
  }

  function makeDistortionCurve(amount = 48) {
    const samples = 8192;
    const curve = new Float32Array(samples);
    for (let index = 0; index < samples; index += 1) {
      const x = (index * 2) / samples - 1;
      curve[index] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  function makeCavernImpulse(context: AudioContext) {
    const length = Math.floor(context.sampleRate * 1.7);
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = impulse.getChannelData(channel);
      let seed = channel ? 9187 : 421;
      for (let index = 0; index < length; index += 1) {
        seed = (seed * 16807) % 2147483647;
        const noise = (seed / 2147483647) * 2 - 1;
        data[index] = noise * Math.pow(1 - index / length, 3.1) * 0.42;
      }
    }
    return impulse;
  }

  function playOrcVoice(samples: Float32Array<ArrayBuffer>) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error('This browser cannot shape the orc voice.');
    const context = audioContextRef.current ?? new AudioContextClass();
    audioContextRef.current = context;
    void context.resume();
    stopVoice();

    const buffer = context.createBuffer(1, samples.length, 22050);
    buffer.copyToChannel(samples, 0);
    const source = context.createBufferSource();
    const shadow = context.createBufferSource();
    source.buffer = buffer;
    shadow.buffer = buffer;
    source.playbackRate.value = 0.76;
    shadow.playbackRate.value = 0.665;

    const highpass = context.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 52;
    const throat = context.createBiquadFilter();
    throat.type = 'peaking';
    throat.frequency.value = 138;
    throat.Q.value = 1.05;
    throat.gain.value = 11;
    const chest = context.createBiquadFilter();
    chest.type = 'peaking';
    chest.frequency.value = 315;
    chest.Q.value = 1.25;
    chest.gain.value = 5.5;
    const rasp = context.createBiquadFilter();
    rasp.type = 'peaking';
    rasp.frequency.value = 640;
    rasp.Q.value = 1.6;
    rasp.gain.value = 6;
    const deRobot = context.createBiquadFilter();
    deRobot.type = 'peaking';
    deRobot.frequency.value = 1280;
    deRobot.Q.value = 1.1;
    deRobot.gain.value = -5.5;
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 2250;
    lowpass.Q.value = 0.55;
    const distortion = context.createWaveShaper();
    distortion.curve = makeDistortionCurve();
    distortion.oversample = '4x';
    const dry = context.createGain();
    dry.gain.value = 0.82;
    const convolver = context.createConvolver();
    convolver.buffer = makeCavernImpulse(context);
    const wet = context.createGain();
    wet.gain.value = 0.21;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -22;
    compressor.knee.value = 18;
    compressor.ratio.value = 7;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.28;

    source.connect(highpass).connect(throat).connect(chest).connect(rasp).connect(deRobot).connect(lowpass).connect(distortion);
    distortion.connect(dry).connect(compressor);
    distortion.connect(convolver).connect(wet).connect(compressor);

    const shadowFilter = context.createBiquadFilter();
    shadowFilter.type = 'lowpass';
    shadowFilter.frequency.value = 540;
    const shadowDelay = context.createDelay();
    shadowDelay.delayTime.value = 0.021;
    const shadowGain = context.createGain();
    shadowGain.gain.value = 0.17;
    shadow.connect(shadowFilter).connect(shadowDelay).connect(shadowGain).connect(compressor);

    const rumble = context.createOscillator();
    const rumbleGain = context.createGain();
    rumble.type = 'sawtooth';
    rumble.frequency.value = 41;
    rumbleGain.gain.setValueAtTime(0, context.currentTime);
    rumbleGain.gain.linearRampToValueAtTime(0.017, context.currentTime + 0.09);
    compressor.connect(context.destination);
    rumble.connect(rumbleGain).connect(compressor);

    const duration = Math.max(buffer.duration / source.playbackRate.value, buffer.duration / shadow.playbackRate.value);
    const startAt = context.currentTime + 0.035;
    rumbleGain.gain.setValueAtTime(0.017, startAt + Math.max(0, duration - 0.22));
    rumbleGain.gain.linearRampToValueAtTime(0, startAt + duration);
    source.start(startAt);
    shadow.start(startAt);
    rumble.start(startAt);
    rumble.stop(startAt + duration + 0.05);

    const finishTimer = window.setTimeout(() => {
      activeStopsRef.current = [];
      setVoiceState('idle');
    }, (duration + 0.2) * 1000);
    activeStopsRef.current = [() => {
      window.clearTimeout(finishTimer);
      try { source.stop(); } catch { /* already stopped */ }
      try { shadow.stop(); } catch { /* already stopped */ }
      try { rumble.stop(); } catch { /* already stopped */ }
    }];
    setVoiceState('speaking');
  }

  async function speakTranslation() {
    if (voiceState === 'speaking') {
      stopVoice();
      return;
    }
    if (!output) return;
    setVoiceState('loading');
    try {
      const engine = await loadOrcEngine();
      const spokenText = output
        .replace(/[\[\]]/g, '')
        .split(/\s+/)
        .map((word, index) => index > 0 && index % 2 === 0 ? `, ${word}` : word)
        .join(' ');
      const samples = await synthesize(engine, spokenText);
      playOrcVoice(samples);
    } catch {
      setVoiceState('error');
    }
  }

  const inputLabel = direction === 'common' ? 'Common Tongue' : 'Black Speech';
  const outputLabel = direction === 'common' ? 'Black Speech' : 'Common Tongue';

  return (
    <main>
      <nav className="topbar" aria-label="Main navigation">
        <a className="wordmark" href="#translator" aria-label="Ash Nazg home"><FlameMark /><span>ASH NAZG</span></a>
        <div className="nav-links"><a href="#translator">Translator</a><a href="#lore">Lore</a><a href="#voice">Voice</a></div>
        <span className="status"><b /> Tongue of Mordor</span>
      </nav>

      <section className="hero" id="translator">
        <div className="eyebrow"><span /> THE DARK TONGUE OF MORDOR <span /></div>
        <h1>Speak, and be <em>heard.</em></h1>
        <p className="hero-copy">Turn the words of the Free Peoples into the harsh tongue<br className="desktop-break" /> devised in the shadows of Barad-dûr.</p>

        <div className="translator-card">
          <div className="translator-head">
            <div className="language-label"><span className="language-glyph">C</span><div><small>FROM</small><strong>{inputLabel}</strong></div></div>
            <button className="swap" onClick={swapDirection} aria-label={`Swap to ${outputLabel} input`} title="Swap languages">⇄</button>
            <div className="language-label language-label-right"><div><small>INTO</small><strong>{outputLabel}</strong></div><span className="language-glyph black-glyph">M</span></div>
          </div>

          <div className="translation-grid">
            <div className="input-panel">
              <label htmlFor="source-text">INSCRIBE YOUR WORDS</label>
              <textarea id="source-text" value={input} onChange={(event) => setInput(event.target.value.slice(0, 240))} placeholder="Write in the Common Tongue..." spellCheck="true" />
              <div className="input-meta"><button onClick={() => setInput('')} disabled={!input}>Clear</button><span>{input.length} / 240</span></div>
            </div>

            <div className="output-panel" aria-live="polite">
              <span className="rune-watermark" aria-hidden="true">ᚫ</span>
              <p className="translation">{output || 'The shadows await your words…'}</p>
              <div className="output-actions">
                <button className="speak" onClick={speakTranslation} disabled={!output || voiceState === 'loading'} aria-busy={voiceState === 'loading'}>
                  <span className={`speaker-icon ${voiceState === 'speaking' ? 'speaker-live' : ''}`} aria-hidden="true">◖)))</span>
                  {voiceState === 'loading' ? 'Awakening voice…' : voiceState === 'speaking' ? 'Silence it' : voiceState === 'error' ? 'Try voice again' : 'Summon orc voice'}
                </button>
                <button className="copy" onClick={() => navigator.clipboard?.writeText(output)} disabled={!output} aria-label="Copy translation">▢</button>
              </div>
            </div>
          </div>
        </div>

        <div className="samples" aria-label="Example phrases"><span>TRY AN INCANTATION</span>{samples.map((sample) => <button key={sample} onClick={() => { setDirection('common'); setInput(sample); }}>{sample}</button>)}</div>
      </section>

      <section className="lore-strip" id="lore">
        <div><span className="lore-number">I</span><h2>A Fragmentary Tongue</h2><p>Only a small canon vocabulary survives. Unknown words are rendered as atmospheric reconstructions—not presented as Tolkien-authenticated terms.</p></div>
        <div><span className="lore-number">II</span><h2>Forged for Command</h2><p>Black Speech is agglutinative: roots gather endings into hard, compact orders. This translator preserves known phrases before shaping invented forms.</p></div>
        <div id="voice"><span className="lore-number">III</span><h2>A Voice Forged Below</h2><p>“Summon orc voice” speaks every translation through an original, on-device war-chief effect: deeper chest resonance, clipped commands, a brutal doubled growl, and stone-chamber echo. The first summoning takes a moment while the voice awakens.</p></div>
      </section>

      <footer><span>AN UNOFFICIAL FAN-MADE LINGUISTIC TOOL</span><span className="footer-mark"><FlameMark /></span><span>BUILT WITH REVERENCE FOR THE LEGENDARIUM</span></footer>
    </main>
  );
}
