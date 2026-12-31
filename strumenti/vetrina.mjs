/**
 * @file Genera le immagini della documentazione da un mondo dimostrativo in Obsidian. Il mondo non è incluso nel vault
 * distribuito.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { apri } from "../prove/obsidian.mjs";

const DOVE = "wiki/immagini",
  solo = process.argv.slice(2),
  o = await apri(),
  { pagina, dentro, attendi, qui, nota } = o,
  finestra = pagina.locator(".modal"),
  cdp = await pagina.context().newCDPSession(pagina);
mkdirSync(DOVE, { recursive: true });
pagina.setDefaultTimeout(8000);

/** Densità doppia, per mantenere nitido il testo. */
const schermo = (width, height) =>
  cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: false });
/** Ritaglia, arrotonda e compone su uno sfondo; restituisce un WebP. Più immagini sono affiancate. */
const incornicia = (immagini, { fondo = true } = {}) =>
  dentro(
    async (_, { immagini, fondo }) => {
      const im = await Promise.all(
        immagini.map(
          (d) =>
            new Promise((ok) => {
              const i = new Image();
              i.onload = () => ok(i);
              i.src = `data:image/png;base64,${d}`;
            }),
        ),
      );
      const b = fondo ? 56 : 0,
        r = 22,
        larga = im.reduce((s, i) => s + i.width, 0) + b * (im.length + 1),
        alta = Math.max(...im.map((i) => i.height)) + b * 2,
        t = document.createElement("canvas"),
        g = t.getContext("2d");
      [t.width, t.height] = [larga, alta];
      if (fondo) {
        const s = g.createLinearGradient(0, 0, larga, alta);
        s.addColorStop(0, "#efe6d2");
        s.addColorStop(0.55, "#dcd3ea");
        s.addColorStop(1, "#c6d9dd");
        g.beginPath();
        g.roundRect(0, 0, larga, alta, 34);
        g.fillStyle = s;
        g.fill();
      }
      let x = b;
      for (const i of im) {
        const y = (alta - i.height) / 2;
        g.save();
        g.shadowColor = "rgba(45,30,60,.32)";
        g.shadowBlur = fondo ? 44 : 0;
        g.shadowOffsetY = fondo ? 16 : 0;
        g.beginPath();
        g.roundRect(x, y, i.width, i.height, r);
        g.fillStyle = "#fff";
        g.fill();
        g.restore();
        g.save();
        g.beginPath();
        g.roundRect(x, y, i.width, i.height, r);
        g.clip();
        g.drawImage(i, x, y);
        g.restore();
        x += i.width + b;
      }
      // Larghezza massima mostrata da GitHub.
      const k = Math.min(1, 1800 / larga),
        f = document.createElement("canvas");
      [f.width, f.height] = [Math.round(larga * k), Math.round(alta * k)];
      const h = f.getContext("2d");
      h.imageSmoothingQuality = "high";
      h.drawImage(t, 0, 0, f.width, f.height);
      return f.toDataURL("image/webp", 0.86).split(",")[1];
    },
    { immagini, fondo },
  );
/** `largo`: margine esterno. */
const scatto = async (dove, largo = 0) => {
  // Rimuove le notifiche temporanee.
  await dentro(() => document.querySelectorAll(".notice").forEach((x) => x.remove()));
  // Sposta il puntatore in un'area vuota, per evitare suggerimenti e anteprime.
  await pagina.mouse.move(700, 20);
  await attendi(500);
  const b = dove && (await dove.first().boundingBox()),
    clip = b && { x: b.x - largo, y: b.y - largo, width: b.width + largo * 2, height: b.height + largo * 2, scale: 1 };
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", ...(clip && { clip }) });
  return data;
};
const salva = async (nome, immagini, come) =>
  writeFileSync(`${DOVE}/${nome}.webp`, Buffer.from(await incornicia(immagini, come), "base64"));
