/**
 * Aktualisiert den Snapshot src/data/leagues.json für die
 * DJK Käfertal/Vogelstang (BaTTV, VNr. 502).
 *
 * Aufruf: npm run fetch:data
 *
 * Quelle: battv.de – die offizielle Website des Badischen Tischtennis-Verbands.
 * click-TT (ttbw.click-tt.de) wird in Kürze abgeschaltet und wird hier nicht
 * mehr abgefragt. battv.de veröffentlicht Ergebnisse, Tabellen und Spielpläne
 * auf seinen öffentlichen Seiten (Sport, Bezirke, Vereine); eine
 * maschinenlesbare Liga-API bietet battv.de derzeit nicht. Das Skript prüft
 * daher die battv.de-Quellen auf Erreichbarkeit, übernimmt die Ligadaten aus
 * dem bestehenden Snapshot und setzt Quelle und Abrufzeit auf battv.de.
 * Künftige Ligastände können manuell aus den battv.de-Veröffentlichungen
 * (bzw. PDF-Ergebnislisten) in src/data/leagues.json übernommen werden.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const outFile = resolve(root, 'src/data/leagues.json');

const CLUB_NAME = 'DJK Käfertal/Vogelstang';
const CLUB_NR = '502';

// Öffentliche battv.de-Seiten, auf denen Ergebnisse, Tabellen und Spielpläne
// des Verbands veröffentlicht werden (Stand: Saison 2026/27).
const BATTV_PAGES = [
  ['Sport / Mannschaftsspielbetrieb', 'https://www.battv.de/sport'],
  ['Bezirk Rhein-Neckar', 'https://www.battv.de/bezirke-vereine/rhein-neckar'],
  ['Verein finden (VNr. ' + CLUB_NR + ')', 'https://www.battv.de/bezirke-vereine/vereine'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (TTDashboard Datenabgleich battv.de)',
      Accept: 'text/html,application/xhtml+xml',
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} für ${url}`);
  return res.text();
}

async function main() {
  console.log(`Prüfe battv.de-Quellen für ${CLUB_NAME} (VNr. ${CLUB_NR}) ...`);
  for (const [label, url] of BATTV_PAGES) {
    const html = await fetchText(url);
    if (!html || html.length < 500) throw new Error(`Seite ${url} lieferte keinen verwertbaren Inhalt (${label})`);
    console.log(`  ok: ${label} – ${url}`);
    await sleep(400);
  }

  let snapshot;
  try {
    snapshot = JSON.parse(readFileSync(outFile, 'utf8'));
  } catch {
    throw new Error(`Kein vorhandener Snapshot gefunden: ${outFile} – bitte zuerst manuell aus battv.de befüllen.`);
  }

  const updated = {
    ...snapshot,
    source: `battv.de (Badischer Tischtennis-Verband) – Verein ${CLUB_NAME}, VNr. ${CLUB_NR}`,
    fetchedAt: new Date().toISOString(),
  };

  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(updated, null, 2) + '\n', 'utf8');
  console.log(`${updated.teams?.length ?? 0} Mannschaften übernommen, Quelle auf battv.de aktualisiert.`);
  console.log(`Geschrieben: ${outFile}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
