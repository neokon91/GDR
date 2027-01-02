/** @file Scrittura e ricerca: domande, collegamenti, annullamento. */
import assert from "node:assert/strict";
import { aggiungiA, o, prova } from "../contesto.mjs";

prova("da una voce ne nasce un'altra, e si scrive rispondendo", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro((n) => n.note.crea("cultura", "Gente del sale", { tabu: "versare acqua" }));
  await dentro((n) => n.note.crea("luogo", "Salina", { genere: "insediamento", appartiene_a: ["[[Gente del sale]]"] }));
  await attendi(1200);
  await nota("Salina");
  await aggiungiA("Un luogo qui dentro");
  await pagina.keyboard.type("Locanda");
  await pagina.keyboard.press("Tab");
  await pagina.keyboard.type("Si paga in acqua");
  await pagina.keyboard.press("Enter");
  await attendi(1200);
  assert.match(
    await leggi("Luoghi/Locanda.md"),
    /in_breve: "?Si paga in acqua"?\nsi_trova_in:\n {2}- "\[\[Salina\]\]"/,
  );
  await nota("Locanda");
  await qui(".gdr-generi button", { hasText: "edificio" }).click();
  await attendi(900);
  // L'atmosfera è anche citazione e si apre una sola volta. Tab passa alla domanda successiva.
  await qui(".gdr-domande button", { hasText: "Che cosa si vede" }).click();
  await pagina.keyboard.type("Corde e sale");
  await pagina.keyboard.press("Tab");
  await attendi(900);
  await pagina.keyboard.type("Manca un secchio");
  await pagina.keyboard.press("Tab");
  await attendi(900);
  const scritta = await leggi("Luoghi/Locanda.md");
  assert.match(scritta, /atmosfera: Corde e sale/);
  assert.match(scritta, /tensione: Manca un secchio/);
  // La cultura del paese si applica anche alla locanda.
  assert.match(await qui(".gdr-eredita").innerText(), /Gente del sale[\s\S]*versare acqua/);
});

prova("la Home presenta il mondo: si sfoglia, si cerca nel testo, un nome diventa un link", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro((n) =>
    n.note.crea("leggenda", "La sete lunga", { in_breve: "Cento giorni senza pozzo" }, "A Salina la contano a secchi."),
  );
  await attendi(1200);
  // Con il menu laterale i tipi non sono ripetuti nella Home.
  await dentro((n) => n.apriHome());
  await attendi(500);
  const home = pagina.locator(".gdr-home");
  assert.equal(await home.locator(".gdr-famiglie").count(), 0);
  await dentro((n) => n.interfaccia.cambia(false));
  await attendi(500);
  await home.locator(".gdr-famiglie button", { hasText: "Luoghi" }).click();
  // La locanda appartiene al paese.
  assert.match(await home.locator(".gdr-sfoglia li li", { hasText: "Locanda" }).last().innerText(), /Si paga in acqua/);
  await home.locator(".gdr-famiglie button", { hasText: "Luoghi" }).click();
  assert.match(await home.innerText(), /Da continuare/);
  await dentro((n) => n.interfaccia.cambia(true));
  await home.locator('input[type="search"]').fill("secchi");
  await attendi(900);
  assert.match(await home.innerText(), /La sete lunga\s+A Salina la contano a secchi/);
  await home.locator('input[type="search"]').fill("");
  await nota("La sete lunga");
  await qui(".gdr-citate button", { hasText: "Salina" }).click();
  await attendi(1000);
  assert.match(await leggi("Leggende/La sete lunga.md"), /A \[\[Salina\]\] la contano/);
  // «Crea»: nome, descrizione, tipo.
  await dentro((n) => n.finestraCrea());
  await pagina.locator(".gdr-crea input").first().fill("Legge del sale");
  await pagina.locator(".gdr-crea input").nth(1).fill("Chi versa acqua paga");
  // I tipi di approfondimento, mostrati su richiesta, restano poi in elenco.
  await pagina.locator(".gdr-crea button", { hasText: /^\s*Altri \d+ tipi/ }).click();
  await pagina.locator(".gdr-crea .gdr-tipo", { hasText: /^\s*Legge$/ }).click();
  await attendi(1200);
  assert.match(await leggi("Leggi/Legge del sale.md"), /contenuto: "?Chi versa acqua paga/);
});

