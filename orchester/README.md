# Brushstrings

A game in which you conduct an orchestra through feelings. First you listen around the warm-up and tune the orchestra. Then you choose a composer (Vivaldi, Beethoven, Chopin, Tchaikovsky, Debussy or Philip Glass), conduct their best-known pieces, and shape the sound with five lamps. A choir sings behind the orchestra. Composer and lamps are independent of each other: Chopin in a storm works just as well as Vivaldi very still. Everything is painted as a moving oil painting after William Turner’s “Rain, Steam and Speed”, set in a concert hall.

The game is made for the computer: a large screen, a mouse and headphones.

## How to play

1. **Warm-up:** Shine the lantern through the dark hall, click players and hear them play. Finding a composer’s sound wakes their name on the frieze. Then tap the podium.
2. **Tuning:** The oboe gives the A. Pull each section up to the golden line until the sound stops wavering.
3. **Lighting the lamps:** A new sound grows out of the last one, and each flame gives it a color. From there the music begins without a break.
4. **Conducting:**

| Lamp | from | to |
| --- | --- | --- |
| Fire | tender | mighty |
| Wind | calm | stormy |
| Light | dark, minor | bright, major |
| Steam | clear and close | dreamlike: notes without beginnings, harmonics above them |
| Longing | strictly in time, pale colors | rapturous: notes flow into each other, the tempo breathes, the colors glow |

Drag a flame, click it, or turn it with the mouse wheel.

Light and Wind together decide the piece. Each composer has a different one for every combination, and its name appears at the top left:

| Composer | Light | calm | lively | stormy |
| --- | --- | --- | --- | --- |
| Vivaldi | dark | L’estro armonico, Siciliano | Winter, Allegro | Summer, The Storm |
| | bright | Winter, Largo | Spring, Allegro | Autumn, The Hunt |
| Beethoven | dark | Moonlight Sonata, Adagio | Seventh Symphony, Allegretto | Fifth Symphony, Allegro |
| | bright | Pathétique, Adagio cantabile | Ode to Joy | Pastoral, Arrival in the Country |
| Chopin | dark | Nocturne in C-sharp minor | Waltz in C-sharp minor | Revolutionary Étude |
| | bright | Nocturne in E-flat major | Étude “Aeolian Harp” | Minute Waltz |
| Tchaikovsky | dark | Autumn Song (October) | Swan Lake, Scene | Romeo and Juliet, The Feud |
| | bright | Fifth Symphony, Andante | Waltz of the Flowers | The Nutcracker, Trepak |
| Debussy | dark | Rêverie | Passepied | Le vent dans la plaine |
| | bright | Clair de lune | Arabesque No. 1 | Arabesque No. 2 |
| Philip Glass (original music in his manner) | dark | Quiet Circles | Dark Stream | Night Trains |
| | bright | Morning at the Window | Bright Stream | Flying Wheels |

The names on the frieze change the composer at any time, even in the middle of a piece. The orchestra gathers briefly on the A, the new composer is announced by a typical gesture, and their piece begins. The flames stay as they are. Wherever you touch the orchestra, it blossoms.

**Clicking instruments:** One click brings a section forward and gives it a leading part of its own. The second silences it, the third brings it back. Two sections can stand in front at once: the first leads, the second answers.

**The choir** stands behind the orchestra, women on the left and men on the right, and can be clicked like any other section. It sings without words: softly it hums, loudly it opens to an “ah”. By itself it holds back and comes forward with Fire, Longing and Steam:

| Composer | What the choir sings |
| --- | --- |
| Beethoven | the choral parts from the score in the “Ode to Joy”, once the low strings have introduced the tune. Otherwise sustained harmonies |
| Vivaldi | chords, softer during the solos |
| Tchaikovsky | chords, and vocalises on the great melodies |
| Debussy | swaying women’s voices as in “Sirènes” |
| Chopin | a soft hum beneath the piano |
| Philip Glass | sustained triads, later the long line |

In front, women and men sing the melody in octaves; next to the piano of Chopin and Debussy they sing a part of their own. You can also click the choir during the warm-up, when it rehearses “O Sacred Head, Now Wounded”.

