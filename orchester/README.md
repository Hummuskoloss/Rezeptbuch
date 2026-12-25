# Klangfarben

Ein Spiel, in dem man ein Orchester über Gefühle leitet. Erst hört man sich beim Einspielen um und stimmt das Orchester ein. Dann wählt man einen Komponisten (Vivaldi, Beethoven, Chopin, Tschaikowski, Debussy oder Philip Glass), dirigiert seine bekanntesten Stücke und formt mit fünf Lampen, wie sie klingen. Beides ist unabhängig voneinander: Chopin im Sturm geht genauso wie Vivaldi ganz still. Gemalt ist alles als bewegtes Ölbild nach William Turners „Rain, Steam and Speed“, in einem Konzertsaal. Am Ende entsteht aus der eigenen Aufführung ein Gemälde.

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

Jeder Komponist beginnt mit seinem bekanntesten Stück, so wie es in den Noten steht. Licht und Wind rufen andere Stücke von ihm auf, das Licht zwischen Moll und Dur, der Wind zwischen ruhig und stürmisch:

| Komponist | beginnt mit | dazu |
| --- | --- | --- |
| Vivaldi | Der Frühling, 1. Satz | Der Winter (1. Satz und Largo), Der Sommer (Gewitter) |
| Beethoven | Fünfte Sinfonie, 1. Satz | Mondscheinsonate, Ode an die Freude |
| Chopin | Nocturne op. 9 Nr. 2 | Nocturne cis-Moll, Minutenwalzer, Revolutionsetüde |
| Tschaikowski | Schwanensee, Szene | Blumenwalzer |
| Debussy | Clair de lune | Arabesque Nr. 1, Rêverie, Passepied |
| Philip Glass | eigenes Ostinato in seiner Art, Moll | dasselbe in Dur |

Die Namen am Fries wechseln den Komponisten, mitten im Stück und zu jeder Zeit. Die Flammen bleiben dabei, wie sie sind. Wo man das Orchester berührt, blüht es auf.

Die goldenen Linien vom Einstimmen kehren im Konzert wieder. Die Geste bleibt gleich: ziehen, bis das Schweben aufhört.

- **Akkorde formen:** Am Ende einer Phrase hält das Orchester inne, und drei goldene Linien erscheinen. Jede steht für eine Akkordfarbe und einen Solisten. Man zieht die schwebende Gruppe auf eine davon. Ein Tipp aufs Pult ruft diesen Moment selbst herbei.
- **Solo führen:** Danach tritt der gewählte Solist ins Licht, und die goldene Linie läuft mit seiner Melodie. Je näher die Hand ihr folgt, desto inniger spielt er.
- **Übergänge stimmen:** Beim Wechsel des Komponisten schweben drei Gruppen zwischen den Stilen. Wer einrastet, spielt schon in der neuen Handschrift.

Ohne Hand geht alles nach einigen Sekunden von selbst weiter. Zum Schluss den letzten Akkord halten und abwinken.

**Tastatur:** Tab wählt Lampe, Name oder Gruppe, Pfeile bewegen die Flamme oder die Linie, Enter lässt das Orchester innehalten, die Leertaste lässt alle aufblühen.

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
| `js/besetzung.js` | 15 Gruppen, fünf Gefühle, sechs Komponisten |
| `js/noten.js` | die Stimmen der Stücke aus den Partituren, Takt für Takt |
| `js/stile.js` | das Repertoire: wer welche Stimme spielt, Tempo, Dynamik, Fermaten und was die Lampen dazugeben |
| `js/kapelle.js` | spielt das Stück und übersetzt die Gefühle live in Tempo, Dynamik, Besetzung und Stückwahl |
| `js/momente.js` | Innehalten, Solo und Übergang: was dabei klingt |
| `js/linien.js` | die goldenen Linien: Geste und Bild, auch beim Einstimmen |
| `js/audio.js` | Sampler, Saalhall und Mischung |
| `js/einstimmen.js` | Einspielen, Stimmen und Lampenprobe |
| `js/lampen.js` | die fünf Lampen und der Fries mit den Namen |
| `js/leinwand.js` | Mal-Engine in WebGL 2: Pinselstriche, Dunst, Dampf, Regen, Feuerschein |
| `js/saal.js` | Konzertsaal, Sitzordnung und die Aussichten hinter dem Bogen |
| `js/musiker.js`, `js/spuren.js` | Orchester, Dirigent und Publikum, Töne als Farbspuren |
| `js/finale.js` | Gemälde, Titel und Kritik aus dem Mitschnitt der Aufführung |
| `js/main.js` | Ablauf und Bedienung |

