'use client';

import { useMemo, useState } from 'react';

type Direction = 'common' | 'black';

const commonToBlack: Record<string, string> = {
  'ring wraiths': 'nazgûl', 'ring wraith': 'nazgûl', 'ringwraiths': 'nazgûl', 'ringwraith': 'nazgûl',
  'dark tower': 'Lugbúrz', 'orc folk': 'uruk-hai', 'orc people': 'uruk-hai', 'old man': 'sharkû',
  'one ring': 'ash nazg', 'rule them all': 'durbatulûk', 'seek them': 'gimbatul', 'find them': 'gimbatul', 'bring them all': 'thrakatulûk',
  'bring them': 'thrakatul', 'bind them': 'krimpatul', 'in the darkness': 'burzum-ishi',
  'one': 'ash', 'ring': 'nazg', 'rings': 'nazg', 'rule': 'durb', 'seek': 'gimb', 'find': 'gimb',
  'bring': 'thrak', 'and': 'agh', 'dark': 'burz', 'darkness': 'burzum', 'bind': 'krimp', 'in': 'ishi',
  'orc': 'uruk', 'orcs': 'uruk', 'folk': 'hai', 'people': 'hai', 'wraith': 'gûl', 'wraiths': 'gûl',
  'spirit': 'gûl', 'spirits': 'gûl', 'tower': 'lug', 'towers': 'lug', 'slave': 'snaga', 'slaves': 'snaga',
  'troll': 'olog', 'trolls': 'olog', 'fire': 'ghâsh',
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

const attestedRoots = [
  ['ash', 'one'], ['nazg', 'ring'], ['durb', 'rule'], ['gimb', 'seek out, find'],
  ['thrak', 'bring'], ['agh', 'and'], ['burz', 'dark'], ['burzum', 'darkness'],
  ['krimp', 'bind'], ['ishi', 'in'], ['uruk', 'orc'], ['hai', 'folk, people'],
  ['gûl', 'wraith, spirit'], ['lug', 'tower'], ['sharkû', 'old man'], ['snaga', 'slave'],
  ['olog', 'troll'], ['ghâsh', 'fire'],
] as const;

/* Words with no attested root are invented from the sounds of the attested
   ones (gh, sh, z, k, th, rz, û), seeded by the English word, so the same word
   always gives the same result. They used to be the English word plus "ûk",
   which left the English showing. */
const ONSETS = ['b','d','g','k','z','r','n','m','l','sh','gh','th','kr','gr','br','dr','sn','thr','sk'];
const MID_ONSETS = ['b','d','g','k','z','r','n','m','l','sh','gh','th'];
const VOWELS = ['u','u','u','a','a','a','o','i'];
const LONG_VOWEL: Record<string, string> = { u: 'û', a: 'â' };
const MID_CODAS = ['','','','r','z','g','k','sh'];
const END_CODAS = ['k','g','z','sh','rz','rk','zg','mp','gh','l','n','th','rb','sh','k','z'];
const ENDINGS = ['ûk','ul','um','ish','at','uk','ûl'];
const attestedForms = new Set([...Object.values(commonToBlack), ...attestedRoots.map(([root]) => root)].map((w) => w.toLowerCase()));
const inventedToCommon = new Map<string, string>();

function seededRandom(seed: string) {
  let h = 2166136261;
  for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inventWord(english: string, salt = ''): string {
  const random = seededRandom(english + salt);
  const pick = <T,>(items: T[]) => items[Math.floor(random() * items.length)];
  const syllables = english.length <= 4 ? 1 : english.length <= 8 ? 2 : 3;
  let word = '';
  let longUsed = false;
  for (let i = 0; i < syllables; i++) {
    const last = i === syllables - 1;
    const onset = i === 0 ? (random() < 0.18 ? '' : pick(ONSETS)) : pick(MID_ONSETS);
    let vowel = pick(VOWELS);
    if (!longUsed && random() < 0.18 && LONG_VOWEL[vowel]) { vowel = LONG_VOWEL[vowel]; longUsed = true; }
    if (last && syllables > 1 && random() < 0.55) {
      word += onset + vowel + pick(['t','r','g','k','z','b','sh']) + pick(ENDINGS).replace('û', longUsed ? 'u' : 'û');
      break;
    }
    word += onset + vowel + (last ? pick(END_CODAS) : pick(MID_CODAS));
  }
  word = word.replace(/(.)\1\1/g, '$1$1');
  return attestedForms.has(word) ? inventWord(english, `${salt}*`) : word;
}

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
    if (direction === 'black') {
      const known = inventedToCommon.get(part.replace(/[^a-zâûú]/g, ''));
      return known ?? `[${part}]`;
    }
    if (/^(the|a|an|to|of|is|are|will|shall|my|our)$/.test(part)) return '';
    const clean = part.replace(/[^a-z]/g, '');
    if (!clean) return part;
    const invented = inventWord(clean);
    inventedToCommon.set(invented, clean);
    return invented;
  }).join('').replace(/\s{2,}/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trim();

  return working.charAt(0).toUpperCase() + working.slice(1);
}

