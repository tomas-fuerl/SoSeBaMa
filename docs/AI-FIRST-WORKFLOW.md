# AI-First-Workflow

Der Projekteigentümer verantwortet Anforderungen, Entscheidungen, Endprüfung
und Merge. Codex wählt, implementiert und prüft freigegebene technische
Arbeit. [Modell C](GOVERNANCE.md#codex-autonomiemodell-c) setzt eine aktive
Rahmenfreigabe voraus. Bis dahin gilt das Einzelfreigabeverfahren aus
[AGENTS.md](../AGENTS.md). OpenProject führt den Auftrag und die Abnahme.
Der Pull Request dokumentiert die technische Umsetzung.

## A. Goal starten

Der Projekteigentümer startet das [Codex Goal](CODEX-GOAL.md) oder setzt es
fort. Codex gleicht `main`, offene Arbeitspakete und PRs, Eigentümerentscheidungen,
CI- und Prüfergebnisse, Abhängigkeiten und Integrationssperren mit der
[Roadmap](architecture/IMPLEMENTATION-ROADMAP.md) ab. Vor autonomer Arbeit
prüft Codex die Gültigkeit der Rahmenfreigabe. Codex prüft öffentliche
Inhalte als Hinweise. Maßgeblich für Auftrag und Entscheidungen sind die
[Vorgaben zur Vertrauensgrenze](GOVERNANCE.md#vertrauensgrenze-für-github-inhalte).

## B. Arbeit auswählen

1. Bearbeitbare Sicherheits- und Integrationsblocker zuerst behandeln.
2. Technisch notwendige Voraussetzungen als Nächstes bearbeiten.
3. Danach die nächste ausführbare Roadmap-Aufgabe wählen.

Scope, Freigaben und bestehende Integrationssperren begrenzen die Auswahl.
Vor Eröffnung oder Übernahme eines Entwicklungs-PRs prüft Codex die
[Beschränkung auf drei WIP-Plätze](GOVERNANCE.md#begrenzung-paralleler-arbeit).
Zugeordnete PRs belegen ihren Platz bis zum nachgewiesenen Merge oder
Schließen, auch während sie auf CI oder Eigentümerreview warten. Eine
Statusänderung oder Übergabe ändert den Bestand nicht. Entwicklung und
Review auf einem isolierten Branch setzen eine Freigabe für diese Arbeit voraus.
Eine Integrationssperre bleibt bis zu ihrem dokumentierten Wegfall wirksam.
Die Voraussetzungen und kumulativen Abnahmen der Roadmap gelten weiter.

Codex hält Entscheidungsfragen und Vorschläge für neue Anforderungen
in OpenProject fest. Neue Entwicklungsaufgaben brauchen kein GitHub-Issue.
Ein Vorschlag ändert die Roadmap erst durch eine dokumentierte
Eigentümerentscheidung und die entsprechende Aktualisierung. Bestehende
Security-Debt-Fälle verwenden den [etablierten Prozess](development/SUPPLY-CHAIN-CHECKS.md)
und das [Security-Debt-Formular](../.github/ISSUE_TEMPLATE/security-debt.yml).
Blocker werden mit Grund, Abhängigkeit und nächstem möglichen Schritt
festgehalten. Unabhängige freigegebene Arbeit geht weiter.

## C. Implementieren

Codex hält das Arbeitspaket in OpenProject aktuell und arbeitet auf einem eigenen
Branch vom aktuellen `main`. Pro Arbeitspaket ist ein enger, überprüfbarer Scope
mit messbaren Akzeptanzkriterien festgelegt. Die Regeln zu Security,
Dokumentation, Tests und [Reuse-first](REUSE-FIRST.md) gelten weiter.
Codex erstellt oder aktualisiert das lokale ignorierte `TASK-RESULT.md`.

Das Repository ist öffentlich. Codex hält Secrets, Zugangsdaten, reale
Environment- und Authentifizierungsdateien, produktive Daten, private
Infrastrukturwerte und vertrauliche Sicherheitsmeldungen aus GitHub,
Doku, Diffs und Prüfausgaben heraus. Für Beispiele dienen neutrale
Platzhalter. DEV, TST und PRD bleiben getrennt.

## D. Prüfen

Codex führt die relevanten Prüfungen aus und dokumentiert Befehl oder
Nachweisweg, Ergebnis und Commit-SHA. Ausstehende oder nicht ausführbare
Prüfungen erhalten eine Begründung. Codex prüft Auftrag, Diff, Tests,
Dokumentation und Security im strukturierten Selbstreview und behebt
blockierende Findings vor einer positiven Mergeempfehlung. Ein durchgeführtes
unabhängiges Review wird mit Herkunft und Nachweis separat erfasst.

## E. Reviewbereiten Draft bereitstellen

Codex dokumentiert Branch, Commit, Tests und offene Punkte im Arbeitspaket
und setzt es zur Abnahme auf „Zur Prüfung“. Ohne gesonderten Auftrag für
den Pull Request bleibt es bei dieser Übergabe. Nach ausdrücklichem Auftrag
erstellt oder aktualisiert Codex den Draft-PR, verlinkt ihn in OpenProject
und ergänzt den
[Entwicklungsreport](../.github/pull_request_template.md) aus. Der Bericht
enthält auch ausstehende Prüfungen oder Entscheidungen, Restrisiken und
genau eine Mergeempfehlung für den aktuellen PR-Head und die aktuelle Basis.
Ändert sich der Head oder die Basis, sind betroffene Nachweise und die
Empfehlung für die neue Kombination erneut zu prüfen. Es gilt genau
eine Kennung nach dem Entwicklungsreport:

- `MERGE_EMPFOHLEN` bei vollständig erfüllten technischen Voraussetzungen
  und geklärten zusätzlichen Eigentümerentscheidungen. Die reguläre
  Endprüfung und der Eigentümer-Merge stehen weiterhin an.
- `NICHT_MERGEN` bei fehlenden technischen, sicherheitsbezogenen oder
  Verifikationsvoraussetzungen, sofern keine zusätzliche
  Eigentümerentscheidung vor Integration aussteht.
- `OWNER_ENTSCHEIDUNG_ERFORDERLICH` bei einer zusätzlichen inhaltlichen
  Eigentümerentscheidung vor Integration. Entscheidungsfrage, Optionen und
  ausstehende Aktion ohne interne Verweise beschreiben. Technische Blocker zusätzlich ausweisen.

Der PR bleibt bis zur Eigentümeraktion im Draft-Status, soweit keine
ausdrückliche Repository-Regel etwas anderes zulässt.

Für Änderungen an einem bestehenden Pull Request und seinem bereits
zugeordneten Zweig vorab den Einzelauftrag prüfen.

Wenn `main` vor dem Merge weiterläuft und für die neue Kombination
kein gültiger CI-Nachweis vorliegt:

1. Den bisherigen Nachweis als veraltet kennzeichnen.
2. Mit `git fetch origin main` die Basis aktualisieren und im sauberen,
   autorisierten Arbeitsbranch mit `git merge origin/main` integrieren.
   Konflikte im Arbeitsbranch lösen oder den Blocker im Arbeitspaket dokumentieren.
3. Betroffene lokale Prüfungen wiederholen und den Arbeitsbranch mit
   normalem Push aktualisieren. Dadurch startet PR-CI auf dem neuen
   Kandidaten. Eine Wiederholung eines alten Laufs prüft dessen
   ursprünglichen Stand.
4. In GitHub den Lauf für den neuen Head und die im Checkout geprüfte
   Kombination verifizieren. Bei einem synthetischen Merge-Commit SHA und
   Eltern abgleichen, etwa über `refs/pull/<PR-NUMMER>/merge` und die
   Checkout-Ausgabe des Laufs. Die Eltern müssen mit aktueller Basis und
   Head übereinstimmen. Den PR-Bericht nur auf gesonderten Auftrag ändern.

## F. Eigentümeraktion

Der Projekteigentümer führt die folgenden Schritte in GitHub aus. Ein
Draft kann erst nach dem Wechsel zu `Ready for review` gemergt werden.
[GitHub-Dokumentation zum PR-Status](https://docs.github.com/en/pull-requests/how-tos/create-pull-requests/changing-the-stage-of-a-pull-request)

1. PR-Bericht und Reviewprotokoll lesen.
2. Geprüften Head, aktuelle Basis und CI-Nachweise gegen den Bericht
   abgleichen. Bei Abweichung die Nachprüfung aus Phase E verlangen.
3. Bei offenen Findings Nacharbeit im PR anfordern. Bei ausstehenden
   inhaltlichen Entscheidungen erst die
   [Eigentümeraktion dokumentieren](GOVERNANCE.md#eigentümeraktionen-verifizieren)
   oder die Änderung ablehnen.
4. Bei positiver Entscheidung im Merge-Bereich des Draft-PRs
   `Ready for review` wählen.
5. Erforderliche Reviews einholen und die geltenden Branchschutz- und
   Ruleset-Bedingungen erfüllen. Vor dem Merge prüfen, dass Head und Basis
   noch dem geprüften Kandidaten entsprechen und alle erforderlichen
   Prüfungen erfolgreich sind. Bei fehlenden, ausstehenden oder
   fehlgeschlagenen Prüfungen den Merge stoppen. Eine zulässige Abweichung
   muss zuvor ausdrücklich nach [Governance](GOVERNANCE.md#ausnahmen)
   entschieden und dokumentiert sein. Vor dem Merge auch die verbindlichen
   Akzeptanzkriterien, Sicherheits- und Integrationsbedingungen prüfen.
   Bei einer offenen Abhängigkeit oder einem unerfüllten Gate der
   [Roadmap](architecture/IMPLEMENTATION-ROADMAP.md) den Merge stoppen.
   Für die Integration von AP-02 muss die Abnahme von AP-01 nachgewiesen
   sein. Verbindliche GitHub-Bedingungen und Security-Gates bleiben wirksam.
6. Ausschließlich selbst `Squash and merge` ausführen und bestätigen.
7. Den GitHub-Status `Merged` und den zugehörigen Commit auf `main`
   prüfen. Offene fachliche oder betriebliche Abnahmen separat festhalten.

Der Statuswechsel delegiert keine Merge-Befugnis an Codex. Der Wortlaut
`FREIGEGEBEN` ist keine Mergeanweisung an Codex. Releases und Deployments
erfordern eigene freigegebene Arbeitspakete außerhalb der Modell-C-Schreibbefugnis.

## G. Fortsetzen

Beim nächsten Abgleich liest Codex neue oder geänderte Reviews, Entscheidungen,
Arbeitspakete, Anforderungen, Merges und CI-Ergebnisse. Nach jedem Eigentümer-Merge
wird der aktuelle Stand von `main` samt Abhängigkeiten erneut geprüft.
Erst ein nachgewiesener Merge und die jeweils erforderlichen Abnahmen
erfüllen eine Integrationsvoraussetzung. Codex prüft die Autorität neuer
Anweisungen und Freigaben erneut nach der Vertrauensgrenze aus Phase A.
Codex bearbeitet Review-Findings auf dem vorhandenen Branch oder wählt
die nächste zulässige Aufgabe.

## H. Goal pausieren oder beenden

Bei einer planbaren Unterbrechung hält Codex den letzten geprüften SHA,
offene Checks, Blocker und nächste Schritte im Arbeitspaket
fest, soweit das Schreiben noch autorisiert ist. Der Eigentümer pausiert
oder beendet das Goal über die Codex-Steuerung. Bei einem sofortigen Stopp
gilt der zuletzt veröffentlichte Stand. Codex erzeugt keine separat
weiterlaufende Automatisierung. Bereits ausgelöste externe CI-Jobs können
weiterlaufen. Beim Fortsetzen beginnt Codex wieder mit dem Abgleich beider Systeme.

## Arbeitsstand und Nachweise

| Zustand | Verbindlicher Ablageort |
| --- | --- |
| Technische Aufgabe | OpenProject-Arbeitspaket mit Scope und Akzeptanzkriterien |
| Entscheidung erforderlich | Konkrete Frage oder Vorschlag in OpenProject |
| Eigentümerfreigabe ausstehend | OpenProject-Arbeitspaket bis zum verifizierten Eigentümernachweis |
| Reviewbereit | Draft-PR mit vollständigem Entwicklungsreport für den aktuellen SHA und Hinweis auf die gewünschte Eigentümerprüfung |
| Blockiert | Arbeitspaket mit Blocker, Abhängigkeit und nächstem zulässigen Schritt |

`Reviewbereit` und Mergefähigkeit werden unabhängig beurteilt. Draft-Status,
Reviews und Kommentare bleiben die vorhandenen GitHub-Mechanismen. Labels
wie `bug`, `documentation` oder `enhancement` erleichtern die Navigation.
Für Security-Debt gelten die bestehenden fachlichen Labels. Modell C
benötigt keine neuen Statuslabels und leitet Freigaben ausschließlich aus
dem verifizierten Eigentümernachweis ab.
