# ADR-0021: Nachweis der Rahmenfreigabe in OpenProject

- Status: Angenommen
- Datum: 2026-12-20
- Eigentümer: Projekteigentümer
- Geltungsbereich: Nachweis der Rahmenfreigabe für AP-00 bis AP-11
- Arbeitspaket: Umstellung der Aufgabensteuerung auf OpenProject

## Kontext und Problem

[ADR-0019](ADR-0019-lokale-entwicklungszugaenge.md) sah für autonome
Schreibaktionen eine Eigentümerentscheidung in GitHub vor. OpenProject führt
jetzt Aufgaben und Entscheidungen. Die Freigabe soll am selben Ort
überprüfbar sein. Die Übernahme der Aufgaben erteilt keine Schreibrechte.

## Ziele und Nicht-Ziele

Der getrennte Schreibdienst muss eine menschliche Entscheidung in
OpenProject vor jeder einzelnen Aktion nachweisen können. Die Regeln für
Geräte, Schlüssel, Sperrung, Reviews und Merges bleiben bestehen. Diese
Entscheidung ändert weder aktive Zugänge noch die Rechte einer GitHub-App.

## Entscheidungskriterien und betrachtete Optionen

| Option | Prüfung und Widerruf | Betrieb, Kosten und Rückkehr |
| --- | --- | --- |
| Bisheriger GitHub-Nachweis | Bisherige Trennung und Tests bleiben erforderlich. | Keine neue Anbindung, aber Freigaben bleiben außerhalb der Aufgabenverwaltung. |
| Nachweise in beiden Systemen | Jede Abweichung oder fehlende Antwort sperrt die Aktion. | Zwei Quellen erfordern Abgleich, zusätzliche Tests und Pflege. |
| Originalnachweis in OpenProject | Stabile menschliche Identität, unveränderlicher Wortlaut und wirksamer Widerruf müssen nachgewiesen sein. | Ein zusätzlicher Lesezugang im getrennten Dienst. Vorhandene Aktionsprüfungen bleiben erhalten. Rückkehr zur Einzelfreigabe ist möglich. |

## Entscheidung und Begründung

Der Projekteigentümer hat die dritte Option gewählt. OpenProject ist die
verbindliche Quelle für die Rahmenfreigabe. Dort lassen sich der Auftrag,
seine Grenzen und ein Widerruf gemeinsam prüfen. Ein zusätzlicher
Freigabeeintrag in GitHub ist nicht erforderlich.

Diese Entscheidung ersetzt in ADR-0019 ausschließlich die Vorgabe, den
Originalnachweis und die Akteur-ID für die Rahmenfreigabe aus GitHub zu
beziehen. Alle übrigen Schutzmaßnahmen bleiben bestehen. Der Dienst muss
weiterhin den Stand von `main` und die tatsächlichen GitHub-Ziele prüfen.

**Die Rahmenfreigabe bleibt inaktiv.** Bis zur technischen Abnahme des
getrennten Schreibdiensts und einer gesonderten persönlichen Freigabe
durch den Eigentümer gilt das Einzelfreigabeverfahren. Weder der Merge
dieser Entscheidung noch ein Eintrag der Assistenz aktiviert den Dienst.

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

## Offene Nachweise vor der technischen Abnahme

Zu belegen sind die Trennung der Identitäten, der Schutz vor nachträglichen
Änderungen und die Verfügbarkeit der Schnittstelle. Der Eigentümer prüft
auch Betriebsaufwand, Lizenzkosten und die Auswirkungen auf den Schreibdienst.
Ein fehlender Nachweis sperrt den automatischen Schreibzugriff.
