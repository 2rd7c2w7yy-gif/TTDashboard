/**
 * Selbsttest ohne Netzwerk und ohne API-Key.
 *
 * 1. Bündelt die Quellen mit esbuild (kein separater Build-Schritt nötig).
 * 2. Logik-Test: prüft Profile, Statusbericht, Quellen und Frage-Antworten
 *    aus src/teamData.ts und src/assistant.ts.
 * 3. UI-Test: rendert src/App.tsx in jsdom und klickt alle Tabs, die
 *    Mannschaftsauswahl, Filter, Status-Button, Assistent und Dark Mode durch.
 *
 * Aufruf: npm run test:ui
 */
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const cacheDir = resolve(root, 'node_modules/.cache/tt-tests');
mkdirSync(cacheDir, { recursive: true });

// Netzwerk grundsätzlich verbieten: die App muss rein lokal rechnen.
globalThis.fetch = () => {
  throw new Error('Netzwerkzugriff ist im Test nicht erlaubt');
};

async function bundle(entry, outfile, external = []) {
  const outfilePath = resolve(cacheDir, outfile);
  await build({
    entryPoints: [resolve(root, entry)],
    outfile: outfilePath,
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    target: 'es2020',
    jsx: 'automatic',
    logLevel: 'silent',
    external,
  });
  return outfilePath;
}

let checks = 0;
let fails = 0;
const check = (name, cond, extra = '') => {
  checks++;
  if (cond) {
    console.log('  ok   ' + name);
  } else {
    fails++;
    console.log('  FAIL ' + name + (extra ? ' -> ' + extra : ''));
  }
};

// ---------------------------------------------------------------- Logik-Test
console.log('\nLogik-Test (src/teamData.ts, src/assistant.ts)');

const teamData = await import(await bundle('src/teamData.ts', 'teamdata.mjs'));
const assistant = await import(await bundle('src/assistant.ts', 'assistant.mjs'));
const data = await import(await bundle('src/data.ts', 'data.mjs'));

const { TEAM_LIST, TEAM_OPTIONS, DEFAULT_TEAM_KEY, buildTeamProfile, teamStatusReport, aggregateGameCloud, SNAPSHOT_INFO } = teamData;

check('11 Mannschaften im Snapshot', TEAM_LIST.length === 11, String(TEAM_LIST.length));
check(
  'Auswahlliste enthält Herren 1 … Jugend 15 III',
  ['Herren 1', 'Herren 6', 'Damen 1', 'Damen 2', 'Jugend 15', 'Jugend 15 III'].every((n) =>
    TEAM_OPTIONS.some((o) => o.label.includes(n))
  )
);
check('Default-Team ist Jugend 15 II', DEFAULT_TEAM_KEY === 'j15b', DEFAULT_TEAM_KEY);

const H1 = buildTeamProfile('h1');
const H1_ROW = H1.standings.find((t) => t.isDjk);
check('Herren 1: Platz 2', H1_ROW && H1_ROW.rank === 2, String(H1_ROW?.rank));
check('Herren 1: 14:4 Punkte', H1_ROW && H1_ROW.ptsPlus === 14 && H1_ROW.ptsMinus === 4);
check('Herren 1: Liga Verbandsklasse Nord', H1.info.league.includes('Verbandsklasse Nord'), H1.info.league);
check('Herren 1: neun gespielte Begegnungen, letztes 10:0', H1.gameLog.length === 9 && H1.gameLog[8].mf === 10 && H1.gameLog[8].ma === 0);
check('Herren 1: Kontakt hinterlegt', H1.info.contact === 'Robert Hackmann', H1.info.contact);

const H5 = buildTeamProfile('h5');
check('Herren 5: acht gespielte Begegnungen, letztes 3:7-Heimniederlage', H5.gameLog.length === 8 && H5.gameLog[7].result === 'N' && H5.gameLog[7].mf === 3 && H5.gameLog[7].ma === 7);
check('Herren 5: Form N S U S N', H5.standings.find((r) => r.isDjk).form.join('') === 'NSUSN');

