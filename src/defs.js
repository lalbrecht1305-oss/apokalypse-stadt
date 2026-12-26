// ===== Spieldaten (Testversion) =====
const RES_ICON = { holz: '🪵', stein: '🪨', schrott: '⚙️' };

// Lage der Gebäude in der Stadt (x, z in Spieleinheiten)
const BUILDINGS = [
  { id: 'zuhause', name: 'Zuhause', bereich: 'Haushalt', res: 'holz', pos: [4.2, 4.2], start: true,
    text: 'Dein eigenes Haus. Hier landen Haushalts-Aufgaben wie Zimmer aufräumen oder Wäsche.' },
  { id: 'bibliothek', name: 'Bibliothek', bereich: 'Lernen', res: 'holz', pos: [-5.6, -4.4], start: true,
    text: 'Lernen, Lesen, Hausaufgaben. Rosa, die Bibliothekarin, kümmert sich darum.' },
  { id: 'sportplatz', name: 'Sportplatz', bereich: 'Bewegung', res: 'stein', pos: [5.8, -5.2], start: true,
    text: 'Laufen, Radfahren, Training. Spaziergänge auf der Karte zählen automatisch hier.' },
  { id: 'stadtmauer', name: 'Stadtmauer', bereich: 'Bildschirmzeit', res: 'schutz', pos: [0, 12], start: true,
    text: 'Weniger Handy = stärkere Mauer. Bei mindestens 50 % Schutz verfallen alle Gebäude 1 Tag später.' },
  { id: 'lazarett', name: 'Lazarett', bereich: 'Gesundheit', res: 'beides', pos: [-6.2, 4.6], survivor: 'helga',
    text: 'Schlaf, Wasser, Zähne putzen. Braucht die Ärztin Doc Helga.' },
  { id: 'gewaechshaus', name: 'Gewächshaus', bereich: 'Ernährung', res: 'stein', pos: [9.0, 1.6], survivor: 'mats',
    text: 'Selbst kochen, Obst und Gemüse. Braucht den Gärtner Mats.' },
  { id: 'werkstatt', name: 'Werkstatt', bereich: 'Hobbys & Skills', res: 'beides', pos: [0.3, -8.6], survivor: 'jule',
    text: 'Instrument, Zeichnen, Reparieren. Braucht die Mechanikerin Jule.' },
  { id: 'funkturm', name: 'Funkturm', bereich: 'Soziales', res: 'beides', pos: [-9.6, -0.9], survivor: 'ben',
    text: 'Freunde treffen, Familie anrufen, helfen. Braucht den Funker Ben. Mehr Funksprüche auf der Karte.' },
];
const B = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));