function RingEyeMark({ id }: { id: string }) {
  return (
    <svg className="ring-eye-mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}-glow`}><stop offset="0" stopColor="#f47a3d" stopOpacity=".55" /><stop offset="1" stopColor="#db5a2a" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f2c46b" /><stop offset=".55" stopColor="#d98a35" /><stop offset="1" stopColor="#9c4a1c" /></linearGradient>
      </defs>
      <circle cx="20" cy="20" r="18" fill={`url(#${id}-glow)`} />
      <circle cx="20" cy="20" r="14" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="3.6" />
      <path d="M20 9 Q24.2 20 20 31 Q15.8 20 20 9Z" fill="#f47a3d" />
    </svg>
  );
}

export default function Home() {
  const [direction, setDirection] = useState<Direction>('common');
  const [input, setInput] = useState('One ring to rule them all');
  const [copyNotice, setCopyNotice] = useState('');
  const output = useMemo(() => translateText(input, direction), [input, direction]);

  function swapDirection() {
    setDirection((current) => current === 'common' ? 'black' : 'common');
    setInput(output.replace(/^\[|\]$/g, ''));
  }

  async function copyTranslation() {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(output);
      setCopyNotice('THE WORDS ARE BOUND');
    } catch {
      setCopyNotice('THE SPELL FAILED');
    }
    window.setTimeout(() => setCopyNotice(''), 2000);
  }

  const inputLabel = direction === 'common' ? 'Common Tongue' : 'Black Speech';
  const outputLabel = direction === 'common' ? 'Black Speech' : 'Common Tongue';

  return (
    <main>
      <span className="sauron-searchlight" aria-hidden="true" />
      <div className="nazgul-flight" aria-hidden="true">
        <svg className="nazgul" viewBox="0 0 240 140" focusable="false">
          <g className="nazgul-wing nazgul-wing-far">
            <path d="M134 70 L124 38 L113 20 L62 9 Q77 22 71 32 Q87 35 89 47 Q103 49 111 58 Q123 60 132 74Z" />
          </g>
          <path d="M96 80 Q118 70 150 72 Q166 72 174 64 Q186 50 196 44 L214 40 L231 45 L213 50 L205 54 Q194 61 187 72 Q177 88 152 90 Q128 94 100 90 Q70 94 40 104 Q22 110 10 113 Q30 98 60 88Z" />
          <path d="M199 45 L192 33 L207 42Z M148 88 L157 104 L164 107 L158 100 L155 88Z" />
          <path d="M133 75 L136 58 Q138 49 143 45 L147 39 L148 47 Q152 51 151 58 L153 73Z M137 60 Q121 60 103 69 Q118 67 127 73Z" />
          <g className="nazgul-wing nazgul-wing-near">
            <path d="M128 74 L112 40 L92 21 L28 13 Q51 27 43 40 Q62 44 65 58 Q82 58 91 67 Q108 67 121 81Z" />
          </g>
        </svg>
      </div>
      <nav className="topbar" aria-label="Main navigation">
        <a className="wordmark" href="#translator" aria-label="Ash Nazg home"><RingEyeMark id="mark-top" /><span>ASH NAZG</span></a>
        <div className="nav-links"><a href="#translator">Translator</a><a href="#dictionary">Dictionary</a><a href="#faq">FAQ</a></div>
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
              <p className="translation">{output || 'The shadows await your words…'}</p>
              <div className="output-actions">
                <span className="copy-notice" role="status" aria-live="polite">{copyNotice}</span>
                <button className="copy" onClick={copyTranslation} disabled={!output} aria-label="Copy translation">Copy</button>
              </div>
            </div>
          </div>
        </div>

        <div className="samples" aria-label="Example phrases"><span>TRY AN INCANTATION</span>{samples.map((sample) => <button key={sample} onClick={() => { setDirection('common'); setInput(sample); }}>{sample}</button>)}</div>
      </section>

      <section className="lore-strip" id="lore">
        <div><span className="lore-number">I</span><h2>A Fragmentary Tongue</h2><p>Only a small canon vocabulary survives. Unknown words are rendered as atmospheric reconstructions, not presented as Tolkien-authenticated terms.</p></div>
        <div><span className="lore-number">II</span><h2>Forged for Command</h2><p>Black Speech is agglutinative: roots gather endings into hard, compact orders. This translator preserves known phrases before shaping invented forms.</p></div>
      </section>

      <section className="reference-section" id="dictionary">
        <div className="section-heading">
          <span>THE WORDS THAT SURVIVE</span>
          <h2>Black Speech Dictionary</h2>
          <p>Eighteen roots attested in Tolkien’s own writing (mainly the One Ring inscription and a handful of names), with their English meaning.</p>
        </div>
        <dl className="root-grid">
          {attestedRoots.map(([root, meaning]) => <div key={root}><dt>{root}</dt><dd>{meaning}</dd></div>)}
        </dl>
      </section>

      <section className="reference-section faq-section" id="faq">
        <div className="section-heading">
          <span>FROM THE ARCHIVES OF BARAD-DÛR</span>
          <h2>Frequently Asked Questions</h2>
        </div>
        <div className="faq-list">
          <details open><summary>What is Black Speech in The Lord of the Rings?</summary><p>Black Speech is the language J.R.R. Tolkien invented for Sauron and his servants in Mordor. Tolkien wrote very little of it: mostly the couplet inscribed on the One Ring, plus a few names like <em>Nazgûl</em> and <em>Lugbúrz</em>.</p></details>
          <details><summary>How do you say “ring” in Black Speech?</summary><p><strong>Nazg.</strong> It appears twice in the One Ring’s inscription and forms half of <em>Nazgûl</em>: ring + wraith.</p></details>
          <details><summary>What does the inscription on the One Ring say?</summary><p className="black-speech">Ash nazg durbatulûk, ash nazg gimbatul, ash nazg thrakatulûk agh burzum-ishi krimpatul</p><p>It is the only full sentence of pure Black Speech Tolkien wrote, describing the Ring’s power to rule, seek out, and bind every other Ring of Power in darkness.</p></details>
          <details><summary>Is this translator historically accurate?</summary><p>Partly. It uses eighteen real, attested Tolkien roots wherever an English word matches one. Everything else is invented from the sounds of those real words, deterministically, so the same word always translates the same way, but it is not official canon.</p></details>
          <details><summary>What does “Nazgûl” mean?</summary><p>It combines <em>nazg</em> (ring) and <em>gûl</em> (wraith or spirit): literally “ring-wraith,” Tolkien’s name for Sauron’s nine Ringwraiths.</p></details>
          <details><summary>How much of this is real Black Speech?</summary><p>Tolkien wrote almost none of the language down: the One Ring couplet, a few names such as <em>Lugbúrz</em>, <em>Uruk-hai</em>, and <em>Nazgûl</em>, and a corrupted Isengard war-cry that was not true Black Speech. He made it deliberately unpleasant; when Gandalf speaks it at the Council of Elrond, the Elves recoil. Tolkien reportedly used a fan-gifted goblet engraved with the inscription as an ashtray rather than drink from it.</p></details>
        </div>
        <blockquote>
          <p>Ash nazg durbatulûk, ash nazg gimbatul,<br />ash nazg thrakatulûk agh burzum-ishi krimpatul</p>
          <footer>The one full sentence Tolkien wrote in pure Black Speech, claiming the power to rule, seek out, and bind every other Ring of Power in darkness.</footer>
        </blockquote>
        <p className="canon-note">The eighteen roots above are real and attested. Every other word this translator produces is invented: built from the sounds of the attested words and formed deterministically, so the same word always returns the same result.</p>
      </section>

      <footer className="site-footer"><span>AN UNOFFICIAL FAN-MADE LINGUISTIC TOOL</span><span className="footer-mark"><RingEyeMark id="mark-foot" /></span><span>BUILT WITH REVERENCE FOR THE LEGENDARIUM</span></footer>
    </main>
  );
}