prova("si parte dal tipo o dal nome, e un nome scritto a metà trova chi c'è già", async () => {
  const { dentro, pagina, qui, leggi, attendi } = o;
  // Selezione del tipo, poi nome e Invio.
  await dentro((n) => n.finestraCrea());
  await pagina.locator(".gdr-crea .gdr-tipo", { hasText: "Oggetto" }).click();
  await pagina.keyboard.type("chiave della torre");
  await pagina.keyboard.press("Enter");
  await attendi(1200);
  await dentro((n) => n.note.crea("personaggio", "Ottavia Merli", { genere: "antagonista", stato: "morto" }));
  await attendi(700);
  await qui(".gdr-generi button", { hasText: "strumento" }).click();
  await attendi(700);
  await aggiungiA("Chi lo possiede");
  await pagina.keyboard.type("ottavia");
  assert.match(await qui(".gdr-nuova").innerText(), /Collega Ottavia Merli[\s\S]*Crea «ottavia»/);
  await pagina.keyboard.press("Enter");
  await attendi(1200);
  assert.equal(await dentro(() => !!app.vault.getAbstractFileByPath("Personaggi/Ottavia.md")), false);
  assert.match(
    (await leggi("Oggetti/Chiave della torre.md")) + (await leggi("Personaggi/Ottavia Merli.md")),
    /\[\[(Ottavia Merli|Chiave della torre)\]\]/,
  );
  // Sessione aperta anche in una scheda nascosta: due inserimenti consecutivi mantengono il cursore.
  await dentro(async (n) => {
    const f = await n.note.crea("sessione", "Prova di scrittura", { numero: 90 });
    await n.note.apri(f, true);
    await app.workspace.getLeaf("tab").openFile(f);
  });
  await attendi(1200);
  await qui('input[placeholder^="Scena possibile"]').click();
  for (const riga of ["Prima riga", "Seconda riga"]) {
    await pagina.keyboard.type(riga);
    await pagina.keyboard.press("Enter");
    await attendi(500);
  }
  assert.match(await leggi("Sessioni/Prova di scrittura.md"), /Prima riga[\s\S]*Seconda riga/);
  // Un personaggio morto non è proposto come avversario.
  assert.equal(await qui(".gdr-proposta", { hasText: "Ottavia Merli" }).count(), 0);
  assert.ok(await qui(".gdr-proposta").count());
  await dentro((n) => app.vault.delete(n.note.file("Sessioni/Prova di scrittura.md")));
  await attendi(500);
});

prova("al tavolo: chi c'è, la trattativa, gli appunti e quello che resta dopo", async () => {
  const { dentro, pagina, qui, leggi, attendi } = o;
  const doc = "```gdr-sessione\napertura: Davanti a [[Berta]].\n```";
  await dentro(
    async (n, doc) => {
      const dove = [n.note.link(n.qui.luogo()?.file ?? n.indice.diTipo("luogo")[0].file, "")];
      await n.note.crea("personaggio", "Berta", {
        genere: "comparsa",
        argomenti_efficaci: "Il sale",
        si_trova_in: dove,
      });
      const una = await n.note.crea("sessione", "Tavolo 1", { numero: 91 });
      await app.vault.process(una, (t) => t.replace(/```gdr-sessione[\s\S]*?```/, doc));
      n.sessioni.ricordaFase(una.path, "gioca");
      await n.note.apri(una, true);
    },
    doc.replaceAll("\n", "\n"),
  );
  await attendi(1500);
  // Un collegamento nella scena apre la nota nel riquadro adiacente, mantenendo la sessione.
  await qui(".gdr-sessione blockquote a", { hasText: "Berta" }).click();
  await attendi(1000);
  const aperte = await dentro(() => app.workspace.getLeavesOfType("markdown").map((l) => l.getViewState().state.file));
  assert.ok(aperte.includes("Sessioni/Tavolo 1.md"));
  await dentro((n) => n.note.apri(n.note.file("Sessioni/Tavolo 1.md")));
  await attendi(700);
  await qui(".gdr-sessione button", { hasText: "Berta" }).click();
  assert.match(await qui(".gdr-persona").innerText(), /Si convince con[\s\S]*Il sale/);
  await qui(".gdr-persona button", { hasText: "Comincia una trattativa" }).click();
  await qui(".gdr-trattativa button", { hasText: "Argomento efficace" }).click();
  await qui(".gdr-trattativa button", { hasText: "Concludi e annota" }).click();
  await attendi(900);
  await qui(".gdr-persona input").click();
  await pagina.keyboard.type("nasconde una chiave");
  await pagina.keyboard.press("Enter");
  await attendi(900);
  assert.match(await leggi("Sessioni/Tavolo 1.md"), /\[\[Berta\]\]: nasconde una chiave/);
  // Un risultato generato entra nel riassunto e nello storico delle note citate.
  await qui('.gdr-sessione [role="tab"]', { hasText: "Chiudi" }).click();
  await qui(".gdr-nota", { hasText: "nasconde una chiave" }).locator("button").click();
  await attendi(900);
  assert.match(await qui(".gdr-riassunto").innerText(), /nasconde una chiave/);
  await dentro((n) => n.note.apri(n.note.file("Personaggi/Berta.md")));
  await attendi(1200);
  assert.match(await qui(".gdr-ricordi").innerText(), /Tavolo 1[\s\S]*nasconde una chiave/);
  // «Capitano dei banditi» corrisponde a una voce simile del catalogo.
  assert.ok((await dentro((n) => n.scontri.simili("capitano dei banditi x2"))).includes("Capo dei Banditi x2"));
  await dentro((n) => app.vault.delete(n.note.file("Sessioni/Tavolo 1.md")));
  await attendi(500);
});

