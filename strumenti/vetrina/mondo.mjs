/** @file Mondo dimostrativo delle immagini. Non è incluso nel vault distribuito. */
import { pagina, dentro, attendi, schermo, scatto, foto } from "./fotografia.mjs";

// Interfaccia in italiano anche per Obsidian e Atlas.
await pagina.evaluate(() => localStorage.setItem("language", "it"));
await pagina.reload();
await pagina.waitForFunction(() => window.app?.plugins?.plugins?.["gdr-nucleo"]?.config.modello.tipi.length, null, {
  timeout: 60000,
});
await attendi(5000);
for (let i = 0; i < 4 && (await pagina.locator(".modal-container").count()); i++) {
  await pagina.keyboard.press("Escape");
  await attendi(400);
}
await schermo(1180, 860);
await pagina.addStyleTag({ content: ".status-bar{display:none!important} *{caret-color:transparent!important}" });
await dentro(() => {
  app.openWithDefaultApp = () => {};
  app.vault.setConfig("showInlineTitle", true);
});
await pagina.fill("#gdr-mondo", "La Costa di Cenere");
await pagina.fill("#gdr-premessa", "Porti, sale e un vulcano che non dorme");
await pagina.locator(".gdr select").first().selectOption({ label: "D&D 5.5e" });
await foto("primo-avvio", () => scatto());
await pagina.locator(".gdr button.mod-cta").first().click();
await attendi(4000);
await dentro(async (n) => {
  const c = (tipo, nome, f = {}, corpo = "") => n.note.crea(tipo, nome, f, corpo),
    L = (...x) => x.map((y) => `[[${y}]]`);
  await n.tempo.decidi("12 marzo 1021");
  await c("luogo", "Costa Bassa", {
    genere: "regione",
    clima: "temperato, inverni rigidi",
    in_breve: "Una striscia di porti stretta fra il mare e la cenere",
  });
  await c(
    "luogo",
    "Porto Morgana",
    {
      genere: "insediamento",
      dimensione: "città",
      in_breve: "Un porto che vive di sale e di segreti",
      vista: "Tetti bianchi di sale, corde tese fra le case, il faro spento in cima agli scogli",
      si_trova_in: L("Costa Bassa"),
    },
    "Dopo il tramonto il porto chiude, e chi resta fuori dorme sulla barca. [[Livia Morel]] tiene le chiavi del [[Vecchio faro]]: nessuno le chiede perché non lo accenda più.\n\nLa [[Gilda del sale]] paga le guardie, la [[Casa Morel]] paga i debiti.",
  );
  for (const [nome, genere, f] of [
    ["Taverna del Rombo", "edificio", { in_breve: "Zuppa cattiva, notizie buone" }],
    ["Vecchio faro", "edificio", { in_breve: "Spento da un mese, e la porta è chiusa da dentro" }],
    ["Magazzini del sale", "edificio", { in_breve: "Tre navate di sacchi, e una sempre vuota" }],
  ])
    await c("luogo", nome, { genere, ...f, si_trova_in: L("Porto Morgana") });
  await c("luogo", "Grotte di cenere", {
    genere: "natura",
    in_breve: "Tiepide anche d'inverno",
    si_trova_in: L("Costa Bassa"),
  });
  await c("fazione", "Gilda del sale", {
    genere: "gilda",
    in_breve: "Decide chi mangia e chi parte",
    obiettivo: "Comprare il faro, e spegnerlo per sempre",
    ha_sede_in: L("Porto Morgana"),
    passi: 3,
    passi_totali: 6,
    presagi: [
      "Prezzi più alti",
      "Guardie nuove al molo",
      "Il faro va all'asta",
      "Una nave si perde",
      "Porto chiuso",
      "Il faro è loro",
    ],
    ogni: 7,
    mosso_il: "12 marzo 1021",
  });
  await c("fazione", "Casa Morel", {
    genere: "famiglia",
    in_breve: "Guardiani del faro da nove generazioni",
    motto: "Finché arde",
    ha_sede_in: L("Vecchio faro"),
    nemico_di: L("Gilda del sale"),
  });
  await c(
    "personaggio",
    "Livia Morel",
    {
      genere: "comparsa",
      in_breve: "La custode del faro, che non dorme da un mese",
      aspetto: "Occhi rossi, mani scottate",
      obiettivo: "che nessuno salga in cima",
      paura: "che la luce attiri quello che ha visto",
      voce: "Parla piano, e si ferma ad ascoltare",
      si_trova_in: L("Vecchio faro"),
      fa_parte_di: L("Casa Morel"),
    },
    "Ha spento lei la lanterna, la notte in cui dal mare ha risposto un'altra luce.",
  );
  await c("personaggio", "Bastiano Ferro", {
    genere: "antagonista",
    in_breve: "Capo della gilda: sorride troppo",
    piano: "Far fallire i Morel, poi comprare il faro all'asta",
    prossima_mossa: "Offre un lavoro facile al gruppo",
    si_trova_in: L("Porto Morgana"),
    fa_parte_di: L("Gilda del sale"),
    nemico_di: L("Livia Morel"),
  });
  await c("personaggio", "Oste Rombo", {
    genere: "comparsa",
    in_breve: "Sa tutto, e lo dice piano",
    si_trova_in: L("Taverna del Rombo"),
    alleato_di: L("Livia Morel"),
  });
  for (const [nome, giocatore, classe, specie, livello, car, f] of [
    ["Nerina dei Pozzi", "Giulia", "Guerriero", "Nano", 3, [17, 12, 15, 8, 13, 10], { ca: 18, pf: 24, pf_max: 31 }],
    ["Tobia Quercia", "Marco", "Chierico", "Umano", 3, [12, 10, 14, 11, 17, 13], { ca: 16, pf: 21, pf_max: 24 }],
    ["Isolde Fumo", "Sara", "Ladro", "Halfling", 3, [8, 17, 13, 14, 12, 15], { ca: 15, pf: 9, pf_max: 21 }],
  ]) {
    const file = await c("personaggio", nome, { genere: "giocante", giocatore, si_trova_in: L("Porto Morgana") });
    await new Promise((ok) => setTimeout(ok, 700));
    const [forza, destrezza, costituzione, intelligenza, saggezza, carisma] = car,
      nota = n.indice.nota(file.path);
    await n.agganci.tutti(nota, {
      ...{ classe, specie, livello, velocita: "9 m", forza, destrezza, costituzione, intelligenza, saggezza, carisma },
      ...f,
    });
  }
  await c("avventura", "Il faro spento", {
    stato: "in corso",
    in_breve: "Il faro si è spento, e tre navi non sono tornate",
    aggancio: "La vedova di un marinaio cerca qualcuno che salga a guardare",
    posta_in_gioco: "Il porto intero, prima delle tempeste di primavera",
    contro: L("Bastiano Ferro"),
    si_trova_in: L("Porto Morgana"),
    scene: [
      "[x] La vedova di un marinaio chiede aiuto alla [[Taverna del Rombo]]",
      "[[Livia Morel]] non apre la porta del [[Vecchio faro]]",
      "I registri falsi nei [[Magazzini del sale]]",
      "Una luce che risponde dalle [[Grotte di cenere]]",
      "Il rito sotto la marea",
      "La tempesta arriva sul porto (succede comunque)",
    ],
    finali: ["Il faro torna ad ardere", "La gilda lo compra", "Quello che risponde arriva a riva"],
  });
  for (const [nome, genere, dice, da, a, svelato] of [
    ["Olio annacquato", "traccia", "L'olio del faro è stato allungato", "Taverna del Rombo", "Vecchio faro", true],
    ["Sale sulle corde", "traccia", "Qualcuno scarica di notte", "Taverna del Rombo", "Magazzini del sale", false],
    ["Il diario di Livia", "documento", "Descrive la luce in mare", "Vecchio faro", "Grotte di cenere", false],
    ["Una chiave bagnata", "traccia", "Apre il terzo magazzino", "Vecchio faro", "Magazzini del sale", false],
    [
      "Mappa delle maree",
      "documento",
      "Segna quando le grotte sono asciutte",
      "Magazzini del sale",
      "Grotte di cenere",
      false,
    ],
  ])
    await c("indizio", nome, {
      genere,
      in_breve: dice,
      si_trova_in: L(da),
      porta_a: L(a),
      ...(svelato && { svelato }),
    });
  await c("missione", "Le tre navi", {
    genere: "indagine",
    status: "active",
    obiettivo: "Scoprire dove sono finite",
    avventura: L("Il faro spento"),
    affidata_da: L("Oste Rombo"),
    rewards: "120 mo",
  });
  await c(
    "oggetto",
    "Lettera di Livia",
    { genere: "documento", foglio: "lettera", in_breve: "Mai spedita" },
    "\n## Per i giocatori\n\nFratello mio,\n\nnon tornare per la primavera. Ho spento la lanterna, e non la riaccenderò: la notte del sette, quando l'ho girata verso il largo, **qualcosa ha risposto**.\n\nNon era una nave. Batteva tre colpi, come noi.\n\nBrucia questa lettera, e di' a tutti che è finito l'olio.\n\n*Livia*\n",
  );
  // Casata, rivali, cronologia e missioni collegate, per i grafici.
  const P = (nome, f) => c("personaggio", nome, { genere: "comparsa", ...f });
  await c("fazione", "Corsari di Cenere", { genere: "criminale", nemico_di: L("Gilda del sale") });
  await c("fazione", "Ordine della Lanterna", { genere: "ordine", alleato_di: L("Casa Morel") });
  await P("Ottavia Morel", {
    stato: "morto",
    fa_parte_di: L("Casa Morel"),
    genitore_di: L("Corrado Morel", "Zelda Morel"),
  });
  await P("Dario Lume", { stato: "morto", ama: L("Ottavia Morel"), genitore_di: L("Corrado Morel", "Zelda Morel") });
  await P("Corrado Morel", {
    fa_parte_di: L("Casa Morel"),
    genitore_di: L("Livia Morel", "Elio Morel"),
    nemico_di: L("Bastiano Ferro"),
  });
  await P("Agnese Ferro", {
    ama: L("Corrado Morel"),
    fa_parte_di: L("Gilda del sale"),
    genitore_di: L("Livia Morel", "Elio Morel"),
  });
  await P("Zelda Morel", { fa_parte_di: L("Ordine della Lanterna") });
  await P("Elio Morel", { fa_parte_di: L("Corsari di Cenere"), alleato_di: L("Livia Morel") });
  await P("Capitan Brace", { fa_parte_di: L("Corsari di Cenere"), nemico_di: L("Bastiano Ferro") });
  await c("epoca", "Prima cenere", { inizio: "610", fine: "842" });
  await c("epoca", "Pace dei porti", { inizio: "842", fine: "1009" });
  await c("epoca", "Anni del sale", { inizio: "998" });
  for (const [nome, quando, causa] of [
    ["Il risveglio del vulcano", "3 maggio 842", ["Fondazione di Porto Morgana"]],
    ["Fondazione di Porto Morgana", "20 giugno 845", []],
    ["Si accende il faro", "12 aprile 851", []],
    ["La gilda compra le saline", "8 gennaio 998", ["Rivolta dei salinai"]],
    ["Rivolta dei salinai", "2 ottobre 1009", []],
    ["Il faro si spegne", "9 febbraio 1021", ["Tre navi scomparse"]],
    ["Tre navi scomparse", "28 febbraio 1021", []],
  ])
    await c("evento", nome, { quando, ...(causa.length && { causa: L(...causa) }) });
  const faro = { avventura: L("Il faro spento") };
  for (const [nome, status, riesce, fallisce] of [
    ["Salire al faro", "done", ["Le tre navi"], ["L'asta del faro"]],
    ["L'asta del faro", "hidden", [], []],
    ["Riaccendere la lanterna", "hidden", ["Quello che risponde"], []],
    ["Il blocco del porto", "hidden", ["Quello che risponde"], ["Quello che risponde"]],
    ["Quello che risponde", "hidden", [], []],
  ])
    await c("missione", nome, {
      ...faro,
      status,
      ...(riesce.length && { riesce: L(...riesce) }),
      ...(fallisce.length && { fallisce: L(...fallisce) }),
    });
  await new Promise((ok) => setTimeout(ok, 2500));
  await n.note.cambiaFm(n.indice.tutte().find((x) => x.nome === "Le tre navi").file, (fm) => {
    fm.riesce = L("Riaccendere la lanterna");
    fm.fallisce = L("Il blocco del porto");
  });
  await new Promise((ok) => setTimeout(ok, 800));
  const trova = (x) => n.indice.tutte().find((y) => y.nome === x);
  // Date per il calcolo di età, albero genealogico e successioni.
  for (const [nome, f] of Object.entries({
    "Ottavia Morel": { nascita: "915", morte: "984", guida: ["[[Casa Morel|dal 940 al 984]]"] },
    "Dario Lume": { nascita: "908", morte: "971" },
    "Corrado Morel": { nascita: "941", guida: ["[[Casa Morel|dal 984 al 1012]]"] },
    "Agnese Ferro": { nascita: "950" },
    "Zelda Morel": { nascita: "946" },
    "Livia Morel": { nascita: "4 novembre 979", guida: ["[[Casa Morel|dal 1012]]"] },
    "Elio Morel": { nascita: "986" },
    "Bastiano Ferro": { nascita: "962" },
    "Casa Morel": { inizio: "851" },
    "Gilda del sale": { inizio: "930" },
    "Ordine della Lanterna": { inizio: "860" },
    "Porto Morgana": { inizio: "845" },
  })) {
    const chi = trova(nome);
    if (chi) await n.note.cambiaFm(chi.file, (fm) => void Object.assign(fm, f));
  }
  await n.stemmi.salva(trova("Casa Morel"), {
    ...{ scudo: "gotico", campo: "partito", colori: ["azzurro", "argento"], pezza: "", colore_pezza: "oro" },
    ...{ figura: "torre", colore_figura: "oro", quante: 1 },
  });
  await n.stemmi.salva(trova("Gilda del sale"), {
    ...{ scudo: "spagnolo", campo: "pieno", colori: ["porpora", "argento"], pezza: "capo", colore_pezza: "argento" },
    ...{ figura: "nave", colore_figura: "argento", quante: 1 },
  });
  await n.legami
    .lega(trova("Casa Morel"), trova("Lettera di Livia"), {
      relazione: n.config.modello.relazioni.find((r) => r.id === "ha_creato"),
      inversa: false,
    })
    .catch(() => {});
  await n.piante.comincia(trova("Porto Morgana")).catch(() => {});
});
await attendi(3500);
