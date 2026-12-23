# TTDashboard

Tischtennis-Dashboard (React + Vite + TypeScript + Tailwind CSS + recharts + lucide-react) für die
**Mannschaften der DJK Käfertal/Vogelstang** (Mannheim) im Badischen Tischtennis-Verband (BaTTV) –
Saison 2026/27. Analog zum HandballDashboard.

## Mannschaften

Oben in der App lässt sich zwischen allen gemeldeten Mannschaften wechseln:
**Erwachsene** Damen 1 (Verbandsoberliga), Herren 1 (Verbandsklasse Nord), Damen 2 (Verbandsklasse Nord),
Herren 2 (Bezirksliga Nord), Herren 3 (Kreisliga 2), Herren 4–6 (Kreisklasse A/B/C) ·
**Jugend** U15 I–III (Kreisliga/Kreisklassen). Alle elf Teams haben eine Verbandstabelle, sodass
Tabelle, Spielplan, Ergebnisse und alle Analysen verfügbar sind.

## Daten

- Die App liest ausschließlich den Snapshot `src/data/leagues.json` – kein API-Key, kein
  Netzwerkzugriff zur Laufzeit. `npm run fetch:data` aktualisiert den Snapshot
  (`scripts/fetch-teams.mjs`; Quelle: **battv.de** nuPortal-Daten, Verein VNr. 502).
  click-TT wird vom Verband abgeschaltet und wird nicht mehr abgefragt. battv.de stellt die
  Ligen, Tabellen und Spielpläne als maschinenlesbare JSON-Dateien bereit (nächtlicher
  nuLiga-Abgleich unter `battv.de/fileadmin/nuportal/data/ligen.json` bzw. `ligen/<id>.json`).
- Der Snapshot ist **vollständig**: pro Liga alle Tabellenzeilen (Platz, Punkte, Spiel-/Satzbilanz)
  sowie der komplette Spielplan der Saison inkl. Hallen – vergangene Ergebnisse und kommende Termine.
- `src/teamData.ts` rechnet daraus je Mannschaft Tabelle (inkl. Heim/Auswärts-Split, Form,
  Rangverlauf), Spiellog und Terminkarten.
- `src/data.ts` enthält die kuratierten Zusatzdaten (Spiellokale, Trainingszeiten,
  Mannschaftskontakte, Quellenlinks).

## Features

- Mannschafts-Auswahl für alle 11 DJK-Teams inkl. Snapshot-Zeitstempel
- Übersicht: KPIs (Platz, Punkte, Power-Index, Ø Spiele), Countdown zum nächsten Spiel,
  Head-to-Head-Bilanz gegen den nächsten Gegner inkl. Ergebnis-Prognose,
  Tabellen-/Verlaufs-Charts, Heim-/Auswärts-Bilanz, Liga-Vergleichsbalken
- Statistiken & Analyse: Tabellenplatz-Verlauf mit Vergleichsgegner, Relative Spielstärke
  (Power-Index mit 50/50- oder 60/40-Gewichtung), Spiel-für-Spiel-Verlauf,
  Wolken-Diagramm (jedes Spiel als Punkt: eigene vs. Gegner-Punkte, mit Remis-Linie)
- Spieler: Platzhalter-Hinweis, dass aktuell keine Spielerdaten auf Spielerebene
  öffentlich verfügbar sind (battv.de veröffentlicht diese nicht maschinenlesbar)
- Tabelle & Liga: Gesamt-/Heim-/Auswärts-Tabelle mit Formkurve
- Spielplan & Ergebnisse inkl. Hallen und Google-Maps-Routen
- Verein & Assistent: Statusbericht und Chat, vollständig lokal aus den Snapshot-Daten
  berechnet – ohne API-Key, ohne externe Dienste, offlinefähig
- Öffentliche Quellen (Vereins- und Verbandseiten) als Links zum Nachlesen

## Start

```bash
npm install
npm run dev         # http://localhost:5173
npm run build       # Produktion-Build nach dist/
npm run preview     # Build lokal ausliefern
npm run test:ui     # Selbsttest: Logik + UI (App.tsx in jsdom, fetch wird blockiert)
npm run fetch:data  # Snapshot gegen battv.de-Quellen aktualisieren (schreibt src/data/leagues.json)
```

Voraussetzung: Node.js 18+ (getestet mit Node 22).

## Tests

`npm run test:ui` bündelt `src/teamData.ts`, `src/assistant.ts` und `src/App.tsx` mit esbuild und
prüft beides ohne Browser und ohne Netzwerk (`fetch` wird im Test hart blockiert):

- **Logik:** alle 11 Mannschaftsprofile (Platz/Punkte/Ergebnisse), Statusberichte, Quellenliste
  sowie die Fragepfade des Assistenten (Tabelle, Ergebnisse, alle Mannschaften, Hallen, Fallback).
- **UI (jsdom):** alle fünf Tabs, Mannschaftswechsel (Herren 1 → Damen 2 → Herren 5), Spielplan-Filter,
  Status-Button, Assistenten-Chat und Dark Mode.

## Deployment

Bei jedem Push auf `main` baut `.github/workflows/deploy.yml` die App und veröffentlicht sie als
Pages-Artefakt (Source: **GitHub Actions**). Der Produktion-Build läuft unter dem Unterpfad
`/TTDashboard/` (siehe `base` in `vite.config.ts`); der Dev-Server bleibt unter `/`.
