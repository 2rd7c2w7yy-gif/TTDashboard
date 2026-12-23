// Kuratierte Zusatzdaten zum Verein DJK Käfertal/Vogelstang (Tischtennis),
// die battv.de nicht maschinenlesbar bzw. nur als Text liefert:
// Spiellokale, Mannschaftskontakte und öffentliche Quellen.
// Tabellen, Spielpläne und Ergebnisse kommen aus src/data/leagues.json (npm run fetch:data).

export const CLUB = {
  name: 'DJK Käfertal/Vogelstang',
  fullName: 'DJK Käfertal-Vogelstang 1921 e.V. – Abteilung Tischtennis',
  city: 'Mannheim',
  verband: 'Badischer Tischtennis-Verband (BaTTV), Bezirk Rhein-Neckar',
  vereinsNr: '502',
  website: 'https://www.tischtennis-mannheim.de/',
};

// Offizielle Spiellokale des Vereins (battv.de Vereinsseite, VNr. 502)
export const VENUES = [
  {
    name: 'DJK Sporthalle Vogelstang',
    address: 'Sachsenstr. 101, 68309 Mannheim',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=DJK+Sporthalle+Vogelstang+Sachsenstr.+101+68309+Mannheim',
  },
  {
    name: 'DJK Sport- und Gemeindezentrum Käfertal',
    address: 'Wormser Str. 12-16, 68309 Mannheim',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=DJK+Sport-+und+Gemeindezentrum+K%C3%A4fertal+Wormser+Str.+12-16+68309+Mannheim',
  },
  {
    name: 'Sporthalle Franklin-Schule',
    address: 'Thomas-Jefferson-Str. 2, 68309 Mannheim',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Sporthalle+Franklin-Schule+Thomas-Jefferson-Str.+2+68309+Mannheim',
  },
];

// Mannschaftskontakte laut battv.de "Mannschaften und Ligeneinteilung" 2026/27
export const TEAM_CONTACTS = [
  { key: 'd1', contact: 'Kerstin Sommer' },
  { key: 'h1', contact: 'Robert Hackmann' },
  { key: 'h2', contact: 'Dominik Schwarz' },
  { key: 'd2', contact: 'Bärbel Staiger' },
  { key: 'h3', contact: 'Siegbert Schiller' },
  { key: 'h4', contact: 'Reiner Mackert' },
  { key: 'h5', contact: 'Roland Bilke' },
  { key: 'h6', contact: 'Rene Wandelt' },
  { key: 'j15', contact: 'Dominik Schwarz' },
  { key: 'j15b', contact: 'Dominik Schwarz' },
  { key: 'j15c', contact: 'Dominik Schwarz' },
];

// Trainingszeiten laut Vereinswebsite (tischtennis-mannheim.de/training-mitgliedschaft/)
export const TRAINING_SCHEDULE = [
  {
    day: 'Montag',
    time: '16:30 – 17:45 Uhr (Kinder/Jugend, Anfänger) · 17:45 – 19:00 Uhr (Fortgeschrittene) · 19:00 – 21:00 Uhr (Jugend)',
    venue: 'Sporthalle Franklin-Schule',
    address: 'Thomas-Jefferson-Str. 2, 68309 Mannheim',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Sporthalle+Franklin-Schule+Thomas-Jefferson-Str.+2+68309+Mannheim',
  },
  {
    day: 'Dienstag',
    time: '19:00 – 22:00 Uhr (Jugend) · 19:45 – 22:00 Uhr (Damen/Herren)',
    venue: 'DJK Sporthalle Vogelstang',
    address: 'Sachsenstr. 101, 68309 Mannheim',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=DJK+Sporthalle+Vogelstang+Sachsenstr.+101+68309+Mannheim',
  },
  {
    day: 'Donnerstag',
    time: '19:15 – 22:00 Uhr (Damen/Herren)',
    venue: 'DJK Sporthalle Vogelstang',
    address: 'Sachsenstr. 101, 68309 Mannheim',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=DJK+Sporthalle+Vogelstang+Sachsenstr.+101+68309+Mannheim',
  },
];

export const PUBLIC_SOURCES = [
  {
    title: 'Tischtennis Käfertal/Vogelstang – Vereinswebsite',
    subtitle: 'Teams, Trainingszeiten, News und Spielstätten in Mannheim',
    url: 'https://www.tischtennis-mannheim.de/',
    badge: 'Verein',
  },
  {
    title: 'battv.de – Sport: Mannschaftsspielbetrieb 2026/27',
    subtitle: 'Ligen, Spielpläne, Tabellen und Ergebnisse des Badischen Tischtennis-Verbands',
    url: 'https://www.battv.de/sport',
    badge: 'Verband / Tabelle',
  },
  {
    title: 'battv.de – Bezirk Rhein-Neckar',
    subtitle: 'Spielbetrieb, Ergebnisse und Ansprechpartner des Bezirks Rhein-Neckar',
    url: 'https://www.battv.de/bezirke-vereine/rhein-neckar',
    badge: 'Verband / Bezirk',
  },
  {
    title: 'battv.de – Verein finden: DJK Käfertal/Vogelstang (VNr. 502)',
    subtitle: 'Vereinsprofil mit Spiellokalen im Vereinsverzeichnis des BaTTV',
    url: 'https://www.battv.de/bezirke-vereine/vereine',
    badge: 'Verband / Verein',
  },
];
