# AP-01 – Prüfnachweis für das Plattformfundament

**Prüfentwurf vom 20.12.2026. Die Abnahme ist offen.** Auf
[main bei a638275](https://github.com/tomas-fuerl/SoSeBaMa/commit/a638275e9d3c8274d8525ea5260f804d106aa5b0)
starteten Gateway, Web, API und Worker in DEV. Die technischen Prüfungen
bestanden. Vor der Abnahme muss der Projekteigentümer die offenen
[Image-Befunde](#offene-sicherheitsentscheidung) bewerten. Die Integration
von AP-02 wartet auf die Abnahme von AP-01.

Die [Roadmap](IMPLEMENTATION-ROADMAP.md) verlangt für AP-01 die Prüfstufen
G1 bis G3 am leeren System ohne fachliche Route. AP-00 ist abgeschlossen.
Die [Kompatibilitätsprobe](AP-01-COMPATIBILITY.md) belegt die damalige
Auswahl der Hauptversionen. Die folgenden Ergebnisse beziehen sich auf den
oben verlinkten Commit. Die Prüfungen des Dokumentationszweigs stehen in
[PR 51](https://github.com/tomas-fuerl/SoSeBaMa/pull/51).

## G1 – Code und Komponenten

Der [Repository-Lauf](https://github.com/tomas-fuerl/SoSeBaMa/actions/runs/50568842281/job/156035792369)
mit Node.js 24.21.0 und pnpm 11.18.0 bestand. `pnpm check` umfasst 273 Tests.
Die sechs Prozesstests und die unter G2 erläuterten Pakettests sind darin enthalten.

| Kriterium | Befehl | Ergebnis |
| --- | --- | --- |
| Installation mit festem Lockfile | `pnpm install --frozen-lockfile --ignore-scripts --strict-peer-dependencies` | Erfolgreich |
| Format, Lint, Typen und Build | `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm build` | Alle erfolgreich |
| Modulgrenzen und Werkzeuge | `pnpm test:architecture`, `pnpm test:toolchain`, `pnpm test:tools` | 17, 21 und 139 Tests bestanden |
| Komponenten und Prozesse | `pnpm --recursive --if-present run test`, `pnpm test:processes` | 90 und 6 Tests bestanden |
| Lizenzen und Dokumentation | `pnpm licenses:check`, `pnpm docs:links` | Beide erfolgreich |

Zusätzlich bestanden die [beiden CodeQL-Prüfungen](https://github.com/tomas-fuerl/SoSeBaMa/actions/runs/50568842281)
für JavaScript/TypeScript und GitHub Actions sowie acht Tests mit
`pnpm container:policy` im [Container-Lauf](https://github.com/tomas-fuerl/SoSeBaMa/actions/runs/50568842281/job/156035792374).

## G2 – Integration und Fehlerfälle

| Kriterium | Befehl und Nachweis | Ergebnis |
| --- | --- | --- |
| Gemeinsame Typen, HTTP-Status und Konfiguration | Je Paket `pnpm --filter <Paket> run test` im [Repository-Lauf](https://github.com/tomas-fuerl/SoSeBaMa/actions/runs/50568842281/job/156035792369) | `@sobama/contracts` 4, `@sobama/runtime-health` 32 und `@sobama/config` 28 Tests bestanden |
| Fehler und kontrolliertes Beenden | `pnpm test:processes` mit [echten Prozessen](../../test/runtime-processes.test.ts) | Ungültige Konfiguration führt bei API und Worker zu Exit 1. API nach SIGINT und Worker nach SIGTERM beenden sich mit Exit 0. Der Worker schließt seine Health-Endpunkte und bleibt bei Ausfall des optionalen OTLP-Collectors gesund. |
| Zugriffe über nginx | `pnpm container:smoke` im [laufenden System](https://github.com/tomas-fuerl/SoSeBaMa/actions/runs/50568842281/job/156035792374) | Die drei Endpunkte für Gateway, Web und API melden jeweils die erwartete Rolle und `ready`. |
| Startprotokolle | `pnpm container:logs` im selben Lauf | Die JSON-Einträge von API und Worker erfüllen die [geprüften Vorgaben](../../tools/check-dev-containers.mjs). |

AP-01 enthält keine Datenbank und keine fachliche API. PostgreSQL,
Migrationen und fachliche Schnittstellen sind ab AP-02 mit ihrer ersten
Nutzung zu prüfen. Der Worker verarbeitet noch keine Aufträge. Die
Prüfung der Datei- und Jobpfade gehört zum ersten PDF-Ablauf in AP-04.

## G3 – Installiertes DEV-System

Im [Container-Lauf](https://github.com/tomas-fuerl/SoSeBaMa/actions/runs/50568842281/job/156035792374)
bestanden alle folgenden Schritte. Zur Wiederholung die
[DEV-Anleitung](../development/DEV-CONTAINERS.md) in einem isolierten
Compose-Projekt mit freiem lokalem Gateway-Port verwenden.

| Kriterium | Befehl oder Prüfschritt | Ergebnis |
| --- | --- | --- |
| Konfiguration, Images und Start | `pnpm container:config`, `pnpm container:build`, `pnpm container:up`, `pnpm container:health` | Alle vier Rollen meldeten `healthy`. |
| Browser | Bereinigtes [Browser-Image](../development/BROWSER-RUNTIME.md) bauen und `pnpm browser:smoke` ausführen | Drei [Chromium-Tests](../../test/browser-smoke.browser.ts) bestanden. Sie prüfen Startseite, unbekannte Route sowie Health-, Cache- und API-Verhalten. |
| Lieferkette | Trivy-Schritte im [Workflow](../../.github/workflows/quality.yml) | Die Sperrprüfungen für Images, Abhängigkeiten, Dockerfiles, Compose und Secrets im Browser-Image bestanden. Die separate Auswertung der Image-Befunde ohne verfügbaren Fix folgt unten. |
| Rückbau | `pnpm container:down`, `pnpm container:cleanup` | Die Bereinigung war erfolgreich. |

### Lokale Ausfalltests am selben Commit

Für die Wiederholung wurden beide Anwendungsimages für Linux/amd64
neu gebaut. Eine zusätzliche Compose-Datei änderte nur die lokalen Image-Namen.
`docker inspect` bestätigte UID 1000, schreibgeschützte Root-Dateisysteme,
entzogene Linux-Capabilities und `no-new-privileges` für alle vier Rollen.
Nur das Gateway veröffentlichte einen Port auf der Loopback-Adresse.
Das Anwendungsnetz war intern.

1. **Worker blockiert.** Wie im [Ausfallnachweis](../development/DEV-CONTAINERS.md#ausfallnachweis-für-den-worker)
   den Node-Prozess mit `SIGSTOP` anhalten. Docker meldete `unhealthy`.
   `node tools/check-dev-containers.mjs health` endete mit Code 1.
   Nach `SIGCONT` meldete Docker wieder `healthy`. Die Prüfungen `health`
   und `smoke` bestanden. Der Neustartzähler blieb bei null.
2. **Adressen wechseln.** Web und API mit `docker compose rm -s -f api web`
   ausschließlich im isolierten Testprojekt entfernen. Die freien Adressen im internen Netz mit
   temporären Containern belegen. Beide Rollen mit
   `docker compose up -d --no-deps --no-build --wait api web` neu starten.
   `docker inspect` zeigte zwei geänderte IP-Adressen und dieselbe
   Gateway-Container-ID. Die Prüfungen `smoke`, `health` und `logs` des
   DEV-Prüfwerkzeugs bestanden. Der Browser lief separat in der CI.

Die temporären Container wurden entfernt. Nach `docker compose down` waren
keine Container oder Netzwerke des Testprojekts mehr vorhanden.

## Offene Sicherheitsentscheidung

Nach [PR 104](https://github.com/tomas-fuerl/SoSeBaMa/pull/104) meldeten
Dependabot und der [Abhängigkeitslauf](https://github.com/tomas-fuerl/SoSeBaMa/actions/runs/50568842230/job/156035792218)
keine offenen Abhängigkeitsbefunde. Der [Image-Lauf](https://github.com/tomas-fuerl/SoSeBaMa/actions/runs/50568842230/job/156036104184)
zählte 1.746 Einträge zu 577 unterschiedlichen Kennungen. Eine Kennung
kann mehrere Pakete betreffen. Beide Trockenläufe auf main endeten mit
null Schreibversuchen. Der Schreibmodus bleibt deaktiviert.

| Image | Kritisch | Hoch | Mittel | Niedrig | Unbekannt | Gesamt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Backend | 1 | 9 | 104 | 89 | 13 | 216 |
| Web | 0 | 50 | 72 | 67 | 11 | 200 |
| Testbrowser | 0 | 2 | 1.260 | 68 | 0 | 1.330 |
| Gesamt | 1 | 61 | 1.436 | 224 | 24 | 1.746 |

- **Backend.** [Debian zu CVE-2023-45853](https://security-tracker.debian.org/tracker/CVE-2023-45853)
  erklärt, dass Bookworm den betroffenen MiniZip-Code aus dem zlib-Quellpaket
  nicht baut. Im lokalen Image war `zlib1g` in Version
  `1:1.2.13.dfsg-1+deb12u1` installiert. Die Paket- und Dateisuche ergab
  keinen MiniZip-Treffer. In `libz.so.1` und Node fehlte der Symbolname
  `zipOpenNewFileInZip4`. Das spricht gegen eine direkte Betroffenheit
  über dieses Paket. Andere eingebettete Kopien sind damit nicht ausgeschlossen.
- **Web.** `libsqlite3-0` war installiert. `ldd` zeigte bei nginx und Node
  keine Verknüpfung mit dieser Bibliothek. Das klärt weder eine spätere
  Nutzung noch die übrigen hohen Befunde.
- **Testbrowser.** Die beiden hohen Einträge betreffen GStreamer
  ([CVE-2025-3887](https://ubuntu.com/security/CVE-2025-3887)).
  Die Chromium-Sandbox ist deaktiviert. Der kurzlebige, gehärtete Container
  bildet die [Isolationsgrenze](../development/BROWSER-RUNTIME.md).
  Der Test bleibt auf lokale Inhalte im internen Netz beschränkt.

**Entscheidung des Projekteigentümers.** Ist die isolierte DEV-Prüfung mit
diesen Grenzen vertretbar oder muss zuvor das betroffene Image ersetzt
werden? Empfohlen ist, den isolierten Testbetrieb beizubehalten und die
Erreichbarkeit der hohen und unklassifizierten Befunde einzeln zu klären.
Der kritische Befund erfordert eine ausdrückliche Entscheidung.
[ADR-0018](decisions/ADR-0018-befristete-security-zurueckstellung.md)
schließt eine automatische Zurückstellung bei kritischer, unbekannter
oder unvollständiger Einstufung aus. Dieser Bericht erteilt keine Ausnahme.

## Abbruch und weitere Abnahme

Bei unvollständigen Scans, fehlerhaften Prüfungen oder geänderten
Laufzeitbedingungen die Abnahme anhalten. Blockierte Prozesse fortsetzen,
das eigene Testprojekt abbauen und betroffene Prüfungen am korrigierten
Stand wiederholen. Bei Änderungen an Basisimages, Paketen oder ZIP-Verarbeitung
die Risikobewertung erneuern. Für einen Rückbau dieses Berichts genügen
die Entfernung der Datei und ihrer drei Verweise.

Die produktionsnahe Prüfung G4 mit Gerätematrix, Leistung, Wiederherstellung
und Umgebungstrennung gehört zu AP-11. Für TST, PRD oder ein Release liegt
hiermit keine Freigabe vor.
