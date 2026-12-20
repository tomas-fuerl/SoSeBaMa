# Prüfungen der Software-Lieferkette

- Eigentümer: Projekteigentümer
- Letzter Prüfstand: 2026-11-11 (bereinigter Browserkandidat; veröffentlichte CI separat nachweisen)
- Bezogenes Issue: [#25](https://github.com/tomas-fuerl/SoSeBaMa/issues/25)
- Geltungsbereich: Pull-Request-Stufe in GitHub-hosted CI

## Ziel

Jede Änderung durchläuft vor dem Merge dieselben automatisierten
Lieferkettenprüfungen. Neue kritische und hohe Befunde blockieren; eine Ausnahme
ist nur befristet und dokumentiert zulässig.

## Geltungsbereich und Abgrenzung

Diese Anleitung beschreibt ausschließlich die Pull-Request-Stufe.
[ADR-0013](../architecture/decisions/ADR-0013-teststrategie-und-software-lieferkette.md)
nennt drei CI-Stufen; die nächtliche Stufe und der Releasekandidat gehören zu
späteren Arbeitspaketen. SBOM, Provenienz und Attestierung sind Gegenstand von
AP-11 und hier bewusst nicht enthalten.

## Welche Prüfung was abdeckt

| Prüfung | Gegenstand | Blockiert bei |
| --- | --- | --- |
| Dependency Review | neu hinzukommende Abhängigkeiten im Pull Request | Schweregrad `high` |
| Lizenzprüfung | Lizenz jeder aufgelösten Abhängigkeit | jeder nicht zugelassenen Lizenz |
| Trivy `image` | beide gebauten DEV-Images samt Systempaketen | `CRITICAL`, `HIGH` mit verfügbarem Fix |
| Trivy `image` (bereinigte Browserlaufzeit) | das aus gepinnter Quelle gebaute Testimage | `CRITICAL`, `HIGH` mit verfügbarem Fix |
| Trivy Secret-Scanner (Browserlaufzeit) | dasselbe gebaute Testimage | jedem Treffer, unabhängig vom Schweregrad |
| Trivy `fs` | aufgelöste Abhängigkeiten aus dem Lockfile | `CRITICAL`, `HIGH`, auch ohne Fix |
| Trivy `config` | Dockerfiles und Compose-Dateien | `CRITICAL`, `HIGH` |
| CodeQL | TypeScript/JavaScript und GitHub-Actions-Workflows | Sicherheitsbefunden ab `HIGH`, über die Ruleset-Regel |
| Secret Scanning | Secrets im Repository und beim Push | jedem erkannten Secret |

Die Lizenzprüfung ist getrennt dokumentiert in der
[Lizenzrichtlinie](LICENSE-POLICY.md).

## Installationsrichtlinie

Die Richtlinie steht in [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml) und
**nicht** in `.npmrc`:

| Einstellung | Wirkung |
| --- | --- |
| `ignoreScripts` | Lifecycle-Skripte von Abhängigkeiten laufen nicht |
| `engineStrict` | Macht eine inkompatible **Node**-Version zum Installationsfehler statt zur Warnung |
| `strictPeerDependencies` | Eine unerfüllte Peer-Abhängigkeit bricht ab |
| `saveExact` | Neue Abhängigkeiten werden exakt festgeschrieben |

Die pnpm-Version gehört nicht in diese Zeile: Ein unerfülltes `engines.pnpm`
bricht ohnehin ab, unabhängig von `engineStrict`. Welche pnpm-Version läuft,
legen `packageManager` und Corepack fest. Die Abgrenzung steht unten unter
[Gekoppelte Toolchain-Versionen](#gekoppelte-toolchain-versionen).

**pnpm 11 liest aus `.npmrc` ausschließlich Auth- und Registry-Einstellungen.**
Jede andere Einstellung wird dort stillschweigend ignoriert. Bis 2026-08-16
standen alle vier Werte in `.npmrc` und waren damit wirkungslos. Gemessen wurde:

- Ein Paket mit `preinstall`-Skript und `ignore-scripts=true` in `.npmrc` führte
  das Skript trotzdem aus. Mit `ignoreScripts: true` in `pnpm-workspace.yaml`
  lief es nicht.
- Ein `engines.node`-Konflikt erzeugte mit `.npmrc` nur
  `[WARN] Unsupported engine` und Exit-Code `0`. Mit `engineStrict: true` in
  `pnpm-workspace.yaml` bricht derselbe Konflikt mit
  `ERR_PNPM_UNSUPPORTED_ENGINE` und Exit-Code `1` ab.

Sicherheitsrelevant ist davon vor allem `ignoreScripts`: Ein Lifecycle-Skript
ist beliebiger Code aus einer Abhängigkeit, der bei jeder Installation läuft.
Die Installationsbefehle in CI, Dokumentation und Containern übergeben
`--ignore-scripts` zusätzlich auf der Kommandozeile; dieser Teil war und bleibt
wirksam. Wirkungslos war ausschließlich der Rückfall für einen Aufruf ohne
Flags.

`pnpm-workspace.yaml` liegt im Buildkontext beider Container. Die Richtlinie
gilt damit auch innerhalb der Images. Nachgewiesen im Containerbuild: Mit einem
Basisimage, dessen Node-Stand von `engines.node` abweicht, bricht
`RUN pnpm install` mit `ERR_PNPM_UNSUPPORTED_ENGINE` ab; ohne diese
Einstellungen baut derselbe Build durch und meldet nur eine Warnung.

### Warum `.npmrc` nicht versioniert ist

`.npmrc` steht in [`.gitignore`](../../.gitignore) und in
[`.dockerignore`](../../.dockerignore). Unter pnpm 11 ist die Datei
ausschließlich eine Auth- und Registrydatei; der Hersteller verlangt für die
Datei im Workspace-Wurzelverzeichnis wörtlich, sie solle in `.gitignore`
stehen. Eine versionierte `.npmrc` wäre eine Einladung, später Zugangsdaten
hineinzuschreiben und mitzucommitten.

Der Ausschluss aus dem Buildkontext ist die zweite Schicht: Kein Dockerfile
kopiert die Datei, aber ohne den Eintrag würde eine lokale `.npmrc` überhaupt
erst an den Docker-Daemon übertragen.

Eine Installationseinstellung in `.npmrc` wäre ohnehin wirkungslos — es gibt
deshalb keinen Grund, dort etwas abzulegen. Wer lokal eine Registry-
Authentifizierung braucht, legt sie über die von pnpm vorgesehenen Benutzer-
oder CI-Mechanismen ab, nicht im Repository.

### Gekoppelte Toolchain-Versionen

Hier wirken **vier getrennte Mechanismen**. Sie werden leicht verwechselt, weil
alle „die Version festhalten":

| Mechanismus | Aufgabe |
| --- | --- |
| `engineStrict` | erzwingt die **Node**-Engine-Kompatibilität hart statt nur zu warnen |
| `engines.node` / `engines.pnpm` | deklarieren die unterstützte Laufzeit beziehungsweise den unterstützten Paketmanager |
| `packageManager` + Corepack | legen die tatsächlich verwendete pnpm-Version fest |
| `test/toolchain-policy.test.ts` | stellt sicher, dass alle Deklarationen im Repository dieselbe Version nennen |

Zur Abgrenzung der ersten beiden, weil die Fehlermeldung hier irreführt:

| Verletzung | ohne `engineStrict` | mit `engineStrict` |
| --- | --- | --- |
| `engines.node` unerfüllbar | Exit `0`, nur `[WARN] Unsupported engine` | Exit `1` |
| `engines.pnpm` unerfüllbar | Exit `1` | Exit `1` |

**`engineStrict` betrifft ausschließlich die Node-Seite.** Ein unerfüllbarer
pnpm-Bereich bricht ohnehin ab, auch ohne den Schalter. Beide Abbrüche melden
denselben Text `bad pnpm and/or Node.js version`; er sagt gerade nicht, welche
Regel gegriffen hat. Ein abweichender pnpm-Stand gegenüber `packageManager`
wird davon getrennt über `pmOnFail` gesteuert — hier bewusst auf dem Standard
belassen, weil Corepack die Version bereits festlegt.

Keiner dieser Mechanismen kennt `.node-version` oder ein Dockerfile. Sie
vergleichen ausschließlich die *laufende* Umgebung mit `engines`. Der Test
schließt genau diese Lücke: Ohne ihn könnten `.node-version` und ein
Basisimage auseinanderlaufen, ohne dass irgendetwas anschlägt — jede Umgebung
wäre für sich konsistent.

**Node**

| Stelle | Geforderte Gleichheit |
| --- | --- |
| `.node-version` | Referenz für lokale Shell und `actions/setup-node` |
| `engines.node` in `package.json` | **Linie** `^<Version>`, am Pin verankert — nicht exakt, siehe unten |
| `FROM node:…` in beiden Dockerfiles | exakt gleich |
| `@types/node` | **nur Hauptversion gleich** |

`@types/node` folgt ausschließlich Nodes Hauptlinie. Minor- und Patchstand sind
die von DefinitelyTyped und stimmen nie mit der Laufzeit überein; eine
Forderung nach voller Gleichheit wäre sachlich falsch und dauerhaft rot.
Maßgeblich ist die Hauptversion, weil sie entscheidet, welche APIs deklariert
sind. `.github/dependabot.yml` hält sie über eine `ignore`-Regel für
Hauptversionen in der Linie.

#### Warum `engines.node` eine Linie nennt und keine exakte Version

`engines.node` stand zunächst exakt auf dem Pin. Das war falsch, und der Fehler
war teuer: **`engines` gilt auch für fremde Umgebungen, die ihr eigenes Node
mitbringen.** Der folgende historische Befund entstand beim damaligen
Repositorypin 24.18.1: Dependabots Updater-Container lief auf einem anderen
Patchstand als der damals fixierte. Seit `engineStrict` wirksam war, brach
seine npm-Aktualisierung deshalb ab:

```
| typescript | tool_version_not_supported | {
|            |   "tool-name": "Node",
|            |   "detected-version": "24.18.1",
|            |   "supported-versions": "v24.19.0" }
```

Die Folge war nicht kosmetisch: Dependabot konnte keine npm-Aktualisierungen
mehr erzeugen, **einschließlich Sicherheitsaktualisierungen**.

Nachgemessen unter Node 24.19.0, also genau dem Stand des Updaters:

| `engines.node` | Ergebnis |
| --- | --- |
| `24.18.1` | Exit `1`, `ERR_PNPM_UNSUPPORTED_ENGINE` |
| `^24.18.1` | Exit `0` |

Die Rollenteilung lautet daher:

- **`engines.node`** deklariert die *unterstützte* Linie.
- **`.node-version` und die Dockerfile-Basen** legen fest, was tatsächlich
  läuft — beide weiterhin exakt.

`engineStrict` setzt die Linie weiterhin hart durch; in dieser historischen
Probe brachen `^25.0.0`, `^23.0.0` und `^24.19.0` gegen ein laufendes 24.18.1
jeweils ab. Der Driftschutz hängt ohnehin nicht an `engines`, sondern an der
Deklarationsgleichheit, die `test/toolchain-policy.test.ts` erzwingt: Der Caret
bleibt am Pin verankert, ein Anheben von `.node-version` zieht diesen Eintrag
also mit.

**Warum `engines.pnpm` exakt bleibt:** Für pnpm bringt keine fremde Umgebung
eine eigene Version mit. Corepack aktiviert überall genau den Stand aus
`packageManager`; es gibt hier also keinen Fall, den eine Linienangabe retten
müsste.

**pnpm**

| Stelle | Geforderte Gleichheit |
| --- | --- |
| `packageManager` in `package.json` | Referenz; Corepack aktiviert genau diese Version |
| `engines.pnpm` | exakt gleich; pnpm prüft diese Angabe ohne Zutun von `engineStrict` |
| `corepack prepare pnpm@…` in beiden Dockerfiles und in `quality.yml` | exakt gleich |

Ein Wechsel einer der beiden Versionen ändert alle zugehörigen Stellen
gemeinsam. Der Test läuft ohne Docker und meldet die Abweichung, bevor ein
Image gebaut wird.

## Entscheidung zu Befunden ohne verfügbaren Fix

Die verbindliche Klassifikation, Fristen, Ausschlusskriterien und
Deduplizierung stehen in
[ADR-0018](../architecture/decisions/ADR-0018-befristete-security-zurueckstellung.md).
Eine automatische befristete Zurückstellung ist keine Risikoakzeptanz. Sie ist
nur mit erfolgreichem Scan, vollständiger Risikoeinordnung, offenem
Security-Debt-Issue und exaktem nächsten Prüfzeitpunkt zulässig. CRITICAL,
unbekannte Severity, Malware, aktive Ausnutzung und nachweislich erreichbare
HIGH-Befunde sind ausgeschlossen.

Die Image-Scans melden ausschließlich Befunde, für die ein Fix existiert. Der
Abhängigkeitsscan über das Lockfile tut das bewusst **nicht** und meldet auch
Befunde ohne Fix.

**Begründung.** Der erste Lauf dieser Prüfungen ergab im Backendimage 22
Befunde, davon 5 kritische, sämtlich aus dem Debian-Unterbau des gepinnten
Node-Images und sämtlich ohne verfügbaren Fix (`affected`, `fix_deferred`,
`will_not_fix`). Solche Befunde bieten keine Handlungsoption außer einer
Ausnahme. Eine Prüfung, die dauerhaft rot steht, ohne dass jemand sie grün
bekommen kann, wird erfahrungsgemäß abgeschaltet oder mit pauschalen Ausnahmen
umgangen. Beides ist schlechter als eine bewusst gezogene und dokumentierte
Grenze.

Für die eigenen Abhängigkeiten gilt das nicht: Dort sind Fixes in aller Regel
verfügbar, und der Fall aus
[#32](https://github.com/tomas-fuerl/SoSeBaMa/issues/32) hat gezeigt, dass sie
auch tatsächlich eingespielt werden können. Deshalb bleibt dieser Scan streng.

**Der Preis dieser Entscheidung.** Ein kritischer Befund ohne Fix blockiert
nicht mehr. Im ersten Lauf betraf das unter anderem `zlib1g` mit
CVE-2023-45853, von Debian als `will_not_fix` geführt. Damit solche Befunde
nicht unsichtbar werden, läuft ein zusätzlicher, ausdrücklich nicht
blockierender Scan, der sie weiterhin in das Joblog schreibt.

**Ergänzende Maßnahme.** Die Runtime-Stages beider Images enthalten weder npm
noch corepack. Beide werden zur Laufzeit nicht benötigt, bringen aber ein
eigenes gebündeltes Abhängigkeitsset mit, das im ersten Lauf sieben weitere
Befunde erzeugte. Das Entfernen reduziert Angriffsfläche und Scanfläche
gleichermaßen und beseitigt diese Befunde, statt sie per Ausnahme zu
akzeptieren.

Diese Festlegung ist eine Entscheidung des Projekteigentümers. Sie wird mit dem
Merge des zugehörigen Pull Requests bestätigt und ist bei jeder Änderung der
Scanner oder der Basisimages erneut zu bewerten.

## Bestehende Ausnahmen

Seit der Ownerentscheidung vom 2026-11-10 ersetzt nginx gemäß
[ADR-0017](../architecture/decisions/ADR-0017-nginx-application-gateway.md)
Caddy. Das Webimage verwendet nun das offizielle nginx-1.30.6-Trixie-Image
mit exakt gepinntem Digest und gezieltem zlib1g-Fix
`1:1.3.dfsg+really1.3.1-1+deb13u1` gegen `CVE-2026-76844` und
`CVE-2026-85091`. Node wird nur als bestehender Healthcheck übernommen,
npm/corepack fehlen in der Webruntime. Die nachfolgend beschriebenen
Bookworm-Upgrades bleiben im Backend erforderlich; ihre frühere Anwendung
auf die Caddy-Webruntime ist historisch. Alle Gates bleiben unverändert;
der lokale Proof allein ist keine aktuelle AP-01-/CI-Abnahme.

Der anschließend geprüfte **lokale Standardkandidat** vom 2026-11-10 verwendet
den Image-Index
`sha256:694a7bf4eda9ffd942f0b29d941e58af21ca8e3f71dcf4d8fa0787aedcd8c9eb`.
Ungenutzte dynamische nginx-Module (ACME, GeoIP, Bildfilter, njs und XSLT)
sowie curl/gettext-base und ihre exklusiven Abhängigkeiten sind entfernt.
Das reduziert echte Laufzeitkomponenten, nicht nur die Scanneranzeige.
Trivy 0.74.0 mit Datenbank vom 2026-11-10 13:03 UTC meldet:

- Web- und Backendimage: jeweils 0 **fixbare** HIGH/CRITICAL.
- Lockfile einschließlich Development Dependencies: 0 HIGH/CRITICAL.
- Dockerfile-Konfiguration: 0 HIGH/CRITICAL. Der Scanner erkennt hier die
  beiden Dockerfiles; Compose-Grenzen werden zusätzlich durch acht
  Containerpolicytests geprüft, nicht als vollständige Trivy-Compose-Analyse
  ausgegeben.
- Sichtbarkeitsscan ohne `ignore-unfixed`: Web 46 HIGH / 0 CRITICAL,
  Backend 34 HIGH / 1 CRITICAL, jeweils ohne angebotenen Distributionsfix.
  Beim unminimierten nginx-Kandidaten waren es noch 105 HIGH / 1 CRITICAL.
  Die vorhandene, unveränderte Unfixed-Policy gilt; diese Befunde werden
  ausdrücklich nicht als behoben oder als schwachstellenfrei dargestellt.
- Browser-Testimage unverändert 8 fixbare HIGH-Zeilen; die weiter unten
  dokumentierte Ownerentscheidung vom 2026-11-10 akzeptiert sie befristet
  unter expliziten Bedingungen. Der moderate Minimatch-Befund bestand bei
  diesem historischen Prüflauf fort.

Der vollständige lokale Repository-Check mit 194 Tests, die drei Chromium-
Smokes und der DNS-Wechsel bei unverändertem Gateway bestehen auf dem neuen
Standardpfad. Worker-Ausfall/Erholung ohne Neustart, anschließende Health-/
HTTP-/Logprüfungen und kontrollierter Cleanup bestehen ebenfalls. Temporäre
Prüfvolumes und Scannerarchive wurden gezielt entfernt; keine DEV-Dienste
verbleiben. Kein neuer GitHub-CI-Nachweis wird durch diesen lokalen Stand
behauptet; AP-01 bleibt bis zur vollständigen Abnahme offen.

Zum Prüfstand vom 2026-11-10 bestehen **keine Trivy-Ignore-Ausnahmen**. Die 13 zuvor
befristeten Caddy-Ausnahmen wurden nach einem frischen Scan des offiziellen
`caddy:2.11.6`-Binaries entfernt: `/usr/bin/caddy` meldete auch ohne
`ignore-unfixed` keine `HIGH`- oder `CRITICAL`-Befunde. Die leere
[`.trivyignore.yaml`](../../.trivyignore.yaml) bleibt als explizite Eingabe
für die CI-Scans erhalten.

Der frische Image-Scan fand stattdessen `CVE-2026-103111` (`HIGH`) in
`libpcre2-8-0` des gepinnten Node-Basisimages. Eine zwischen lokalem Lauf und
GitHub-CI aktualisierte Trivy-Datenbank meldete außerdem sieben fixbare
`perl-base`-Befunde (drei `CRITICAL`, vier `HIGH`) in beiden Runtime-Images.
Beide Runtime-Dockerfiles installieren deshalb gezielt die korrigierten
Debian-Versionen `libpcre2-8-0=10.42-1+deb12u2` und
`perl-base=5.36.0-7+deb12u4`. Bei einem späteren Node-Image-Update sind
diese Übergangsmaßnahmen erneut zu prüfen und nachweislich überflüssige
Paket-Upgrades zu entfernen.

Der Scan vom 2026-11-10 meldete zusätzlich `CVE-2026-109518` in
`apt` und `libapt-pkg6.0` (jeweils 2.6.1). Die damaligen Runtime-Stages
aktualisierten beide Pakete auf 2.6.2. Vor dem Wechsel auf nginx wurde
das betroffene Caddy-2.11.6-Binary durch das offizielle, per Multi-Arch-Digest
gepinnte Caddy 2.11.9 ersetzt. Herkunft und Pullbarkeit wurden für amd64
und arm64 verifiziert.

Die drei neuen npm-Befunde `CVE-2026-111181` (body-parser),
`CVE-2026-113872` (multer) und `CVE-2026-90711` (proxy-addr) werden mit
eng begrenzten Parent-Overrides auf 2.4.0, 2.5.0 und 2.0.8 korrigiert.
Der bisherige qs-Override unter body-parser entfaellt, weil body-parser 2.4.0
selbst qs ^6.16.1 verlangt. Die Express-qs-Kante wird wegen
`GHSA-6pq8-jhm2-2vcw` ebenfalls auf die sichere 6.x-Aufloesung gehoben.

Das zusaetzliche npm-Audit meldete HIGH-Befunde in Vite, source-map-js und
Happy DOM, die in der Trivy-Datenbank noch fehlten. Vite wird innerhalb
derselben Minorlinie auf 8.2.4 und source-map-js auf 1.2.2 korrigiert.
Happy DOM benoetigt fuer `GHSA-834v-8h66-3h79` mindestens 21.0.4;
dieser Majorwechsel ist deshalb eine Sicherheitskorrektur der reinen
Testlaufzeit. Vitest und sein Coverage-Paket werden gemeinsam auf 4.1.12
gehoben, das die beiden gemeldeten Mocker-Advisories behebt.

Der historische Stand `8ed648d` enthielt
`GHSA-g3hv-75wg-m249` in Minimatch 10 als moderaten Befund.
Der Fix liegt ab 11.0.1 vor. Die damals deklarierten Consumer-Ranges lagen
bei 10.x. Der historische Auditlauf meldete Exit 1. Der im folgenden
Abschnitt dokumentierte Kompatibilitätsnachweis qualifiziert die Korrektur.

Die [Hersteller-Advisory](https://github.com/isaacs/minimatch/security/advisories/GHSA-g3hv-75wg-m249)
beschreibt CPU-/Speicherverstärkung durch angreifergesteuerte Globmuster bei
`optimizationLevel >= 2`. Die bekannte Abhängigkeitskette führt hier über
ESLint/typescript-eslint und damit Entwicklungs-/CI-Werkzeuge. Ein Aufruf aus
einer fachlichen Runtime-Route ist nicht nachgewiesen. Das ist ausdrücklich
keine vollständige Nicht-Erreichbarkeitsanalyse: Repository-/PR-Inhalte können
Entwicklungswerkzeuge beeinflussen, und daraus entstehende CI-DoS-Risiken
bleiben relevant. Der Befund wird weder dismissed noch von der Browserimage-
Risikoakzeptanz erfasst. Bei Consumerupdates ist die sichere Auflösung erneut
zu prüfen; kein ungeprüfter Minimatch-11-Override gegen deklarierte 10.x-Ranges.

### Qualifikation der Minimatch-11-Overrides

Der lokale Re-Review-Schnitt vom 2026-11-11 qualifiziert gezielt Minimatch
11.0.7 für genau `eslint@10.8.1`, `@eslint/config-array@0.23.5` und
`@typescript-eslint/typescript-estree@8.67.0`. Diese Consumer verwenden
`Minimatch.match()` einschließlich partieller Verzeichnistreffer bzw.
`minimatch()` mit `dot: true`. Ihre deklarierten 10.x-Ranges werden bewusst
überschritten; dies ist kein allgemeiner Kompatibilitätsanspruch für Version 11.

Der [Upstream-Vergleich](https://github.com/isaacs/minimatch/compare/v10.2.6...v11.0.7)
zeigt einen geänderten Matcher und entfernte API-Oberflächen. Deshalb genügt
ein grünes Audit allein nicht. 11.0.7 enthält außerdem den Compilezeit-Fix
für eine Regression aus 11.0.0; ältere 11.x-Stände werden nicht allein zur
Umgehung der Veröffentlichungswartefrist ausgewählt.

Der isolierte Linux-Proof unter Node 24.21.0 verglich 1.120 begrenzte
Globfälle zwischen 10.2.6 und 11.0.7 ohne Ergebnisabweichung. Die bestehende
Toolchain-Testsuite prüft zusätzlich die tatsächlich aufgelösten drei
Consumer-Kanten, Dateiauswahl/Ignore-Regeln, partielle Treffer, reale
ESLint-Clientrestriktionen für TS/JSX/MJS und die begrenzte Ablehnung eines
verstärkenden Globmusters. Der Angriffstest läuft ausschließlich gegen den
Fix in einem speicher- und zeitbegrenzten Unterprozess, nie gegen die
verwundbare Baseline. Die neue transitive Abhängigkeit
`@isaacs/nonrecursive-glob-match@1.1.0` hat die bereits erlaubte Lizenz
`BlueOak-1.0.0`. Der alte brace-expansion-Override entfällt, weil Minimatch
11.0.7 selbst 5.0.12 auflöst.

**Nachweis für `1845d1e` vom 20.11.2026:** Die frische Frozen-Installation
unter Node 24.21.0 und pnpm 11.18.0 bestand nach Ablauf der
Veröffentlichungswartefrist mit `--ignore-scripts` und
`--strict-peer-dependencies`. Die Auflösung enthält keine Altersausnahme.
Das anschließende `pnpm audit --json` meldete bei 315 Abhängigkeiten null
bekannte Befunde aller Schweregrade. Der
[GitHub-Lauf 44771149563](https://github.com/tomas-fuerl/SoSeBaMa/actions/runs/44771149563)
bestätigt sieben erfolgreiche PR-Checks. DNS-Wechsel und Worker-Ausfall mit
Wiederanlauf wurden in der lokalen DEV-Prüfung nachgewiesen. Der Folgestand
`060f1d0` bestätigte Frozen-Installation und befundfreies Audit erneut.
[GitHub-Lauf 45021217321](https://github.com/tomas-fuerl/SoSeBaMa/actions/runs/45021217321)

Die Parent-Selectoren gelten nur für die genannten Consumer-Versionen. Bei
deren Updates muss der Override entweder entfallen, wenn Upstream sicher
auflöst, oder neu qualifiziert werden; die Kanten-Regressionstests müssen
weiter bestehen. Keine automatische Übertragung auf zukünftige Consumer.

### Erneute Prüfung der Entwicklungsabhängigkeiten am 20.12.2026

Auf `79356fb` meldeten Dependabot und `pnpm audit` dieselben vier Fälle.
Drei betrafen Minimatch 11.0.7, einer Semver 7.8.5. Die drei bestehenden
Selektoren für ESLint, Config Array und TypeScript ESTree verwenden nun
Minimatch 11.0.18. Die Versionen der drei direkten Verbraucher blieben
gleich. Minimatch benötigt dabei `@isaacs/nonrecursive-glob-match` ab
1.1.8. Das Lockfile löst 1.1.9 auf. Semver 7.8.6 liegt im erlaubten
Versionsbereich beider Verbraucher und benötigt keinen neuen Override.

Die Installation mit eingefrorenem Lockfile, deaktivierten Skripten und
strikter Prüfung der Peer-Abhängigkeiten bestand. `pnpm why --recursive`
bestätigte je eine Version von Minimatch und Semver. Der Vergleich von
Minimatch 11.0.7 und 11.0.18 ergab für 194 Projektpfade, 16 Muster,
zwei Optionssätze und jeweils vollständige und partielle Treffer keine
Abweichung in 12.416 Vergleichen. Die 21 Toolchain-Tests und
`pnpm audit --json` bestanden. Das Audit meldete keine Befunde.
Die Bedingungen zum Entfernen der drei Selektoren gelten weiterhin.

### Wartungsvertrag für Parent-Overrides und Debian-Fixpins

Verantwortlich sind der Beitragende des Updates und der Projekteigentümer
beim Review. Bei jedem NestJS-/Express-/ESLint-/typescript-eslint-Upgrade muss der PR:

1. die Parent-Versionen mit den Selectoren in `pnpm-workspace.yaml` abgleichen,
2. nach Frozen-Installation die tatsächlichen Kanten mit
   `pnpm why --recursive multer body-parser proxy-addr qs minimatch` und dem
   `pnpm-lock.yaml` prüfen; ein alter Selector ist kein Wirksamkeitsnachweis,
3. Audit, Lockfile-/Runtime-Scans und relevante Tests neu ausführen,
4. Overrides entfernen oder eng angepasst begründen, wenn Upstream die sichere
   Version selbst auflöst. Keine unbenötigten Alt-Selectoren beibehalten.

Bei jedem Node-/nginx-Basisimagewechsel werden die expliziten Debian-Fixpins
gegen die tatsächlich enthaltenen Paketversionen und einen frischen Scan
bewertet. Bereits korrigierte Basispakete dürfen nicht durch einen Alt-Pin
heruntergestuft werden. Überflüssige Upgradezeilen werden entfernt; verbleibende
Pins benötigen einen erfolgreichen frischen Build. Ist eine exakte Version
nicht mehr verfügbar, wird der Buildfehler behoben und neu geprüft, nicht
durch eine unversionierte Installation oder ein gelockertes Gate kaschiert.

Diese Schritte nutzen die bestehenden Prüfungen. Der qualifizierte
Minimatch-Fix führt keine neue Ignore-Regel ein.

### Priorisierte Neubewertung des Backend-CRITICAL-Befunds

Ein erneuter Trivy-0.74.0-Scan vom 2026-11-11 des veröffentlichten Backendimages
meldet `CVE-2023-45853` in `zlib1g` `1:1.2.13.dfsg-1`, Status
`will_not_fix`, ohne angebotene Fixversion. Das ist der einzelne verbleibende
CRITICAL-Befund; keine neue Ausnahme und kein behobener Scannerbefund.

Der [Debian-Security-Tracker](https://security-tracker.debian.org/tracker/CVE-2023-45853)
ordnet die Schwachstelle MiniZip zu. Für Bookworm begründet Debian das
Ignorieren des zlib-Quellpaketbefunds damit, dass dessen betroffener
`contrib/minizip`-Code nicht als Binärpaket gebaut wird. Im geprüften Image
sind weder MiniZip-Pakete noch entsprechend benannte MiniZip-/pyminizip-Dateien
vorhanden; die dynamische `libz.so.1` enthält die betroffenen
`zipOpenNewFileInZip4`-/`zipOpenNewFileInZip4_64`-Symbolnamen nicht.

Diese Indizien sprechen gegen eine Exposition über das gemeldete Debian-Paket.
Sie sind keine vollständige Erreichbarkeitsanalyse aller statisch eingebundenen
Komponenten. `zlib1g` wird daher nicht ohne Abhängigkeits-/Laufzeitnachweis
entfernt. Befund und Unfixed-Bericht bleiben sichtbar. Bei Basisimagewechsel,
neuem Fix oder zusätzlicher ZIP-/MiniZip-Nutzung erneut priorisiert prüfen;
die bestehenden Gates und die Owner-Risikoentscheidungen bleiben unverändert.

### Historischer offizieller Caddy-Blocker am 2026-11-10

Dieser Befund begründete die erneute Produktauswahl. Durch den freigegebenen
Wechsel wird Caddy nicht mehr ausgeliefert; ein grüner Scan des neuen
Standardimages ist dennoch separat nachzuweisen. Der folgende Text und
Reproduktionsbefehl dokumentieren den Zustand vor dem Wechsel.

Auch der neueste offizielle Release v2.11.9 und das gepinnte Image enthalten
noch `golang.org/x/net` v0.60.0. Trivy 0.74.0 meldet darin
`CVE-2026-78661` als fixbaren `HIGH`-Befund; korrigiert ist das Modul ab
v0.62.0. Der offizielle `latest`-Tag verwendet fuer amd64 dasselbe
Plattformmanifest. Ein neuerer offizieller Caddy-Release war am Prueftag
nicht verfuegbar.

Der verpflichtende Web-Image-Scan bleibt deshalb rot. AP-01 ist nicht
abgenommen. Es wird keine neue Ignore-Ausnahme angelegt. Nach einem
gepatchten offiziellen Image sind Pin, frische Scans, lokales G1–G3 und
GitHub-Checks erneut gegen denselben Kandidaten nachzuweisen.

Reproduktion mit laufender lokaler Docker-Engine:

```sh
docker run --rm --volume /var/run/docker.sock:/var/run/docker.sock \
  aquasec/trivy:0.74.0 image --scanners vuln --severity CRITICAL,HIGH \
  --ignore-unfixed --exit-code 1 \
  caddy:2.11.9@sha256:0c2243efcf437ab7f7a978f1027fcf0d4f9be8a75df27b1b3fbc5dbe0ffa8cf0
```

Erwartung für diesen historischen Scan ist `CVE-2026-78661` in
`usr/bin/caddy` mit Exit-Code 1.
Ein Fehler beim Image- oder Datenbankbezug ist kein bestaetigter Scan.

## Hinweis zum Format der Ignoredatei

Das YAML-Format der Trivy-Ignoredatei ist vom Hersteller als experimentell
gekennzeichnet und kann sich ohne Rückwärtskompatibilität ändern. Die
Trivy-Version ist deshalb exakt gepinnt. **Ein Upgrade des Scanners muss
`.trivyignore.yaml` ausdrücklich erneut prüfen**: Eine nicht mehr gelesene
Ignoredatei würde die Ausnahmen stillschweigend unwirksam machen und den Lauf
rot färben, eine anders interpretierte Datei könnte umgekehrt zu viel
unterdrücken.

## Zusammenspiel mit Dependabot

Dependabot meldet Schwachstellen in Abhängigkeiten und öffnet
Sicherheitsaktualisierungen. Auto-Merge ist nach ADR-0013 nicht eingerichtet;
jede Aktualisierung durchläuft denselben Pflichtcheck wie jede andere Änderung.

Dependabots benutzerdefinierte Auto-Triage kann nach Patchverfügbarkeit filtern
und Alerts bis zur Patchverfügbarkeit zurückstellen. Sie bleibt hier nur eine
mögliche Ergänzung für eng begrenzte, bereits getrackte Alerts: Die Regel greift
vor Benachrichtigungen, kennt weder Trivy-/pnpm-Audit-Befunde noch die
pnpm-Veröffentlichungsquarantäne oder tatsächliche Erreichbarkeit. Es wird
deshalb keine breite Auto-Triage-Regel und kein permanentes Auto-Dismissal
eingeführt. Die getrennte Security-Debt-Synchronisation ist das führende
Tracking für alle Scannerquellen.

### Security-Debt-Issues

Die stabile Identität eines Findings lautet `Advisory/CVE + Ökosystem + Paket +
Manifest`. Ein versteckter `security-debt-key` im Issue macht die Identität
maschinenlesbar; Titel oder frei formulierter Text sind kein Deduplizierungs-
schlüssel.

Das Issue enthält mindestens Advisory/CVE, Paket und betroffene Version,
Severity, Runtime-/Development-Scope, Patchstatus, bekannte Erreichbarkeit,
Grund der Zurückstellung, ersten und letzten Fund, `next_review_at`, die
Umsetzungsfrist nach Fixverfügbarkeit sowie Links zu Scan, PR und
Ownerentscheidung. Der automatisierte Block wird aktualisiert, die manuelle
Risikoeinordnung bleibt erhalten.

Eine Zurückstellung erfordert eine ausgefüllte Begründung. Meldet ein Scanner
eine Fixversion zu einem bisher als „Kein Fix veröffentlicht“ eingestuften
Befund, setzt die Synchronisation die Einstufung auf `needs-assessment` und
entfernt die Zurückstellungslabel. Die Verwendbarkeit wird anschließend
nach den Kriterien aus [ADR-0018](../architecture/decisions/ADR-0018-befristete-security-zurueckstellung.md)
bewertet.

Eine automatische Zurückstellung setzt ein offenes Issue, einen eindeutigen
Scanner-Scope, die erfolgreiche Prüfung seiner bisherigen Quellen und einen
fristgerechten nächsten Termin voraus. Ohne Fix rechnet die Synchronisation
ab der dokumentierten letzten Risikoprüfung oder ab dem ersten Fund. Eine
Quarantäne-Zurückstellung endet zum belegten Quarantäneende. Für `fix-ready`
sind eine gemeldete Fixversion, das bestätigte Datum der Verwendbarkeit und
ein Link zum Nachweis erforderlich. Die Synchronisation prüft diese Angaben
auf Vollständigkeit. Die Registry-Quarantäne, Consumer-Kompatibilität und
Frozen-Installation werden weiterhin fachlich qualifiziert. Ihre technische
Automatisierung ist ein späterer Schritt.

Die Synchronisation läuft geplant, nach einem Push oder manuell ausschließlich
auf `main`, solange `main` der Default-Branch ist. Jeder Job verwendet den von
GitHub ausgewiesenen Commit des Ereignisses. Vor dem ersten schreibenden Lauf
wird der Dry-run geprüft. Ein Issue wird geschlossen, wenn alle früher
meldenden Scanner erfolgreich erneut geprüft wurden und den Befund nicht mehr
melden. Bei erneutem Fund wird dasselbe Issue wieder geöffnet.

Der Workflow scannt das Lockfile einschließlich Entwicklungsabhängigkeiten.
Ein Trivy-Bericht muss das erwartete Lockfile oder die konkrete Image-ID
und die erwarteten über Paketlisten belegten Scanobjekte enthalten. Beim
Backend gehören OS- und Node-Pakete dazu.
Ein Bericht ohne Befunde kann vollständig sein, ein Bericht ohne die
erwarteten Paketlisten bricht die Synchronisation ab. Für lokale CLI-Läufe
erhalten Image-Berichte zusätzlich zum Quellnamen die erwartete Image-ID
als vierten Teil von `--trivy=DATEI::MANIFEST::QUELLE::IMAGE_ID`.

#### Synchronisation prüfen und aktivieren

**Ziel:** Der Workflow `Security-debt tracking` liest reale Scannerberichte,
zeigt einen nachvollziehbaren Synchronisationsplan und schreibt erst nach
Ownerfreigabe deduplizierte Issues. Der Ablauf gilt nur für DEV/CI auf dem
Default-Branch. Er verändert weder TST noch PRD und löst kein Deployment,
Release oder Merge aus.

Voraussetzungen sind ein erfolgreicher Default-Branch-Stand, aktivierte
GitHub Actions und die dokumentierten Labels `security`,
`security-deferred`, `fix-unavailable`, `fix-quarantined`, `fix-ready` sowie
genau ein passendes `severity:*`-Label. Beide Jobs verwenden den regulären
`GITHUB_TOKEN` mit `contents: read` und `issues: write`. Die Issue-Berechtigung
ist für den separat freizugebenden Schreibmodus vorgesehen. Ausschließlich
`dependency findings` erhält zusätzlich `vulnerability-alerts: read`, um
Dependabot-Alerts zu lesen. Der Workflow benötigt keine zusätzlichen Tokens
oder Secrets. [GitHub Actions – Token-Berechtigungen](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions)

1. Die Repositoryvariable `SECURITY_DEBT_APPLY` nicht anlegen oder auf einen
   Wert ungleich `true` setzen.
2. Unter **Actions → Security-debt tracking → Run workflow** einen manuellen
   Lauf auf dem Default-Branch starten.
3. Beide Jobs prüfen. Erwartet sind erfolgreiche Scanner und eine JSON-Liste
   der geplanten Aktionen im Log. Es dürfen noch keine Issues erstellt,
   geändert, geöffnet oder geschlossen werden.
4. Bei Scanner-, Parser-, Deduplizierungs- oder Berechtigungsfehlern stoppen.
   Nicht durch eine Ignore-, Alters- oder Dismissal-Ausnahme fortsetzen. Den
   Bericht und das vorhandene Tracking zuerst korrigieren. Ein erfolgreicher
   lokaler Abruf mit Benutzerrechten belegt nicht, dass der Job-Token die
   [Dependabot-Alerts](https://docs.github.com/en/rest/dependabot/alerts#list-dependabot-alerts-for-a-repository)
   lesen darf. Dafür ist der Dry-run auf GitHub erforderlich. Bei HTTP 403
   in der Phase `dependabot` den fehlgeschlagenen REST-Abruf und die
   effektiven Token-Berechtigungen diagnostizieren. Wenn verfügbar,
   `X-Accepted-GitHub-Permissions` auswerten. Tokens und Alert-Inhalte bleiben
   aus dem Log. Der Abruffehler stoppt den Lauf vor der Planung.
5. Den Plan gegen Scannerstand, bestehende Issues, Ausschlusskriterien und
   Fristen aus ADR-0018 prüfen. Erst nach ausdrücklicher Ownerfreigabe die
   Actions-Repositoryvariable `SECURITY_DEBT_APPLY` exakt auf `true` setzen.
6. Den Workflow erneut manuell ausführen. Erwartet sind `created`, `updated`,
   `reopened` oder `closed` mit der jeweiligen Issue-Nummer.
7. Unter **Issues** prüfen: je stabiler Identität höchstens ein offenes Issue,
   automatischer Scannerblock aktuell, manuelle Risikoeinordnung unverändert
   und Labels passend zum Zustand.

Der Workflow läuft für Dependencies stündlich zur Minute 17 und für DEV-Images
täglich um 01:43 UTC. Zusätzlich laufen beide Jobs nach einem Push auf `main`.
GitHub kann geplante Läufe verzögern. Ein abgelaufener Prüfzeitpunkt hebt eine
Zurückstellung auf; eine Verzögerung ist keine Fristverlängerung.

#### Große Pläne und Wiederanlauf

Der Dependabot-Endpunkt verwendet Cursor-Paginierung über den
`Link`-Header. Beide Zustände `open` und `auto_dismissed` bleiben im
Abruf enthalten. Ein expliziter `page`-Parameter erzeugte im Lauf
45028255836 HTTP 400. Der gemeinsame Client folgt jetzt ausschließlich
Folgelinks zur selben GitHub-API und demselben Endpunkt mit unveränderten
Filtern. GitHub liefert auch Folgelinks mit der numerischen Repository-ID.
Der Client akzeptiert für dieselbe Ressource `/repositories/{id}/issues`
oder `/repositories/{id}/dependabot/alerts`, wenn die ID zuvor über
`GET /repos/{owner}/{repo}` mit passendem `full_name` bestätigt wurde.
Die Identität wird pro Client zwischengespeichert. Zusätzliche Querywerte
sind auf geprüfte Pagination-Parameter beschränkt. Nur Issue-Listen dürfen
eine Seitenzahl mit `page` verwenden. Ein fehlgeschlagener
Teilabruf stoppt die Planung.
[GitHub – Pagination](https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api)
[GitHub REST – Dependabot Alerts](https://docs.github.com/en/rest/dependabot/alerts#list-dependabot-alerts-for-a-repository)

Bei API-Fehlern enthält die Laufzusammenfassung Methode, bereinigten
Endpunkt, Status, Fehlerphase und eine geprüfte Request-ID. Nur explizit
freigegebene Standardfehlermeldungen werden übernommen. Weitere
Antwortfelder und unbekannte Meldungen werden ausgelassen.

- **Schreibbudget.** Standardmäßig verarbeitet jeder Sync-Job Batches zu 10
  Aktionen mit höchstens 40 HTTP-Schreibversuchen insgesamt. `--batch-size`
  erlaubt 1 bis 25, `--max-writes` 1 bis 100. Retries zählen zum Schreibbudget.
  Ein Workflowlauf mit beiden Jobs hat mit Standardwerten eine Obergrenze
  von 80 Schreibversuchen. Nach einem unvollständigen Dependency-Job entfällt
  der Image-Job in diesem Lauf. Der separate Image-Zeitplan bleibt wirksam.
  Updates, Wiederöffnungen und belegte Schließungen haben Vorrang vor neuen
  Issues. Unveränderte Befunde erzeugen keine PATCH-Anfrage allein für einen
  neueren Zeitstempel oder Run-Link. Das Issue behält den zuletzt publizierten
  Nachweis, die Laufzusammenfassung zählt alle aktuell erkannten Befunde.
- **Laufzeit.** Workflowläufe desselben Repositorys sind serialisiert, ein
  laufender Sync wird durch einen neu geplanten Lauf nicht abgebrochen. Bei
  gemeinsamen Läufen folgt der Image-Job auf den Dependency-Job. Er startet
  nach einem erfolgreichen oder planbedingt übersprungenen Dependency-Job.
  Pro Sync stehen 150 Sekunden für API-Aufrufe und Wartezeiten zur Verfügung,
  pro Anfrage höchstens 10 Sekunden. Das Sync-Schrittlimit beträgt vier
  Minuten. Zwischen Schreibanfragen liegt mindestens eine Sekunde.
- **API-Limits.** Bei primärem HTTP 403/429 mit Restbudget null beachtet der
  Client das Reset-Datum. Bei sekundärem 403/429 wartet er mindestens bis
  zum gültigen `Retry-After`. Ohne Wartehinweis beginnt der exponentielle
  Backoff bei 60 Sekunden. Ein gegebenenfalls späterer Reset geht vor.
  Pro Anfrage sind höchstens zwei Retries im Zeit- und Schreibbudget zulässig.
  Temporäre Lese- und Transportfehler werden mit kurzem Backoff wiederholt.
  Authentifizierungs- und gewöhnliche Berechtigungsfehler führen zum Abbruch.
  [GitHubs REST-Rate-Limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
- **Unklare Schreibantwort.** Bei Netzwerk- oder Serverfehlern nach einem
  Schreibversuch liest der Client den GitHub-Zustand erneut. Bei positiver
  Bestätigung zählt die Aktion als ausgeführt. Ein unbestätigtes Ergebnis
  stoppt den Lauf. Insbesondere wird keine zweite POST-Anfrage mit dem
  unbestätigten Create im selben Lauf gesendet.
- **Wiederanlauf.** Vor einem Neustart nach unbestätigtem Create prüft der
  Projekteigentümer den im Log angegebenen Finding-Schlüssel im tatsächlichen
  Issue-Bestand. Anschließend erzeugt ein neuer Lauf den Plan aus frischen
  Scans und dem aktuellen Bestand. Vor jedem Create-Batch wird der Bestand
  erneut einschließlich geschlossener Issues gelesen. Vor PATCH wird der
  betroffene Issue-Stand abgeglichen. Änderungen seit Planung führen zum
  Abbruch und bleiben erhalten. Die API bietet für Issues keine atomare
  Create-Operation nach Finding-Schlüssel. Der Abgleich und die
  Workflow-Serialisierung begrenzen die Gefahr durch verspätet sichtbare
  Ergebnisse oder parallele manuelle Änderungen.
- **Laufbericht.** Der Dry-run gibt den geplanten Aktionssatz als JSON aus.
  Der Schreibmodus protokolliert den Fortschritt nach jedem abgeschlossenen
  Batch.
  Beide Modi schreiben eine separate JSON-Zusammenfassung mit Phase, Anzahl
  erkannter Findings, geplantem und verbleibendem Umfang, Erfolgen je
  Aktionstyp, tatsächlichen Schreibversuchen, Retries und Abbruchgrund.
  `complete` bedeutet im Dry-run vollständig geplante Aktionen und im
  Schreibmodus bestätigte Erledigung aller geplanten Aktionen.
  `partial` (Exit 3) kennzeichnet offene Aktionen nach Fortschritt oder
  erreichtem Schreibbudget. `failed` (Exit 1) kennzeichnet einen Fehler
  vor bestätigtem Fortschritt. Prüfe vor einem neuen Lauf die Phase,
  den Grund und gegebenenfalls den Schlüssel der ersten offenen Aktion.
  Scannerfehler und fehlende Scannerabdeckung erlauben keine Schließung.

**Fehlerbehandlung:** Ein roter Lauf oder ein doppelter Schlüssel ist kein
sauberer Scan. In diesem Zustand dürfen Issues nicht manuell als erledigt
geschlossen und Befunde nicht automatisch zurückgestellt werden. Zuständig
sind der Beitragende der Änderung und der Projekteigentümer im Review.

**Rollback:** `SECURITY_DEBT_APPLY` löschen oder auf einen anderen Wert als
`true` setzen. Der nächste Lauf ist dann wieder read-only. Bereits erstellte
Issues bleiben als Nachweis bestehen und werden nicht automatisch gelöscht.
Der Workflow und sein Skript können anschließend gemeinsam revertiert werden;
ohne funktionierende Synchronisation gilt keine automatische Zurückstellung
als nachgewiesen.

Pflegeverantwortlich ist der Projekteigentümer. Prüfstand ist der 2026-11-11.
Bei Änderungen am pnpm-Audit-/Trivy-/Dependabot-Schema, an Issuefeldern,
Fristen, GitHub-Berechtigungen oder Schedules sind Parser, Tests, diese
Anleitung und ADR-0018 gemeinsam zu prüfen.

Die GitHub-Preset-Regel **Dismiss low impact issues for development-scoped
dependencies** muss für dieses Repository deaktiviert sein und deaktiviert
bleiben. Das ist die verbindliche Eigentümerentscheidung aus
[#46](https://github.com/tomas-fuerl/SoSeBaMa/issues/46): Abhängigkeiten aus
Build-, Test-, Browser-, Analyse- und Supply-Chain-Werkzeugen gelten nicht
pauschal als sicherheitsirrelevant, weil sie Repositoryinhalte verarbeiten und
in CI beziehungsweise in der Lieferkette ausgeführt werden.

Damit gelten für `development`-scoped Abhängigkeiten dieselben
Bewertungsgrundsätze wie für andere Befunde:

- Alerts bleiben sichtbar und werden nicht allein wegen ihres Scopes
  automatisch verworfen.
- Jeder Befund wird nach Schweregrad, Ausnutzbarkeit, Patch-Verfügbarkeit und
  tatsächlicher Erreichbarkeit bewertet.
- Ein irrelevanter Befund darf weiterhin bewusst manuell oder durch eine
  hinreichend spezifische, dokumentierte Regel behandelt werden.
- Eine spätere Automatisierung muss enger als der Development-Scope gefasst
  sein und darf relevante Supply-Chain-Befunde nicht verdecken.

Der Trivy-Lauf über das Lockfile bleibt davon unabhängig verpflichtend. Er
erkennt Befunde auch dann, wenn GitHub keinen Alert oder keine
Sicherheitsaktualisierung erzeugt. Beim Befund aus
[#32](https://github.com/tomas-fuerl/SoSeBaMa/issues/32) hatte die frühere
Preset-Regel den Alert zweimal automatisch verworfen; diese Erkennungslücke ist
der konkrete Anlass für die jetzige Policy.

Die Einstellung liegt außerhalb des versionierten Repositoryinhalts. Zur
Kontrolle in GitHub **Settings → Advanced Security → Dependabot rules** öffnen
und beim genannten Preset den Zustand **Disabled** prüfen. Nach jeder Änderung
von Dependabot-Regeln ist diese Kontrolle zu wiederholen und im zugehörigen
Issue oder Pull Request zu protokollieren.

Technischer Nachweis: Am 2026-10-02 wurde die zuvor aktive Preset-Regel in der
GitHub-Oberfläche deaktiviert. GitHub bestätigte das Speichern und zeigte den
Regelzustand anschließend als **Disabled** an.

## Bereinigte Browserlaufzeit ab 2026-11-11

Der Projekteigentümer hat den zusätzlichen Scope eines separat qualifizierten,
bereinigten Browser-Testimages im Chat ausdrücklich freigegeben. Das ist
**keine neue Risikoakzeptanz**. Der lokale Änderungskandidat aus
[#65](https://github.com/tomas-fuerl/SoSeBaMa/pull/65) erweitert vorhandene
Docker-/Prüfpfade statt einen zweiten Smoke oder eigenen Browserinstaller
einzuführen. Anleitung, Alternativen und Pflege:
[Browserlaufzeit](BROWSER-RUNTIME.md).

`containers/browser.Dockerfile` verwendet den unveränderten Herstellerpin
aus `containers/browser-runtime.json` als Quelle. Die gezielten Ubuntu-Fixes
`apt=2.8.4ubuntu0.1` und `libapt-pkg6.0t64=2.8.4ubuntu0.1` korrigieren die
zwei APT-Zeilen. Nicht benötigte globale npm-/Yarn-Pakete werden entfernt.
`libpcre2-8-0=10.42-4ubuntu2.2` korrigiert zusätzlich sieben im ersten
bereinigten Kandidaten gefundene fixbare MEDIUM-Zeilen. Auch hier wird ein
Distributionsfix verwendet, kein ungeprüfter Bibliotheksaustausch.
Eine neue `scratch`-Stufe übernimmt nur das fertige Dateisystem. Browser,
Systembibliotheken, Lizenzen und OS-Paketdatenbank bleiben erhalten; alte
Hersteller-/Buildschichten werden nicht in das neue Image übernommen.

Anlass sind zusätzlich drei HIGH-Secret-Verdachtsmeldungen aus dem
[veröffentlichten Hersteller-Scan](https://github.com/tomas-fuerl/SoSeBaMa/actions/runs/42872545541/job/130027267810)
in npm-Cache-/Logdateien. Sie sind im vereinigten Hersteller-Dateisystem
nicht mehr vorhanden, aber aus früheren Schichten potenziell extrahierbar.
Das folgt aus der Dateinameninventur und der getrennten Secret-Zusammenführung
im [Trivy-0.74-Quellcode](https://github.com/aquasecurity/trivy/blob/v0.74.0/pkg/fanal/applier/docker.go#L103-L185).
Keine Aussage zur Token-Gültigkeit, kein Fehlalarm-/Waiverstatus und keine
Tokenwerte werden dafür benötigt. Nur eine weitere Löschschicht wäre keine
ausreichende Bereinigung.

CI baut das eigene Testimage und bindet blockierenden Vulnerability-Scan,
blockierenden Secret-Scan und Chromium-Smoke an **dieselbe lokale Image-ID**.
Der bestehende Sichtbarkeitspfad berichtet zusätzlich HIGH/CRITICAL ohne
`ignore-unfixed`. Kein `continue-on-error`, keine neue Ignore-Ausnahme und
keine Erleichterung der Anwendungs-/Lockfile-/CodeQL-Gates. Die bisher nur
berichteten Browser-CVEs erhalten damit ein zusätzliches Gate statt einer
pauschalen Fortsetzung der alten Ausnahme.

Vor der Qualifikation: frischer Build, vollständiger Secret-Scan, fixbare
HIGH/CRITICAL, Sichtbarkeit ohne Unfixed-Filter, Dockerfile-Konfiguration,
Policy-/Repositorytests und drei Chromium-Smokes mit den bestehenden
Härtungs-/Netzgrenzen. Ein lokaler amd64-Nachweis ist weder native arm64-
Qualifikation noch veröffentlichter Final-Head-/AP-01-/TST-/PRD-Nachweis.
Die unten unverändert dokumentierte befristete Ownerentscheidung gilt nur
für das alte Herstellerartefakt und wird nicht auf neue Befunde übertragen.
Zum Zeitpunkt dieser Browser-Qualifikation war Minimatch separat offen.
Die reguläre Installation und das befundfreie Audit sind im Abschnitt
zur Qualifikation der Minimatch-11-Overrides dokumentiert.

### Lokaler Qualifikationsnachweis vom 2026-11-11

Geprüft ist der **amd64-Kandidat**, lokale Image-ID
`sha256:0fbc97c45435bff1f7c2d066981e5abc9330516e721ad93f0958c11d92a339a1`.
Trivy 0.74.0, Datenbank aktualisiert am 2026-11-10 um 19:01 UTC und frisch
bezogen am 2026-11-11. Vollständiger Scan ohne Severity-/Unfixed-Ausblendung:

- 0 fixbare Schwachstellen, auch unterhalb von HIGH.
- 0 Secret-Treffer über alle Schweregrade; keine zusätzliche Ignore-Regel.
- Weiterhin 2 HIGH-Paketzeilen ohne angebotenen Distributionsfix:
  `CVE-2025-3887` in `gstreamer1.0-plugins-bad` und
  `libgstreamer-plugins-bad1.0-0`. Außerdem 602 MEDIUM und 51 LOW ohne
  ausgewiesene Fixversion. Nicht als behoben, harmlos oder neu akzeptiert
  behandeln; die bestehende Unfixed-Policy und Sichtbarkeit gelten weiter.

Der OS-Paketbestand bleibt erkannt. Die sieben Hersteller-Dateisystemschichten
kommen in den zwei neuen Runtime-Schichten nicht vor. Rezept-Hash und
Herstellerpin stimmen mit den erwarteten Buildmarkern überein. Das ist ein
lokaler Artefaktnachweis, kein veröffentlichter Multi-Arch-Digest.

Frozen-Installation und serieller `pnpm check` unter Node 24.21.0 /
pnpm 11.18.0 / Vitest 4.1.12 bestehen mit **195 Tests**, Build, Format, Lint,
Types, Lizenzen und 53 Markdown-Dateizielen. Eine vorherige Wiederholung
parallel zum kalten Imagebuild scheiterte an einem bestehenden 5000-ms-
Architekturtestlimit; die unveränderte serielle Wiederholung besteht.
Keine Anpassung von Testlimits oder Gates.

Alle drei Dockerfiles melden 0 HIGH/CRITICAL-Konfigurationsbefunde. Acht
Containerpolicytests bestehen zusätzlich unter Hostnode 24.18.1 /
Vitest 4.1.11; das ist ausdrücklich kein gepinnter CI-Nachweis. Die drei
vorhandenen Chromium-Smokes mit frisch installiertem Playwright 1.65.0
bestehen auf der oben genannten gescannten Image-ID. Nicht-Root, effektive
Capabilitymenge 0 und `no-new-privileges` sind bestätigt; Gateway erreichbar,
Internet und Hosteingang nicht erreichbar. APT-/PCRE2-Versionen und entfernte
globale npm-Pakete wurden am finalen Image geprüft.
Abschließende Health-/HTTP-/Logprüfungen und DEV-Cleanup bestehen; temporäre
Prüfvolumes und der isolierte Abhängigkeitssnapshot sind entfernt.

Noch erforderlich: Veröffentlichung und GitHub-Checks auf dem tatsächlichen
neuen PR-Head. Der grüne Lauf auf `e2f117f` prüft den Vorgänger und ist dafür
kein Ersatz. Keine AP-01-, native-arm64-, TST- oder PRD-Abnahme ableiten.

## Historisch: nichtblockierender Scan des direkten Herstellerimages

Der folgende Abschnitt beschreibt den vor der Bereinigung freigegebenen
Herstellerstand. Der neue Kandidat verwendet ihn nur noch als Buildquelle;
er führt das daraus bereinigte und separat gescannte Testimage aus.

Der Scan des Playwright-Testimages läuft mit `exit-code: 0`. Das ist eine
Eigentümerentscheidung, keine Nachlässigkeit.

Der erneute Scan am 2026-11-10 gegen den aktuellen offiziellen
Multi-Arch-Digest
`mcr.microsoft.com/playwright:v1.65.0-noble@sha256:6e3fb709361521eb27161606e6da6d2674e5e89fa16516cb37d6fdd91372273d`
meldet bei `CRITICAL,HIGH` und `ignore-unfixed: true` folgende **fixbare**
Befunde:

| Paket | Befunde |
| --- | --- |
| `brace-expansion` 5.0.9 | 2 × HIGH; Fix 5.0.11 |
| `undici` 6.28.0 | 4 × HIGH; Fix 6.29.1 |
| Ubuntu `apt` und `libapt-pkg6.0t64` 2.8.3 | je 1 × HIGH (`CVE-2026-109518`); Fix 2.8.4ubuntu0.1 |

Sechs Befunde liegen im **gebündelten npm** des Images — dieselbe Klasse wie
beim Node-Basisimage. Ein abgeleitetes, gezielt gepatchtes oder um npm
bereinigtes Testimage wäre technisch möglich, benötigt aber eigene
Kompatibilitäts-, Herkunfts- und Sicherheitsnachweise. Es ist keine bereits
umgesetzte Alternative. Zwei Befundzeilen betreffen dagegen
Ubuntu-APT und liegen **außerhalb** des npm-Bundles. Weder APT noch npm werden
vom Browser-Smoke aufgerufen. Er laedt nur lokal erzeugte Inhalte ueber HTTP
im internen Netz; Paketinstallation und Repositoryzugriffe finden dort
nicht statt. Eine pauschale Uebertragung der bisherigen Ownerentscheidung
auf neue Systempakete ist trotzdem nicht vorgesehen.

Der vorher offene OpenSSL-Befund `CVE-2026-84782` aus dem 1.62.1-Image wird
im aktuellen Image nicht mehr gemeldet; auch fixbare CRITICAL- oder
Brotli-Befunde wurden im 1.65.0-Scan nicht gefunden. Das zwischenzeitlich
gepruefte 1.64.0-Image wurde wegen zusaetzlicher Systempaketbefunde nicht
uebernommen.

Die Entscheidung stützt sich auf vier Punkte:

1. Das Image ist ein **reines Testartefakt** und in keinem ausgelieferten
   Container enthalten. Weder `backend.Dockerfile` noch `web.Dockerfile`
   beziehen sich darauf.
2. Der Smoke ruft `node_modules/.bin/playwright` direkt auf. **npm und APT
   werden nicht ausgeführt**; im regulären Testablauf ist kein Aufruf der
   betroffenen Paketverwaltungsfunktionen festgestellt. Das ist kein
   allgemeiner Beweis der Unausnutzbarkeit.
3. Der Container läuft unprivilegiert, mit read-only Root-Dateisystem, ohne
   Capabilities, im `internal`-Netz ohne externen Netzzugang, ohne Docker-Socket
   und ohne Hostnetz. Diese Isolation reduziert das Risiko, beseitigt es nicht.
4. Die befristete Nutzung vermeidet einen eigenen Testimage-Build, ohne
   die bekannten Befunde unsichtbar zu machen. Eigener Fixbuild und Warten
   auf einen korrigierten Herstellerstand bleiben mögliche Alternativen.

### Befristete Owner-Risikoakzeptanz vom 2026-11-10

Der Projekteigentümer hat im Chat nach Vorlage des genauen Geltungsbereichs
ausdrücklich erklärt: „ich akzeptiere das Risiko in der Form.“ Damit ist die
Neubewertung der beiden APT-Fundzeilen entschieden. Der nichtblockierende
Scan selbst ist weiterhin keine Risikoentscheidung.

- **Geltungsbereich:** ausschließlich die acht oben beschriebenen fixbaren
  HIGH-Fundzeilen des exakt gepinnten Playwright-1.65.0-Testimages. Die
  bisherige npm-Behandlung wird ausdrücklich um die beiden APT-Zeilen
  (`CVE-2026-109518`) erweitert. Keine Anwendung auf nginx, Backend,
  andere Images, neue Schwachstellen oder den Minimatch-Befund.
- **Zulässiger Zweck:** isolierte lokale DEV-/CI-Browser-Smokes, keine
  Auslieferung als Anwendung oder Produktivcontainer. Keine produktiven Daten
  oder Secrets im Container; nur benötigte Testeingaben read-only einbinden.
- **Verbindliche Schutzmaßnahmen:** Nicht-Root, read-only Root-Dateisystem,
  keine Capabilities, `no-new-privileges`, kein Hostnetz oder Docker-Socket,
  internes Testnetz ohne externen Netzzugang. npm und APT nicht ausführen;
  keine Paketinstallation oder Registryabfragen im Browser-Smoke.
- **Restrisiko:** bekannte verwundbare Komponenten bleiben vorhanden. Isolation
  und Nichtverwendung reduzieren die erwartete Erreichbarkeit, beweisen aber
  keine vollständige Unausnutzbarkeit. Eine unerwartete Nutzung oder
  Schutzgrenzenverletzung könnte weiterhin die Test-/CI-Ausführung gefährden.
- **Transparenz:** Scan und Befundausgabe bleiben aktiv, keine neuen
  Ignore-Einträge und keine pauschale Development-Ausnahme. Technische
  Scannerfehler bleiben Fehler; nur die beschriebenen Befunde sind bewertet.
- **Ablauf:** erneute Bewertung spätestens am **2026-12-10**, ohne automatische
  Verlängerung. Verantwortlich ist der Projekteigentümer vor weiterer
  qualifizierender Nutzung oder Abnahme.
- **Vorzeitige Neubewertung:** jeder Imagewechsel, neue Befunde, betroffene
  Browserbibliotheken, geänderte Nutzung oder Schutzmaßnahmen. Bei einem
  nachgewiesenen Angriffspfad oder nicht mehr eingehaltenen Bedingungen gilt
  die Akzeptanz nicht weiter.
- **Rückkehrplan:** korrigierten Herstellerstand oder separat qualifiziertes
  eigenes Fiximage einsetzen, Paket-/Image-Kompatibilität und alle relevanten
  Scans/Smokes neu nachweisen. Bei Ablauf oder ungültigen Bedingungen darf die
  ungeklärte Nutzung nicht als Abnahmenachweis gelten; bis zur erneuten
  Entscheidung aussetzen. Kein Ersatz durch stilles Dismissal.

Diese Entscheidung ändert weder den produktiven Securitystandard noch andere
offene AP-01-Akzeptanzkriterien. GitHub-Pflichtchecks und Betriebsnachweise
auf dem finalen veröffentlichten Commit bleiben erforderlich.

### Warum Hauptversionen nicht gruppiert werden

Die beiden npm-Gruppen sammeln ausschließlich Neben- und Patchstände
(`update-types: [minor, patch]`). Eine Hauptversion kommt als eigener Pull
Request.

Der Grund ist eine beobachtete Blockade, kein Vorsichtsprinzip. In
[#38](https://github.com/tomas-fuerl/SoSeBaMa/pull/38) enthielt die
Entwicklungsgruppe sechs Aktualisierungen. Vier davon waren verträglich, aber
`typescript` sprang von `5.9.3` auf `7.0.2`, und `typescript-eslint` bricht
gegen diese Hauptlinie mit `typescript-eslint does not support TS 7.0` ab. Der
Pflichtcheck war damit rot, und die vier verträglichen Aktualisierungen ließen
sich nicht einzeln übernehmen: Eine Gruppe ist genau ein Pull Request.

Hauptversionen werden dadurch **nicht unterdrückt**. Sie werden einzeln
vorgelegt und einzeln entschieden — passend dazu, dass ein Hauptversionswechsel
nach [AP-01-COMPATIBILITY.md](../architecture/AP-01-COMPATIBILITY.md) einen
eigenen Kompatibilitätsnachweis benötigt.

### Bewusst ignorierte Hauptversionen

Zwei Abhängigkeiten sind an die fixierte Node-Hauptversion gekoppelt und
erhalten deshalb in `.github/dependabot.yml` eine `ignore`-Regel für
`version-update:semver-major`:

| Abhängigkeit | Ökosystem | Gekoppelt an |
| --- | --- | --- |
| `@types/node` | npm | `.node-version`, `engines.node` |
| `node` (Basisimage) | docker | `.node-version`, beide Dockerfiles |

Beide bewegen sich nur gemeinsam mit der Laufzeit. Ein isolierter Sprung wäre
entweder wirkungslos oder falsch: Typdefinitionen einer höheren Node-Linie
lassen Code gegen APIs typprüfen, die zur Laufzeit nicht existieren, ohne dass
eine Prüfung anschlägt.

**Bewusst in Kauf genommene Nebenwirkung.** Eine `ignore`-Regel gilt bei
Dependabot auch für Sicherheitsaktualisierungen. Hier ist das ohne Folge:
`@types/node` liefert ausschließlich Typdeklarationen und keinen ausgeführten
Code, und für Dockerfile-Basisimages erzeugt Dependabot ohnehin keine
Sicherheitsaktualisierungen. Beide bleiben zusätzlich durch die Trivy-Scans
abgedeckt, die diese Regel nicht kennen. Für andere Abhängigkeiten wäre eine
solche Regel nicht zulässig.

Ein gewollter Wechsel der Node-Hauptlinie ändert `.node-version`, die
`engines`-Angaben, beide Dockerfiles, `@types/node` und diese beiden
`ignore`-Regeln in einem Vorgang mit eigenem Nachweis.

## Ausnahmeverfahren

Ein Befund wird zuerst behoben. Eine Ausnahme ist die Rückfallposition.

1. Prüfen, ob ein Patch verfügbar ist. Wenn ja, wird aktualisiert. Zielversion
   ist der Kopf der betroffenen Patchlinie, nicht die im Advisory genannte
   Mindestversion: Ein Advisory kann revidiert werden, wenn sich ein Patch als
   unvollständig erweist.
2. Prüfen, ob eine gleichwertige Alternative ohne den Befund existiert.
3. Erst danach eine Ausnahme in [`.trivyignore.yaml`](../../.trivyignore.yaml)
   eintragen. Jeder Eintrag benötigt `id`, `statement` und `expired_at`.
4. Die Entscheidung des Projekteigentümers im zugehörigen Issue oder Pull
   Request verlinken; sie enthält die Angaben aus der
   [Projekt-Governance](../GOVERNANCE.md).

`expired_at` ist verpflichtend. Trivy lässt die Ausnahme danach automatisch
verfallen, sodass ein vergessener Eintrag wieder sichtbar wird. Ein Eintrag ohne
Ablaufdatum ist nach dieser Richtlinie unzulässig.

Kritische Befunde werden nach ADR-0013 nie ungeklärt weitergereicht. Eine
Ausnahme für einen kritischen Befund ist nicht vorgesehen.

## Wie CodeQL den Merge blockiert

Der Workflow analysiert lediglich; ein Sicherheitsbefund lässt den
Analysejob **nicht** fehlschlagen und erscheint deshalb auch nicht im
zusammenfassenden Pflichtcheck `quality`. GitHub führt Befunde in einem eigenen
Status `Code scanning results / CodeQL`.

Die Durchsetzung erfolgt daher über eine eigene Ruleset-Regel. Stand
2026-08-16 ist im Ruleset `Protect main` konfiguriert:

| Parameter | Wert |
| --- | --- |
| Regeltyp | `code_scanning` |
| Werkzeug | `CodeQL` |
| `security_alerts_threshold` | `high_or_higher` |
| `alerts_threshold` | `errors` |
| `enforcement` | `active`, ohne Bypass-Actors |

**Diese Regel ist nicht Teil des Repositoryinhalts.** Sie lässt sich nicht über
einen Pull Request wiederherstellen und geht bei einem Revert nicht mit
verloren, kann aber ebenso unbemerkt entfernt werden. Der Zustand ist deshalb
bei jeder Änderung der Rulesets zu prüfen:

```sh
gh api repos/tomas-fuerl/SoSeBaMa/rulesets/20240280 \
  -q '.rules[] | select(.type=="code_scanning") | .parameters.code_scanning_tools[]'
```

## Verifikation

1. Den Pull Request öffnen und den Pflichtcheck `quality` abwarten. Er fasst
   `repository`, `containers`, `dependencies` und `code-scanning` zusammen.
   CodeQL-Sicherheitsbefunde wirken getrennt davon über die oben genannte
   Ruleset-Regel.

2. Bei Bedarf einen Scan lokal wiederholen. Der folgende Befehl benötigt eine
   laufende lokale Docker-Engine und verändert nichts:

   ```sh
   docker run --rm --volume "$PWD:/repo:ro" --workdir /repo \
     aquasec/trivy:0.74.0 fs --scanners vuln \
     --severity CRITICAL,HIGH --exit-code 1 --ignorefile .trivyignore.yaml .
   ```

   Erwartet wird Exit-Code `0`. Ein Befund nennt Paket, Version und Kennung.

3. CodeQL-Ergebnisse stehen ausschließlich in der Code-Scanning-Ansicht des
   Repositorys. Sie werden nicht lokal reproduziert.

## Fehlerbehandlung

- **Neuer CRITICAL- oder HIGH-Befund:** Nach dem Verfahren oben vorgehen. Der
  Schweregrad wird nicht herabgesetzt und die Prüfung nicht übersprungen, um
  einen Lauf grün zu bekommen.
- **Trivy-Datenbank nicht erreichbar:** Der Lauf endet mit einem Fehler. Der
  unveränderte Lauf wird wiederholt. Ein Netzwerkfehler ist kein bestandener
  Scan; die Prüfung wird dafür nicht abgeschaltet.
- **CodeQL meldet einen Befund:** Vor dem Merge bewerten. Ein Fehlbefund wird in
  der Code-Scanning-Ansicht mit Begründung geschlossen, nicht durch Entfernen
  der Sprache aus der Matrix.
- **Abgelaufene Ausnahme:** Der Befund schlägt wieder fehl. Das ist beabsichtigt.
  Die Ausnahme wird neu bewertet, nicht ohne Prüfung verlängert.
- **Sichere Abbruchbedingung:** Bei unklarer Lage wird nicht gemergt und die
  Bewertung dem Projekteigentümer vorgelegt.

## Rollback

Die Prüfungen erzeugen keine Daten- oder Laufzeitfolgen. Ein Rückbau besteht aus
dem Revert der Workflow-, Ausnahme- und Dokumentationsänderung. Bereits
aufgelöste Abhängigkeiten und gebaute Images bleiben davon unberührt.

## Pflege

Der Projekteigentümer prüft diese Anleitung bei jeder Änderung der Scanner, der
Schweregradgrenzen, des Ausnahmeverfahrens und bei der Einführung der nächtlichen
oder der Releasekandidatenstufe.