The golden lines from the tuning return during the concert. The gesture is the same: pull until the wavering stops.

- **Shaping chords:** At the end of a phrase the orchestra pauses and three golden lines appear. Each stands for a chord color and a soloist. Pull the wavering section onto one of them. Clicking the podium calls up this moment yourself.
- **Guiding a solo:** The chosen soloist then steps into the light, and the golden line follows their melody. Hold down and follow it to make the solo blossom. Off the line it falters; without your hand it stays well-behaved.

Without your hand, everything continues by itself after a few seconds. At the end, hold the final chord and cut it off. After the applause you can conduct again right away.

**Keyboard:** Tab selects a lamp, name or section, the arrow keys move the flame or the line, Enter switches a section or makes the orchestra pause, the space bar makes everyone blossom, F fills the screen.

## Running it

There is no build step. The browser loads modules and recordings with `fetch`, so you need a small web server:

```
cd orchester
python3 -m http.server 8000
```

Then open `http://localhost:8000`. You need a computer with a mouse and a browser with WebGL 2 and Web Audio.

## Release build

`python3 packen.py` writes `brushstrings.zip`, ready to upload as an HTML game on itch.io. The game loads nothing from other servers, sets no cookies and needs no account. It only remembers two settings in the browser's local storage.

## Picture and performance

The stage is at least 1180 × 660 points. Smaller windows show it scaled down, and on large screens it grows (`js/fenster.js`). It is painted with up to 5.2 million pixels per frame, which on common screens is finer than the screen itself. `js/guete.js` measures the frame rate all the time and steps down through nine levels on weaker graphics cards, and back up on stronger ones. The browser remembers the last level that worked.

The sound has priority. It runs with a 45 ms buffer, music is planned at least 0.38 s ahead, recordings are resampled by the browser while decoding, and the parts for choir and strings are worked out during the warm-up. Reverb for Steam only runs while there is Steam. If the browser reports dropouts anyway, `js/audio.js` drops the distant reverb and then the Steam effect.

For testing: `?klein=0.2` paints at a fixed low resolution, and `?probe` exposes the internals as `window.probe`.

## Structure

File names, identifiers and comments in the code are in German.

| File | Purpose |
| --- | --- |
| `js/besetzung.js` | 16 sections including the choir, five feelings, six composers |
| `js/noten.js` | the parts of the pieces from the scores, bar by bar |
| `js/stile.js` | the repertoire: who plays which part, tempo, dynamics, fermatas, and what the lamps add |
| `js/kapelle.js` | plays the piece and turns the feelings into tempo, dynamics, scoring and choice of piece as you go |
| `js/gegenstimme.js` | writes a second part to a finished piece: for the strings in Chopin and Debussy, and for the choir |
| `js/momente.js` | pauses and solos: what sounds during them |
| `js/chor.js` | what the choir sings in each piece |
| `js/linien.js` | the golden lines: gesture and picture, also during tuning |
| `js/audio.js` | sampler, hall reverb and mix |
| `js/einstimmen.js` | warm-up, tuning and lighting the lamps |
| `js/lampen.js` | the five lamps and the frieze with the names |
| `js/leinwand.js` | painting engine in WebGL 2: brush strokes, haze, steam, rain, firelight |
| `js/fenster.js`, `js/guete.js` | size of the stage in the window, picture quality to suit the graphics card |
| `js/saal.js` | concert hall, seating plan and the views behind the arch |
| `js/musiker.js`, `js/spuren.js` | orchestra, conductor and audience, notes as traces of paint |
| `js/main.js` | course of the evening and controls |

## Music and recordings

The pieces by Vivaldi, Beethoven, Chopin, Tchaikovsky and Debussy are in the public domain. Melody, bass and accompaniment are in `js/noten.js` note for note, all transposed to D so that you can switch in the middle of a piece. The piano plays the piano pieces by Chopin and Debussy as written. The strings don’t double the melody there but play a counter-melody of their own: it moves when the piano rests and holds still when the piano runs. Shorter pieces loop. Philip Glass’s music is under copyright, so under his name you hear original music in his manner.