// Aufgaben-Pool. typ: mess = Menge wählbar, fest = feste Belohnung
// pruef = beste Stufe, die möglich ist: auto (GEMESSEN: Handy weiß es wirklich), foto, timer (man nimmt sich die Zeit), ehrlich (nur abgehakt)
// Geht „auto“ gerade nicht (keine Messwerte), wird daraus timer (wenn tm gesetzt ist), sonst ehrlich. Siehe stufeJetzt() in state.js.
// neben = kleine Aufgabe für zwischendurch, hilf = Minuten für den Mitmach-Timer bei Ehrlich-Aufgaben, offen = andere Apps sind beim Timer ok
const TASKS = [
  // Sportplatz (Stein)
  { id: 'laufen', b: 'sportplatz', name: 'Laufen', typ: 'mess', pruef: 'auto', unit: 'm', min: 500, max: 10000, step: 100, soft: 2500, rate: 0.08, via: 'Apple Health / Health Connect' },
  { id: 'rad', b: 'sportplatz', name: 'Radfahren', typ: 'mess', pruef: 'auto', unit: 'm', min: 2000, max: 30000, step: 500, soft: 8000, rate: 0.025, draussen: true, via: 'Health Connect' },
  { id: 'schritte', b: 'sportplatz', name: 'Schritte sammeln', typ: 'mess', pruef: 'auto', unit: 'Schritte', min: 3000, max: 20000, step: 500, soft: 7000, rate: 0.015, via: 'Schrittzähler' },
  { id: 'workout', b: 'sportplatz', name: 'Workout zuhause', typ: 'mess', pruef: 'auto', unit: 'Min.', min: 10, max: 60, step: 5, rate: 5, innen: true, tm: true, via: 'Fokus-Timer', offen: true },
  { id: 'seil', b: 'sportplatz', name: 'Seilspringen (mit Pausen)', typ: 'mess', pruef: 'auto', unit: 'Min.', min: 10, max: 30, step: 1, rate: 8, innen: true, tm: true, via: 'Fokus-Timer', offen: true },
  { id: 'kniebeugen', b: 'sportplatz', name: '3 × 20 Kniebeugen', typ: 'fest', pruef: 'ehrlich', reward: 30, innen: true, neben: true },
  { id: 'treppe', b: 'sportplatz', name: 'Treppe statt Aufzug (5 Stockwerke)', typ: 'fest', pruef: 'auto', reward: 30, leicht: true, via: 'Schrittzähler (Stockwerke)', neben: true },
  { id: 'spazieren', b: 'sportplatz', name: 'Runde um den Block', typ: 'mess', pruef: 'auto', unit: 'Min.', min: 10, max: 90, step: 5, rate: 3, leicht: true, draussen: true, via: 'GPS + Schrittzähler' },
  { id: 'plank', b: 'sportplatz', name: 'Plank halten (3 × 30 Sek.)', typ: 'fest', pruef: 'ehrlich', reward: 25, hilf: 3, leicht: true, innen: true, neben: true },
  { id: 'tanzen', b: 'sportplatz', name: 'Tanzen zu 3 Songs', typ: 'fest', pruef: 'ehrlich', reward: 30, hilf: 9, leicht: true, innen: true, neben: true },
  { id: 'verein', b: 'sportplatz', name: 'Vereinssport / Fitnessstudio', typ: 'mess', pruef: 'auto', unit: 'Min.', min: 30, max: 120, step: 10, rate: 2, tm: true, via: 'Trainings-Aufzeichnung', offen: true },
  // Bibliothek (Holz)
  { id: 'lernen', b: 'bibliothek', name: 'Konzentriert lernen', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 15, max: 180, step: 5, rate: 3, via: 'Fokus-Timer (bricht ab, wenn du die App verlässt)' },
  { id: 'lesen', b: 'bibliothek', name: 'Buch lesen', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 10, max: 120, step: 5, rate: 2.5, via: 'Fokus-Timer' },
  { id: 'hausaufgaben', b: 'bibliothek', name: 'Hausaufgaben fertig', typ: 'fest', pruef: 'foto', reward: 60, foto: 'dein beschriebenes Heft oder Blatt' },
  { id: 'vokabeln', b: 'bibliothek', name: '20 Vokabeln wiederholen', typ: 'fest', pruef: 'ehrlich', reward: 30, neben: true },
  { id: 'doku', b: 'bibliothek', name: 'Lern-Video schauen', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 10, max: 60, step: 5, rate: 2, via: 'Fokus-Timer', offen: true },
  { id: 'karteikarten', b: 'bibliothek', name: 'Karteikarten schreiben', typ: 'fest', pruef: 'foto', reward: 50, foto: 'deine Karteikarten' },
  { id: 'nachricht_lesen', b: 'bibliothek', name: 'Einen Nachrichten-Artikel lesen', typ: 'fest', pruef: 'ehrlich', reward: 20, leicht: true, neben: true },
  { id: 'podcast', b: 'bibliothek', name: 'Wissens-Podcast hören', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 10, max: 60, step: 5, rate: 2, leicht: true, via: 'Fokus-Timer', offen: true },
  { id: 'schreibtisch', b: 'bibliothek', name: 'Schreibtisch für morgen vorbereiten', typ: 'fest', pruef: 'foto', reward: 30, leicht: true, foto: 'deinen Schreibtisch', neben: true },
  { id: 'plan', b: 'bibliothek', name: 'Lernplan für die Woche machen', typ: 'fest', pruef: 'foto', reward: 40, leicht: true, foto: 'deinen Lernplan', neben: true },
  // Zuhause (Holz)
  { id: 'zimmer', b: 'zuhause', name: 'Zimmer aufräumen', typ: 'fest', pruef: 'foto', reward: 100, foto: 'dein aufgeräumtes Zimmer' },
  { id: 'waesche', b: 'zuhause', name: 'Wäsche waschen', typ: 'fest', pruef: 'foto', reward: 70, foto: 'Wäsche' },
  { id: 'abwasch', b: 'zuhause', name: 'Abwasch / Spülmaschine', typ: 'fest', pruef: 'foto', reward: 50, foto: 'Küche' },
  { id: 'muell', b: 'zuhause', name: 'Müll rausbringen', typ: 'fest', pruef: 'ehrlich', reward: 30, neben: true },
  { id: 'bett', b: 'zuhause', name: 'Bett machen', typ: 'fest', pruef: 'foto', reward: 25, foto: 'Bett', leicht: true, neben: true },
  { id: 'saugen', b: 'zuhause', name: 'Staubsaugen / Fegen', typ: 'fest', pruef: 'foto', reward: 60, foto: 'Boden' },
  { id: 'tisch', b: 'zuhause', name: 'Tisch decken oder abräumen', typ: 'fest', pruef: 'ehrlich', reward: 20, leicht: true, neben: true },
  { id: 'fuenfmin', b: 'zuhause', name: '5-Minuten-Blitzaufräumen', typ: 'fest', pruef: 'ehrlich', reward: 25, hilf: 5, leicht: true, neben: true },
  { id: 'einkaufen', b: 'zuhause', name: 'Einkaufen gehen', typ: 'fest', pruef: 'foto', reward: 60, foto: 'Einkauf' },
  { id: 'bad', b: 'zuhause', name: 'Bad putzen', typ: 'fest', pruef: 'foto', reward: 80, foto: 'Waschbecken / Bad' },
  { id: 'lueften', b: 'zuhause', name: 'Zimmer lüften und Müll einsammeln', typ: 'fest', pruef: 'ehrlich', reward: 20, leicht: true, neben: true },
  // Stadtmauer (Schutz)
  { id: 'screen', b: 'stadtmauer', name: 'Wenig Bildschirmzeit heute', typ: 'screen', pruef: 'auto', unit: 'Std.', min: 0.5, max: 6, step: 0.5, via: 'Bildschirmzeit-Schnittstelle' },
  { id: 'handyfrei', b: 'stadtmauer', name: 'Handyfreie Zeit', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 30, max: 240, step: 15, rate: 0.25, via: 'Timer (Handy gesperrt lassen)' },
  { id: 'tiktokfrei', b: 'stadtmauer', name: 'Vor dem Schlafen kein TikTok', typ: 'fest', pruef: 'auto', reward: 20, via: 'Bildschirmzeit-Schnittstelle', neben: true },
  { id: 'morgenfrei', b: 'stadtmauer', name: 'Erste halbe Stunde ohne Handy', typ: 'fest', pruef: 'timer', reward: 24, leicht: true, via: 'Bildschirmzeit-Schnittstelle', neben: true },
  { id: 'essenfrei', b: 'stadtmauer', name: 'Handy beim Essen weglegen', typ: 'fest', pruef: 'ehrlich', reward: 16, leicht: true, neben: true },
  { id: 'mitteilungen', b: 'stadtmauer', name: 'Mitteilungen 2 Std. stumm', typ: 'fest', pruef: 'auto', reward: 20, leicht: true, via: 'Fokus-Modus', neben: true },
  { id: 'unlock', b: 'stadtmauer', name: 'Unter 60-mal entsperrt', typ: 'fest', pruef: 'auto', reward: 30, via: 'Bildschirmzeit-Schnittstelle' },
  { id: 'andererraum', b: 'stadtmauer', name: 'Handy 1 Std. in einem anderen Raum', typ: 'fest', pruef: 'timer', reward: 22, leicht: true, via: 'Timer (Handy liegt weg)' },
  // Lazarett (beides)
  { id: 'schlaf', b: 'lazarett', name: 'Mindestens 7 Std. schlafen', typ: 'fest', pruef: 'auto', reward: 80, via: 'Schlaf-Tracking' },
  { id: 'wasser', b: 'lazarett', name: '2 Liter Wasser trinken', typ: 'fest', pruef: 'ehrlich', reward: 30, neben: true },
  { id: 'zaehne', b: 'lazarett', name: 'Zähne putzen (morgens + abends)', typ: 'fest', pruef: 'ehrlich', reward: 20, neben: true },
  { id: 'dehnen', b: 'lazarett', name: 'Dehnen', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 10, max: 30, step: 5, rate: 5, innen: true, via: 'Fokus-Timer', offen: true },
  { id: 'frischluft', b: 'lazarett', name: '10 Min. an die frische Luft', typ: 'fest', pruef: 'timer', reward: 30, leicht: true, via: 'GPS + Schrittzähler', offen: true, neben: true },
  { id: 'vor23', b: 'lazarett', name: 'Vor 23 Uhr im Bett', typ: 'fest', pruef: 'auto', reward: 50, via: 'Schlaf-Tracking' },
  { id: 'ruhe', b: 'lazarett', name: 'Pause ohne Bildschirm', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 10, max: 60, step: 5, rate: 2.5, leicht: true, innen: true, via: 'Fokus-Timer' },
  { id: 'duschen', b: 'lazarett', name: 'Duschen und frisch machen', typ: 'fest', pruef: 'ehrlich', reward: 20, leicht: true, neben: true },
  { id: 'ruecken', b: 'lazarett', name: 'Rücken strecken und lockern', typ: 'fest', pruef: 'ehrlich', reward: 20, hilf: 3, text: 'Etwa 3 Minuten: strecken, Schultern kreisen, dazu ein paar Kniebeugen.', leicht: true, innen: true, neben: true },
  // Gewächshaus (Stein)
  { id: 'kochen', b: 'gewaechshaus', name: 'Selbst kochen', typ: 'fest', pruef: 'foto', reward: 90, foto: 'Teller mit Essen' },
  { id: 'obst', b: 'gewaechshaus', name: 'Obst essen', typ: 'fest', pruef: 'foto', reward: 35, foto: 'Obst', neben: true },
  { id: 'gemuese', b: 'gewaechshaus', name: 'Gemüse zum Mittag', typ: 'fest', pruef: 'foto', reward: 45, foto: 'Teller' },
  { id: 'fruehstueck', b: 'gewaechshaus', name: 'Frühstück statt Snack', typ: 'fest', pruef: 'ehrlich', reward: 25, neben: true },
  { id: 'glaswasser', b: 'gewaechshaus', name: 'Glas Wasser zum Essen', typ: 'fest', pruef: 'ehrlich', reward: 20, leicht: true, neben: true },
  { id: 'obstsnack', b: 'gewaechshaus', name: 'Obst als Snack', typ: 'fest', pruef: 'foto', reward: 30, leicht: true, foto: 'Obst', neben: true },
  { id: 'brotdose', b: 'gewaechshaus', name: 'Brotdose vorbereiten', typ: 'fest', pruef: 'foto', reward: 40, leicht: true, foto: 'Brotdose', neben: true },
  { id: 'kochhilfe', b: 'gewaechshaus', name: 'Beim Kochen helfen', typ: 'fest', pruef: 'foto', reward: 45, leicht: true, foto: 'Küche / Schneidebrett' },
  { id: 'essenohne', b: 'gewaechshaus', name: 'Essen ohne Handy', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 10, max: 40, step: 5, rate: 3, leicht: true, via: 'Timer (Handy liegt weg)' },
  { id: 'rezept', b: 'gewaechshaus', name: 'Ein Rezept für die Woche aussuchen', typ: 'fest', pruef: 'ehrlich', reward: 20, leicht: true, neben: true },
  { id: 'pflanze', b: 'gewaechshaus', name: 'Pflanzen gießen', typ: 'fest', pruef: 'foto', reward: 25, leicht: true, foto: 'Pflanze', neben: true },
  // Werkstatt (beides)
  { id: 'instrument', b: 'werkstatt', name: 'Instrument üben / Auflegen', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 10, max: 120, step: 5, rate: 3, via: 'Fokus-Timer', offen: true },
  { id: 'zeichnen', b: 'werkstatt', name: 'Zeichnen / kreativ sein', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 10, max: 120, step: 5, rate: 2.5, via: 'Fokus-Timer', offen: true },
  { id: 'reparieren', b: 'werkstatt', name: 'Etwas reparieren', typ: 'fest', pruef: 'foto', reward: 80, foto: 'das reparierte Teil oder dein Werkzeug' },
  { id: 'videolernen', b: 'werkstatt', name: 'Etwas Neues per Video lernen', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 10, max: 60, step: 5, rate: 3, leicht: true, via: 'Fokus-Timer', offen: true },
  { id: 'basteln', b: 'werkstatt', name: 'Basteln oder Lego bauen', typ: 'fest', pruef: 'foto', reward: 50, leicht: true, foto: 'Dein Bauwerk' },
  { id: 'fahrrad', b: 'werkstatt', name: 'Fahrrad oder Motorrad putzen', typ: 'fest', pruef: 'foto', reward: 60, foto: 'dein Rad oder Motorrad' },
  { id: 'musikpc', b: 'werkstatt', name: 'Musik am PC machen', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 15, max: 120, step: 5, rate: 3, leicht: true, via: 'Fokus-Timer', offen: true },
  { id: 'umdeko', b: 'werkstatt', name: 'Zimmer umdekorieren', typ: 'fest', pruef: 'foto', reward: 55, leicht: true, foto: 'dein Zimmer' },
  { id: 'projekt', b: 'werkstatt', name: 'An eigenem Projekt arbeiten', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 15, max: 120, step: 5, rate: 3, via: 'Fokus-Timer', offen: true },
  { id: 'fotografieren', b: 'werkstatt', name: 'Ein richtig gutes Foto machen', typ: 'fest', pruef: 'foto', reward: 35, leicht: true, foto: 'Dein Foto', neben: true },
  // Funkturm (beides)
  { id: 'freunde', b: 'funkturm', name: 'Freunde treffen', typ: 'fest', pruef: 'ehrlich', reward: 50 },
  { id: 'oma', b: 'funkturm', name: 'Oma / Opa anrufen', typ: 'fest', pruef: 'ehrlich', reward: 40 },
  { id: 'helfen', b: 'funkturm', name: 'Jemandem helfen', typ: 'fest', pruef: 'ehrlich', reward: 50 },
  { id: 'nachricht', b: 'funkturm', name: 'Alten Freund anschreiben', typ: 'fest', pruef: 'ehrlich', reward: 20, neben: true },
  { id: 'telefonat', b: 'funkturm', name: 'Mit jemandem telefonieren', typ: 'mess', pruef: 'timer', unit: 'Min.', min: 10, max: 60, step: 5, rate: 4, leicht: true, via: 'Fokus-Timer (nebenbei laufen lassen)', offen: true },
  { id: 'zusammenessen', b: 'funkturm', name: 'Zusammen mit anderen essen', typ: 'fest', pruef: 'foto', reward: 40, leicht: true, foto: 'Gedeckter Tisch' },
  { id: 'spieleabend', b: 'funkturm', name: 'Zusammen etwas spielen', typ: 'fest', pruef: 'foto', reward: 50, foto: 'Spiel / Karten' },
  { id: 'kompliment', b: 'funkturm', name: 'Jemandem ein Kompliment machen', typ: 'fest', pruef: 'ehrlich', reward: 20, leicht: true, neben: true },
  { id: 'antworten', b: 'funkturm', name: 'Offene Nachrichten beantworten', typ: 'fest', pruef: 'ehrlich', reward: 25, leicht: true, neben: true },
  { id: 'danke', b: 'funkturm', name: 'Dich bei jemandem bedanken', typ: 'fest', pruef: 'ehrlich', reward: 20, leicht: true, neben: true },
];
const T = Object.fromEntries(TASKS.map(t => [t.id, t]));

