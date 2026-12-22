# Bin gleich zurück

![Eine Rakete kreist um ein schwarzes Loch, in dessen Schatten „19 Jahre zu Hause“ steht. Ringsum treiben ein Kühlschrank, Waschmaschinen und ein Gartenzwerg. Auf einem gelben Zettel steht: Meine Tochter fragt, wer das auf dem Foto ist. Hab gesagt: kommt gleich.](bild.jpg)

Ein Spiel mit einem einzigen Knopf. Du kreist mit einer Rakete um ein schwarzes Loch: **Halten** schiebt dich weg, **Loslassen** lässt dich fallen. Je tiefer du fliegst, desto schneller vergeht zu Hause die Zeit. Die ist dein Punktestand, und von dort kommt Post.

Ein ganzer Flug führt in etwa drei Minuten durch sieben Epochen, vom ersten Abend bis zum Ende der Zeit. Nach einem Absturz geht es am Anfang der erreichten Epoche weiter.

## Spielen

`index.html` im Browser öffnen, ein Server ist nicht nötig. Gebraucht wird WebGL 2, also ein aktueller Chrome, Firefox oder Safari.

| | |
| --- | --- |
| Schub | Leertaste, Maustaste oder Finger halten |
| Pause | Esc oder P |
| Ton | M |

Kugeln laden verlorene Schutzlichter wieder auf, eine Portion Auflauf gleich alle. Die Zettel sammeln sich im Kühlschrank, 60 sind es insgesamt. Rekord und Sammlung bleiben im Browser des Geräts.

## Was daran echt ist

- **Das Bild:** Die Lichtwege um ein schwarzes Loch, das sich nicht dreht, werden in jedem Bild neu berechnet. Der Bogen über dem Loch ist der hintere Teil der Gasscheibe, dessen Licht außen herum kommt. Eine Seite ist heller, weil das Gas dort auf dich zufliegt.
- **Der Blick zurück:** Dicht über dem Rand schrumpft das ganze übrige Universum tatsächlich zu einer kleinen Scheibe.
- **Die Zeit:** Nahe am Loch vergeht sie wirklich langsamer als zu Hause. In welchem Maß, ist hier hemmungslos übertrieben.

## Aufbau

Reines JavaScript ohne Bibliotheken und ohne Build-Schritt. Grafik, Musik und Geräusche entstehen beim Spielen. Das Spiel lädt weder Bild- noch Tondateien.

| Datei | Inhalt |
| --- | --- |
| `js/world.js` | Spielregeln, ohne Grafik |
| `js/eras.js`, `js/notes.js` | Epochen mit Farben und Hindernissen, die 60 Zettel |
| `js/lens.js`, `js/shaders.js`, `js/render.js` | Lichtkrümmung und Zeichnen mit WebGL 2 |
| `js/scene.js`, `js/meshes.js`, `js/sign.js`, `js/camera.js` | Modelle, Türschild, Kamera |
| `js/sound.js` | Musik und Geräusche mit Web Audio |
| `js/ui.js`, `js/main.js` | Oberfläche, Ablauf, Steuerung |

## Schriften

Shrikhand, Figtree, Kalam, Courier Prime, UnifrakturMaguntia und Reenie Beanie, alle unter der SIL Open Font License 1.1 (siehe `fonts/`). Sie stecken in `fonts.css`.
