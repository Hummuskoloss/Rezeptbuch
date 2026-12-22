'use strict';
// Mail from home. Each note belongs to a moment (years after departure) and to a sender, who decides how it looks.
// must: part of the main story, always delivered. The rest is drawn by lot, unread ones first.
const Notes = (() => {
  const day = 1 / 365.25, week = 7 * day, month = 1 / 12;
  const list = [
    // Kurz weg
    { at: 5 / 24 * day, from: 'kim', text: 'Kurze Frage: Hast du den Herd ausgemacht?', must: true },
    { at: 1.2 * day, from: 'kim', text: 'Er war an. Der Auflauf ist Kohle. Alles gut!', must: true },
    { at: 3.1 * day, from: 'kim', text: 'Neuer Auflauf! Deine Hälfte steht im Kühlschrank.', must: true },
    { at: 6.1 * day, from: 'kim', text: 'Deine Hälfte ist jetzt im Gefrierfach. Bis gleich!' },
    { at: 9.1 * day, from: 'post', text: 'Ihr Paket liegt beim Nachbarn.' },
    { at: 3.1 * week, from: 'bib', text: '„Schwarze Löcher für Einsteiger“ ist überfällig. Gebühr: 2,00 €' },
    { at: 2.1 * month, from: 'haus', text: 'Sie sind mit dem Treppenhaus dran.' },
    { at: 4.1 * month, from: 'kim', text: 'Die Katze hat noch nicht gemerkt, dass du weg bist.' },
    { at: 7.1 * month, from: 'kim', text: 'Die Katze hat es gemerkt. Es ist ihr egal.' },
    { at: 11.1 * month, from: 'kim', text: 'Frohes Fest! Wir haben für dich mitgedeckt. Die Katze sitzt drauf.' },
    // Ein Leben lang
    { at: 2.1, from: 'kim', text: 'Dein Zimmer ist jetzt vorübergehend ein Fitnessraum.' },
    { at: 5.1, from: 'kim', text: 'Dein Zimmer ist wieder dein Zimmer. Wir waren ehrlich zu uns.' },
    { at: 8.1, from: 'bib', text: 'Gebühr: 1.482,00 €. Neupreis des Buchs: 12,95 €' },
    { at: 12.1, from: 'post', text: 'Ihr Nachbar ist umgezogen. Ihr Paket auch.' },
    { at: 18.1, from: 'kim', text: 'Meine Tochter fragt, wer das auf dem Foto ist. Hab gesagt: kommt gleich.', must: true },
    { at: 27.1, from: 'haus', text: 'Treppenhaus: 3. Mahnung.' },
    { at: 35.1, from: 'kim', text: 'Stromausfall! Hab das Gefrierfach neun Stunden lang gekühlt. Mit Blicken.' },
    { at: 47.1, from: 'kim', text: 'Bin in Rente. Jetzt hab ich Zeit zu warten.' },
    { at: 61.1, from: 'kim', text: 'Falls du das liest: Ich war nie sauer. Nur hungrig.', must: true },
    { at: 74.1, from: 'enkelin', text: 'Hier schreibt Kims Enkelin. Ich pass jetzt auf den Auflauf auf.', must: true },
    { at: 90.1, from: 'haus', text: 'Zum Jubiläum erlassen wir Ihnen eine Stufe.' },
    // Geschichte
    { at: 140, from: 'haus', text: 'Das Haus steht jetzt unter Denkmalschutz. Wischen müssen Sie trotzdem.' },
    { at: 230, from: 'museum', text: 'Objekt 1: „Auflauf, halb“. Gefroren. Bitte nicht berühren.', must: true },
    { at: 400, from: 'bib', text: 'Die Bibliothek ist abgebrannt. Nur Ihr Buch hat überlebt. Danke!' },
    { at: 700, from: 'museum', text: 'Wussten Sie schon? „Gleich“ war früher eine Zeitangabe.' },
    { at: 1100, from: 'kult', text: 'Gesegnet sei das Gefrierfach und sein Inhalt.' },
    { at: 1900, from: 'kult', text: 'Am Anfang war der Herd, und der Herd war an.', must: true },
    { at: 2800, from: 'kult', text: 'Unsere Kirche hat sich gespalten. Streitfrage: Oberhitze oder Unterhitze.' },
    { at: 4500, from: 'museum', text: 'Das älteste Rätsel der Menschheit: „Bin gleich zurück.“ Wann ist gleich?' },
    { at: 6210, from: 'kult', text: 'Neuer Kalender: Wir schreiben jetzt das Jahr 6210 nach Gleich.' },
    { at: 8800, from: 'post', text: 'Zustellversuch 4.117. Wir haben Sie nicht angetroffen.' },
    // Nach den Menschen
    { at: 2.1e4, from: 'enkelin', text: 'Wir ziehen um. Neuer Planet. Den Schlüssel haben die Katzen.', must: true },
    { at: 9.1e4, from: 'katzen', text: 'Hier die Katzen. Wir haben übernommen. Es ist niemandem aufgefallen.' },
    { at: 3.1e5, from: 'katzen', text: 'Das Gefrierfach geht nicht auf. Wir haben keine Daumen.' },
    { at: 1.25e6, from: 'kraken', text: 'Hier die Kraken. Wir haben acht Arme. Das Gefrierfach ist offen.', must: true },
    { at: 3.1e6, from: 'kraken', text: 'Wir haben reingeschaut. Dann haben wir es wieder zugemacht.' },
    { at: 9.1e6, from: 'post', text: 'Kontinente verschoben: Ihr Nachbar wohnt wieder nebenan. Paket abholbereit.' },
    { at: 2.5e7, from: 'kraken', text: 'Etwas im Gefrierfach hat geklopft.' },
    { at: 5.2e7, from: 'auflauf', text: 'Hallo. Hier schreibt der Auflauf.', must: true },
    { at: 8.2e7, from: 'auflauf', text: 'Ich hatte viel Zeit zum Nachdenken. Es fehlt Muskat.' },
    // Die Sonne schließt
    { at: 4.1e8, from: 'auflauf', text: 'Ich habe das Gefrierfach renoviert. Es hat jetzt ein Fenster.' },
    { at: 1.1e9, from: 'sonne', text: 'Wir heizen ab sofort etwas kräftiger. Ihre Sonne' },
    { at: 4.5e9, from: 'haus', text: 'Neue Nachbarn: Die Andromeda-Galaxie zieht ein. Bitte Ruhezeiten beachten.' },
    { at: 7.1e9, from: 'sonne', text: 'Wir schließen in Kürze. Bitte begeben Sie sich zu den Ausgängen.', must: true },
    { at: 1.2e10, from: 'auflauf', text: 'Die Erde ist jetzt durch. Oberhitze UND Unterhitze.', must: true },
    { at: 6.1e10, from: 'auflauf', text: 'Bin rechtzeitig raus. Hab jetzt einen eigenen Mond.' },
    { at: 4.1e11, from: 'bib', text: 'Bibliothek neu eröffnet! Der gesamte Bestand (1 Buch) ist verliehen. An Sie.' },
    { at: 3.1e12, from: 'post', text: 'Ihr Paket hat inzwischen eigene Schwerkraft. Bitte selbst abholen.' },
    // Letztes Licht
    { at: 1e15, from: 'stern', text: 'Letzter Stern hier. Machst du das Licht aus, wenn du gehst?', must: true },
    { at: 1e19, from: 'haus', text: 'Stromzähler des Universums abgelesen. Stand: 0' },
    { at: 1e23, from: 'auflauf', text: 'Ganz schön dunkel. Ich hab dir eine Kerze hingestellt.' },
    { at: 1e28, from: 'haus', text: 'Es gibt kein Treppenhaus mehr. Sie sind trotzdem dran.', must: true },
    { at: 1e33, from: 'nachruf', text: 'Heute ist ein Proton zerfallen. Es war ein gutes.' },
    { at: 1e37, from: 'auflauf', text: 'Wir sind jetzt zu dritt: du, ich und das Loch.', must: true },
    // Das Loch verdampft
    { at: 1e46, from: 'auflauf', text: 'Hast du auch das Gefühl, etwas vergessen zu haben?' },
    { at: 1e57, from: 'auflauf', text: 'Das Loch wird kleiner. Ich glaube, es geht ihm nicht gut.' },
    { at: 1e69, from: 'auflauf', text: 'Es wird wärmer. Ich taue auf.', must: true },
    { at: 1e81, from: 'auflauf', text: '180 Grad. Das ist schön.', must: true },
    { at: 1e92, from: 'auflauf', text: 'Noch zwei Minuten.', must: true },
    { at: 1e100, from: 'kim', text: 'Kurze Frage: Hast du den Herd ausgemacht?', last: true },
  ];
  const senders = {
    kim: 'Kim', enkelin: 'Kims Familie', post: 'Paketdienst', bib: 'Stadtbibliothek', haus: 'Hausverwaltung', museum: 'Stadtmuseum', kult: 'Gemeinde vom Heiligen Auflauf',
    katzen: 'Die Katzen', kraken: 'Die Kraken', auflauf: 'Der Auflauf', sonne: 'Die Sonne', stern: 'Der letzte Stern', nachruf: 'Nachruf',
  };
  list.forEach((n, i) => { n.id = i; n.log = Math.log10(n.at); n.p = Eras.progressAt(n.log); n.stamp = n.last ? 'nach 13,8 Milliarden Jahren' : Eras.stamp(n.log); });

  // Picks the notes for one trip: the main story plus unread ones, never two close together.
  function choose(from, seen, rand) {
    const GAP = .19, picked = list.filter(n => n.must && n.p >= from);
    const rest = list.filter(n => !n.must && !n.last && n.p >= from).map(n => [seen.has(n.id) ? 1 : 0, rand(), n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [, , n] of rest) if (picked.every(q => Math.abs(q.p - n.p) > GAP)) picked.push(n);
    return picked.sort((a, b) => a.p - b.p);
  }
  return { list, senders, choose };
})();
