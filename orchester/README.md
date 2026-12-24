# Klangfarben

Ein Spiel, in dem man ein Orchester leitet. Erst wird eingestimmt, dann arrangiert: Wer spielt, wie laut, wie bewegt, und wer trägt die Melodie? Einen falschen Takt gibt es nicht. Alles ist als bewegtes impressionistisches Ölgemälde in einem Konzertsaal gemalt, und am Ende entsteht aus der eigenen Aufführung ein Bild.

## Spielen

- **Antippen:** Gruppe einsetzen oder schweigen lassen
- **Hoch und runter ziehen:** lauter und leiser
- **Zur Seite ziehen:** von ruhig über wiegend und fließend bis erregt
- **Goldenes Licht:** trägt die Melodie, zu einer anderen Gruppe ziehen
- **Silbernes Licht:** trägt die Gegenstimme, kommt nach etwa einer Minute dazu
- **Im leeren Saal ziehen:** führt das ganze Orchester
- **Tastatur:** Tab wählt die Gruppe, Eingabe gibt den Einsatz, Pfeile formen den Klang, M gibt die Melodie, G die Gegenstimme

Das Arrangement bestimmt, wohin die Musik geht. Fülle und Helligkeit des Klangs führen durch fünf Bilder: Nebel, Garten, Nacht, Brandung und Licht.

## Starten

Es gibt keinen Build-Schritt. Weil der Browser Module und Aufnahmen per `fetch` lädt, braucht es einen kleinen Webserver:

```
cd orchester
python3 -m http.server 8000
```

Dann `http://localhost:8000` öffnen. Nötig ist ein Browser mit WebGL 2 und Web Audio.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `js/score.js` | Komposition: fünf Bilder mit Harmonien, Melodien und Gegenstimmen, dazu die 14 Gruppen |
| `js/arranger.js` | macht aus Lautstärke und Bewegung jeder Gruppe live eine passende Stimme und wählt das nächste Bild |
| `js/audio.js` | Sampler, Saalhall und Mischung |
| `js/leinwand.js` | Mal-Engine in WebGL 2: Pinselstriche, nasse Farbe, Licht auf dem Farbauftrag |
| `js/saal.js` | Konzertsaal, Sitzordnung und Landschaften |
| `js/musiker.js`, `js/spuren.js` | Orchester, Dirigent und Publikum, Töne als Farbspuren |
| `js/einstimmen.js` | das Einstimmen am Anfang |
| `js/finale.js` | Gemälde, Titel und Kritik aus dem Mitschnitt der Aufführung |
| `js/main.js` | Ablauf und Bedienung |

## Aufnahmen

Die Instrumente stammen aus der [VSCO 2 Community Edition](http://vis.versilstudios.net/vsco-community.html) von Versilian Studios (Sam Gossner) und Ivy Audio (Simon Dalzell), veröffentlicht unter CC0 1.0. Für das Spiel sind sie geschnitten, gestimmt, mit Schleifen versehen und als MP3 gespeichert. Musik, Code und Bilder sind für dieses Spiel entstanden.
