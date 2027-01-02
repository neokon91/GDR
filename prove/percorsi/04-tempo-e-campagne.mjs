/** @file Tempo, riepiloghi, sito dei giocatori e più campagne nello stesso mondo. */
import assert from "node:assert/strict";
import { o, prova } from "../contesto.mjs";

prova("il tempo muove le fazioni e fa scadere il rifugio", async () => {
  const { dentro, leggi, attendi, qui, nota } = o;
  await dentro(async (n) => {
    await n.tempo.decidi("1 maggio 1021");
    await n.note.crea("fazione", "Lega", {
      progetti: ["[1/2] Il pozzo", "Il mulino"],
      turno_ogni: 10,
      turno_il: "1 maggio 1021",
    });
    await n.note.crea("luogo", "Mulino", { genere: "rifugio", pagato_il: "1 maggio 1021", pagare_ogni: 20 });
    await new Promise((ok) => setTimeout(ok, 1200));
  });
  const righe = await dentro((n) => n.tempo.passa(25));
  await attendi(1200);
  assert.ok(righe.includes("21 maggio 1021: [[Mulino]], da pagare."), righe.join());
  assert.match(await leggi("Fazioni/Lega.md"), /"\[2\/2\] Il pozzo"\n\s+- "\[1\/6\] Il mulino"/);
  await nota("Mulino");
  assert.match(await qui(".gdr-meccanica").first().innerText(), /Mantenimento scaduto 5 giorni fa/);
});

prova("la mappa delle relazioni si usa anche da tastiera, e lo storico ricorda le fazioni", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro((n) => n.apriHome());
  await attendi(800);
  await pagina.locator(".gdr-home button", { hasText: "Rapporti" }).click();
  const nodo = pagina.locator('.gdr-nodo[aria-label="Casa Tarsi"]');
  await nodo.focus();
  await pagina.keyboard.press("Enter");
  await attendi(400);
  assert.equal(await nodo.getAttribute("aria-pressed"), "true");
  assert.match(await pagina.locator(".gdr-rete").innerText(), /Bruna · nemico di · Casa Tarsi/);
  assert.ok(await pagina.locator(".gdr-rete .gdr-filo.gdr-ostile").count());
  await pagina.locator(".gdr-home button", { hasText: "Rapporti" }).click();
  await dentro((n) =>
    n.note.cambiaFm(n.note.file("Fazioni/Casa Tarsi.md"), (fm) => void (fm.progetti = ["[1/2] Comprare il porto"])),
  );
  await attendi(900);
  await nota("Casa Tarsi");
  await qui(".gdr-schede button", { hasText: "Panoramica" }).click();
  await qui('[aria-label="Aggiungi un passo: Comprare il porto"]').first().click();
  await attendi(900);
  assert.match(
    await leggi("Fazioni/Casa Tarsi.md"),
    /storico:[\s\S]*guadagna terreno[\s\S]*obiettivo raggiunto, Comprare il porto/,
  );
});