/** Acquisisce un'immagine. In caso di errore lo segnala e prosegue. */
const foto = async (nome, prepara) => {
  if (solo.length && !solo.includes(nome)) return;
  try {
    const x = await prepara();
    if (x) await salva(nome, [x].flat());
    console.log(nome);
  } catch (e) {
    console.log(`${nome}: ${e.message.split("\n")[0]}`);
    writeFileSync(`/tmp/vetrina-${nome}.png`, Buffer.from(await scatto(), "base64"));
  }
  await pagina.keyboard.press("Escape");
  await attendi(300);
};
const comando = (c) => dentro((_, c) => app.commands.executeCommandById(`gdr-nucleo:${c}`), c);
const linguetta = async (t) => {
  await qui('[role="tab"]', { hasText: t }).first().click();
  await attendi(600);
};
/** Riporta la Home allo stato iniziale. */
const casa = async () => {
  await comando("home");
  await attendi(1200);
  const aperta = pagina.locator('.gdr-home .gdr-filtri button[aria-pressed="true"]');
  if (await aperta.count()) await aperta.first().click();
  await pagina.locator(".gdr-home > header").evaluate((e) => e.scrollIntoView({ block: "end" }));
  await dentro(() => document.querySelectorAll(".gdr-home").forEach((e) => (e.closest(".view-content").scrollTop = 0)));
  await attendi(700);
};
const aLato = (si) =>
  dentro((_, si) => (si ? app.workspace.leftSplit.expand() : app.workspace.leftSplit.collapse()), si);

// --- Mondo --- Interfaccia in italiano anche per Obsidian e Atlas.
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
      vuole: "che nessuno salga in cima",
      teme: "che la luce attiri quello che ha visto",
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
    mossa: "Offre un lavoro facile al gruppo",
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
    gancio: "La vedova di un marinaio cerca qualcuno che salga a guardare",
    posta: "Il porto intero, prima delle tempeste di primavera",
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

