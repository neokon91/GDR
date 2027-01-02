/** @file Appunti rapidi, menu, primi passi, integrità dei dati e suggerimenti. */
import assert from "node:assert/strict";
import { aggiungiA, o, prova } from "../contesto.mjs";

prova("un appunto rapido, dal comando o da un collegamento, va nella sessione in corso", async () => {
  const { dentro, pagina, leggi, attendi } = o;
  await dentro(async (n) => {
    if (!n.indice.ultimaSessione()) await n.sessioni.nuova();
    await n.note.crea("personaggio", "Barcaiolo di gesso", { genere: "comparsa" });
  });
  await attendi(1200);
  const s = await dentro((n) => n.indice.ultimaSessione().file.path);
  await dentro(() => app.commands.executeCommandById("gdr-nucleo:appunto"));
  const campo = pagina.getByLabel("Appunto", { exact: true });
  await campo.fill("Il portone era già aperto");
  await pagina.getByRole("button", { name: "Salva e scrivi un altro" }).click();
  await attendi(600);
  assert.equal(await campo.inputValue(), "");
  await campo.fill("Barcaiolo di gesso torna al porto");
  await campo.press("Enter");
  await campo.waitFor({ state: "detached" });
  await attendi(600);
  assert.match(await leggi(s), /Il portone era già aperto[\s\S]*\[\[Barcaiolo di gesso\]\] torna al porto/);
  // Gli URI aprono una proposta; la scrittura richiede conferma.
  const prima = await leggi(s);
  await dentro((n) => {
    const url = new URL(n.collegamento("appunto") + "&testo=" + encodeURIComponent("Dettato dal telefono"));
    window.OBS_ACT({ action: url.hostname, ...Object.fromEntries(url.searchParams) });
  });
  // Obsidian 1.13 richiede conferma prima di eseguire un URI.
  const continua = pagina.locator(".modal button", { hasText: "Continue" });
  await campo.or(continua).first().waitFor();
  if (await continua.count()) await continua.click();
  await campo.waitFor();
  assert.equal(await campo.inputValue(), "Dettato dal telefono");
  assert.equal(await leggi(s), prima);
  await pagina.keyboard.press("Escape");
});

prova("in vista c'è poco, e il resto si raggiunge: Aggiungi, menu, sezioni che ricordano", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro((n) => n.note.crea("fazione", "Compagnia del Vetro", { genere: "gilda" }));
  await attendi(1200);
  await nota("Compagnia del Vetro");
  // Accanto ad «Aggiungi» al massimo tre proposte; il resto è nella ricerca.
  assert.ok((await qui(".gdr-aggiungi-qui > .gdr-riga > button").count()) <= 4);
  await qui(".gdr-tutto").click();
  assert.ok((await pagina.locator(".suggestion-item").count()) > 25);
  await pagina.keyboard.press("Escape");
  // Un campo di un'altra linguetta è raggiunto con il cursore attivo.
  await qui('[role="tab"]', { hasText: "Collegamenti" }).click();
  await aggiungiA("Motto");
  await attendi(700);
  await pagina.keyboard.type("Fragili mai");
  await pagina.keyboard.press("Tab");
  await attendi(1000);
  assert.match(await leggi("Fazioni/Compagnia del Vetro.md"), /motto: "?Fragili mai/);
  // Un campo mostrato in alto si modifica nella stessa posizione.
  await aggiungiA("Descrizione breve");
  await attendi(700);
  assert.ok(await dentro(() => !!activeDocument.activeElement?.closest(".gdr-pagina")));
  await pagina.keyboard.press("Escape");
  // Lo stato delle sezioni della Home è conservato alla riapertura.
  const dadi = pagina.locator(".gdr-home .gdr-ripiega", { hasText: "Dadi" });
  const apri = async () => {
    await dentro(() => app.workspace.getLeavesOfType("gdr-home").forEach((l) => l.detach()));
    await attendi(500);
    await dentro((n) => n.apriHome());
    await dadi.waitFor();
  };
  await apri();
  assert.equal(await dadi.getAttribute("aria-expanded"), "false");
  await dadi.click();
  await pagina.locator(".gdr-home").getByLabel("Formula dei dadi").waitFor();
  await apri();
  assert.equal(await dadi.getAttribute("aria-expanded"), "true");
});