prova("il riepilogo del master raccoglie la sessione", async () => {
  const { dentro, leggi, attendi } = o;
  await dentro(async (n) => {
    await n.note.cambiaBlocco("Sessioni/Sessione 1.md", "sessione", (d) =>
      d.set("segreti", [{ testo: "Il faro l'ha spento Voss", svelato: false }]),
    );
    await new Promise((ok) => setTimeout(ok, 800));
  });
  const path = await dentro((n) => n.riepiloghi.genera(n.indice.nota("Sessioni/Sessione 1.md"), false));
  await attendi(300);
  const pagina = await leggi(path);
  assert.match(pagina, /Riservato al master/);
  assert.match(pagina, /spento Voss/);
  assert.match(pagina, /Chi ha spento il faro/);
  assert.ok(!/\[\[|\{\{|undefined/.test(pagina.split("<main>")[1]));
});

prova("il sito dei giocatori non contiene segreti", async () => {
  const { dentro, leggi, attendi } = o;
  await dentro((n) =>
    n.note.cambiaFm(n.note.file("Personaggi/Voss.md"), (fm) => {
      fm.svelata = true;
      fm.piano = "Affondare la flotta";
    }),
  );
  await attendi(1000);
  const pagina = await leggi(await dentro((n) => n.sito.genera(false)));
  assert.match(pagina, /Capo dei Corsari/);
  assert.doesNotMatch(pagina, /Affondare la flotta|Corrompe/);
});

prova("i giocatori leggono la storia che conoscono: niente segreti, morti o cose che devono accadere", async () => {
  const { dentro, leggi, attendi } = o;
  const [prima, dopo] = await dentro(async (n) => {
    const prima = n.dati.oggi;
    n.dati.oggi = "10 marzo 1021";
    const crea = (tipo, nome, fm) => n.note.crea(tipo, nome, { svelata: true, ...fm });
    await crea("evento", "Assedio di gesso", { quando: "1003", in_breve: "Tre inverni di fame" });
    await crea("evento", "Incoronazione di gesso", { quando: "12 aprile 1030" });
    await crea("evento", "Congiura di gesso", { quando: "1010", svelata: false });
    await crea("fazione", "Ordine di gesso", { inizio: "890" });
    await crea("personaggio", "Regina di gesso", { nascita: "985", morte: "1019" });
    return [prima, n.dati.oggi];
  });
  assert.ok(dopo);
  await attendi(1500);
  const pagina = await leggi(await dentro((n) => n.sito.genera(false))),
    storia = /<article id="storia">[\s\S]*?<\/article>/.exec(pagina)?.[0] ?? "";
  assert.match(storia, /890, fondazione[\s\S]*Ordine di gesso[\s\S]*985, nascita[\s\S]*1003[\s\S]*Tre inverni di fame/);
  assert.doesNotMatch(storia, /Incoronazione|Congiura|1019/);
  await dentro((n, prima) => void (n.dati.oggi = prima), prima);
});

prova("due campagne nello stesso mondo: ognuna ha il suo giorno, il suo gruppo e quello che sa", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  const mese = await dentro((n) => n.config.calendario.mesi[2].nome);
  await dentro(async (n, mese) => {
    await n.tempo.decidi(`10 ${mese} 1021`);
    const f = await n.note.crea("personaggio", "Ilario", {
      genere: "principale",
      atteggiamento: "ostile",
      svelata: true,
    });
    await n.note.crea("evento", "La marea", { passi: 0, passi_totali: 12, ogni: 3, mosso_il: `10 ${mese} 1021` });
    return f.path;
  }, mese);
  await attendi(1200);
  await dentro((n) => n.app.commands.executeCommandById("gdr-nucleo:campagna"));
  const finestra = pagina.locator(".modal .gdr-crea");
  await finestra.locator("input[type=text]").first().fill("I contrabbandieri");
  await finestra.getByLabel("Di un'altra").check();
  await finestra.getByLabel("Nome della campagna già in corso").fill("La rotta dei fari");
  await finestra.locator("input[type=text]").last().fill(`1 ${mese} 1021`);
  await finestra.getByRole("button", { name: "Crea la campagna" }).click();
  await attendi(3000);
  // I dati di gioco precedenti appartengono all'altra campagna, con la relativa data.
  const prima = await leggi("Campagne/La rotta dei fari.md");
  assert.match(prima, /"?\[\[Ilario\|ostile\]\]"?/);
  assert.match(prima, new RegExp(`oggi: 10 ${mese} 1021`));
  assert.doesNotMatch(await leggi("Personaggi/Ilario.md"), /verso_di_voi|svelata/);
  assert.match(await leggi("Sessioni/Sessione 1.md"), /campagna:\n\s+- "?\[\[La rotta dei fari\]\]/);
  const come = () =>
    dentro((n) => ({
      oggi: n.dati.oggi,
      gruppo: n.indice.gruppo().length,
      sessione: n.indice.ultimaSessione()?.nome ?? "",
      ilario: n.indice.nota("Personaggi/Ilario.md").fm.atteggiamento ?? "",
      svelato: n.sito.svelate().some((x) => x.nome === "Ilario"),
      passi: n.indice.nota("Eventi/La marea.md").fm.passi,
    }));
  assert.deepEqual(await come(), {
    oggi: `1 ${mese} 1021`,
    gruppo: 0,
    sessione: "",
    ilario: "",
    svelato: false,
    passi: 0,
  });
  // Gli orologi non avanzano per i giorni già trascorsi.
  await dentro((n) => n.tempo.passa(5));
  await attendi(900);
  assert.equal((await come()).passi, 0);
  // Ritorno alla campagna dei fari, in cui Ilario muore.
  await dentro((n) => n.apriHome());
  await attendi(500);
  await pagina.locator(".gdr-quale-campagna select").selectOption({ label: "La rotta dei fari" });
  await attendi(900);
  const fari = await come();
  assert.equal(fari.oggi, `10 ${mese} 1021`);
  assert.equal(fari.ilario, "ostile");
  assert.ok(fari.gruppo > 0 && fari.sessione && fari.svelato);
  await dentro(async (n) => {
    const ilario = n.indice.nota("Personaggi/Ilario.md");
    const stato = n.config.tipo("personaggio").campi.find((c) => c.chiave === "stato");
    await n.note.scriviCampo(ilario, stato, "morto");
  });
  await attendi(900);
  assert.match(await leggi("Personaggi/Ilario.md"), new RegExp(`stato_dal: 10 ${mese} 1021`));
  // Per l'altra campagna, ferma al giorno 6, l'evento è futuro fino al raggiungimento della data.
  await dentro((n) => n.campagne.scegli("Campagne/I contrabbandieri.md"));
  await attendi(600);
  await nota("Ilario");
  assert.match(await qui(".gdr-futuro").innerText(), /morto[\s\S]*I contrabbandieri[\s\S]*non è ancora successo/);
  // Lo stato futuro non è modificabile da questa campagna.
  await dentro(async (n) => {
    const stato = n.config.tipo("personaggio").campi.find((c) => c.chiave === "stato");
    await n.note.scriviCampo(n.indice.nota("Personaggi/Ilario.md"), stato, "ferito");
  });
  await attendi(600);
  assert.match(await leggi("Personaggi/Ilario.md"), /stato: morto/);
  await dentro((n) => n.tempo.passa(10));
  await attendi(1200);
  assert.equal(await qui(".gdr-futuro").count(), 0);
  assert.equal(await dentro((n) => n.indice.nota("Personaggi/Ilario.md").fm.stato), "morto");
  // Dal 10 al 16: due passi da tre giorni.
  assert.equal((await come()).passi, 2);
});

prova("appunti presi in fretta: nessuna lettera persa, e una riga a metà resta", async () => {
  const { pagina, qui, dentro, leggi, attendi, nota } = o;
  await dentro((n) => n.note.crea("sessione", "Di corsa"));
  await attendi(700);
  await nota("Di corsa");
  await qui('[role="tab"]', { hasText: "Gioca" }).click();
  await attendi(500);
  const casella = qui('input[placeholder="Annota un evento"]').first();
  await casella.click();
  const righe = Array.from({ length: 8 }, (_, i) => `Fatto numero ${i} della serata`);
  for (const r of righe) {
    await pagina.keyboard.type(r, { delay: 5 });
    await pagina.keyboard.press("Enter");
  }
  await pagina.keyboard.type("Lasciata a", { delay: 5 });
  await attendi(1500);
  // Una modifica esterna del blocco conserva la riga in scrittura.
  await dentro((n) => n.note.aggiornaBlocco("Sessioni/Di corsa.md", "sessione", (d) => d.set("apertura", "Piove")));
  await attendi(1200);
  assert.equal(await casella.inputValue(), "Lasciata a");
  const scritte = [...(await leggi("Sessioni/Di corsa.md")).matchAll(/^ {2}- (Fatto.*)$/gm)].map((m) => m[1]);
  assert.deepEqual(scritte, righe);
});

prova("un nome a metà nello scontro propone chi gli somiglia, e gli appunti vanno insieme nel riassunto", async () => {
  const { qui, dentro, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    await n.note.crea("scontro", "In mare");
    const f = await n.note.crea("sessione", "Da riassumere");
    await app.vault.process(f, (t) =>
      t.replace(
        "```gdr-sessione\n",
        '```gdr-sessione\nnote:\n  - Prendono la barca\n  - "**Turno delle fazioni** I Corsari si armano"\n  - Rompono un remo\n',
      ),
    );
  });
  await attendi(1000);
  await nota("In mare");
  await dentro((n) => n.scontri.schieraScritto("Scontri/In mare.md", "squalo x2"));
  await qui(".gdr-combattente button", { hasText: "Squalo gigante x2" }).click();
  await attendi(1000);
  assert.match(await leggi("Scontri/In mare.md"), /nome: Squalo gigante\n\s+quanti: "?2"?\n\s+voce:/);
  assert.doesNotMatch(await leggi("Scontri/In mare.md"), /nome: squalo\n/);
  await dentro((n) => n.scontri.schieraScritto("Scontri/In mare.md", "scheletri x4"));
  await attendi(800);
  assert.match(await leggi("Scontri/In mare.md"), /nome: Scheletro\n\s+quanti: "?4"?\n\s+voce:/);
  await dentro((n) => n.scontri.schieraScritto("Scontri/In mare.md", "Bavosi x2"));
  await attendi(800);
  await qui("button", { hasText: "Crea la creatura" }).click();
  await o.pagina.locator(".modal input").fill("Bavoso");
  await o.pagina.keyboard.press("Enter");
  await attendi(1500);
  assert.match(await leggi("Scontri/In mare.md"), /nome: Bavoso\n\s+quanti: "?2"?\n\s+nota:/);
  await nota("Da riassumere");
  await qui('[role="tab"]', { hasText: "Chiudi" }).click();
  await qui("button", { hasText: "Aggiungi tutti al riassunto" }).click();
  await attendi(1000);
  const riassunto = await qui(".gdr-riassunto").innerText();
  assert.match(riassunto, /Prendono la barca[\s\S]*Rompono un remo/);
  assert.doesNotMatch(riassunto, /Corsari/);
  await dentro(async () => {
    for (const x of ["Scontri/In mare.md", "Sessioni/Da riassumere.md"])
      await app.vault.delete(app.vault.getAbstractFileByPath(x));
  });
});