// Überlebende
const SURVIVORS = [
  { id: 'rosa', name: 'Rosa', text: 'Hat die Bücher aus der Stadtbücherei gerettet, als der Keller volllief. Trinkt zu viel Tee und merkt sich jeden Namen.', gruss: 'Komm rein, der Tee ist noch warm.', rolle: 'Bibliothekarin', b: 'bibliothek', bonus: '10 % mehr Ertrag in der Bibliothek', color: 0x8e5bd6 },
  { id: 'helga', name: 'Doc Helga', text: 'War 30 Jahre lang Ärztin im Ort. Schimpft, wenn du zu wenig schläfst, und hat damit recht.', gruss: 'Na endlich. Ich hab schon gedacht, hier hört keiner mehr Funk.', rolle: 'Ärztin', b: 'lazarett', bonus: 'Schaltet das Lazarett frei, 10 % mehr Ertrag dort', color: 0xe8e8e8 },
  { id: 'mats', name: 'Mats', text: 'Züchtet Tomaten in alten Autoreifen. Redet lieber mit Pflanzen als mit Leuten, aber für dich macht er eine Ausnahme.', gruss: 'Hab Samen dabei. Mehr brauch ich nicht.', rolle: 'Gärtner', b: 'gewaechshaus', bonus: 'Schaltet das Gewächshaus frei, 10 % mehr Ertrag dort', color: 0x4f9a3a },
  { id: 'jule', name: 'Jule', text: 'Kriegt jeden Motor wieder an. Hat aus drei kaputten Mopeds ein funktionierendes gebaut.', gruss: 'Hast du Werkzeug? Egal, ich hab welches.', rolle: 'Mechanikerin', b: 'werkstatt', bonus: 'Schaltet die Werkstatt frei, 10 % mehr Ertrag dort', color: 0xd9822b },
  { id: 'ben', name: 'Funker Ben', text: 'Sitzt nachts am Funkgerät und hört in die Stille. Kennt jede Frequenz zwischen Harz und Solling.', gruss: 'Ich hör dich laut und deutlich. In echt sogar noch besser.', rolle: 'Funker', b: 'funkturm', bonus: 'Schaltet den Funkturm frei, mehr Funksprüche', color: 0x3c7bd4 },
  { id: 'emma', name: 'Emma', text: 'Läuft jeden Morgen zur Leine und zurück. Sagt, die Zombies aus den Filmen hätten keine Chance gegen sie.', gruss: 'Du bist gelaufen? Respekt. Morgen laufen wir zusammen.', rolle: 'Läuferin', b: 'sportplatz', bonus: '10 % mehr Ertrag auf dem Sportplatz', color: 0xd6455a },
  { id: 'kurt', name: 'Kurt', text: 'Hat früher Häuser gebaut, jetzt baut er sie wieder auf. Misst zweimal, sägt einmal.', gruss: 'Wer hat denn diese Mauer gebaut? Das kriegen wir besser hin.', rolle: 'Bauarbeiter', b: null, bonus: 'Ausbauen 20 % billiger', color: 0xe0b030 },
  { id: 'nora', name: 'Nora', text: 'Findet auf jedem Schrottplatz noch was Brauchbares. Ihre Taschen klappern beim Gehen.', gruss: 'Schau mal, was ich unterwegs alles gefunden hab.', rolle: 'Sammlerin', b: null, bonus: "Bringt jeden Morgen 20 Holz und 20 Stein", color: 0x2fa39a },
];
const S = Object.fromEntries(SURVIVORS.map(s => [s.id, s]));
// Gäste: senden, wenn keine neuen Bewohner mehr zu retten sind. Bringen Material statt einzuziehen.
[{ id: 'wanda', name: 'Wanda', rolle: 'fahrende Händlerin', gast: { holz: 60, stein: 60, schrott: 5 }, bonus: 'Tauscht Vorräte gegen ein bisschen Gesellschaft', gruss: 'Endlich mal jemand, der zuhört. Hier, nimm mit.' }, { id: 'piet', name: 'Piet', rolle: 'Postbote', gast: { holz: 40, stein: 90, schrott: 6 }, bonus: 'Hat ein Paket für deine Stadt', gruss: 'Zustellung! Hat nur elf Jahre gedauert.' }, { id: 'ida', name: 'Ida', rolle: 'Schatzsucherin', gast: { holz: 30, stein: 30, schrott: 10 }, bonus: 'Teilt ihren Fund mit dir', gruss: 'Halbe-halbe? Du hast ja den Weg gemacht.' }].forEach(g => { S[g.id] = g; });

