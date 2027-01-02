/** @file Scene riscritte, creature, nomi, profili, generatori, filtri e linguette. */
import assert from "node:assert/strict";
import { o, prova } from "../contesto.mjs";

prova("una scena riscritta a mano nella nota resta la stessa, coi suoi dettagli e nella sessione", async () => {
  const { dentro, leggi, attendi } = o;
  const s = await dentro(async (n) => {
    const a = await n.note.crea("avventura", "Riscritta a mano", {
      stato: "in corso",
      scene: ["Il ponte di corda", "La torre vuota", "La fuga"],
    });
    await new Promise((ok) => setTimeout(ok, 1500));
    await n.scene.scrivi(a, "La torre vuota", "leggi", "Vento, e nessuno.");
    await n.sessioni.nuova();
    await new Promise((ok) => setTimeout(ok, 1000));
    const f = n.indice.ultimaSessione().file;
    await n.note.cambiaBlocco(f.path, "sessione", (d) =>
      d.set("scene", d.createNode([{ testo: "La torre vuota ([[Riscritta a mano]])", fatta: false }])),
    );
    await new Promise((ok) => setTimeout(ok, 4000));
    // Modifica in modalità sorgente, con un salvataggio intermedio.
    await app.vault.process(a, (t) => t.replace(`- "La torre vuota"`, "- Il faro"));
    await new Promise((ok) => setTimeout(ok, 1000));
    await app.vault.process(a, (t) => t.replace("- Il faro", "- Il faro abbandonato"));
    return f.path;
  });
  await attendi(5500);
  assert.match(
    await leggi("Avventure/Riscritta a mano.md"),
    /scena: Il faro abbandonato\n\s+leggi: Vento, e nessuno\./,
  );
  assert.match(await leggi(s), /testo: Il faro abbandonato \(\[\[Riscritta a mano\]\]\)/);
  // La scena giocata è contrassegnata anche nell'avventura.
  await dentro((n) => n.sessioni.giocata("Il faro abbandonato ([[Riscritta a mano]])", true));
  assert.match(await leggi("Avventure/Riscritta a mano.md"), /\[x\] Il faro abbandonato/);
  await dentro(async (n, s) => {
    await app.vault.delete(n.note.file(s));
    await app.vault.delete(n.note.file("Avventure/Riscritta a mano.md"));
  }, s);
  await attendi(800);
});

prova("una creatura creata da uno scontro si apre sulle statistiche, pronte da compilare", async () => {
  const { dentro, qui, nota, leggi, attendi } = o;
  const gioco = await dentro(async (n) => {
    const g = n.dati.gioco;
    n.dati.gioco = "cairn";
    await n.salva();
    const f = await n.note.crea("scontro", "Bestia sola");
    await new Promise((ok) => setTimeout(ok, 800));
    await n.scontri.schieraScritto(f.path, "un Albero di prova");
    return g;
  });
  await nota("Bestia sola");
  await qui("button", { hasText: "Crea la creatura" }).click();
  await attendi(2500);
  assert.match(await leggi("Creature/Albero di prova.md"), /statblock: true/);
  await qui('[role="tab"][aria-selected="true"]', { hasText: "Statistiche" }).waitFor();
  assert.match(await leggi("Scontri/Bestia sola.md"), /nota: "\[\[Albero di prova\]\]"/);
  await dentro(async (n, g) => {
    for (const f of ["Scontri/Bestia sola.md", "Creature/Albero di prova.md"]) await app.vault.delete(n.note.file(f));
    n.dati.gioco = g;
    await n.salva();
  }, gioco);
  await attendi(800);
});

