// PRIMI PASSI: da un mondo appena nato alla prima sessione. Spariscono una volta fatti.
import { useEffect } from "preact/hooks";
import { FinestraCreazione } from "../finestre/creazione";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import { Icona } from "./comuni";

type Passo = { nome: string; perche: string; fatto: boolean; fai: () => void; icona: string };

function passi(p: Nucleo): Passo[] {
  const { indice } = p,
    luoghi = indice.diTipo("luogo"),
    persone = indice.diTipo("personaggio").filter((n) => n.fm.genere !== "giocante"),
    note = [...luoghi, ...persone],
    // Si comincia da quella che non ha ancora un testo.
    daDescrivere = note.find((n) => !indice.lettere(n));
  const tutti = [
    {
      icona: "map-pin",
      nome: "Creare un luogo",
      perche: "Il villaggio, la locanda o la nave da cui comincia la storia",
      fatto: luoghi.length > 0,
      fai: () => p.finestraCrea("", null, "luogo"),
    },
    {
      icona: "user",
      nome: "Creare un personaggio",
      perche: p.senzaTavolo ? "Chi abita quel luogo, o ci arriva" : "Qualcuno che il gruppo incontrerà",
      fatto: persone.length > 0,
      fai: () => p.finestraCrea("", null, "personaggio"),
    },
    {
      icona: "pencil-line",
      nome: "Scrivere due righe",
      perche: "«Scrivi il testo» nella nota; con [[ si collega un'altra nota",
      fatto: note.some((n) => indice.lettere(n) > 0),
      fai: () => void (daDescrivere ? p.note.apri(daDescrivere.file) : p.finestraCrea("", null, "luogo")),
    },
    {
      icona: "users",
      nome: "Aggiungere il gruppo",
      perche: "I personaggi dei giocatori, con la creazione guidata",
      fatto: indice.gruppo().length > 0,
      fai: () => new FinestraCreazione(p).open(),
    },
    {
      icona: "dices",
      nome: "Preparare la prima sessione",
      perche: "Le proposte arrivano da ciò che è già scritto nel mondo",
      fatto: !!indice.ultimaSessione(),
      fai: () => void p.sessioni.nuova(),
    },
  ];
  if (!p.senzaTavolo) return tutti;
  return [
    ...tutti.slice(0, 3),
    {
      icona: "waypoints",
      nome: "Collegare due note",
      perche: "Dalla scheda, con «Aggiungi»: chi vive dove, chi appartiene a quale fazione",
      fatto: note.some((n) => indice.legami(n).length > 0),
      fai: () => void (note[0] ? p.note.apri(note[0].file) : p.finestraCrea("", null, "luogo")),
    },
    {
      icona: "globe",
      nome: "Descrivere il mondo",
      perche: "Premessa, tono e temi, nella nota del mondo",
      fatto: !!testo(indice.mondo()?.fm.in_breve),
      fai: () => void p.apriMondo(),
    },
  ];
}

export function PrimiPassi({ p }: { p: Nucleo }) {
  const tutti = passi(p),
    fatti = tutti.filter((x) => x.fatto).length,
    // Chi è già alla seconda sessione la strada l'ha trovata.
    prossimo = p.indice.alTavolo("sessione").length < 2 ? tutti.find((x) => !x.fatto) : undefined;
  const basta = () => {
    p.dati.primiPassi = false;
    void p.salva().then(() => p.avvisa());
  };
  // Finiti una volta, non tornano se poi si cancella una nota.
  useEffect(() => {
    if (!prossimo) basta();
  }, [!prossimo]);
  if (!prossimo) return null;
  return (
    <section class="gdr-primi-passi" aria-label="Primi passi">
      <div class="gdr-testa">
        <h2 class="gdr-titolo">
          Primi passi{" "}
          <small>
            {fatti} di {tutti.length}
          </small>
        </h2>
        <button class="gdr-lieve gdr-piccolo" onClick={basta}>
          Nascondi
        </button>
      </div>
      <ol>
        {tutti.map((x) => (
          <li key={x.nome} class={x.fatto ? "gdr-passo-fatto" : ""}>
            <Icona nome={x.fatto ? "circle-check" : x.icona} />
            <span>
              {x.nome}
              {x.fatto ? <span class="gdr-solo-voce">, fatto</span> : <small>{x.perche}</small>}
            </span>
            {!x.fatto && (
              <button class={x === prossimo ? "mod-cta gdr-piccolo" : "gdr-lieve gdr-piccolo"} onClick={x.fai}>
                {x === prossimo ? "Comincia" : "Apri"}
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
