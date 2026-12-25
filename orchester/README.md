# Klangfarben

Ein Spiel, in dem man ein Orchester über Gefühle leitet. Erst hört man sich beim Einspielen um und stimmt das Orchester ein. Dann wählt man einen Komponisten (Vivaldi, Beethoven, Chopin, Tschaikowski, Debussy oder Philip Glass), dirigiert seine bekanntesten Stücke und formt mit fünf Lampen, wie sie klingen. Oder man wählt „Frei“, dann erfindet das Orchester selbst. Beides ist unabhängig voneinander: Chopin im Sturm geht genauso wie Vivaldi ganz still. Gemalt ist alles als bewegtes Ölbild nach William Turners „Rain, Steam and Speed“, in einem Konzertsaal.

Das Spiel ist für den Computer gemacht: großer Bildschirm, Maus und Kopfhörer.

## Spielen

1. **Einspielen:** Mit der Laterne durch den dunklen Saal leuchten, Musiker antippen und vorspielen lassen. Wer den Klang eines Komponisten findet, weckt seinen Namen am Fries. Dann ans Pult klopfen.
2. **Einstimmen:** Die Oboe gibt das A. Jede Gruppe auf die goldene Linie ziehen, bis der Ton nicht mehr schwebt.
3. **Lampen entzünden:** Aus dem Nachklang wächst ein Klang, jede Flamme gibt ihm eine Farbe. Von dort geht es ohne Pause in die Musik.
4. **Dirigieren:**

| Lampe | von | bis |
| --- | --- | --- |
| Glut | zart | gewaltig |
| Wind | ruhig | stürmisch |
| Licht | dunkel, Moll | hell, Dur |
| Dampf | klar und nah | entrückt: Töne ohne Anfang, Flageoletts darüber |
| Sehnsucht | streng im Takt, blasse Farben | schwärmend: Töne fließen ineinander, das Zeitmaß atmet, die Farben glühen |

Eine Flamme lässt sich ziehen, antippen oder mit dem Mausrad drehen.

Licht und Wind bestimmen zusammen das Stück. Jeder Komponist hat für jede Kombination ein eigenes, sein Name steht oben links:

| Komponist | Licht | ruhig | bewegt | stürmisch |
| --- | --- | --- | --- | --- |
| Vivaldi | dunkel | L’estro armonico, Siciliano | Der Winter, Allegro | Der Sommer, Gewitter |
| | hell | Der Winter, Largo | Der Frühling, Allegro | Der Herbst, Die Jagd |
| Beethoven | dunkel | Mondscheinsonate, Adagio | Siebte Sinfonie, Allegretto | Fünfte Sinfonie, Allegro |
| | hell | Pathétique, Adagio cantabile | Ode an die Freude | Pastorale, Erwachen auf dem Lande |
| Chopin | dunkel | Nocturne cis-Moll | Walzer cis-Moll | Revolutionsetüde |
| | hell | Nocturne Es-Dur | Étude „Äolsharfe“ | Minutenwalzer |
| Tschaikowski | dunkel | Herbstlied (Oktober) | Schwanensee, Szene | Romeo und Julia, Der Streit |
| | hell | Fünfte Sinfonie, Andante | Blumenwalzer | Nussknacker, Trepak |
| Debussy | dunkel | Rêverie | Passepied | Le vent dans la plaine |
| | hell | Clair de lune | Arabesque Nr. 1 | Arabesque Nr. 2 |
| Philip Glass (eigene Musik in seiner Art) | dunkel | Stille Kreise | Dunkler Strom | Züge bei Nacht |
| | hell | Morgen am Fenster | Heller Strom | Fliegende Räder |
| Frei | dunkel | Nachtwache | Unterwegs | Aufbruch |
| | hell | Morgenluft | Spaziergang | Festtag |

Die Namen am Fries wechseln den Komponisten, mitten im Stück und zu jeder Zeit. Das Orchester sammelt sich kurz auf dem A, der Neue kündigt sich mit einer typischen Geste an, und sein Stück beginnt. Die Flammen bleiben dabei, wie sie sind. Wo man das Orchester berührt, blüht es auf.

**Instrumente antippen:** Ein Tipp holt eine Gruppe nach vorn, sie bekommt eine eigene, führende Stimme. Der zweite lässt sie schweigen, der dritte reiht sie wieder ein. Zwei Gruppen können zugleich vorn stehen: Die erste führt, die zweite antwortet.

**Frei:** Das Orchester erfindet seine Melodie selbst, vier Takte davon stehen als goldene Noten im Bogen. Jede Lampe verändert sie auf dem nächsten Schlag, auch mitten in der Phrase. Dabei bleibt es derselbe Einfall, er verwandelt sich nur:

| Lampe | Wirkung auf die Melodie |
| --- | --- |
| Glut | Umfang und Sprünge, von einer None bis fast zwei Oktaven, dazu eine zweite Oktave |
| Wind | von ruhigen Halben über punktierte Viertel bis zu laufenden Achteln und Sechzehnteln |
| Licht | tief, fallend und in Moll oder hoch, steigend und in Dur |
| Dampf | weniger Töne, mehr Pausen, Farbtöne und ein Echo |
| Sehnsucht | streng mit wiederholten Tönen oder mit großem Aufschwung und Vorhalten, die sich spät lösen |

Die Instrumente holt man einzeln dazu. Wer vorn steht, singt die Melodie.

Die goldenen Linien vom Einstimmen kehren im Konzert wieder. Die Geste bleibt gleich: ziehen, bis das Schweben aufhört.

- **Akkorde formen:** Am Ende einer Phrase hält das Orchester inne, und drei goldene Linien erscheinen. Jede steht für eine Akkordfarbe und einen Solisten. Man zieht die schwebende Gruppe auf eine davon. Ein Tipp aufs Pult ruft diesen Moment selbst herbei.
- **Solo führen:** Danach tritt der gewählte Solist ins Licht, und die goldene Linie läuft mit seiner Melodie. Wer gedrückt hält und ihr folgt, lässt das Solo aufblühen. Daneben gerät es ins Wanken, ohne Hand bleibt es brav.

Ohne Hand geht alles nach einigen Sekunden von selbst weiter. Zum Schluss den letzten Akkord halten und abwinken. Nach dem Applaus kann man gleich noch einmal dirigieren.

**Tastatur:** Tab wählt Lampe, Name oder Gruppe, Pfeile bewegen die Flamme oder die Linie, Enter schaltet eine Gruppe um oder lässt das Orchester innehalten, die Leertaste lässt alle aufblühen, F füllt den Bildschirm.

## Starten

Es gibt keinen Build-Schritt. Weil der Browser Module und Aufnahmen per `fetch` lädt, braucht es einen kleinen Webserver:

```
cd orchester
python3 -m http.server 8000
```

Dann `http://localhost:8000` öffnen. Nötig ist ein Computer mit Maus und einem Browser mit WebGL 2 und Web Audio.

## Bild und Leistung

Die Bühne ist mindestens 1180 × 660 Punkte groß. In kleineren Fenstern erscheint sie verkleinert, auf großen Bildschirmen wächst sie mit (`js/fenster.js`). Gemalt wird mit bis zu 5,2 Millionen Punkten je Bild, auf üblichen Bildschirmen also feiner als der Bildschirm selbst. `js/guete.js` misst dabei laufend die Bildrate und geht auf schwächeren Grafikkarten in neun Stufen zurück, auf stärkeren wieder hinauf. Die zuletzt passende Stufe merkt sich der Browser.

Zum Testen: `?klein=0.2` malt mit fester kleiner Auflösung, `?probe` legt die inneren Teile unter `window.probe` offen.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `js/besetzung.js` | 15 Gruppen, fünf Gefühle, sechs Komponisten und der Modus „Frei“ |
| `js/noten.js` | die Stimmen der Stücke aus den Partituren, Takt für Takt |
| `js/stile.js` | das Repertoire: wer welche Stimme spielt, Tempo, Dynamik, Fermaten und was die Lampen dazugeben |
| `js/kapelle.js` | spielt das Stück und übersetzt die Gefühle live in Tempo, Dynamik, Besetzung und Stückwahl |
| `js/gegenstimme.js` | schreibt den Streichern bei Chopin und Debussy eine eigene Stimme zur Klaviermelodie |
| `js/momente.js` | Innehalten und Solo: was dabei klingt |
| `js/frei.js` | „Frei“: erfindet Melodien und verändert sie mit den Lampen |
| `js/notenbild.js` | „Frei“: die goldenen Noten im Bogen |
| `js/linien.js` | die goldenen Linien: Geste und Bild, auch beim Einstimmen |
| `js/audio.js` | Sampler, Saalhall und Mischung |
| `js/einstimmen.js` | Einspielen, Stimmen und Lampenprobe |
| `js/lampen.js` | die fünf Lampen und der Fries mit den Namen |
| `js/leinwand.js` | Mal-Engine in WebGL 2: Pinselstriche, Dunst, Dampf, Regen, Feuerschein |
| `js/fenster.js`, `js/guete.js` | Größe der Bühne im Fenster, Bildqualität nach Leistung der Grafikkarte |
| `js/saal.js` | Konzertsaal, Sitzordnung und die Aussichten hinter dem Bogen |
| `js/musiker.js`, `js/spuren.js` | Orchester, Dirigent und Publikum, Töne als Farbspuren |
| `js/main.js` | Ablauf und Bedienung |