prova("i primi passi guidano e spariscono, quello che resta in sospeso si riprende, i soprannomi trovano", async () => {
  const { dentro, qui, leggi, pagina, attendi, nota } = o;
  const passi = pagina.locator(".gdr-home .gdr-primi-passi");
  const accendi = (v) =>
    dentro(async (n, v) => {
      n.dati.primiPassi = v;
      await n.apriHome();
      n.avvisa();
    }, v);
  // A completamento avvenuto i primi passi restano nascosti.
  await accendi(true);
  await attendi(1200);
  assert.equal(await passi.count(), 0);
  assert.equal(await dentro((n) => n.dati.primiPassi), false);

  await dentro(async (n) => {
    await n.note.crea("personaggio", "Orsola Fanti", { in_breve: "Pesatrice del dazio", svelata: true });
    await n.note.crea("personaggio", "Nestore Buio", { in_breve: "Spia del dazio" });
    await n.note.crea("indizio", "Peso truccato");
    await n.note.crea("missione", "Il dazio giusto", { status: "done", rewards: "Bilancia di corno" });
    const scene =
      "scene:\n  - testo: Il dazio\n    fatta: true\n  - testo: La fuga sui tetti\n  - testo: Il ponte crolla\n";
    await n.note.crea(
      "sessione",
      "Sera A",
      { numero: 980 },
      `${scene}segreti:\n  - testo: "[[Nestore Buio]] ascolta"\n`,
    );
    await new Promise((ok) => setTimeout(ok, 1200));
    await n.note.cambiaFm(n.note.file("Sessioni/Sera A.md"), (fm) => {
      fm.in_gioco = ["[[Peso truccato]]", "[[Il dazio giusto]]"];
    });
    await n.note.crea("sessione", "Sera B", { numero: 981 });
  });
  await attendi(1500);
  await nota("Sera B");
  const sospeso = qui(".gdr-sezione", { hasText: "Rimasto in sospeso" }).first();
  await sospeso.getByText("Bilancia di corno").waitFor();
  assert.doesNotMatch(await sospeso.innerText(), /Il dazio scena/);
  await sospeso.getByLabel("Lascia perdere: Il ponte crolla").click();
  await attendi(1000);
  await sospeso.locator("button", { hasText: "Riprendi tutto" }).click();
  await attendi(2000);
  const sera = await leggi("Sessioni/Sera B.md");
  assert.match(sera, /testo: La fuga sui tetti\n\s+fatta: false/);
  assert.match(sera, /Nestore Buio\]\] ascolta"?\n\s+svelato: false/);
  assert.match(sera, /in_gioco:\n\s+- "\[\[Peso truccato\]\]"/);
  assert.doesNotMatch(sera, /testo: Il ponte crolla/);
  assert.equal(await sospeso.locator(".gdr-proposta").count(), 0);

  // Una scena rinominata nell'avventura è aggiornata nella sessione da giocare.
  await dentro(async (n) => {
    const f = await n.note.crea("avventura", "Il peso falso", { scene: ["La pesa all'alba", "Il molo"] });
    await new Promise((ok) => setTimeout(ok, 1200));
    await n.note.cambiaBlocco("Sessioni/Sera B.md", "sessione", (d) =>
      d.addIn(["scene"], d.createNode({ testo: "La pesa all'alba ([[Il peso falso]])", fatta: false })),
    );
    await n.scene.rinomina(f, "La pesa all'alba", "La pesa a mezzanotte");
  });
  await attendi(1000);
  assert.match(await leggi("Sessioni/Sera B.md"), /La pesa a mezzanotte \(\[\[Il peso falso\]\]\)/);
  assert.doesNotMatch(await leggi("Sessioni/Sera B.md"), /alba/);
  await dentro((n) => app.vault.delete(n.note.file("Avventure/Il peso falso.md")));

  // Il riassunto descrive solo i personaggi pubblicati.
  await dentro((n) =>
    n.note.cambiaBlocco("Sessioni/Sera B.md", "sessione", (d) =>
      d.set("scene", d.createNode([{ testo: "[[Orsola Fanti]] litiga con [[Nestore Buio]]", fatta: true }])),
    ),
  );
  await qui('.gdr-sessione [role="tab"]', { hasText: "Chiudi" }).click();
  await attendi(900);
  const riassunto = await qui(".gdr-riassunto").innerText();
  assert.match(riassunto, /Orsola Fanti: Pesatrice del dazio/);
  assert.doesNotMatch(riassunto, /Spia/);

  // Il sito elenca i personaggi incontrati, se sessione e nota sono pubblicate.
  await dentro((n) => n.note.cambiaFm(n.note.file("Sessioni/Sera B.md"), (fm) => void (fm.svelata = true)));
  await attendi(1200);
  const pagine = await leggi(await dentro((n) => n.sito.genera(false)));
  assert.match(pagine, /Personaggi incontrati<\/h2><ul>.*Orsola Fanti<\/a> Pesatrice del dazio/);
  assert.doesNotMatch(pagine, /Spia del dazio/);

  await nota("Orsola Fanti");
  await aggiungiA("Soprannomi");
  await attendi(700);
  await pagina.keyboard.type("la Bilancia, Orsa");
  await pagina.keyboard.press("Enter");
  await attendi(1200);
  assert.match(await leggi("Personaggi/Orsola Fanti.md"), /aliases:\n\s+- la Bilancia\n\s+- Orsa/);
  await qui(".gdr-soprannomi", { hasText: "la Bilancia, Orsa" }).waitFor();
  await dentro((n) => n.apriHome());
  const cerca = pagina.locator(".gdr-home").getByLabel("Cerca nel mondo");
  await cerca.fill("la bilancia");
  await pagina.locator(".gdr-home .gdr-riga-voce", { hasText: "noto anche come la Bilancia" }).waitFor();
  await cerca.fill("");
  await dentro(async (n) => {
    for (const x of ["Sera A", "Sera B"]) await app.vault.delete(n.note.file(`Sessioni/${x}.md`));
  });
});