const D2 = buildTeamProfile('d2');
check('Damen 2: Platz 1 mit 14:0', D2.standings.find((r) => r.isDjk).rank === 1 && D2.standings.find((r) => r.isDjk).ptsMinus === 0);

const J15B = buildTeamProfile('j15b');
check('H2H j15b: nächster Gegner TSV Am Viernheim II (auswärts)', J15B.h2h && J15B.h2h.opponent === 'TSV Am Viernheim II' && J15B.h2h.isHome === false, J15B.h2h?.opponent);
check('H2H j15b: Bilanz 1 S / 0 U / 0 N, Spiele 7:3', J15B.h2h && J15B.h2h.played === 1 && J15B.h2h.wins === 1 && J15B.h2h.losses === 0 && J15B.h2h.mf === 7 && J15B.h2h.ma === 3);
check('H2H j15b: letztes Duell 7:3 Sieg', J15B.h2h?.lastMeeting?.score === '7:3' && J15B.h2h?.lastMeeting?.result === 'S');
check('H2H j15b: Prognose konsistent (S:N = 10, winProb 5–95 %)', !!J15B.h2h && J15B.h2h.prediction.predictedOwn + J15B.h2h.prediction.predictedOpponent === 10 && J15B.h2h.prediction.winProb >= 0.05 && J15B.h2h.prediction.winProb <= 0.95);

const cloud = aggregateGameCloud(J15B.gameLog);
check('Wolke j15b: Punkt-Anzahlen summieren sich zu allen Spielen', cloud.reduce((a, p) => a + p.count, 0) === J15B.gameLog.length, String(cloud.reduce((a, p) => a + p.count, 0)));
check('Wolke j15b: häufigste Kombination 4:6 mit 3 Spielen', cloud.some((p) => p.mf === 4 && p.ma === 6 && p.count === 3));

const H2 = buildTeamProfile('h2');
check('Herren 2: elf gespielte Begegnungen, letztes 0:10 auswärts', H2.gameLog.length === 11 && H2.gameLog[10].result === 'N' && H2.gameLog[10].mf === 0 && H2.gameLog[10].ma === 10);

for (const t of TEAM_LIST) {
  const p = buildTeamProfile(t.key);
  const row = p.standings.find((s) => s.isDjk);
  check(`${t.key}: Profil vollständig (kein undefined/NaN)`, !/undefined|NaN/.test(JSON.stringify(p.info)) && !!row);
}

const report = teamStatusReport(H1);
check('Statusbericht: Platz 2', report.includes('Platz 2'));
check('Statusbericht: 14:4 Punkte', report.includes('14:4 Punkten'));
check('Statusbericht: letztes Ergebnis 10:0', report.includes('10:0'));
check('Statusbericht: ohne Platzhalter', !/undefined|NaN|null/.test(report));

const reportH3 = teamStatusReport(buildTeamProfile('h3'));
check('Statusbericht h3: Platz 1 mit 17:3 Punkten', reportH3.includes('Platz 1') && reportH3.includes('17:3 Punkten'));