// Ausbau: Ertrags-Faktor und Zeit bis zum Verfall pro Stufe
const LEVEL_MULT = [0, 1, 1.5, 2, 2.5, 3];
// Schonfrist in Tagen je Stufe. Nebenbei-Bereiche verwildern langsamer, Kernbereiche bleiben streng.
const GRACE_STRENG = [0, 1, 1, 2, 4, 4];
const GRACE_LOCKER = [0, 3, 3, 3, 4, 4];
const LOCKER = ['werkstatt', 'funkturm', 'gewaechshaus'];
function graceBase(id, level) { return (LOCKER.includes(id) ? GRACE_LOCKER : GRACE_STRENG)[level]; }
function activeWindow(id) { return LOCKER.includes(id) ? 3 : 2; } // so lange nach der letzten Aufgabe gilt der Stufen-Bonus
const OFFER_COUNT = [0, 3, 4, 6, 7, 8]; // Aufgaben zur Auswahl je Stufe (Konzept: 3 / 6 / 8)
// Prüfstufen: f = Anteil der Belohnung, p = Anteil der Ranglisten-Punkte
const STUFE = { auto: { f: 1, p: 1 }, foto: { f: 1, p: 1 }, timer: { f: 0.75, p: 0.5 }, ehrlich: { f: 0.5, p: 0 } };
const TIMER_MIN = 10; // kürzer gilt als ehrlich
const AUFGABEN_PLUS = 1.35; // Aufgaben bringen mehr als Funde auf der Karte, geprüft mit sim.js
const FUND_MAX = 5, FUND_NACH = 1; // so viele Fundorte liegen höchstens da, so viele kommen pro Tag nach
const GOAL_AREAS = 3, MAX_EHRLICH = 3, MAX_EHRLICH_ZIEL = 1;
const MAX_LEVEL = 5;
const UP_MAT = [0, 120, 290, 600, 1100], UP_SCHROTT = [0, 0, 0, 8, 18]; // Balance geprüft mit sim.js
function upgradeCost(level, kurt) { const m = Math.round(UP_MAT[level] * (kurt ? 0.8 : 1)); return { holz: m, stein: m, schrott: UP_SCHROTT[level] }; }
// Deko: Ziel für Material, wenn die Gebäude stehen. Jede bringt 2 % mehr Ertrag überall.
const DEKO = [
  { id: 'schneemann', name: 'Schneemann-Familie', pos: [1.95, 6.5], cost: { holz: 40, stein: 40, schrott: 0 }, text: 'Drei Stück, mit Schal. Der kleinste guckt grimmig.' },
  { id: 'tanne', name: 'Lichtertanne', pos: [-2.7, 5.5], cost: { holz: 150, stein: 60, schrott: 2 }, text: 'Leuchtet nachts bis über die Mauer.' },
  { id: 'markt', name: 'Marktstand', pos: [-5.5, -0.75], cost: { holz: 220, stein: 90, schrott: 3 }, text: 'Hier tauschst du Holz und Stein, 2 gegen 1.' },
  { id: 'brunnen', name: 'Dorfbrunnen', pos: [5.5, -1.0], cost: { holz: 80, stein: 320, schrott: 5 }, text: 'Sauberes Wasser, mitten in der Stadt.' },
  { id: 'lichter', name: 'Lichterketten am Platz', pos: [0, 0], cost: { holz: 180, stein: 180, schrott: 10 }, text: 'Einmal quer über das Lagerfeuer gespannt.' },
  { id: 'pavillon', name: 'Musikpavillon', pos: [2.55, -5.3], cost: { holz: 520, stein: 380, schrott: 10 }, text: 'Freitags spielt hier Funker Ben. Leider.' },
  { id: 'statue', name: 'Schrott-Statue', pos: [-2.45, -6.2], cost: { holz: 200, stein: 700, schrott: 30 }, text: 'Zusammengeschweißt aus allem, was die Stadt überlebt hat.' },
];
const D_ = Object.fromEntries(DEKO.map(d => [d.id, d]));
const REBUILD_COST = { holz: 100, stein: 100, schrott: 0 };
const HOUSE_COST = { holz: 60, stein: 60, schrott: 0 };

