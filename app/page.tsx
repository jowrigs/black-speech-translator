'use client';

import { useMemo, useRef, useState } from 'react';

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

function EyeMark() {
  return (
    <svg viewBox="0 0 48 36" className="eye-mark" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M2 18Q24 -7 46 18Q24 43 2 18Z" />
      <circle cx="24" cy="18" r="10" />
      <path d="M24 8Q30 18 24 28Q18 18 24 8Z" fill="currentColor" stroke="none"/>
      <path d="M24 0v5M13 3l2 4M35 3l-2 4M24 31v5M13 33l2-4M35 33l-2-4"/>
    </svg>
  );
}

function LanguageMark({ black }: { black: boolean }) {
  return black ? <EyeMark /> : (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 21 15 9M6 18l1-7 7-7a4.25 4.25 0 0 1 6 6l-2 2h-5l2.5 2.5-3 3L6 18Z"/>
    </svg>
  );
}

export default function Home() {
  const [direction, setDirection] = useState<Direction>('common');
  const [input, setInput] = useState(samples[0]);
  const [copyNotice, setCopyNotice] = useState('');
  const inputField = useRef<HTMLTextAreaElement>(null);
  const output = useMemo(() => translateText(input, direction), [input, direction]);
  const inputLabel = direction === 'common' ? 'Common Tongue' : 'Black Speech';
  const outputLabel = direction === 'common' ? 'Black Speech' : 'Common Tongue';

  function swapDirection() {
    setDirection((current) => current === 'common' ? 'black' : 'common');
    setInput(output.replace(/^\[|\]$/g, ''));
    setCopyNotice('');
  }

  async function copyTranslation() {
    try {
      await navigator.clipboard.writeText(output);
      setCopyNotice('The words are bound');
    } catch {
      setCopyNotice('Select the text to copy it.');
    }
    window.setTimeout(() => setCopyNotice(''), 2400);
  }

  return (
    <main>
      <section className="hero" id="translator" aria-label="Translator">
        <div className="landscape" aria-hidden="true">
          <div className="mordor"><span className="sauron-searchlight" /></div>
          <div className="embers" />
        </div>
        <nav className="topbar" aria-label="Main navigation">
          <a className="wordmark" href="#translator" aria-label="Ash Nazg home"><EyeMark />Ash Nazg</a>
          <div className="nav-links">
            <a href="#translator">Translator</a>
            <a href="#dictionary">Dictionary</a>
            <a href="#faq">FAQ</a>
          </div>
          <a className="inscription-link" href="#lore">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/></svg>
            <span>The Inscription</span>
          </a>
        </nav>

        <header className="masthead">
          <h1>
            <span className="title-line">
              <span>Black</span>{' '}
              <span className="gold-band" aria-hidden="true">
                <img src="/one-ring.webp" alt="" width="1120" height="970" draggable="false" fetchPriority="high" />
              </span>
              <span>Speech</span>
            </span>
            <span className="subtitle">Translator</span>
          </h1>
        </header>

        <div className="translator-card">
          <div className="input-panel">
            <div className="language">
              <label htmlFor="source-text"><LanguageMark black={direction === 'black'} />{inputLabel}</label>
              <button className="clear" type="button" aria-label="Clear text" title="Clear text" disabled={!input}
                onClick={() => { setInput(''); setCopyNotice(''); inputField.current?.focus(); }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <textarea id="source-text" ref={inputField} value={input} maxLength={240} spellCheck={direction === 'common'}
              onChange={(event) => { setInput(event.target.value); setCopyNotice(''); }}
              placeholder={direction === 'common' ? 'Write in the Common Tongue…' : 'Write in Black Speech…'} />
            <div className="panel-base"><span className="counter">{input.length} / 240</span></div>
          </div>
          <button className="swap" type="button" onClick={swapDirection} aria-label={`Swap to ${outputLabel} input`} title="Swap languages">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h17l-4-4M21 16H4l4 4" /></svg>
          </button>
          <div className="output-panel">
            <div className="language" id="target-language">
              <LanguageMark black={direction === 'common'} />{outputLabel}
            </div>
            <output className="translation" tabIndex={0} htmlFor="source-text" aria-labelledby="target-language" aria-live="polite">
              {output || <span>The shadows await your words…</span>}
            </output>
            <div className="panel-base">
              <span role="status">{copyNotice}</span>
              <button type="button" className="copy" onClick={copyTranslation} disabled={!output} aria-label="Copy translation">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {copyNotice === 'The words are bound' ? <path d="m4 12 5 5L20 6"/> :
                    <><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2"/></>}
                </svg>
                Copy
              </button>
            </div>
          </div>
        </div>

        <div className="samples" role="group" aria-label="Example phrases">
          <span>Try a phrase</span>
          {samples.map((sample) => (
            <button type="button" key={sample} onClick={() => { setDirection('common'); setInput(sample); setCopyNotice(''); }}>
              {sample}
            </button>
          ))}
        </div>
      </section>

      <section className="inscription" id="lore" aria-labelledby="verse-title">
        <h2 id="verse-title">The inscription</h2>
        <img src="/inscription.svg" alt="The Ring inscription in Tengwar script" width="512" height="144" loading="lazy" />
        <blockquote>
          <p>Ash nazg durbatulûk, ash nazg gimbatul,<br />ash nazg thrakatulûk agh burzum-ishi krimpatul.</p>
          <footer>The words on the One Ring tell of its power to rule the other Rings of Power, find them, and bind them in darkness.</footer>
        </blockquote>
      </section>

      <section className="reference-section" id="dictionary">
        <div className="section-heading">
          <h2>Black Speech Dictionary</h2>
          <p>Tolkien left these eighteen roots in the Ring inscription and a handful of names. When a word has no known translation, Ash Nazg invents one using the sounds of Black Speech.</p>
        </div>
        <dl className="root-grid">
          {attestedRoots.map(([root, meaning]) => <div key={root}><dt>{root}</dt><dd>{meaning}</dd></div>)}
        </dl>
      </section>

      <section className="reference-section faq-section" id="faq">
        <h2>Frequently asked questions</h2>
        <div className="faq-list">
          <details open><summary>What is Black Speech in The Lord of the Rings?</summary><p>J.R.R. Tolkien invented Black Speech for Sauron and his servants in Mordor. The words often combine several meanings. In <em>durbatulûk</em>, for instance, the root <em>durb</em> means “rule” and the endings give us “to rule them all.”</p></details>
          <details><summary>How do you say “ring” in Black Speech?</summary><p><strong>Nazg.</strong> Add <em>ash</em> for “one” and you have <em>ash nazg</em>, the first two words of the Ring inscription.</p></details>
          <details><summary>What does the inscription on the One Ring say?</summary><p>It describes one Ring’s power to rule, find, bring together, and bind the others in darkness. <a href="#lore">Read the inscription</a> in Black Speech and see the Tengwar lettering.</p></details>
          <details><summary>Is this translator historically accurate?</summary><p>Only in part. The translator looks for known phrases and individual roots first. It makes up the rest, so the same English word always produces the same form. These invented translations are fan creations.</p></details>
          <details><summary>What does “Nazgûl” mean?</summary><p>It combines <em>nazg</em> (ring) and <em>gûl</em> (wraith or spirit). Tolkien used the name for Sauron’s nine Ringwraiths.</p></details>
          <details><summary>How much of the language survives?</summary><p>Tolkien left very little Black Speech in writing. The inscription and names like <em>Lugbúrz</em>, <em>Uruk-hai</em>, and <em>Nazgûl</em> give us much of what we know. The Isengard orcs in <em>The Two Towers</em> also shout a war cry in a debased form of the language.</p><p>At the Council of Elrond, even the Elves recoil when Gandalf recites the inscription. Tolkien reportedly used a goblet engraved with those same words as an ashtray.</p></details>
        </div>
      </section>

      <footer className="site-footer">
        <a className="wordmark" href="#translator"><EyeMark />Ash Nazg</a>
        <span>An unofficial fan-made translator</span>
        <span><a href="https://commons.wikimedia.org/wiki/File:Unico_Anello.png">Ring by Xander</a> · <a href="https://commons.wikimedia.org/wiki/File:One_Ring_inscription.svg">Inscription by Ssolbergj</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>)</span>
      </footer>
    </main>
  );
}
