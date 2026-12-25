# Klangfarben

Ein Spiel, in dem man ein Orchester über Gefühle leitet. Erst hört man sich beim Einspielen um und stimmt das Orchester ein, dann formen fünf Lampen den Klang. Die Musik wandert dabei zwischen Vivaldi, Beethoven, Chopin, Tschaikowski, Debussy und Philip Glass. Gemalt ist alles als bewegtes Ölbild nach William Turners „Rain, Steam and Speed“, in einem Konzertsaal. Am Ende entsteht aus der eigenen Aufführung ein Gemälde.

## Spielen

1. **Einspielen:** Mit der Laterne durch den dunklen Saal leuchten, Musiker antippen und vorspielen lassen. Wer den Klang eines Komponisten findet, weckt seinen Namen am Fries. Dann ans Pult klopfen.
2. **Einstimmen:** Die Oboe gibt das A. Jede Gruppe auf die goldene Linie ziehen, bis der Ton nicht mehr schwebt.
3. **Lampen entzünden:** Aus dem Nachklang wächst ein Klang, jede Flamme gibt ihm eine Farbe. Von dort geht es ohne Pause in die Musik.
4. **Dirigieren:**

| Lampe | von | bis |
| --- | --- | --- |
| Glut | zart | gewaltig |
| Wind | ruhend | treibend |
| Licht | dunkel, Moll | strahlend, Dur |
| Dampf | klar und nah | verhangen und fern |
| Sehnsucht | streng im Takt | schwärmend |

Jeder Komponist hat seine eigene Mischung. Die Namen am Fries glühen, wenn der Klang ihnen nahekommt, ein Tipp auf den Namen führt die Flammen dorthin. Wo man das Orchester berührt, blüht es auf. Zum Schluss den letzten Akkord halten und abwinken.

**Tastatur:** Tab wählt Lampe, Name oder Gruppe, Pfeile bewegen die Flamme, die Leertaste lässt alle aufblühen.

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
| `js/besetzung.js` | 15 Gruppen, fünf Gefühle, sechs Komponisten und ihre Mischungen |
| `js/stile.js` | ein Thema in sechs Stilen, je in Moll und Dur, mit Satz und Instrumentierung |
| `js/kapelle.js` | übersetzt die Gefühle live in Stil, Tempo, Tonart, Dynamik und Schluss |
| `js/audio.js` | Sampler, Saalhall und Mischung |
| `js/einstimmen.js` | Einspielen, Stimmen und Lampenprobe |
| `js/lampen.js` | die fünf Lampen und der Fries mit den Namen |
| `js/leinwand.js` | Mal-Engine in WebGL 2: Pinselstriche, Dunst, Dampf, Regen, Feuerschein |
| `js/saal.js` | Konzertsaal, Sitzordnung und die Aussichten hinter dem Bogen |
| `js/musiker.js`, `js/spuren.js` | Orchester, Dirigent und Publikum, Töne als Farbspuren |
| `js/finale.js` | Gemälde, Titel und Kritik aus dem Mitschnitt der Aufführung |
| `js/main.js` | Ablauf und Bedienung |

## Musik und Aufnahmen

Die Stücke sind für dieses Spiel geschrieben und zitieren keine Werke der Komponisten.

Alle Aufnahmen sind geschnitten, gestimmt, teils gemischt, mit Schleifen versehen und als MP3 gespeichert:

- [VSCO 2 Community Edition](http://vis.versilstudios.net/vsco-community.html) von Versilian Studios (Sam Gossner) und Ivy Audio (Simon Dalzell), CC0 1.0
- Sonatina Symphonic Orchestra von Mattias Westlund, [Creative Commons Sampling Plus 1.0](https://creativecommons.org/licenses/sampling+/1.0/), gehaltene Hörner unter [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) (gilt damit auch für `samples/hoerner.mp3`), Celesta von stamperadam unter CC0
- Salamander Grand Piano von Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Applaus, Schritte, Husten und Saalgeräusche von Freesound, über die Sammlungen ESC-50 und MS-SNSD: 25292 freesound, 115921 issalcake, 138114 snakebarney, 149465 Clagnut, 221567 und 221568 AlaskaRobotics, 198962 Mydo1, 155858 und 51149 RutgerMuller, 98676 TheWah, 87795 aneolus (alle CC0), 189832, 189833 und 189838 klankbeeld, 262957 Cell31_Sound_Productions, 254160 rivernile7 (CC BY)
