/** @file Conferma dei cambi di stato riconosciuti negli appunti. */
import { cheCose, riguarda } from "../cuore/modello";
import { sorti } from "../cuore/sorte";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import { LinkNota, Sezione } from "./comuni";

/** Chi è morto, preso o sparito secondo quello che si è giocato: un clic lo scrive nella sua nota. */
export function Sorti({ p, path, righe }: { p: Nucleo; path: string; righe: string[] }) {
  const sessione = p.indice.nota(path),
    avventura = sessione && p.avventure.di(sessione)?.file.path;
  const viste = new Set<string>();
  const trovate = righe.flatMap((riga) =>
    sorti(riga).flatMap(({ link, opzione }) => {
      const nota = p.indice.nota(p.note.risolvi(link, path)?.path ?? ""),
        tipo = nota && !nota.altrui ? p.config.tipo(nota.tipo) : undefined,
        campo = tipo?.campi.find((c) => c.chiave === "stato" && riguarda(c, cheCose(tipo.campi, nota!.fm))),
        stato = campo?.opzioni.map((o) => o.valore).find((o) => o.startsWith(opzione));
      if (!nota || !campo || !stato || testo(nota.fm.stato) === stato || viste.has(nota.file.path + stato)) return [];
      viste.add(nota.file.path + stato);
      return [{ nota, campo, stato }];
    }),
  );
  // L'ultima missione si è chiusa stasera: l'esito dell'avventura si scrive finché è fresco.
  const daChiudere = p.avventure.inCorso().filter((a) => a.file.path === avventura && p.avventure.daChiudere(a));
  if (!trovate.length && !daChiudere.length) return null;
  return (
    <Sezione p={p} titolo="Stato da aggiornare">
      {daChiudere.map((a) => (
        <div key={a.file.path} class="gdr-riga">
          <LinkNota p={p} nota={a} da={path} />
          <span class="gdr-piano">Missioni concluse.</span>
          <button class="gdr-piccolo" onClick={() => void p.note.apri(a.file)}>
            Indica l'esito
          </button>
        </div>
      ))}
      {trovate.map(({ nota, campo, stato }) => (
        <div key={nota.file.path + stato} class="gdr-riga">
          <LinkNota p={p} nota={nota} da={path} />
          <button class="gdr-piccolo" onClick={() => void p.note.scriviCampo(nota, campo, stato)}>
            Segna: {stato}
          </button>
        </div>
      ))}
    </Sezione>
  );
}