## Musik und Aufnahmen

Die Stücke von Vivaldi, Beethoven, Chopin, Tschaikowski und Debussy sind gemeinfrei. Melodie, Bass und Begleitung stehen Note für Note in `js/noten.js`, alle nach D versetzt, damit man mitten im Stück wechseln kann. Die Klavierstücke von Chopin und Debussy spielt der Flügel, wie sie dastehen. Die Streicher spielen dort nicht dieselbe Melodie, sondern eine eigene Gegenstimme: Sie bewegt sich, wenn der Flügel ruht, und hält still, wenn er läuft. Kürzere Stücke laufen im Kreis. Die Musik von Philip Glass ist geschützt, deshalb klingt bei ihm eigene Musik in seiner Art.

Notenausgaben, aus denen die Töne übernommen sind:

- [Mutopia Project](https://www.mutopiaproject.org): Ode an die Freude (Peter Chubb, CC0), Fünfte Sinfonie (Magnus Lewis-Smith, CC0), Mondscheinsonate (Chris Sawer und Stewart Holmes, CC BY-SA), Revolutionsetüde (Roland Goretzki, CC0), Nocturne op. 9 Nr. 2 (Renato Biolcati Rinaldi, CC BY-SA 4.0), Der Winter (anonym, CC BY-SA 4.0), Clair de lune und Arabesque Nr. 1 (Keith OHara, CC0), Étude „Äolsharfe“ (Roland Goretzki, CC0), Pathétique (Chris Sawer, CC0), Der Herbst (anonym, CC BY-SA 4.0), Le vent dans la plaine (Glen Larsen, CC BY-SA 4.0), Arabesque Nr. 2 (Knute Snortum, CC BY-SA 4.0)
- [PDMX](https://zenodo.org/records/15571083) (Phillip Long, Zachary Novack, Julian McAuley, Taylor Berg-Kirkpatrick, Sammlung CC BY 4.0, Partituren gemeinfrei oder CC0): Der Frühling, Der Sommer, Schwanensee, Blumenwalzer, Nocturne cis-Moll, Minutenwalzer, Rêverie, Passepied, Walzer cis-Moll, Herbstlied, Tschaikowskis Fünfte Sinfonie, Trepak, Romeo und Julia, Allegretto aus der Siebten, Pastorale, Siciliano

Der Klang der Streicher ist an freien Aufnahmen gemessen, ohne dass Teile davon im Spiel stecken: Klangfarbe, Register, wie Töne enden und wie viel Saal dazugehört. Verglichen wurde mit Vivaldis Vier Jahreszeiten (John Harrison und die Wichita State University Chamber Players, CC BY-SA 3.0) und mit Orchesteraufnahmen von Musopen (Tschaikowskis Pathétique, Beethovens Coriolan, Suks Meditation, Griegs Peer Gynt). Vivaldi und Beethoven spielen deshalb in einem kleineren Raum als die Romantiker (`saal` und `glanz` in `js/stile.js`).

Bei Chopin und Debussy sind Tempo, Rubato, Lautstärkebögen, das Verhältnis von Melodie zu Begleitung und die Weichheit des Anschlags an Klavieraufnahmen derselben Stücke gemessen (Nocturne op. 9 Nr. 2, Nocturne cis-Moll, Clair de lune, Arabesque Nr. 1, Rêverie, Passepied). Auch davon steckt nichts im Spiel. Die Streicher spielen dort mit Dämpfer, der sich mit der Glut löst.

Alle Aufnahmen sind geschnitten, gestimmt, teils gemischt, mit Schleifen versehen und als MP3 gespeichert:

- [VSCO 2 Community Edition](http://vis.versilstudios.net/vsco-community.html) von Versilian Studios (Sam Gossner) und Ivy Audio (Simon Dalzell), CC0 1.0
- Sonatina Symphonic Orchestra von Mattias Westlund, [Creative Commons Sampling Plus 1.0](https://creativecommons.org/licenses/sampling+/1.0/), gehaltene Hörner unter [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) (gilt damit auch für `samples/hoerner.mp3`), Celesta von stamperadam unter CC0
- Solocello von flcellogrl (Freesound, Pack 12408), über die Sammlung [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Salamander Grand Piano von Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Applaus, Schritte, Husten und Saalgeräusche von Freesound, über die Sammlungen ESC-50 und MS-SNSD: 25292 freesound, 115921 issalcake, 138114 snakebarney, 149465 Clagnut, 221567 und 221568 AlaskaRobotics, 198962 Mydo1, 155858 und 51149 RutgerMuller, 98676 TheWah, 87795 aneolus (alle CC0), 189832, 189833 und 189838 klankbeeld, 262957 Cell31_Sound_Productions, 254160 rivernile7 (CC BY)