prova("da un posto solo si pubblica per i giocatori, e niente dice più del dovuto", async () => {
  const { dentro, qui, leggi, pagina, attendi, nota } = o;
  const finestra = pagina.locator(".modal"),
    sito = async () => leggi(await dentro((n) => n.sito.genera(false)));
  await dentro(async (n) => {
    app.openWithDefaultApp = () => {};
    await n.note.crea("personaggio", "Ettore Vanni", {
      genere: "antagonista",
      in_breve: "Notaio del porto",
      aliases: ["il Pesatore"],
      svelata: true,
    });
    await n.note.crea("missione", "Il registro bruciato", {
      status: "open",
      obiettivo: "Trovare il registro",
      rewards: "80 mo",
      aggancio: "Vanni paga due volte",
      affidata_da: ["[[Ettore Vanni]]"],
    });
    const corpo =
      'scene:\n  - testo: "[[Ettore Vanni|il Pesatore]] scappa dai moli"\n    fatta: true\ngiocatori:\n  - "[[Ettore Vanni|il Pesatore]] ci deve dei soldi"\n';
    await n.note.crea("sessione", "Sera del diario", { numero: 985, svelata: true }, corpo);
  });
  await attendi(1500);
  await dentro(() => app.commands.executeCommandById("gdr-nucleo:giocatori"));
  await finestra.getByLabel("Pubblica Il registro bruciato").check();
  await finestra.getByRole("button", { name: "Mostra sullo schermo" }).waitFor();
  await pagina.keyboard.press("Escape");
  await attendi(1000);
  let h = await sito();
  assert.match(h, /Bacheca delle missioni[\s\S]*Il registro bruciato<\/a> Trovare il registro/);
  assert.match(h, /Da Ettore Vanni · Ricompensa: 80 mo/);
  assert.doesNotMatch(h, /paga due volte/);
  // Il soprannome non è collegato e il ruolo di antagonista non è rivelato.
  assert.match(h, /<li>il Pesatore scappa dai moli/);
  assert.doesNotMatch(h, /antagonista/);
  assert.ok(!h.includes("Diario dei giocatori"));

  await nota("Sera del diario");
  await qui('.gdr-sessione [role="tab"]', { hasText: "Chiudi" }).click();
  await qui("label", { hasText: "Pubblica nel diario del sito" }).locator("input").check();
  await attendi(1200);
  h = await sito();
  assert.match(h, /id="diario"[\s\S]*il Pesatore ci deve dei soldi/);

  // Libro completo per il master, limitato ai contenuti pubblicati per i giocatori.
  await dentro(() => app.commands.executeCommandById("gdr-nucleo:libro"));
  await finestra.getByLabel("Al tavolo").check();
  await finestra.getByRole("button", { name: "Crea il libro" }).click();
  await finestra.waitFor({ state: "detached", timeout: 60000 });
  await dentro((n) => n.libro.genera({ giocatori: true, famiglie: ["Abitanti", "Al tavolo"] }, false));
  const mondo = await dentro((n) => n.dati.mondo),
    tutto = await leggi(`Documenti/${mondo} - libro.html`),
    loro = await leggi(`Documenti/${mondo} - libro per i giocatori.html`);
  assert.match(tutto, /Riservato al master[\s\S]*paga due volte/);
  assert.match(tutto, /Personaggio, antagonista/);
  assert.match(loro, /Ettore Vanni/);
  assert.doesNotMatch(loro, /Riservato al master|antagonista|paga due volte/);
  await dentro((n) => app.vault.delete(n.note.file("Sessioni/Sera del diario.md")));
});

