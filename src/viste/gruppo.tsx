import { piano } from "../cuore/catalogo";
import type Nucleo from "../main";
import { FinestraCreazione, FinestraNumeri } from "../finestre/creazione";
import { Aggiungi, Icona, LinkNota, Sezione } from "./comuni";
import { RegoleAlTavolo } from "./aggiunte";
import { CassaDelGruppo } from "./cassa";
import { Livello } from "./livello";

/** I personaggi dei giocatori, e chi nel mondo ha un'opinione su di loro: prima di giocare servono insieme. */
export function Gruppo({ p }: { p: Nucleo }) {
  const gruppo = p.indice.gruppo();
  const entra = async (nome: string) => {
    const gia = p.indice.diTipo("personaggio").find((n) => piano(n.nome) === piano(nome));
    const file = gia ? gia.file : await p.note.crea("personaggio", nome);
    if (file)
      await p.note.cambiaFm(file, (fm) => {
        fm.genere = "giocante";
        if (!fm.campagna) Object.assign(fm, p.campagne.allaNascita("", "giocante"));
      });
  };
  return (
    <Sezione titolo="Il gruppo">
      {gruppo.length > 0 && (
        <div class="gdr-elenco">
          {gruppo.map((n) => (
            <LinkNota key={n.file.path} p={p} nota={n} />
          ))}
        </div>
      )}
      <Livello p={p} chi={gruppo} />
      {gruppo.length > 0 && <CassaDelGruppo p={p} />}
      {gruppo.length > 0 && <RegoleAlTavolo p={p} />}
      <Aggiungi p={p} id="gruppo" etichetta="Nome del personaggio" fatto={(t) => void entra(t)} />
      <div class="gdr-riga">
        <button class="gdr-piccolo" onClick={() => new FinestraCreazione(p).open()}>
          <Icona nome="user-plus" /> Creazione guidata
        </button>
        {gruppo.length > 0 && !!p.config.modulo?.regole.giocante.righe.length && (
          <button class="gdr-piccolo" onClick={() => new FinestraNumeri(p).open()}>
            <Icona nome="table" /> Numeri del gruppo
          </button>
        )}
      </div>
      {p.indice.versoIlGruppo().map(({ come, note }) => (
        <div key={come} class="gdr-riga">
          <span class="gdr-piano">{come}</span>
          {note.map((n) => (
            <LinkNota key={n.file.path} p={p} nota={n} />
          ))}
        </div>
      ))}
    </Sezione>
  );
}
