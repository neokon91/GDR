/**
 * @file Genera le immagini della documentazione da un mondo dimostrativo in Obsidian. Con dei nomi come argomenti
 * genera solo quelle indicate.
 */
import {
  o,
  pagina,
  dentro,
  attendi,
  qui,
  nota,
  finestra,
  schermo,
  scatto,
  salva,
  foto,
  comando,
  linguetta,
  casa,
  aLato,
} from "./vetrina/fotografia.mjs";
import "./vetrina/mondo.mjs";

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
      campo_di_battaglia: "Navate buie, sacchi alti due uomini",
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