prova("chi improvvisa scrive subito, i nomi diventano note con un clic e tornano la volta dopo", async () => {
  const { dentro, qui, leggi, attendi, nota, pagina } = o;
  // Campagna priva di sessioni: il primo appunto ne crea una.
  await dentro(async (n) => {
    n.schermo ??= {};
    n.schermo.campagna = n.campagne.attiva()?.file.path ?? "";
    const f = await n.note.crea("campagna", "Improvvisata", { stato: "in corso" });
    await new Promise((ok) => setTimeout(ok, 1200));
    await n.campagne.scegli(f.path);
  });
  await attendi(1000);
  assert.equal(await dentro((n) => n.indice.ultimaSessione()?.nome ?? ""), "");
  await dentro((n) => n.daFuori.appunto.fai("La guardia Tolo li porta alla taverna del Gatto Verde"));
  const campo = pagina.getByLabel("Appunto", { exact: true });
  assert.match(await campo.inputValue(), /Gatto Verde/);
  await campo.press("Enter");
  await campo.waitFor({ state: "detached" });
  await attendi(1500);
  const prima = await dentro((n) => n.indice.ultimaSessione().file.path);
  assert.match(await leggi(prima), /La guardia Tolo li porta/);
  assert.notEqual(await dentro(() => app.workspace.getActiveFile()?.path), prima);

  await nota(prima.split("/").pop().replace(".md", ""));
  await qui('.gdr-sessione [role="tab"]', { hasText: "Chiudi" }).click();
  const riga = (nome) => qui(".gdr-riga", { has: pagina.locator("b", { hasText: nome }) }).first();
  assert.doesNotMatch(await riga("Tolo").innerText(), /luogo/);
  await riga("Tolo").getByRole("button", { name: "personaggio" }).click();
  await attendi(1200);
  await riga("Gatto Verde").getByRole("button", { name: "luogo" }).click();
  await attendi(1500);
  assert.match(await leggi(prima), /\[\[Tolo\]\] li porta alla taverna del \[\[Gatto Verde\]\]/);
  await dentro((n) => n.sessioni.nuova());
  const proposte = qui(".gdr-sezione", { hasText: "Proposte dal mondo" }).first();
  await proposte.locator(".gdr-proposta", { hasText: "Gatto Verde" }).waitFor();
  assert.match(await proposte.innerText(), /Gatto Verde\s+dalla sessione precedente/);

  // Formati «3 goblin» e «un ogre»; gli avversari privi di valore sono segnalati.
  const chi = await dentro(async (n) => {
    const f = await n.note.crea("scontro", "Alla spicciolata");
    await new Promise((ok) => setTimeout(ok, 800));
    for (const x of ["3 lupi", "un ogre", "due Cosi Strani"]) await n.scontri.schieraScritto(f.path, x);
    return app.vault.read(f);
  });
  assert.match(chi, /nome: Lupo\n\s+quanti: "3"/);
  assert.match(chi, /nome: Ogre\n\s+quanti: "1"/);
  assert.match(chi, /nome: Cosi Strani\n\s+quanti: "2"/);
  const ignoti = await dentro(async (n) => {
    const gioco = n.dati.gioco;
    n.dati.gioco = "dnd55";
    await n.salva();
    const s = n.indice.ultimaSessione();
    await n.note.cambiaFm(n.note.file("Scontri/Alla spicciolata.md"), (fm) => void (fm.esito = "Vittoria"));
    await n.note.cambiaFm(s.file, (fm) => void (fm.in_gioco = ["[[Alla spicciolata]]"]));
    await new Promise((ok) => setTimeout(ok, 1000));
    const g = await n.chiusure.guadagni(n.indice.ultimaSessione(), {});
    n.dati.gioco = gioco;
    await n.salva();
    return g.ignoti.map((x) => x.chi);
  });
  assert.deepEqual(ignoti, [["Cosi Strani"]]);
  await dentro(async (n) => {
    for (const s of n.indice.alTavolo("sessione")) await app.vault.delete(s.file);
    await app.vault.delete(n.note.file("Scontri/Alla spicciolata.md"));
    if (n.schermo.campagna) await n.campagne.scegli(n.schermo.campagna);
    await app.vault.delete(n.note.file("Campagne/Improvvisata.md"));
  });
  await attendi(800);
});

