# ADR-0021: Nachweis der Rahmenfreigabe in OpenProject

- Status: Vorgeschlagen
- Datum des Entwurfs: 2026-12-20
- Entscheidung durch den Projekteigentümer steht aus.
- Arbeitspaket: Umstellung der Aufgabensteuerung auf OpenProject

## Kontext und Problem

[ADR-0019](ADR-0019-lokale-entwicklungszugaenge.md) verlangt einen
GitHub-Originalnachweis für autonome Schreibaktionen. Die Aufgaben und
Freigaben sollen künftig in OpenProject geführt werden. Der Wechsel der
Aufgabenverwaltung darf keine Schreibberechtigung erzeugen.

## Ziele und Nicht-Ziele

Der getrennte Schreibdienst muss eine menschliche Entscheidung in
OpenProject vor jeder einzelnen Aktion nachweisen können. Die Regeln für
Geräte, Schlüssel, Sperrung, Reviews und Merges bleiben bestehen. Dieser
Entwurf ändert weder aktive Zugänge noch die Rechte einer GitHub-App.

## Entscheidungskriterien und betrachtete Optionen

| Option | Prüfung und Widerruf | Betrieb, Kosten und Rückkehr |
| --- | --- | --- |
| Bisheriger GitHub-Nachweis | Bisherige Trennung und Tests bleiben erforderlich. | Keine neue Anbindung, aber Freigaben bleiben außerhalb der Aufgabenverwaltung. |
| Nachweise in beiden Systemen | Jede Abweichung oder fehlende Antwort sperrt die Aktion. | Zwei Quellen erfordern Abgleich, zusätzliche Tests und Pflege. |
| Originalnachweis in OpenProject | Stabile menschliche Identität, unveränderlicher Wortlaut und wirksamer Widerruf müssen nachgewiesen sein. | Ein zusätzlicher Lesezugang im getrennten Dienst. Vorhandene Aktionsprüfungen bleiben erhalten. Rückkehr zur Einzelfreigabe ist möglich. |

## Entscheidung und Begründung

Vorgeschlagen ist die dritte Option, damit der Auftrag und seine Grenzen
an einer Stelle prüfbar sind. Vor Annahme bleiben die Vorgaben von ADR-0019
verbindlich. Für einen Wechsel ist eine ausdrückliche Folgeentscheidung zum
Nachweisweg erforderlich. Der Eigentümer dokumentiert den neuen Geltungsbereich
und verknüpft die betroffenen Entscheidungen beidseitig.

## Folgen und Risiken

Die Assistenz darf den Eigentümernachweis weder selbst erzeugen noch ändern
können. Ein bearbeitbares Aufgabenfeld, die Zuweisung und der Name eines
Kontos reichen nicht aus. Der Dienst muss den unveränderlichen Wortlaut,
die eindeutige Identität und die Berechtigung am Original prüfen. Dazu
gehören Repository, Operation, Ziel, Umfang, Beginn, Prüftermin, Ablauf mit
Zeitzone und der aktuelle Widerrufsstand. Bei Zweifeln verweigert er die Aktion.

## Security sowie DEV/TST/PRD

Getrennte Identitäten, minimale Rechte und der unabhängige Sperrweg bleiben
Pflicht. Private Verweise und Nachweise gelangen nicht ins öffentliche
Repository. Weder produktive Daten noch Produktionszugänge sind zulässig.
Die Rahmenfreigabe umfasst keine Pull Requests, Merges oder Deployments.

## Migration, Verifikation und Rückbau

1. Bisherige Rahmenfreigaben vor einem Wechsel widerrufen. Kein altes
   Einverständnis automatisch übertragen.
2. In einer gesondert freigegebenen Testumgebung mit synthetischen Daten
   die zulässige Aktion, unberechtigte Akteure, nachträgliche Änderungen,
   falsche Ziele, Zeitgrenzen, Ausfall und Widerruf prüfen. Nach der Sperre
   darf auch ein bereits ausgegebenes Token keine weitere Aktion zulassen.
3. Der Eigentümer prüft die Nachweise und entscheidet über den Dienst.
   Erst nach wirksamer Regeländerung und gesonderter persönlicher
   Rahmenfreigabe dürfen autonome Schreibaktionen beginnen.
4. Zum Rückbau sofort sperren, laufende Berechtigungen widerrufen, die
   Sperre überprüfen und zur Einzelfreigabe zurückkehren. Ein Rückbau
   der Dokumentation erfolgt über einen geprüften Revert-PR.

## Offene Annahmen

Vor der Entscheidung sind die technische Unveränderlichkeit und
Identitätstrennung, die Auswirkungen auf den geplanten Schreibdienst,
die Verfügbarkeit der Schnittstelle sowie Lizenz- und Betriebsaufwand
zu belegen. Bis dahin bleibt der neue Schreibweg inaktiv.