Editions the notes were taken from:

- [Mutopia Project](https://www.mutopiaproject.org): Ode to Joy (Peter Chubb, CC0), Fifth Symphony (Magnus Lewis-Smith, CC0), Moonlight Sonata (Chris Sawer and Stewart Holmes, CC BY-SA 2.5), Revolutionary Étude (Roland Goretzki, CC0), Nocturne Op. 9 No. 2 (Renato Biolcati Rinaldi, CC BY-SA 4.0), Winter (anonymous, CC BY-SA 4.0), Clair de lune and Arabesque No. 1 (Keith OHara, CC0), Étude “Aeolian Harp” (Roland Goretzki, CC0), Pathétique (Chris Sawer, CC0), Autumn (anonymous, CC BY-SA 4.0), Le vent dans la plaine (Glen Larsen, CC BY-SA 4.0), Arabesque No. 2 (Knute Snortum, CC BY-SA 4.0)
- [PDMX](https://zenodo.org/records/15571083) (Phillip Long, Zachary Novack, Julian McAuley, Taylor Berg-Kirkpatrick, collection CC BY 4.0, scores in the public domain or CC0): Spring, Summer, Swan Lake, Waltz of the Flowers, Nocturne in C-sharp minor, Minute Waltz, Rêverie, Passepied, Waltz in C-sharp minor, Autumn Song, Tchaikovsky’s Fifth Symphony, Trepak, Romeo and Juliet, Allegretto from the Seventh, Pastoral, Siciliano

The sound of the strings was measured against free recordings, none of which are used in the game: tone color, register, how notes end, and how much hall belongs to them. The comparison used Vivaldi’s Four Seasons (John Harrison and the Wichita State University Chamber Players, CC BY-SA 3.0) and orchestral recordings from Musopen (Tchaikovsky’s Pathétique, Beethoven’s Coriolan, Suk’s Meditation, Grieg’s Peer Gynt). This is why Vivaldi and Beethoven play in a smaller room than the Romantics (`saal` and `glanz` in `js/stile.js`).

For Chopin and Debussy, tempo, rubato, dynamic arcs, the balance of melody and accompaniment, and the softness of the touch were measured against piano recordings of the same pieces (Nocturne Op. 9 No. 2, Nocturne in C-sharp minor, Clair de lune, Arabesque No. 1, Rêverie, Passepied). None of these are used in the game either. The strings play with mutes there, which come off as the Fire rises.

The parts in `js/noten.js` that were adapted from CC BY-SA editions are available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

The typeface is Old Standard, SIL Open Font License 1.1 (`schrift/OFL.txt`).

All recordings have been cut, tuned, partly mixed, looped and saved as MP3:

- [VSCO 2 Community Edition](http://vis.versilstudios.net/vsco-community.html) by Versilian Studios (Sam Gossner) and Ivy Audio (Simon Dalzell), CC0 1.0
- Sonatina Symphonic Orchestra by Mattias Westlund, which also provides the choir, [Creative Commons Sampling Plus 1.0](https://creativecommons.org/licenses/sampling+/1.0/), sustained horns under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) (which therefore also applies to `samples/hoerner.mp3`), celesta by stamperadam under CC0
- Solo cello by flcellogrl (Freesound, pack 12408), via the [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) collection, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Salamander Grand Piano by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Applause, footsteps, coughs and hall sounds from Freesound, via the ESC-50 collection: 25292 freesound, 115921 issalcake, 138114 snakebarney, 149465 Clagnut, 221567 and 221568 AlaskaRobotics, 198962 Mydo1, 155858 and 51149 RutgerMuller, 98676 TheWah, 87795 aneolus (all CC0), 189832, 189833 and 189838 klankbeeld, 262957 Cell31_Sound_Productions, 254160 rivernile7 (CC BY). Murmur and creaking chairs from Freesound via [MS-SNSD](https://github.com/microsoft/MS-SNSD), CC0