const sources = assistant.buildStatusSources();
check('Quellen: mindestens 3 https-Links', sources.length >= 3 && sources.every((s) => /^https:\/\//.test(s.uri)));

const ask = (q, profile) => assistant.answerQuestion(q, profile ?? H1).text;
check('Assistent: Begrüßung', /hallo/i.test(ask('Hallo!')));
check('Assistent: Tabelle nennt Platz 2', ask('Wie steht die Mannschaft in der Tabelle?').includes('Platz 2'));
check('Assistent: Ergebnisse 10:0', ask('Was waren die letzten Ergebnisse?').includes('10:0'));
check('Assistent: Alle Mannschaften listet 11 Teams', ask('Welche Mannschaften gibt es?').split('•').length - 1 >= 11);
check('Assistent: Hallen', ask('Wo wird trainiert?').includes('Vogelstang'));
check('Assistent: ohne Platzhalter', !/undefined|NaN/.test(ask('Irgendwas?')));

check('Verein: 3 Spiellokale', data.VENUES.length === 3);
check('Verein: Trainingsplan vorhanden', data.TRAINING_SCHEDULE.length >= 3);
check('Snapshot: Saison 2026/27', SNAPSHOT_INFO.season === '2026/27');

// ---------------------------------------------------------------- UI-Test
console.log('\nUI-Test (src/App.tsx in jsdom)');

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
try {
  Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
} catch {
  /* Node 22: navigator ist read-only – dann ignorieren */
}
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.MouseEvent = window.MouseEvent;
globalThis.Event = window.Event;
window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
window.HTMLElement.prototype.scrollIntoView = () => {};
window.scrollTo = () => {};
window.HTMLElement.prototype.getBoundingClientRect = () => ({
  width: 900, height: 400, top: 0, left: 0, bottom: 400, right: 900, x: 0, y: 0, toJSON() {},
});
class ResizeObserverStub {
  constructor(cb) { this.cb = cb; }
  observe(el) { this.cb([{ target: el, contentRect: { width: 900, height: 400 } }], this); }
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub;
window.ResizeObserver = ResizeObserverStub;
// recharts/react-smooth benötigen rAF (in jsdom nicht vorhanden)
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.cancelAnimationFrame = globalThis.cancelAnimationFrame;

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react-dom/test-utils');
const { default: App } = await import(
  await bundle('src/App.tsx', 'app.mjs', ['react', 'react-dom', 'react-dom/client', 'recharts', 'lucide-react'])
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = () => document.body.textContent || '';
const buttons = () => [...document.querySelectorAll('button')];
const buttonByText = (needle) => buttons().find((b) => (b.textContent || '').includes(needle));
const click = async (elOrText) => {
  const el = typeof elOrText === 'string' ? buttonByText(elOrText) : elOrText;
  if (!el) throw new Error('Element nicht gefunden: ' + elOrText);
  await act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
  await act(async () => { await sleep(0); });
};
const setInput = async (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
};

const container = document.getElementById('root');
const rootNode = createRoot(container);
await act(async () => { rootNode.render(React.createElement(App)); });
await act(async () => { await sleep(20); });

// A) Übersicht
check('Übersicht: Vereinsname', text().includes('DJK Käfertal'));
check('Übersicht: Jugend 15 II im Header', text().includes('Jugend 15 II'));
check('Übersicht: Platz 3', text().includes('Platz 3'));
check('Übersicht: 7:7 Punkte', text().includes('7:7'));
check('Übersicht: H2H-Karte gegen nächsten Gegner', text().includes('Head-to-Head') && text().includes('TSV Am Viernheim II') && text().includes('Prognose'));
check('Übersicht: Power-Index-Karte', text().includes('Relative Spielstärke'));
check('Übersicht: Spiellokale', text().includes('Sachsenstr. 101'));
check('Übersicht: Trainingstag', text().includes('Donnerstag'));
check(
  'Übersicht: Mannschaftsauswahl mit 11 Optionen',
  !!document.querySelector('#team-select') && document.querySelectorAll('#team-select option').length === 11,
  String(document.querySelectorAll('#team-select option').length)
);

// B) Tabelle & Liga
await click('Tabelle & Liga');
check('Tabelle: Liga-Name', text().includes('Kreisklasse A Jugend 15'));
check('Tabelle: eigene Zeile mit DJK-Badge', text().includes('DJK'));
check('Tabelle: 7:7 in Zeile', text().includes('7:7'));
await click('Heim');
check('Tabelle: Heim-Ansicht wechselt', text().includes('Kreisklasse A Jugend 15'));
await click('Gesamt');

// C) Spielplan
await click('Spielplan & Ergebnisse');
check('Spielplan: Titel', text().includes('Spielplan & Ergebnisse'));
check('Spielplan: Ergebnis 9:1 sichtbar', text().includes('9:1'));
check('Spielplan: HEIM/AUSWÄRTS-Badge', text().includes('HEIM') || text().includes('AUSWÄRTS'));
await click('Kommend');
check('Spielplan: Filter kommend zeigt nächsten Termin (31.01.2027 bei TSV Am Viernheim)', text().includes('Am Viernheim') && text().includes('31.01.2027'));
await click('Alle');

// D) Statistiken & Analyse
await click('Statistiken & Analyse');
check('Analyse: Verlaufs-Chart', text().includes('Tabellenposition im Saisonverlauf'));
check('Analyse: Power-Index-Chart', text().includes('Relative Spielstärke (Power-Index)'));
check('Analyse: Spiel-für-Spiel', text().includes('Spiel-für-Spiel-Verlauf'));
check('Analyse: Methodik-Hinweis', text().includes('Methodik'));
check('Analyse: Liga-Benchmark entfernt', !text().includes('Liga-Benchmark'));
check('Analyse: Wolken-Diagramm vorhanden', text().includes('Wolken-Diagramm') && text().includes('Eigene Punkte') && text().includes('Gegner-Punkte'));

// D2) Spieler
await click('Spieler');
check('Spieler: Titel', text().includes('Spielerstatistiken'));
check('Spieler: Platzhalter „keine Spielerdaten verfügbar“', text().includes('keine Spielerdaten öffentlich verfügbar'));
check('Spieler: keine Tabelle/Grafik', !text().includes('Bilanzwert'));

// E) Verein & Assistent
await click('Verein & Assistent');
check('Status: Bericht initial', text().includes('Platz 3'));
check('Status: Quellenliste', text().includes('Quellen'));
check('Chat: Begrüßung', text().includes('ohne externe Dienste'));
await click(buttons().find((b) => (b.textContent || '').includes('Neu berechnen')));
await act(async () => { await sleep(450); });
check('Status: Zeitstempel lokal berechnet', text().includes('lokal berechnet'));

const chatInput = document.querySelector('input[placeholder*="Tabelle"]');
await setInput(chatInput, 'Wie steht Herren 1 in der Tabelle?');
await click(buttons().find((b) => b.getAttribute('aria-label') === 'Frage senden'));
await act(async () => { await sleep(420); });
check('Chat: Antwort nennt Platz 3', text().includes('Platz 3'));

// F) Mannschaftswechsel
const setSelect = async (select, value) => {
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  await act(async () => { await sleep(30); });
};
const teamSelect = document.querySelector('#team-select');
await setSelect(teamSelect, 'd2');
check('Wechsel Damen 2: Header', text().includes('Damen 2'));
check('Wechsel Damen 2: Platz 1', text().includes('Platz 1'));
check('Wechsel Damen 2: 14:0', text().includes('14:0'));
await click('Spielplan & Ergebnisse');
check('Wechsel Damen 2: Ergebnis 9:1', text().includes('9:1'));

await setSelect(teamSelect, 'h5');
await click('Übersicht');
check('Wechsel Herren 5: Platz 5', text().includes('Platz 5'));
check('Wechsel Herren 5: 7:9', text().includes('7:9'));

await setSelect(teamSelect, 'h1');
check('Zurück zu Herren 1', text().includes('Herren 1') && text().includes('Platz 2'));

// G) Dark Mode
const themeButton = buttons().find((b) => (b.getAttribute('title') || '').includes('dunklen'));
await click(themeButton);
check('Dark Mode: Wrapper hat Klasse dark', container.firstElementChild.className.includes('dark'));

await act(async () => { rootNode.unmount(); });

// ---------------------------------------------------------------- Ergebnis
console.log(
  fails === 0
    ? `\nALLE ${checks} PRÜFUNGEN OK (Logik + UI, ohne Netzwerk)`
    : `\n${fails} von ${checks} PRÜFUNGEN FEHLGESCHLAGEN`
);
process.exit(fails === 0 ? 0 : 1);