prova("a una domanda si può rispondere con un suggerimento, e una tabella propria prende il suo posto", async () => {
  const { dentro, qui, leggi, attendi, nota } = o;
  await dentro((n) => n.note.crea("luogo", "Cava Muta", { genere: "rovina" }));
  await attendi(1200);
  await nota("Cava Muta");
  await qui(".gdr-domanda button[aria-label^='Suggerimenti']").first().click();
  const scelto = qui(".gdr-idee > button").first(),
    detto = await scelto.innerText();
  await scelto.click();
  await attendi(1200);
  assert.ok((await leggi("Luoghi/Cava Muta.md")).includes(detto.slice(0, 12)));
  const mie = await dentro(async (n) => {
    await n.note.crea("tabella", "Luogo, atmosfera", {}, "Odore di ferro mio\n");
    await new Promise((ok) => setTimeout(ok, 1200));
    return n.carattere.alcune("luogo", "atmosfera", 3);
  });
  assert.deepEqual(mie, ["Odore di ferro mio"]);
  await dentro((n) => app.vault.delete(n.carattere.tabella("atmosfera", "luogo").file));
});

prova("un'avventura comincia quando entra in sessione, e chi muore al tavolo si segna morto", async () => {
  const { dentro, qui, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    await n.note.crea("personaggio", "Oste Tarlo", { genere: "antagonista" });
    const f = await n.note.crea("avventura", "Le botti vuote", { scene: ["Una cantina chiusa a chiave"] });
    await n.note.crea("missione", "Trovare il bottaio", { avventura: [`[[${f.basename}]]`], status: "open" });
    await n.note.crea(
      "sessione",
      "Serata del bottaio",
      { numero: 1500 },
      'note:\n  - "[[Oste Tarlo]] è morto in cantina"\n  - "[[Oste Tarlo]] non è scomparso"\n',
    );
  });
  await attendi(1500);
  await nota("Serata del bottaio");
  await dentro((n) => n.sessioni.ricordaFase("Sessioni/Serata del bottaio.md", "chiudi"));
  await nota("Le botti vuote");
  await nota("Serata del bottaio");
  await qui(".gdr-schede button", { hasText: "Chiudi" }).click();
  await attendi(600);
  assert.equal(await qui("button", { hasText: "Segna:" }).count(), 1);
  await qui("button", { hasText: "Segna: morto" }).click();
  await attendi(1200);
  assert.match(await leggi("Personaggi/Oste Tarlo.md"), /stato: morto/);
  assert.equal(await qui("button", { hasText: "Segna:" }).count(), 0);
  assert.ok(await dentro((n) => n.avventure.daCominciare(n.indice.nota("Avventure/Le botti vuote.md"))));
  await dentro((n) => n.avventure.comincia(n.indice.nota("Avventure/Le botti vuote.md")));
  await attendi(900);
  // Il pulsante è sostituito da un campo, che riceve il testo digitato.
  await nota("Le botti vuote");
  await qui("button", { hasText: "Concludi" }).click();
  await attendi(200);
  await o.pagina.keyboard.type("Vino per tutti");
  assert.equal(await qui('input[placeholder="Es. il faro è di nuovo acceso"]').inputValue(), "Vino per tutti");
  await o.pagina.keyboard.press("Escape");
  await qui("button", { hasText: "Annulla" }).last().click();
  assert.doesNotMatch(await leggi("Avventure/Le botti vuote.md"), /Vino/);
  assert.match(await leggi("Avventure/Le botti vuote.md"), /stato: in corso/);
  await dentro(async () => {
    for (const f of [
      "Avventure/Le botti vuote",
      "Missioni/Trovare il bottaio",
      "Sessioni/Serata del bottaio",
      "Personaggi/Oste Tarlo",
    ])
      await app.vault.delete(app.vault.getFileByPath(`${f}.md`));
  });
  await attendi(900);
});