prova("la scheda di chi gioca si riempie da tastiera, e gli appunti fanno nascere note", async () => {
  const { dentro, pagina, qui, leggi, attendi } = o;
  await dentro(async (n) => {
    const gioco = n.dati.gioco;
    n.schermo.prima = gioco;
    n.dati.gioco = "dnd55";
    await n.config.carica();
    await n.note.apri(await n.note.crea("personaggio", "Tosca Brandi", { genere: "giocante" }));
  });
  await attendi(1500);
  await qui('[role="tab"]', { hasText: "Statistiche" }).click();
  await attendi(700);
  await qui(".gdr-giocante textarea").first().click();
  for (const x of ["guerriero", "", "3", "soldato", "16", "14", "13", "10", "12", "8"]) {
    await pagina.keyboard.type(x);
    await pagina.keyboard.press("Tab");
    await attendi(150);
  }
  await attendi(1200);
  await qui(".gdr-giocante button", { hasText: "Calcola" }).click();
  await attendi(1200);
  assert.match(await leggi("Personaggi/Tosca Brandi.md"), /destrezza: 14[\s\S]*pf_max: 25[\s\S]*iniziativa: 2/);
  // Durante la rilettura della nota la scheda resta montata.
  const resta = await dentro((n) => {
    app.metadataCache.getFileCache = () => null;
    n.indice.scaduto();
    const nota = n.indice.nota("Personaggi/Tosca Brandi.md");
    delete app.metadataCache.getFileCache;
    n.indice.scaduto();
    return nota?.fm.classe;
  });
  assert.equal(resta, "guerriero");
  // Appunto rapido: i nomi esistenti sono collegati, quelli nuovi diventano note.
  await dentro(async (n) => {
    const f = await n.note.crea("sessione", "Appunti 1", { numero: 92 });
    n.sessioni.ricordaFase(f.path, "gioca");
    await n.note.apri(f, true);
  });
  await attendi(1200);
  await qui('input[placeholder="Annota un evento"]').click();
  await pagina.keyboard.type("Tosca cerca il fabbro Gualtiero");
  await pagina.keyboard.press("Enter");
  await attendi(900);
  assert.match(await leggi("Sessioni/Appunti 1.md"), /\[\[Tosca Brandi\|Tosca\]\] cerca il fabbro Gualtiero/);
  await qui('.gdr-sessione [role="tab"]', { hasText: "Chiudi" }).click();
  await attendi(500);
  await qui(".gdr-riga", { hasText: "Gualtiero" }).locator("button", { hasText: "personaggio" }).last().click();
  await attendi(1200);
  assert.match(await leggi("Sessioni/Appunti 1.md"), /fabbro \[\[Gualtiero\]\]/);
  assert.match(await leggi("Personaggi/Gualtiero.md"), /genere: "?comparsa/);
  // Il cambio di vista azzera la ricerca.
  await dentro((n) => n.apriHome());
  await attendi(600);
  const home = pagina.locator(".gdr-home");
  await home.locator('input[type="search"]').fill("Gualtiero");
  await home.locator("button", { hasText: "Cronologia" }).click();
  await attendi(400);
  assert.equal(await home.locator('input[type="search"]').inputValue(), "");
  assert.ok(await home.locator(".gdr-cronologia").count());
  await home.locator("button", { hasText: "Cronologia" }).click();
  await dentro(async (n) => {
    for (const x of ["Sessioni/Appunti 1", "Personaggi/Tosca Brandi", "Personaggi/Gualtiero"])
      await app.vault.delete(n.note.file(`${x}.md`));
    n.dati.gioco = n.schermo.prima;
    await n.config.carica();
  });
  await attendi(700);
});

prova("la nota del mondo è la prima pagina: si scrive a domande, e da lì nasce il resto", async () => {
  const { dentro, pagina, qui, leggi, attendi } = o;
  await dentro((n) => n.apriMondo());
  await attendi(1500);
  await qui(".gdr-domande button", { hasText: "gli altri mondi non hanno" }).click();
  await pagina.keyboard.type("Le isole si spostano");
  await pagina.keyboard.press("Tab");
  await attendi(900);
  assert.match(await leggi("Mondo/Astaria.md"), /particolarita: "?Le isole si spostano/);
  await pagina.keyboard.press("Escape");
  // Il testo resta separato dal blocco anche senza righe vuote.
  await dentro((n) =>
    n.note.cambiaTesto("Mondo/Astaria.md", (t) => t.replace(/\n{2,}```gdr-legami/, "\n```gdr-legami")),
  );
  await attendi(900);
  await qui(".gdr-domande button", { hasText: "Scrivi il testo" }).click();
  await pagina.keyboard.type("Nessuna mappa dura un anno.");
  await attendi(2600);
  assert.match(await leggi("Mondo/Astaria.md"), /\nNessuna mappa dura un anno\.\n+```gdr-legami/);
  await aggiungiA("Una fazione");
  await pagina.keyboard.type("Lega dei Timonieri");
  await pagina.keyboard.press("Enter");
  await attendi(1200);
  assert.match(await leggi("Fazioni/Lega dei Timonieri.md"), /tipo: fazione/);
});

prova("quello che si cambia da una scheda si annulla, con la freccia o con Ctrl+Z", async () => {
  const { dentro, pagina, qui, leggi, attendi, nota } = o;
  await dentro((n) => n.note.crea("personaggio", "Ilda", { genere: "principale", altruismo: 2 }));
  await attendi(1000);
  await nota("Ilda");
  await qui(".gdr-schede button", { hasText: "Carattere" }).click();
  const altruismo = async () => (await leggi("Personaggi/Ilda.md")).match(/^altruismo: (\d)$/m)?.[1];
  const scegli = async (n) => {
    await qui(".gdr-scala", { hasText: "Altruismo" }).getByRole("radio").nth(n).click();
    await attendi(900);
  };
  await scegli(4);
  assert.equal(await altruismo(), "5");
  await qui('.gdr-fondo [aria-label="Annulla l\'ultima modifica"]').click();
  await attendi(900);
  assert.equal(await altruismo(), "2");
  await scegli(0);
  await pagina.keyboard.press("Control+z");
  await attendi(900);
  assert.equal(await altruismo(), "2");
  // La sostituzione di una relazione si annulla con un'unica operazione.
  await dentro(async (n) => {
    const { relazioni } = n.config.modello;
    const lega = (id) =>
      n.legami.lega(n.indice.nota("Personaggi/Ilda.md"), n.indice.nota("Personaggi/Voss.md"), {
        relazione: relazioni.find((r) => r.id === id),
        inversa: false,
      });
    await lega("nemico_di");
    await new Promise((ok) => setTimeout(ok, 800));
    await lega("alleato_di");
    await new Promise((ok) => setTimeout(ok, 800));
    await n.annulla.ultima();
  });
  await attendi(900);
  assert.match(await leggi("Personaggi/Ilda.md"), /nemico_di:\n\s+- "\[\[Voss\]\]"/);
  assert.doesNotMatch(await leggi("Personaggi/Ilda.md"), /alleato_di/);
});

prova("un tipo scritto male si corregge, e una nota incorporata mostra la scheda breve", async () => {
  const { dentro, qui, leggi, attendi, nota } = o;
  await dentro(async (n) => {
    await n.app.vault.create("Maiuscola.md", "---\ntipo: Luogo\n---\n\n```gdr-scheda\n```\n");
    await n.app.vault.create("Quaderno.md", "Appunti\n\n![[Ilda]]\n");
  });
  await attendi(1200);
  await nota("Maiuscola");
  await qui("button", { hasText: "Correggi in" }).click();
  await attendi(1200);
  assert.match(await leggi("Maiuscola.md"), /^tipo: luogo$/m);
  assert.equal(await qui(".gdr-schede").count(), 1);
  await nota("Quaderno");
  await qui(".gdr-breve").waitFor();
  assert.equal(await qui(".gdr-schede").count(), 0);
});
