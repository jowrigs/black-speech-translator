'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

type Direction = 'common' | 'black';
type VoiceState = 'idle' | 'loading' | 'speaking' | 'error';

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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const output = useMemo(() => translateText(input, direction), [input, direction]);

  useEffect(() => () => stopVoice(), []);

  function swapDirection() {
    setDirection((current) => current === 'common' ? 'black' : 'common');
    setInput(output.replace(/^\[|\]$/g, ''));
  }

  function stopVoice() {
    audioRef.current?.pause();
    audioRef.current = null;
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = null;
    setVoiceState('idle');
  }

  async function speakTranslation() {
    if (voiceState === 'speaking') {
      stopVoice();
      return;
    }
    if (!output) return;
    stopVoice();
    setVoiceState('loading');
    try {
      const response = await fetch('/api/voice', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: output.replace(/[\[\]]/g, '') }),
      });
      if (!response.ok) throw new Error('The war-chief did not answer.');

      const url = URL.createObjectURL(await response.blob());
      const audio = new Audio(url);
      audioRef.current = audio;
      audioUrlRef.current = url;
      audio.onended = stopVoice;
      audio.onerror = () => {
        stopVoice();
        setVoiceState('error');
      };
      await audio.play();
      setVoiceState('speaking');
    } catch {
      stopVoice();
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
                  {voiceState === 'loading' ? 'Calling the war-chief…' : voiceState === 'speaking' ? 'Silence it' : voiceState === 'error' ? 'Try voice again' : 'Summon war-chief voice'}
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
        <div id="voice"><span className="lore-number">III</span><h2>A Voice Forged Below</h2><p>“Summon war-chief voice” calls forth an original ElevenLabs performance: gravel-edged, furious, and spoken at a natural pace. Each summoning uses a small amount of your ElevenLabs allowance.</p></div>
      </section>

      <footer><span>AN UNOFFICIAL FAN-MADE LINGUISTIC TOOL</span><span className="footer-mark"><FlameMark /></span><span>BUILT WITH REVERENCE FOR THE LEGENDARIUM</span></footer>
    </main>
  );
}