## Musik und Aufnahmen

Die Stücke von Vivaldi, Beethoven, Chopin, Tschaikowski und Debussy sind gemeinfrei. Melodie, Bass und Begleitung stehen Note für Note in `js/noten.js`, alle nach D versetzt, damit man mitten im Stück wechseln kann. Die Klavierstücke von Chopin und Debussy spielt der Flügel, wie sie dastehen, und das Orchester färbt sie je nach Lampen ein. Kürzere Stücke laufen im Kreis. Die Musik von Philip Glass ist geschützt, deshalb klingt bei ihm eigene Musik in seiner Art.

Notenausgaben, aus denen die Töne übernommen sind:

- [Mutopia Project](https://www.mutopiaproject.org): Ode an die Freude (Peter Chubb, CC0), Fünfte Sinfonie (Magnus Lewis-Smith, CC0), Mondscheinsonate (Chris Sawer und Stewart Holmes, CC BY-SA), Revolutionsetüde (Roland Goretzki, CC0), Nocturne op. 9 Nr. 2 (Renato Biolcati Rinaldi, CC BY-SA 4.0), Der Winter (anonym, CC BY-SA 4.0), Clair de lune und Arabesque Nr. 1 (Keith OHara, CC0)
- [PDMX](https://zenodo.org/records/15571083) (Phillip Long, Zachary Novack, Julian McAuley, Taylor Berg-Kirkpatrick, Sammlung CC BY 4.0, Partituren gemeinfrei oder CC0): Der Frühling, Der Sommer, Schwanensee, Blumenwalzer, Nocturne cis-Moll, Minutenwalzer, Rêverie, Passepied

Der Klang der Streicher ist an freien Aufnahmen gemessen, ohne dass Teile davon im Spiel stecken: Klangfarbe, Register, wie Töne enden und wie viel Saal dazugehört. Verglichen wurde mit Vivaldis Vier Jahreszeiten (John Harrison und die Wichita State University Chamber Players, CC BY-SA 3.0) und mit Orchesteraufnahmen von Musopen (Tschaikowskis Pathétique, Beethovens Coriolan, Suks Meditation, Griegs Peer Gynt). Vivaldi und Beethoven spielen deshalb in einem kleineren Raum als die Romantiker (`saal` und `glanz` in `js/stile.js`).

Bei Chopin und Debussy sind Tempo, Rubato, Lautstärkebögen, das Verhältnis von Melodie zu Begleitung und die Weichheit des Anschlags an Klavieraufnahmen derselben Stücke gemessen (Nocturne op. 9 Nr. 2, Nocturne cis-Moll, Clair de lune, Arabesque Nr. 1, Rêverie, Passepied). Auch davon steckt nichts im Spiel. Die Streicher spielen dort mit Dämpfer, der sich mit der Glut löst.

Alle Aufnahmen sind geschnitten, gestimmt, teils gemischt, mit Schleifen versehen und als MP3 gespeichert:

- [VSCO 2 Community Edition](http://vis.versilstudios.net/vsco-community.html) von Versilian Studios (Sam Gossner) und Ivy Audio (Simon Dalzell), CC0 1.0
- Sonatina Symphonic Orchestra von Mattias Westlund, [Creative Commons Sampling Plus 1.0](https://creativecommons.org/licenses/sampling+/1.0/), gehaltene Hörner unter [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) (gilt damit auch für `samples/hoerner.mp3`), Celesta von stamperadam unter CC0
- Salamander Grand Piano von Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Applaus, Schritte, Husten und Saalgeräusche von Freesound, über die Sammlungen ESC-50 und MS-SNSD: 25292 freesound, 115921 issalcake, 138114 snakebarney, 149465 Clagnut, 221567 und 221568 AlaskaRobotics, 198962 Mydo1, 155858 und 51149 RutgerMuller, 98676 TheWah, 87795 aneolus (alle CC0), 189832, 189833 und 189838 klankbeeld, 262957 Cell31_Sound_Productions, 254160 rivernile7 (CC BY)
