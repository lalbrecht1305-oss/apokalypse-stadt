# Schnittstellen für später (Phase 5, vorbereitet am 23.12.2026)

Im Spiel ist alles nachgestellt. Die echte Umsetzung wird nur in `api.js` eingehängt, mit `Api.setze(name, umsetzung)`. Der Rest des Spiels bleibt gleich. **Hier ist noch nichts davon gebaut.**

## Verträge
| Name | Funktion | Bekommt | Gibt zurück |
|---|---|---|---|
| messung | `pruefen(aufgabe, menge)` | Aufgabe aus `defs.js` | `{ ok, menge, quelle }` oder `{ ok: false, grund }` |
| foto | `pruefen(aufgabe, menge)` | Aufgabe mit `foto` (was zu sehen sein soll) | `{ ok, sicherheit }` oder `{ ok: false, grund }` |
| freunde | `koppeln()`, `rangliste(punkte)`, `siedlung(punkte)` | eigene Punkte | Liste `[{ n, s, me }]`, sortiert |
| server | `melden(ereignis)` | geprüfte Aufgabe | `{ ok }` |

`Api` fängt ab: zu lange Antworten, Fehler, unsinnige oder zu kleine Messwerte. Achtung: `rangliste` und `siedlung` antworten in der Testversion sofort; mit echtem Server muss das Spiel sie vorher laden und zwischenspeichern.

## Was die Handys wirklich hergeben (geprüft 23.12.2026)
| Bereich | Android | iPhone | Sicherheit der Aussage |
|---|---|---|---|
| Schritte, Strecke, Training, Stockwerke, Schlaf | Health Connect hat dafür Datentypen mit je eigener Erlaubnis | Apple Health (HealthKit) | Android: in der offiziellen Doku nachgelesen. iPhone: allgemein bekannt, vor dem Bau nachlesen |
| Bildschirmzeit | `UsageStatsManager` (Nutzer muss es in den Einstellungen erlauben) | **Größte Hürde:** Entwickler berichten in Apples Forum, dass die Zahlen die geschützte Anzeige von Apple nicht verlassen | iPhone: Berichte von Entwicklern, keine Aussage von Apple gefunden. In der EU gelten evtl. andere Regeln, extra prüfen |
| Anrufe (Oma anrufen) | nicht geprüft | nicht geprüft | bleibt Ehrlich-Aufgabe |

**Folgen**
- Eine reine Web-App (PWA) kommt nicht an Health-Daten. Es braucht eine App-Hülle, z. B. Capacitor. Dafür gibt es fertige Health-Plugins, und der jetzige Code kann drin bleiben.
- Stadtmauer auf dem iPhone: Plan B ist der Fokus-Timer (Handy liegt weg, App bleibt offen), der läuft schon.

## Server (Vorschlag, klein anfangen)
- Tabellen: `spieler` (id, name, ort_grob), `freunde` (a, b), `siedlung` (saison, spieler), `ereignis` (spieler, tag, aufgabe, menge, pruefart), `stand` (spieler, tag, stadt als JSON für Besuche).
- **Punkte rechnet der Server** aus den Ereignissen, nie das Handy, sonst kann man schummeln.
- Tagesgrenzen (`max`, 1x pro Aufgabe und Tag) gelten auch auf dem Server.
- Datenschutz: nie den genauen Standort speichern oder Freunden zeigen, Fotos bleiben auf dem Handy, nur das Ergebnis geht raus. Bei Nutzern unter 16 an die Einwilligung der Eltern denken (DSGVO, vor dem Start rechtlich klären).

## Reihenfolge, die ich empfehle
1. App-Hülle mit Capacitor und echte Schritte (größter Aha-Effekt, kein Server nötig)
2. Server mit Konto, Freunden und Rangliste
3. Foto-Check auf dem Handy, erst mit 3 einfachen Motiven (Bett, Teller, Bücher)
4. Bildschirmzeit: zuerst Android

## Nachtrag 24.12.2026 (Version 3)
Im Alltag-Modus laufen Timer, Fotos und Wege nicht mehr über die nachgestellten Teile von `api.js`, sondern über `alltag.js` (Funktionen `aufgabe` und `Weg`) und `Focus` in `extras.js`. Schritte, Strecken, Schlaf und Bildschirmzeit trägt der Spieler von Hand ein und sie zählen im Test wie AUTO. Mit einer App-Hülle (Capacitor) an diesen Stellen `Api.messung.pruefen` einhängen. Echtes GPS ist eingebaut (`Weg.da`), geht aber nur in der installierten Web-App auf eigenem Webspace, nicht auf claude.ai.

## Nachtrag 25.12.2026 (Version 4): Was jetzt wirklich gebaut ist
| Bereich | Web-App | iPhone-App | Android-App |
|---|---|---|---|
| Live-Standort + Autofahr-Schutz | ja (Tempo und Bewegungssensor) | ja (Tempo und Schrittzähler) | ja (Tempo und Schrittzähler) |
| Schritte, Strecke, Stockwerke | eintragen | aus dem Schrittzähler des iPhones | Health Connect |
| Schlaf, Training | eintragen | nur mit Apple Health, das geht mit kostenlosem Apple-Konto über SideStore nicht | Health Connect |
| Bildschirmzeit, Entsperrungen | eintragen | eintragen (Apple gibt die Zahlen nicht heraus) | wird gelesen, nach Freigabe in den Einstellungen |
| Handysperre | nein | nein | `Sperre.java`: legt einen Hinweis über Ablenker (Videos, soziale Netzwerke, Spiele). Alles andere bleibt offen. Raus: Code, Notausgang (30 s), Timer, Neustart |
| Nachricht, wenn der Timer um ist | nein | ja | ja |
| Foto-Prüfung durch KI | nein | nein | nein |
| Freunde, Server, Konto | nein | nein | nein |

Einhängepunkte im Spiel: `geraet.js` (Funktion `wert(aufgabe)`), Technik in `app/bruecke.js`.

## Nachtrag 25.12.2026 abends (Version 5): Freunde und Server sind gebaut
- Server: `server/worker.js` (Cloudflare Worker + ein Durable Object mit SQLite, kostenloser Tarif), Adresse https://apokalypse-stadt.lalbrecht1305.workers.dev. Jeder Stand auf `main` wird von selbst veröffentlicht. Prüfen: `node server/test.mjs [Adresse]`.
- App: `src/netz.js` (`Netz` = einladen, koppeln, Rangliste, besuchen; `Hinweis` = Rosas Erklärungen beim ersten Mal). Test: `src/test_netz_freunde.js`.
- Einladung: `https://…workers.dev/e/CODE`, öffnet die App über `apostadt://e/CODE` oder die Web-App mit `?e=CODE`. Alternativ Code eintippen.
- Gespeichert werden Name, Punkte, Spieltag, Aussehen der Stadt, Freundschaften. Kein Wohnort, kein Standort, keine Fotos, keine Messwerte.
- **Offen:** Punkte kommen vom Handy und werden nicht nachgerechnet, Schummeln geht also. Für den privaten Test ok, vor einer Veröffentlichung ändern.

## Version 6
- `Lauf.setzeQuelle(q)`: `q.kannHinten` und `q.start(punkt, fehler, hinten)`. `hinten` nur bei gestartetem Weg (G.gang) oder Runde (G.runde).
- `Geraet.handy`: neu `fremd({von,bis})` (Zeit in anderen Apps), `stumm({minuten})`, `stummInfo()`, `stummAus()`, `stummErlauben()`.
- `FotoKI.pruefe(aufgabe, bild)` gibt `{ok, sieht}` oder `{fehler}`. Alles auf dem Gerät.