prova("copie in conflitto, proprietà rotte e impostazioni rovinate si vedono e si rimediano", async () => {
  const { dentro, qui, leggi, attendi, pagina } = o;
  const copia = "Personaggi/Tolo Remo.sync-conflict-20261231-101500-ABCDEFG.md";
  await dentro(async (n, path) => {
    const f = await n.note.crea("personaggio", "Tolo Remo", { voce: "roca" });
    const testo = await app.vault.read(f);
    await app.vault.create(path, `${testo.replace(/voce: .*/, "voce: bassa\nmotto: Resta")}\nHa una barca.\n`);
    await app.vault.create("Luoghi/Molo Rotto.md", "---\ntipo: luogo\nin_breve: Un molo: storto\n---\n\nTesto.\n");
  }, copia);
  await attendi(2500);
  // La copia in conflitto non è duplicata e la nota danneggiata è segnalata.
  assert.equal(await dentro((n) => n.indice.tutte().filter((x) => x.nome.startsWith("Tolo Remo")).length), 1);
  await dentro((n) => n.apriHome());
  await attendi(700);
  assert.match(await pagina.locator(".gdr-home .gdr-avviso").innerText(), /illeggibili: 1[\s\S]*conflitto: 1/);
  await dentro((n) => n.gestione.apri({ che: "rotte" }));
  await attendi(700);
  assert.match(await qui(".gdr-colonna-note").innerText(), /Molo Rotto[\s\S]*riga 3: un valore contiene i due punti/);
  await qui("button", { hasText: /^Correggi$/ }).click();
  await attendi(2000);
  assert.equal(await dentro((n) => n.indice.nota("Luoghi/Molo Rotto.md").fm.in_breve), "Un molo: storto");
  await dentro((n) => n.gestione.apri({ che: "copie" }));
  await attendi(700);
  await qui("button", { hasText: "Confronta" }).click();
  await pagina.locator(".modal tr", { hasText: "Resta" }).locator("button", { hasText: "Usa la copia" }).click();
  await attendi(900);
  await pagina.locator(".modal button", { hasText: "Aggiungi in fondo" }).click();
  await attendi(900);
  await pagina.locator(".modal button", { hasText: "elimina la copia" }).click();
  await attendi(1500);
  const tolo = await leggi("Personaggi/Tolo Remo.md");
  assert.match(tolo, /voce: "?roca/);
  assert.match(tolo, /motto: "?Resta/);
  assert.match(tolo, /Ha una barca\.\n\n```gdr-legami/);
  assert.equal(await dentro((n) => n.integrita.copie().length), 0);
  // Impostazioni danneggiate: ripristino dell'ultima copia valida. Impostazioni aggiornate da un altro dispositivo:
  // lettura immediata.
  const dopo = await dentro(async (n) => {
    const { adapter } = app.vault,
      suo = `${n.manifest.dir}/data.json`;
    await n.integrita.custodisci();
    const prima = await adapter.read(suo);
    await adapter.write(suo, prima.slice(0, 60));
    const buone = await n.integrita.impostazioni();
    await adapter.write(suo, JSON.stringify({ ...JSON.parse(prima), tema: "bosco" }));
    await n.onExternalSettingsChange();
    const tema = document.body.className;
    await adapter.write(suo, prima);
    await n.onExternalSettingsChange();
    return { mondo: buone?.mondo, giusto: n.dati.mondo, tema };
  });
  assert.equal(dopo.mondo, dopo.giusto);
  assert.match(dopo.tema, /gdr-tema-bosco/);
  await dentro(async () => {
    for (const f of ["Personaggi/Tolo Remo.md", "Luoghi/Molo Rotto.md"])
      await app.vault.delete(app.vault.getFileByPath(f));
  });
  await attendi(900);
});

prova("la frase suggerisce i legami, e si applicano tutti insieme", async () => {
  const { dentro, qui, leggi, attendi, pagina } = o;
  await dentro(async (n) => {
    const scrivi = async (tipo, nome, testo) => {
      const f = await n.note.crea(tipo, nome);
      await app.vault.append(f, `\n${testo}\n`);
    };
    await scrivi("personaggio", "Ersilia Granaio", "Governatrice. Rivale della [[Lega dei Pesi]].");
    await scrivi("fazione", "Lega dei Pesi", "La guida [[Tullio Stadera]].");
    await scrivi("personaggio", "Tullio Stadera", "Fratello di [[Ersilia Granaio]].");
  });
  await attendi(1800);
  await dentro((n) => n.gestione.apri({ che: "citate" }));
  await attendi(1500);
  await qui(".gdr-colonna-note section", { hasText: "Ersilia Granaio" })
    .locator("button.mod-cta", { hasText: "Nemico di" })
    .first()
    .waitFor();
  await qui("button", { hasText: "Applica i legami in evidenza" }).click();
  await pagina.locator(".notice", { hasText: "collegament" }).first().waitFor();
  await attendi(1500);
  assert.match(await leggi("Personaggi/Ersilia Granaio.md"), /nemico_di:\n\s+- "\[\[Lega dei Pesi\]\]"/);
  assert.match(await leggi("Personaggi/Tullio Stadera.md"), /guida:\n\s+- "\[\[Lega dei Pesi\]\]"/);
  assert.match(await leggi("Personaggi/Tullio Stadera.md"), /parente_di:\n\s+- "\[\[Ersilia Granaio\]\]"/);
  // Un'unica operazione di annullamento li rimuove tutti.
  await dentro((n) => n.annulla.ultima());
  await attendi(1500);
  assert.doesNotMatch(await leggi("Personaggi/Ersilia Granaio.md"), /nemico_di/);
  await dentro(async () => {
    for (const f of ["Personaggi/Ersilia Granaio", "Fazioni/Lega dei Pesi", "Personaggi/Tullio Stadera"])
      await app.vault.delete(app.vault.getFileByPath(`${f}.md`));
  });
  await attendi(900);
});

prova("in una campagna lunga niente si perde per strada", async () => {
  const { dentro, qui, leggi, attendi, nota, pagina } = o;
  await dentro(async (n) => {
    await n.note.crea("avventura", "Prima parte", {
      stato: "in corso",
      scene: ["[x] L'arrivo in valle", "[x] La resa dei conti"],
    });
    await n.note.crea("avventura", "Seconda parte", { scene: ["Il ritorno"] });
    const s = (k, corpo) => n.note.crea("sessione", `Lunga ${k}`, { numero: 2000 + k }, corpo);
    await s(1, "segreti:\n  - testo: Il sale è avvelenato\nscene:\n  - testo: Una scena vecchia\n");
    await s(2, "segreti:\n  - testo: Il vecchio pozzo\n  - testo: La lettera falsa\n    svelato: true\n");
    await s(3, "lasciati:\n  - Il vecchio pozzo\n");
    await s(4, "note:\n  - Si riposano\n");
    await s(5, "note:\n  - Si riposano ancora\n");
  });
  await attendi(1800);
  await nota("Lunga 5");
  const schede = await pagina.locator(".mod-root .workspace-tab-header").count();
  await dentro((n) => n.sessioni.nuova());
  await attendi(2500);
  // La nuova sessione sostituisce la precedente nella scheda.
  assert.equal(await pagina.locator(".mod-root .workspace-tab-header").count(), schede);
  const sospeso = qui(".gdr-sezione", { hasText: "Rimasto in sospeso" }).first(),
    detto = await sospeso.innerText();
  assert.match(detto, /Il sale è avvelenato\s+non scoperto, Lunga 1/);
  assert.doesNotMatch(detto, /Una scena vecchia|vecchio pozzo|lettera falsa/);
  const proposte = await dentro((n) =>
    n.sessioni.proposte(n.indice.ultimaSessione(), []).map((x) => `${x.nota.nome}: ${x.perche}`),
  );
  assert.ok(proposte.includes("Prima parte: scene concluse: esito da indicare"), proposte.join("\n"));
  await sospeso.getByRole("button", { name: "Lascia perdere: Il sale è avvelenato" }).click();
  await attendi(1000);
  const ultima = await dentro((n) => n.indice.ultimaSessione().file.path);
  assert.match(await leggi(ultima), /lasciati:\n\s+- Il sale è avvelenato/);
  await nota("Prima parte");
  await qui("p", { hasText: "Tutte le scene sono state giocate" }).first().waitFor();
  await dentro(async (n, ultima) => {
    for (const x of [1, 2, 3, 4, 5]) await app.vault.delete(n.note.file(`Sessioni/Lunga ${x}.md`));
    await app.vault.delete(n.note.file(ultima));
    for (const x of ["Prima parte", "Seconda parte"]) await app.vault.delete(n.note.file(`Avventure/${x}.md`));
  }, ultima);
});

prova("una segnalazione mostra i dati tecnici, e niente del mondo", async () => {
  const { dentro, pagina, attendi } = o;
  await dentro(() => app.setting.open());
  await attendi(2500);
  const finestra =
    pagina
      .context()
      .pages()
      .find((x) => x !== pagina) ?? pagina;
  await finestra.evaluate(() => window.dispatchEvent(new Event("focus")));
  await finestra.locator(".vertical-tab-nav-item", { hasText: "GDR" }).click();
  await finestra.getByRole("button", { name: "Segnala", exact: true }).click({ timeout: 15000 });
  const t = await finestra.locator(".gdr-tecnici").innerText();
  assert.match(t, /^GDR \d+\.\d+\.\d+\nObsidian \d/);
  assert.match(t, /Atlas VTT \d/);
  assert.ok(!t.includes(await dentro((n) => n.dati.mondo)));
  await finestra.keyboard.press("Escape");
  await attendi(300);
  await dentro(() => app.setting.close());
});
