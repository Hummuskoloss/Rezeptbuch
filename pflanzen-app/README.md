# Pflanzen-Gießplan

Gieß-App für Zimmerpflanzen, die in Claude läuft: Pflanzen per Foto erkennen, Gießrhythmus für Sommer und Winter, Menge in Gläsern, Verlauf und eine tägliche Push-Erinnerung, die nur kommt, wenn eine Pflanze dran ist.

## Eigene App einrichten

Öffne in deiner Claude-App einen neuen Chat und füg diesen Text ein:

```text
Bitte richte mir die Pflanzen-App als meine eigene App ein:

1. Hol dir die Datei pflanzen-app/pflanzen-giessplan.html aus dem öffentlichen GitHub-Repo https://github.com/Hummuskoloss/Rezeptbuch, Branch „pflanzen-app“ (z. B. mit git clone --depth 1 --branch pflanzen-app https://github.com/Hummuskoloss/Rezeptbuch).
2. Veröffentliche die Datei unverändert als neues Artifact mit dem Titel „Pflanzen-Gießplan“.
3. Gib dem Artifact danach genau diese Fähigkeiten (declare_capabilities):
{"db":{"rules":[{"path":"plants","read":"owner","write":"owner"}]},"user":{},"sample":{"images":true},"assets":{}}
4. Richte eine geplante Aufgabe „Pflanzen-Gießcheck“ ein: täglich um 7:42 Uhr in meiner Zeitzone, mit Push-Benachrichtigung. Jeder Lauf liest per mcp__claude-artifacts__db_list die Collection "plants" des neuen Artifacts (dessen Slug einsetzen). Fällig ist eine Pflanze, wenn nextDue <= heute. Fehlt nextDue: lastWatered + intervalWinter Tage, wenn lastWatered im November bis Februar liegt, sonst + intervalSummer Tage; ein späteres snoozedUntil hat Vorrang; ohne lastWatered ist sie fällig. Ist nichts fällig: keine Benachrichtigung, den Lauf nur mit „Heute nichts zu gießen.“ beenden. Ist etwas fällig: den Lauf mit einer Zeile von höchstens 200 Zeichen beenden, mit Menge in Gläsern, z. B. „💧 Heute gießen: Monstera 2 Gläser, Calathea 1 Glas · überfällig: Ficus 1½ Gläser (2 Tage)“. Keine Daten ändern, keine anderen Dienste nutzen.
5. Schick mir zum Schluss den Link zur App.
```

Deine Pflanzen liegen dann nur in deiner eigenen App. Wer die App eines anderen über einen Link öffnet, sieht dort keine fremden Pflanzen, sondern genau diesen Text zum Kopieren.

## Aktualisieren

Gibt es eine neue Version, reicht in Claude: „Aktualisiere meine Pflanzen-App mit der neuesten Version aus https://github.com/Hummuskoloss/Rezeptbuch, Branch pflanzen-app.“
