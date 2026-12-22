# Pflanzen-Gießplan

Gieß-App für Zimmerpflanzen, die in Claude läuft: Pflanzen per Foto erkennen, Gießrhythmus für Sommer und Winter, Menge in Gläsern, Lichtbedarf, Verlauf, Büro-Pflanzen, die nur an Werktagen fällig werden, und eine tägliche Push-Erinnerung, die nur kommt, wenn eine Pflanze dran ist.

## Eigene App einrichten

Öffne in deiner Claude-App einen neuen Chat und füg diesen Text ein:

```text
Bitte richte mir die Pflanzen-App als meine eigene App ein:

1. Hol dir die Datei pflanzen-app/pflanzen-giessplan.html aus dem öffentlichen GitHub-Repo https://github.com/Hummuskoloss/Rezeptbuch, Branch „pflanzen-app“ (z. B. mit git clone --depth 1 --branch pflanzen-app https://github.com/Hummuskoloss/Rezeptbuch).
2. Veröffentliche die Datei unverändert als neues Artifact mit dem Titel „Pflanzen-Gießplan“.
3. Gib dem Artifact danach genau diese Fähigkeiten (declare_capabilities):
{"db":{"rules":[{"path":"plants","read":"owner","write":"owner"}]},"user":{},"sample":{"images":true},"assets":{}}
4. Richte eine geplante Aufgabe „Pflanzen-Gießcheck“ ein: täglich um 7:42 Uhr in meiner Zeitzone, OHNE automatische Benachrichtigung am Ende eines Laufs (notifications leer). Jeder Lauf liest per mcp__claude-artifacts__db_list die Collection "plants" des neuen Artifacts (dessen Slug einsetzen). Fällig ist eine Pflanze, wenn nextDue <= heute; fehlt nextDue, gilt lastWatered plus intervalWinter Tage (November bis Februar) bzw. intervalSummer Tage. Pflanzen mit office: true stehen im Büro: An Samstagen, Sonntagen, gesetzlichen Feiertagen an meinem Wohnort sowie am 24. und 31. Dezember bleiben sie weg. Menge: von März bis Oktober glassesSummer, falls vorhanden, sonst glasses. Ist etwas fällig, schickt der Lauf per Tool PushNotification genau eine Push (eine Zeile, höchstens 200 Zeichen, mit Menge in Gläsern, Büro-Pflanzen getrennt), z. B. „💧 Zuhause: Monstera 2 Gläser · Büro: Ficus 1 Glas“. Ist nichts fällig, schickt er nichts. Kann er die Pflanzen nicht lesen, schickt er eine Push mit diesem Hinweis. Keine Daten ändern, keine anderen Dienste nutzen.
5. Schick mir zum Schluss den Link zur App.
```

Deine Pflanzen liegen dann nur in deiner eigenen App. Wer die App eines anderen über einen Link öffnet, sieht dort keine fremden Pflanzen, sondern genau diesen Text zum Kopieren.

## Aktualisieren

Gibt es eine neue Version, reicht in Claude: „Aktualisiere meine Pflanzen-App mit der neuesten Version aus https://github.com/Hummuskoloss/Rezeptbuch, Branch pflanzen-app.“