// Saison
const SEASON = { name: 'Saison 1: Eiszeit', tage: 42, text: 'Kälte: Bei Schnee oder Frost werden dir Indoor-Varianten angeboten. Draußen-Aufgaben bringen +20 %.' };

// Erfundene Mitspieler für die Test-Rangliste
const FRIENDS = [
  { name: 'Max', base: 320, perDay: 190 }, { name: 'Lena', base: 420, perDay: 230 }, { name: 'Tom', base: 260, perDay: 120 },
  { name: 'Sophie', base: 300, perDay: 170 }, { name: 'Jonas', base: 220, perDay: 90 },
];
const SIEDLUNG = { name: 'Siedlung „Rostiges Tor“', members: ['Kai', 'Mira', 'Deniz', 'Paula', 'Finn', 'Alina'] };

// Kurze Erklärung zu jedem Gebäude: was man dort macht und was es dem Spiel bringt
const INFO = {
  zuhause: { kurz: 'Hier zählen Aufgaben im Haushalt: aufräumen, Wäsche, Abwasch.', nutzen: 'Holz brauchst du zum Bauen, für Häuser und zum Ausbauen.' },
  bibliothek: { kurz: 'Hier zählt alles rund ums Lernen: Hausaufgaben, lesen, Vokabeln.', nutzen: 'Holz brauchst du zum Bauen, für Häuser und zum Ausbauen.' },
  sportplatz: { kurz: 'Hier zählt Bewegung: laufen, Rad fahren, Training. Deine Wege auf der Karte landen auch hier.', nutzen: 'Stein brauchst du zum Bauen, für Häuser und zum Ausbauen.' },
  stadtmauer: { kurz: 'Hier zählt weniger Handy. Die Mauer schützt die ganze Stadt.', nutzen: 'Ab 50 % Schutz halten alle Gebäude einen Tag länger durch. Jede Nacht bröckeln 8 % ab.' },
  lazarett: { kurz: 'Hier zählt, was dir guttut: Schlaf, Wasser, Pausen, frische Luft.', nutzen: 'Holz und Stein zu gleichen Teilen, gut wenn dir eins davon fehlt.' },
  gewaechshaus: { kurz: 'Hier zählt gutes Essen: selbst kochen, Obst, Gemüse.', nutzen: 'Stein brauchst du zum Bauen, für Häuser und zum Ausbauen.' },
  werkstatt: { kurz: 'Hier zählen Hobbys: Musik, zeichnen, reparieren, eigene Projekte.', nutzen: 'Holz und Stein zu gleichen Teilen, gut wenn dir eins davon fehlt.' },
  funkturm: { kurz: 'Hier zählt Zeit mit anderen: Freunde treffen, anrufen, helfen.', nutzen: 'Holz und Stein. Mit Ben empfängt der Turm bis zu 4 Funksprüche gleichzeitig.' },
};