prova("gli assi danno un'etichetta e un tag, e i suggerimenti ne tengono conto", async () => {
  const { dentro, leggi, nota, qui, attendi, pagina } = o;
  await dentro((n) =>
    n.note.crea("fazione", "Lega del profilo", { genere: "culto", tags: ["mio"], notorieta: 1, influenza: 5 }),
  );
  await attendi(4000);
  const path = "Fazioni/Lega del profilo.md";
  assert.match(await leggi(path), /tags:\n\s+- mio\n\s+- profilo\/potere-occulto/);
  await nota("Lega del profilo");
  await qui('[role="tab"]', { hasText: "Struttura" }).first().click();
  const assi = qui(".gdr-assi").first();
  assert.match(
    await assi.innerText(),
    /potere occulto[^]*nessuno regna senza la sua benedizione[^]*Quale autorità ufficiale/,
  );
  // La modifica di un asse aggiorna etichetta e tag.
  await assi
    .getByRole("radiogroup", { name: /Debolezza/ })
    .getByRole("radio")
    .first()
    .click();
  await attendi(4000);
  assert.match(await leggi(path), /- mio\n\s+- profilo\/cellula-nascosta/);
  assert.doesNotMatch(await leggi(path), /potere-occulto/);

  // Solo voci compatibili con il profilo segreto.
  const volti = await dentro(async (n) => {
    const out = new Set();
    for (let i = 0; i < 60; i++) out.add(await n.carattere.tira("immagine_pubblica", "", "fazione", { notorieta: 1 }));
    return [...out];
  });
  assert.ok(volti.some((x) => /ricorda troppi nomi/.test(x)));
  assert.ok(!volti.some((x) => /voce rovinata/.test(x)));

  // La compilazione automatica conserva i valori esistenti.
  await dentro((n) => n.note.cambiaFm(n.note.file("Fazioni/Lega del profilo.md"), (fm) => void (fm.metodi = "I miei")));
  await attendi(1200);
  await qui(".gdr-comandi button").last().click();
  await pagina.locator(".menu-item", { hasText: "Completa con suggerimenti" }).click();
  await attendi(600);
  await pagina.locator(".modal").getByRole("button", { name: "Compila la scheda" }).click();
  await attendi(1500);
  assert.match(await leggi(path), /metodi: I miei/);
  assert.match(await leggi(path), /obiettivo: \S+/);

  // Disattivata l'opzione, restano i tag dell'utente.
  await dentro(async (n) => {
    n.dati.tagProfilo = false;
    await n.salva();
    await n.profili.tutte();
  });
  await attendi(600);
  assert.doesNotMatch(await leggi(path), /profilo\//);
  assert.match(await leggi(path), /- mio/);
  await dentro(async (n) => {
    n.dati.tagProfilo = true;
    await n.salva();
    await app.vault.delete(n.note.file("Fazioni/Lega del profilo.md"));
  });
  await attendi(600);
});

prova("ogni generatore produce una nota coi suoi campi, e una tabella si incolla dai manuali", async () => {
  const { dentro, leggi, nota, qui, attendi, pagina } = o;
  const guai = await dentro(async (n) => {
    const out = [];
    for (const g of n.qui.generatori) {
      const x = n.qui.genera(g);
      if (/[{}]|\[\w+[<>]/.test(JSON.stringify([x.titolo, Object.values(x.campi)]))) out.push(`${g.id}: ${x.titolo}`);
      if (!g.tipo || g.quanti > 1) continue;
      const f = await n.qui.tieni(g.tipo, `Prova di ${g.id}`, { ...x.campi, ...x.assi }, "", x.assi.genere);
      if (!f) out.push(`${g.id}: nessuna nota`);
      else await app.vault.delete(f.file);
    }
    return out;
  });
  assert.deepEqual(guai, []);
  await dentro(() => void app.commands.executeCommandById("gdr-nucleo:genera"));
  const finestra = pagina.locator(".modal").last();
  await finestra.getByLabel("Cerca un generatore").fill("dungeon");
  await finestra.getByRole("button", { name: "Un dungeon" }).click();
  await finestra.locator(".gdr-generato").waitFor();
  assert.equal(await finestra.getByRole("button", { name: "Una locanda" }).count(), 0);
  await pagina.keyboard.press("Escape");

  await dentro((n) => n.note.crea("tabella", "Dal manuale"));
  await attendi(1000);
  await nota("Dal manuale");
  await qui("button", { hasText: "Incolla un elenco" }).click();
  await qui("textarea.gdr-incolla").fill("| d10 | Incontro |\n|---|---|\n| 1–4 | Niente |\n| 5-10 | {1d4} lupi |");
  await qui("button", { hasText: "Aggiungi 2 voci" }).click();
  await attendi(1200);
  assert.match(await leggi("Tabelle/Dal manuale.md"), /```gdr-tabella\n1–4 Niente\n5-10 \{1d4\} lupi\n```/);
  assert.match(await qui(".gdr-tabella").innerText(), /1d10/);
  const esiti = await dentro(async (n) => {
    const out = new Set();
    for (let i = 0; i < 40; i++) out.add(await n.tabelle.pesca("Tabelle/Dal manuale.md"));
    await app.vault.delete(n.note.file("Tabelle/Dal manuale.md"));
    return [...out];
  });
  assert.ok(esiti.includes("Niente") && esiti.every((x) => x === "Niente" || /^[1-4] lupi$/.test(x)), esiti.join());
});

prova("un filtro si compone, si salva e si porta in una nota, dove segue le relazioni e i cambi di nome", async () => {
  const { dentro, pagina, attendi, nota, leggi } = o;
  await dentro(async (n) => {
    const porto = await n.note.crea("luogo", "Rada di vetro"),
      molo = await n.note.crea("luogo", "Molo di vetro", { si_trova_in: [n.note.link(porto, "")] });
    const sta = (f) => ({ si_trova_in: [n.note.link(f, "")] });
    await n.note.crea("personaggio", "Barcaiola di vetro", { ambizione: 5, ruolo: "Barcaiola", ...sta(molo) });
    await n.note.crea("personaggio", "Doganiere di vetro", { ambizione: 1, ruolo: "Doganiere", ...sta(porto) });
    await n.gestione.apri();
  });
  await attendi(1500);
  const vista = pagina.locator(".gdr-gestione:visible"),
    scegli = async (t) => {
      await pagina.locator(".prompt-input").fill(t);
      await pagina.locator(".suggestion-item", { hasText: t }).first().click();
    };
  await vista.locator("button", { hasText: "Nuovo filtro" }).click();
  await vista.locator("button", { hasText: "Aggiungi una condizione" }).click();
  await scegli("Si trova in");
  await vista.locator("button", { hasText: "scegli una nota" }).click();
  await scegli("Rada di vetro");
  // Una nota nel molo è compresa anche nella rada.
  const righe = (dove) => dove.locator(".gdr-risposte tbody tr").allInnerTexts();
  await vista.locator(".gdr-risposte tbody tr", { hasText: "Barcaiola di vetro" }).waitFor();
  assert.equal((await righe(vista)).length, 2);
  await vista.locator("button", { hasText: "Aggiungi una condizione" }).click();
  await scegli("Rinuncia – Ambizione");
  await vista.getByLabel("Valore di Rinuncia – Ambizione").selectOption("4");
  await vista.locator(".gdr-risposte tbody tr", { hasText: "Doganiere" }).waitFor({ state: "detached" });
  await vista.getByLabel("Nome del filtro").fill("Ambiziosi della rada");
  await vista.locator("button", { hasText: "Salva il filtro" }).click();
  await vista.locator(".gdr-ramo-gestione", { hasText: "Ambiziosi della rada" }).waitFor();
  await vista.locator("button", { hasText: "Inserisci in una nota" }).click();
  await scegli("Rada di vetro");
  await attendi(1200);
  await dentro((n) => app.fileManager.renameFile(n.note.file("Luoghi/Rada di vetro.md"), "Luoghi/Rada d'argento.md"));
  await attendi(4000);
  const file = "Luoghi/Rada d'argento.md";
  assert.match(await leggi(file), /gdr-elenco[\s\S]*\[\[Rada d'argento\]\][\s\S]*gdr-legami/);
  assert.match(await dentro((n) => JSON.stringify(n.dati.filtri)), /\[\[Rada d'argento\]\]/);
  await nota("Rada d'argento");
  const blocco = pagina.locator(".mod-active .gdr-blocco-elenco");
  assert.deepEqual((await righe(blocco)).length, 1);
  await blocco.locator("button", { hasText: "Modifica il filtro" }).click();
  await blocco.getByLabel("Togli la condizione: Rinuncia – Ambizione").click();
  await blocco.locator("button", { hasText: "Salva" }).click();
  await blocco.locator(".gdr-risposte tbody tr", { hasText: "Doganiere" }).waitFor();
  assert.doesNotMatch(await leggi(file), /campo: ambizione/);
  await dentro((n) => n.elenchi.togli("Ambiziosi della rada"));
});

prova("in una linguetta le sezioni sono sempre le stesse: si sceglie, si accende e si collega sul posto", async () => {
  const { pagina, dentro, leggi, attendi } = o;
  await dentro(async (n) => {
    await n.note.crea("personaggio", "Reggente del sale", {});
    await n.note.apri(
      await n.note.crea("luogo", "Porto delle scelte", {
        genere: "insediamento",
        economia: "Pesca, ma solo d'inverno",
      }),
    );
  });
  await attendi(2500);
  const vista = pagina.locator(".mod-root .workspace-leaf.mod-active"),
    file = "Luoghi/Porto delle scelte.md",
    vuoto = (nome) => vista.locator(".gdr-manca button", { hasText: nome }).first();
  await vista.locator('.gdr-fondo [role="tab"]', { hasText: "Società" }).click();
  const titoli = () => vista.locator(".gdr-dedicata > section > h3").allInnerTexts();
  const prima = await titoli();
  // Il testo precedente all'introduzione delle opzioni è conservato insieme alle nuove selezioni.
  await vista.locator(".gdr-valore", { hasText: "Pesca, ma solo" }).click();
  await vista.locator(".gdr-scelte button", { hasText: "contrabbando" }).click();
  await vista.locator(".gdr-altro").fill("vetro soffiato");
  await pagina.keyboard.press("Enter");
  await vista.locator(".gdr-scrive button", { hasText: "Fatto" }).click();
  await attendi(900);
  assert.match(
    await leggi(file),
    /economia:\n\s+- .*Pesca, ma solo d'inverno.*\n\s+- contrabbando\n\s+- vetro soffiato/,
  );
  // Menu a tendina con un valore personalizzato.
  await vuoto("Governo").click();
  await vista.locator(".gdr-scelta-libera select").selectOption({ label: "Altro…" });
  await vista.locator(".gdr-altro").fill("assemblea dei pescatori");
  await pagina.keyboard.press("Enter");
  await attendi(900);
  assert.match(await leggi(file), /governo: assemblea dei pescatori/);
  assert.deepEqual(await titoli(), prima);
  await vuoto("Controllato da").click();
  await pagina.locator(".prompt-input").fill("Reggente");
  await pagina.locator(".suggestion-item", { hasText: "Reggente del sale" }).first().click();
  await attendi(1500);
  assert.match(await vista.locator(".gdr-letti", { hasText: "Reggente del sale" }).innerText(), /Controllato da/);
  await vista.locator('.gdr-fondo [role="tab"]', { hasText: "Trama" }).first().click();
  await vista.locator(".gdr-levette label", { hasText: "Visitato dal gruppo" }).click();
  await attendi(900);
  assert.match(await leggi(file), /visitato: true/);
});

prova("il percorso di un giocante si scrive da sé, e si annulla con ciò che lo ha cambiato", async () => {
  const { dentro, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    if (!n.indice.alTavolo("sessione").length) await n.sessioni.nuova();
    await n.note.crea("personaggio", "Viandante", { genere: "giocante" });
  });
  await attendi(1500);
  const file = "Personaggi/Viandante.md";
  await dentro((n, f) => n.note.cambiaFm(n.note.file(f), (fm) => void (fm.stato = "ferito")), file);
  await attendi(1200);
  assert.match(await leggi(file), /storico:\n\s+- .*\[\[.*\]\]: stato .*ferito/);
  await nota("Viandante");
  assert.match(await o.qui(".gdr-fondo").innerText(), /Percorso/);
  await dentro((n) => n.annulla.ultima());
  await attendi(1200);
  assert.doesNotMatch(await leggi(file), /storico:/);
});