// --- Immagini ---
await comando("home");
await attendi(1500);
await foto("home", () => scatto());
await aLato(false);
await foto("home-intera", async () => {
  await schermo(1100, 1640);
  await casa();
  return scatto();
});
await schermo(1180, 860);
await foto("nota", async () => {
  await nota("Porto Morgana");
  return scatto();
});
await foto("fazione", async () => {
  await nota("Gilda del sale");
  return scatto();
});
await foto("personaggio", async () => {
  await nota("Livia Morel");
  return scatto();
});
await foto("scheda", async () => {
  await nota("Nerina dei Pozzi");
  await linguetta("Statistiche");
  await qui('[role="tab"]', { hasText: "Statistiche" }).evaluate((e) => e.scrollIntoView({ block: "start" }));
  await attendi(400);
  return scatto();
});
await foto("pianta", async () => {
  await nota("Porto Morgana");
  await linguetta("Ambiente");
  const x = qui(".gdr-citta-disegno");
  await x.evaluate((e) => e.scrollIntoView({ block: "center" }));
  await attendi(300);
  return scatto(x);
});
await foto("lettera", async () => {
  await nota("Lettera di Livia");
  const x = qui(".gdr-documento");
  await x.scrollIntoViewIfNeeded();
  await attendi(800);
  return scatto(qui(".foglio"));
});
await foto("schema", async () => {
  await schermo(1180, 1300);
  await nota("Il faro spento");
  await linguetta("Schema");
  await qui("button.gdr-scena", { hasText: "I registri" }).click();
  await attendi(900);
  return scatto(qui(".gdr-meccanica", { hasText: "Schema delle scene" }), 14);
});
await foto("condividi", async () => {
  await nota("Il faro spento");
  await linguetta("Panoramica");
  await qui(".gdr-meccanica .gdr-altre").first().click();
  await pagina.locator(".menu-item", { hasText: "Condividi con un master" }).click();
  await attendi(500);
  return scatto(finestra);
});
await schermo(1180, 860);
await foto("personaggio-nuovo", async () => {
  await comando("personaggio");
  await finestra.getByLabel("Nome", { exact: true }).fill("Rocco Salmastro");
  await finestra.getByLabel("Classe").fill("Guerriero");
  await finestra.getByLabel("Specie").fill("Nano");
  await finestra.getByLabel("Background").fill("Soldato");
  await finestra.getByRole("tab", { name: "Caratteristiche" }).click();
  await finestra.getByRole("radio", { name: /Serie/ }).click();
  await finestra.getByLabel("Caratteristica con +2").selectOption("forza");
  await finestra.getByLabel("Caratteristica con +1").selectOption("costituzione");
  for (const x of ["Percezione", "Storia"]) await finestra.getByLabel(x, { exact: true }).check();
  await attendi(500);
  const uno = await scatto(finestra);
  await finestra.getByRole("tab", { name: "Carattere" }).click();
  await finestra.getByRole("button", { name: "Tira tutto" }).click();
  await attendi(400);
  return [uno, await scatto(finestra)];
});
await foto("rapporti", async () => {
  await comando("home");
  await attendi(800);
  await qui("button", { hasText: "Rapporti" }).first().click();
  await attendi(1200);
  const x = qui(".gdr-rete");
  await x.evaluate((e) => e.scrollIntoView({ block: "start" }));
  await attendi(300);
  return scatto(x, 10);
});
await foto("diramazioni", async () => {
  await schermo(1180, 1300);
  await nota("Il faro spento");
  await linguetta("Schema");
  await attendi(700);
  await qui(".gdr-diramazioni").evaluate((e) => e.scrollIntoView({ block: "center" }));
  await attendi(400);
  return scatto(qui(".gdr-diramazioni"), 0);
});
await foto("famiglia", async () => {
  await nota("Livia Morel");
  await linguetta("Rapporti");
  await attendi(700);
  await qui(".gdr-famiglia").evaluate((e) => e.scrollIntoView({ block: "center" }));
  await attendi(400);
  return scatto(qui(".gdr-famiglia"), 14);
});
await foto("cronologia", async () => {
  await comando("home");
  await attendi(800);
  await qui("button", { hasText: "Cronologia" }).first().click();
  await qui("button", { hasText: "Linea del tempo" }).click();
  await attendi(900);
  await qui(".gdr-linea").evaluate((e) => e.scrollIntoView({ block: "center" }));
  await attendi(400);
  return scatto(qui(".gdr-linea"), 10);
});
await foto("in-una-data", async () => {
  await schermo(1180, 1500);
  await comando("home");
  await attendi(800);
  if (!(await qui(".gdr-in-data").count())) {
    if (!(await qui("button", { hasText: "In una data" }).count()))
      await qui("button", { hasText: "Cronologia" }).first().click();
    await qui("button", { hasText: "In una data" }).click();
  }
  await qui('input[aria-label="Data da mostrare"]').fill("980");
  await qui(".gdr-in-data").evaluate((e) => e.scrollIntoView({ block: "center" }));
  await attendi(700);
  const x = await scatto(qui(".gdr-in-data"), 14);
  await schermo(1180, 860);
  return x;
});
const incantatore = async () => {
  await dentro(async (n) => {
    const t = n.indice.tutte().find((x) => x.nome === "Tobia Quercia");
    await n.agganci.tutti(t, {
      ...{ slot: { 1: 4, 2: 2 }, slot_usati: { 1: 1 } },
      preparati: ["Fiamma sacra", "Guida", "Luce", "Benedizione", "Cura ferite", "Dardo tracciante", "Aiuto"],
    });
  });
  await attendi(900);
};
await foto("incantesimo", async () => {
  await schermo(1180, 860);
  await incantatore();
  await nota("Tobia Quercia");
  await linguetta("Statistiche");
  await qui(".gdr-magia")
    .first()
    .evaluate((e) => e.scrollIntoView({ block: "center" }));
  await qui(".gdr-magia button", { hasText: "Dardo tracciante" }).click();
  await attendi(900);
  const x = await scatto();
  await pagina.keyboard.press("Escape");
  await attendi(400);
  return x;
});
await foto("esagoni", async () => {
  await schermo(1180, 1300);
  await dentro(async (n) => {
    const x = n.indice.tutte().find((y) => y.nome === "Costa Bassa");
    if (n.esagoni.ha(x)) return;
    await n.esagoni.comincia(x, "caso", 13, 11, 10, "costa");
    await new Promise((ok) => setTimeout(ok, 1500));
    const g = await n.esagoni.leggi(x),
      terra = [...g.terreno].filter(([, l]) => l !== "a").map(([i]) => i),
      riva = [...g.terreno].filter(([, l]) => l === "k").map(([i]) => i),
      caselle = new Map(g.caselle),
      [a, b, c] = [riva[Math.floor(riva.length / 2)] ?? terra[9], terra[4], terra.at(-6)];
    for (const [i, nome] of [
      [a, "Porto Morgana"],
      [b, "Grotte di cenere"],
      [c, "Taverna del Rombo"],
    ])
      caselle.set(i, { luogo: `[[${nome}]]`, testo: "" });
    await n.esagoni.scrivi(x, { ...g, caselle });
    await new Promise((ok) => setTimeout(ok, 900));
    await n.esagoni.unisci(x, await n.esagoni.leggi(x));
    await new Promise((ok) => setTimeout(ok, 900));
    await n.esagoni.vai(x, await n.esagoni.leggi(x), a);
    await new Promise((ok) => setTimeout(ok, 900));
    await n.esagoni.vai(x, await n.esagoni.leggi(x), b);
    await new Promise((ok) => setTimeout(ok, 900));
    await n.esagoni.scrivi(x, { ...(await n.esagoni.leggi(x)), ore: 5 });
    await new Promise((ok) => setTimeout(ok, 900));
  });
  await nota("Costa Bassa");
  const x = qui(".gdr-esagoni");
  await x.scrollIntoViewIfNeeded();
  await attendi(600);
  return scatto(x, 14);
});
await foto("politica", async () => {
  await schermo(1180, 1300);
  await dentro(async (n) => {
    const trova = (x) => n.indice.tutte().find((y) => y.nome === x);
    for (const [chi, che] of [
      ["Gilda del sale", ["[[Porto Morgana|dal 940]]"]],
      ["Corsari di Cenere", ["[[Grotte di cenere|dal 1003]]"]],
      ["Casa Morel", ["[[Taverna del Rombo|dal 880]]", "[[Porto Morgana|dal 880 al 940]]"]],
    ])
      await n.note.cambiaFm(trova(chi).file, (fm) => void (fm.controlla = che));
    await new Promise((ok) => setTimeout(ok, 1200));
  });
  await nota("Costa Bassa");
  const x = qui(".gdr-esagoni");
  await x.getByRole("button", { name: "Politica" }).click();
  await x.getByLabel("Estensione dei territori").selectOption("3");
  await x.scrollIntoViewIfNeeded();
  await attendi(600);
  return scatto(x, 14);
});
await schermo(1180, 860);
await foto("contenuto", async () => {
  await comando("contenuto");
  await finestra.getByLabel("Nome", { exact: true }).fill("Granchio lanterna");
  await finestra
    .getByLabel("Testo")
    .fill(
      "Mostruosità Grande, senza allineamento\nClasse Armatura 15 (armatura naturale)\nPunti Ferita 45 (6d10 + 12)\nVelocità 9 m, nuotare 9 m\nFOR DES COS INT SAG CAR\n16 (+3) 10 (+0) 14 (+2) 3 (-4) 12 (+1) 6 (-2)\nSensi scurovisione 18 m\nSfida 3 (700 PE)\nLuce viva. Il granchio emette luce fioca entro 6 metri.\nAzioni\nMultiattacco. Il granchio attacca due volte con la chela.\nChela. Attacco con arma da mischia: +5 per colpire, portata 1,5 m. Colpito: 10 (2d6 + 3) danni contundenti.",
    );
  await attendi(400);
  const uno = await scatto(finestra);
  await finestra.getByRole("button", { name: "Aggiungi al catalogo" }).click();
  await attendi(1500);
  await comando("consulta");
  await finestra.locator("input").first().fill("granchio lan");
  await attendi(400);
  await finestra.getByText("Granchio lanterna").first().click();
  await attendi(500);
  return [uno, await scatto(finestra)];
});
await foto("sessione", async () => {
  await dentro(async (n) => {
    const s = await n.sessioni.nuova(
      undefined,
      n.indice.tutte().find((y) => y.nome === "Il faro spento"),
    );
    return void s;
  });
  await attendi(2500);
  await dentro(async (n) => {
    const s = n.indice.ultimaSessione();
    await n.note.cambiaBlocco(s.file.path, "sessione", (d) => {
      d.set("apertura", "Pioggia da tre giorni. Alla [[Taverna del Rombo]] nessuno guarda verso gli scogli.");
      d.set(
        "note",
        d.createNode([
          "[[Oste Rombo]] ha visto una luce al largo, la notte del sette",
          "[[Livia Morel]] ha parlato attraverso la porta: «Non è finito l'olio»",
          "Tre colpi, come un segnale",
        ]),
      );
    });
    n.sessioni.ricordaFase(s.file.path, "gioca");
  });
  await attendi(1500);
  return scatto();
});
await foto("regole", async () => {
  await dentro(async (n) => {
    for (const x of ["Copertura", "Concentrazione", "Afferrare"]) {
      const v = n.contenuti.voci().find((y) => y.nome === x);
      if (v && !n.master.ha(`voce:${v.id}`)) await n.master.fissa(`voce:${v.id}`);
    }
    n.dati.ripiegate = { ...n.dati.ripiegate, Condizioni: false, Scene: true };
    await n.daFuori.master.fai("");
  });
  await attendi(2000);
  await qui(".gdr-fissata", { hasText: "Copertura" }).locator("summary").click();
  await dentro(() =>
    [...document.querySelectorAll(".gdr-sessione .gdr-titolo")]
      .find((x) => x.textContent.startsWith("Il gruppo"))
      ?.scrollIntoView({ block: "start" }),
  );
  await attendi(500);
  return scatto();
});
await foto("accampamento", async () => {
  await dentro(async (n) => {
    const chi = n.indice.tutte().find((x) => x.nome === "Livia Morel");
    if (chi && chi.fm.compagno !== true) await n.compagni.cambia(chi, true);
  });
  await attendi(1500);
  await dentro(() => app.commands.executeCommandById("gdr-nucleo:accampamento"));
  const finestra = pagina.locator(".modal:has(.gdr-accampamento)");
  await finestra.locator("select").selectOption("alto");
  await finestra.locator("button", { hasText: "Tira per la notte" }).click();
  for (const b of [0, 0]) await finestra.locator(".gdr-al-fuoco button", { hasText: "Domanda" }).nth(b).click();
  await attendi(600);
  const immagine = await scatto(finestra);
  await pagina.keyboard.press("Escape");
  return immagine;
});
await foto("giocatori", async () => {
  await dentro(async (n) => {
    for (const x of n.indice.diTipo("missione").slice(0, 2))
      await n.note.cambiaFm(x.file, (fm) => {
        fm.status = "open";
        fm.svelata = true;
      });
  });
  await casa();
  await comando("giocatori");
  await attendi(900);
  const una = await scatto(pagina.locator(".modal"));
  await pagina.keyboard.press("Escape");
  return una;
});
await foto("scontro", async () => {
  await dentro(async (n) => {
    await n.note.crea("scontro", "Agguato ai magazzini", {
      si_trova_in: ["[[Magazzini del sale]]"],
      obiettivo: "Bruciare i registri",
      posto: "Navate buie, sacchi alti due uomini",
      tattica: "Spengono le lanterne al primo turno",
    });
    await new Promise((ok) => setTimeout(ok, 1500));
    await n.scontri.schieraScritto("Scontri/Agguato ai magazzini.md", "Bandito x4");
    await n.scontri.schieraScritto("Scontri/Agguato ai magazzini.md", "Capo dei Banditi");
  });
  await attendi(1500);
  await nota("Agguato ai magazzini");
  return scatto();
});
await foto("atlas", async () => {
  await dentro(async (n) => {
    const x = n.indice.tutte().find((y) => y.nome === "Costa Bassa");
    await n.esagoni.inAtlas(x, await n.esagoni.leggi(x));
  });
  await attendi(9000);
  return scatto();
});
await foto("scuro", async () => {
  await dentro(() => {
    for (const t of ["atlas-vtt", "markdown"]) app.workspace.getLeavesOfType(t).forEach((l) => l.detach());
    app.changeTheme("obsidian");
  });
  await casa();
  const uno = await scatto();
  await nota("Porto Morgana");
  await linguetta("Panoramica");
  const due = await scatto();
  await dentro(() => app.changeTheme("moonstone"));
  await attendi(500);
  return [uno, due];
});
/** Copertina di README e wiki: nome, mappa a esagoni, applicazione su computer e telefono. */
const copertina = async (computer, telefono) => {
  await schermo(1600, 620);
  await dentro(
    async (n, { computer, telefono }) => {
      n.documenti.caratteri(document);
      const x = n.indice.tutte().find((y) => y.nome === "Costa Bassa"),
        g = await n.esagoni.leggi(x),
        svg = n.esagoni.disegna(
          x,
          { ...g, visti: new Set(g.terreno.keys()), qui: "", strada: [], caselle: new Map() },
          { per: "giocatori" },
        ),
        d = document.body.createDiv({ attr: { id: "copertina" } });
      d.innerHTML = `<style>
        #copertina{position:fixed;inset:0;z-index:9999;overflow:hidden;background:#efe6d2;font-family:"GDR Fell",serif;color:#2b2018}
        #copertina>.m{position:absolute;left:30%;width:78%;top:-22%;transform:rotate(-6deg)}
        #copertina>.m svg{width:100%;height:auto}
        #copertina>.v{position:absolute;inset:0;background:linear-gradient(98deg,#f6efde 26%,#f6efdee0 42%,#f6efde33 66%,#f6efde00)}
        #copertina h1{position:absolute;left:92px;top:118px;margin:0;font:400 190px/1 "GDR Fell";letter-spacing:.01em}
        #copertina p{position:absolute;left:100px;top:330px;width:560px;margin:0;font-size:43px;line-height:1.18}
        #copertina small{position:absolute;left:101px;top:470px;font:500 21px/1.4 var(--font-interface);color:#6d5a44}
        #copertina img{position:absolute;box-shadow:0 24px 60px #2b201866;border-radius:14px}
        #copertina .c{left:760px;top:84px;width:790px}
        #copertina .t{left:690px;top:232px;width:182px;border-radius:24px;border:5px solid #1d1a18}
        </style><div class="m">${svg}</div><div class="v"></div>
        <h1>GDR</h1><p>Worldbuilding e campagne di gioco</p><small>Vault di Obsidian in italiano, con Atlas VTT</small>
        <img class="c" src="data:image/png;base64,${computer}"><img class="t" src="data:image/png;base64,${telefono}">`;
      await Promise.all([...d.querySelectorAll("img")].map((i) => i.decode()));
      await document.fonts.ready;
    },
    { computer, telefono },
  );
  await attendi(900);
  await salva("copertina", [await scatto()], { fondo: false });
  await dentro(() => document.getElementById("copertina").remove());
};
/** Pagina per i giocatori a schermo intero. */
const inPagina = async (dove) => {
  await dentro(async (_, dove) => {
    const f = document.body.createEl("iframe", { attr: { id: "pagina" } });
    f.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0;z-index:9999;background:#fff";
    const letto = new Promise((ok) => (f.onload = ok));
    f.src = URL.createObjectURL(new Blob([await app.vault.adapter.read(dove)], { type: "text/html" }));
    await letto;
    f.contentDocument.documentElement.style.scrollbarWidth = "none";
  }, dove);
  await attendi(500);
};
await foto("storia", async () => {
  await dentro(async (n) => {
    const chi = n.indice
      .tutte()
      .filter((x) => ["evento", "epoca", "fazione"].includes(x.tipo) || x.nome === "Porto Morgana");
    for (const x of chi) await n.note.cambiaFm(x.file, (fm) => void (fm.svelata = true));
  });
  await attendi(1500);
  await schermo(390, 844);
  const dove = await dentro((n) => n.sito.genera(false));
  await inPagina(dove);
  const uno = await scatto();
  await dentro(() => {
    const w = document.getElementById("pagina").contentWindow;
    w.document.querySelector('a[href="#storia"]').click();
  });
  await attendi(700);
  const due = await scatto();
  await dentro(() => document.getElementById("pagina").remove());
  await schermo(1180, 860);
  return [uno, due];
});
await foto("libro", async () => {
  const dove = await dentro((n) =>
    n.libro.genera({ giocatori: false, famiglie: n.libro.famiglie(false).map((f) => f.nome) }, false),
  );
  await inPagina(dove);
  await dentro(() => {
    const d = document.getElementById("pagina").contentDocument;
    d.querySelector(".stampa").remove();
    [...d.querySelectorAll(".capitolo > h2")].find((x) => x.textContent === "Personaggi").scrollIntoView();
  });
  await attendi(500);
  const una = await scatto();
  await dentro(() => document.getElementById("pagina").remove());
  return una;
});
await foto("pagina-giocatore", async () => {
  await incantatore();
  const dove = await dentro(async (n) => {
    const chi = n.indice.gruppo().find((x) => x.nome === "Tobia Quercia");
    await app.vault.process(
      app.vault.getAbstractFileByPath("Luoghi/Porto Morgana.md"),
      (t) => `${t.trimEnd()}\n\n## Per Tobia\n\nIl simbolo sul molo è lo stesso inciso sul medaglione di tua madre.\n`,
    );
    await new Promise((ok) => setTimeout(ok, 1500));
    return (await n.pagine.crea([chi], false, false))[0];
  });
  await schermo(390, 844);
  await inPagina(dove);
  await attendi(800);
  const uno = await scatto();
  await dentro(() => {
    const d = document.getElementById("pagina").contentDocument,
      magia = [...d.querySelectorAll("details")].find((x) => /^\s*Incantesimi/.test(x.innerText));
    magia.open = true;
    magia.querySelector("details").open = true;
    magia.scrollIntoView();
  });
  await attendi(500);
  const due = await scatto();
  await dentro(() => document.getElementById("pagina").remove());
  await schermo(1180, 860);
  return [uno, due];
});
let computer = "";
await foto("copertina", async () => {
  await casa();
  computer = await scatto();
  return null;
});
await foto("telefono", async () => {
  await dentro(() => app.emulateMobile(true));
  await attendi(8000);
  await schermo(390, 844);
  await pagina.addStyleTag({ content: ".status-bar{display:none!important}" });
  await attendi(1000);
  const viste = [];
  await casa();
  viste.push(await scatto());
  await dentro(() => app.workspace.getLeaf().openFile(app.vault.getAbstractFileByPath("Personaggi/Livia Morel.md")));
  await attendi(1800);
  viste.push(await scatto());
  await dentro((n) => app.workspace.getLeaf().openFile(n.indice.ultimaSessione().file));
  await attendi(1800);
  viste.push(await scatto());
  if (computer) {
    await dentro(() => app.emulateMobile(false));
    await attendi(6000);
    await copertina(computer, viste[0]);
  }
  return viste;
});
await foto("telefono-modifica", async () => {
  await dentro(() => app.emulateMobile(true));
  await attendi(8000);
  await schermo(390, 844);
  await pagina.addStyleTag({ content: ".status-bar{display:none!important}" });
  await dentro((n) => n.note.apri(n.note.file("Personaggi/Livia Morel.md")));
  await attendi(1800);
  await dentro(() => app.commands.executeCommandById("gdr-nucleo:modifica"));
  await attendi(900);
  const finestra = pagina.locator(".modal.gdr-finestra-campi"),
    elenco = await scatto();
  await finestra.locator("button.gdr-riga-campo", { hasText: "Aspetto" }).click();
  await attendi(900);
  const campo = await scatto();
  await pagina.keyboard.press("Escape");
  return [elenco, campo];
});
await foto("telefono-scontro", async () => {
  await dentro(() => app.emulateMobile(true));
  await attendi(8000);
  // Atlas è disattivato, perché non disponibile sui dispositivi mobili.
  await dentro(() => app.plugins.disablePluginAndSave("atlas-vtt"));
  await attendi(1500);
  await schermo(390, 844);
  await pagina.addStyleTag({ content: ".status-bar{display:none!important}" });
  await dentro(async (n) => {
    const f = await n.note.crea("scontro", "Lupi al valico");
    await n.scontri.schieraScritto(f.path, "Lupo invernale x2");
    await n.scontri.schieraScritto(f.path, "Lupo x3");
    await app.workspace.getLeaf().openFile(f);
  });
  await attendi(2000);
  for (const [chi, quanto] of [
    ["Lupo invernale 1", "-23"],
    ["Lupo 2", "-11"],
  ]) {
    await qui(`input[aria-label="PF di ${chi}"]`).fill(quanto);
    await pagina.keyboard.press("Enter");
    await attendi(900);
  }
  await qui("button", { hasText: "Avvia i turni" }).click();
  await attendi(900);
  for (const [chi, tiro] of [
    ["Tobia Quercia", "17"],
    ["Isolde Fumo", "12"],
    ["Nerina dei Pozzi", "8"],
  ]) {
    await qui(`input[aria-label="Iniziativa di ${chi}"]`).fill(tiro);
    await pagina.keyboard.press("Enter");
    await attendi(700);
  }
  await qui("button", { hasText: "Primo turno" }).click();
  await attendi(700);
  const uno = await scatto();
  await qui('button[aria-label="Lupo invernale: azioni"]').click();
  await attendi(700);
  return [uno, await scatto()];
});
console.log(o.errori.filter((e) => /gdr-nucleo/.test(e)).join("\n"));
await o.chiudi();
