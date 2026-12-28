// Quello che si muove fra una sessione e l'altra: chi si fa vivo, le fazioni, le missioni, la casa del gruppo.
import type { ChiaveCampo } from "../cuore/entita";
import { Notice } from "obsidian";
import { useState } from "preact/hooks";
import { avanza, leggiRighe, ricorda, scriviRiga } from "../cuore/meccaniche";
import { senzaLink, type Campo } from "../cuore/modello";
import { numero } from "../cuore/valori";
import type Nucleo from "../main";
import type { Legame, Nota } from "../servizi/indice";
import { Icona, LinkNota, Sezione } from "./comuni";
import { Avanzamento, Rifugio } from "./meccaniche";
import { StatoMissione } from "./incarichi";
import { Righe } from "./righe";
import { Affetti } from "./stagione";

const campoDi = (p: Nucleo, n: Nota, chiave: ChiaveCampo): Campo | undefined =>
  p.config.tipo(n.tipo)?.campi.find((c) => c.chiave === chiave);

type Trovato = ReturnType<Nucleo["sessioni"]["siFannoVivi"]>[number];
/** Preparando: un d6 per ogni rapporto dei giocanti dice chi entra in scena; e chi deve qualcosa a chi. */
export function Rapporti(props: { p: Nucleo; path: string; scene: string[]; scena: (t: string) => void }) {
  const { p, path, scene, scena } = props;
  const [vivi, setVivi] = useState((p.schermo.vivi.get(path) as Trovato[] | undefined) ?? null);
  const rapporti = p.sessioni.rapporti();
  const debiti = p.indice.gruppo().flatMap((pg) =>
    p.indice
      .legami(pg)
      .filter((l) => l.relazione.id === "deve_a" && !l.finito && l.altra)
      .map((l) => ({ pg, l })),
  );
  if (!rapporti.length) return null;
  return (
    <Sezione p={p} titolo="Rapporti del gruppo">
      {debiti.length > 0 && (
        <ul>
          {debiti.map(({ pg, l }, i) => {
            return (
              <li key={i}>
                <LinkNota p={p} nota={pg} da={path} /> {l.etichetta.toLowerCase()}{" "}
                <LinkNota p={p} nota={l.altra!} da={path} /> {l.motivo && <small>{l.motivo}</small>}
              </li>
            );
          })}
        </ul>
      )}
      <div class="gdr-riga">
        <button
          class="gdr-piccolo"
          onClick={() => {
            // Aggiungere una scena riscrive il blocco, e Obsidian lo ridisegna da capo: il tiro si tiene fuori.
            const nuovi = p.sessioni.siFannoVivi();
            p.schermo.vivi.set(path, nuovi);
            setVivi(nuovi);
          }}
        >
          <Icona nome="dices" /> Chi contatta il gruppo?
        </button>
        <small>
          Un d6 per {rapporti.length === 1 ? "il solo rapporto" : `ognuno dei ${rapporti.length} rapporti`}: contano 5 e
          6.
        </small>
      </div>
      {vivi && !vivi.length && <p class="gdr-piano">Nessuno, questa volta.</p>}
      {vivi?.map((v, i) => (
        <div key={i} class="gdr-proposta">
          <div>
            <LinkNota p={p} nota={v.altra} da={path} /> <small>{v.come}</small>
            <p>{senzaLink(v.scena)}</p>
          </div>
          <button class="gdr-piccolo" disabled={scene.includes(v.scena)} onClick={() => scena(v.scena)}>
            <Icona nome="plus" /> Scena
          </button>
        </div>
      ))}
    </Sezione>
  );
}

/** I progetti dei giocanti: un passo quando fra una sessione e l'altra hanno avuto tempo per sé. */
function Progetti({ p, path, annota }: { p: Nucleo; path: string; annota: (t: string) => void }) {
  const gruppo = p.indice.gruppo().filter((n) => campoDi(p, n, "lavori"));
  if (!gruppo.length) return null;
  const aperti = (n: Nota) => leggiRighe(n.fm.lavori, 6).some((r) => !r.fatta);
  const uno = (n: Nota) => (
    <div key={n.file.path} class="gdr-fila">
      <LinkNota p={p} nota={n} da={path} />
      <Righe
        p={p}
        nota={n}
        campo={campoDi(p, n, "lavori")!}
        solo={(r) => !r.fatta}
        compiuta={(t) => annota(`[[${n.nome}]] ce l'ha fatta: ${t}.`)}
      />
    </div>
  );
  const senza = gruppo.filter((n) => !aperti(n));
  return (
    <Sezione p={p} titolo="Progetti dei personaggi" chiusa={!gruppo.some(aperti)}>
      <p class="gdr-piano">Attività dei personaggi tra una sessione e l'altra: un passo ciascuno.</p>
      {gruppo.filter(aperti).map(uno)}
      {senza.length > 0 && (
        <details>
          <summary>{senza.length === gruppo.length ? "Nuovo progetto" : "Personaggi senza attività"}</summary>
          {senza.map(uno)}
        </details>
      )}
    </Sezione>
  );
}

/** Chiudendo: le missioni attive, le domande a cui il gioco ha risposto, gli obiettivi delle fazioni, il rifugio. */
export function FraLeSessioni(props: {
  p: Nucleo;
  path: string;
  inGioco: Legame[];
  fatto: boolean;
  annota: (t: string) => void;
}) {
  const { p, path, inGioco, fatto, annota } = props;
  const attive = p.indice.alTavolo("missione").filter((n) => n.fm.status === "active");
  const usate = new Set([...attive, ...inGioco.flatMap((l) => l.altra ?? []), ...p.indice.gruppo()]);
  const conDomande = [...usate].filter((n) => leggiRighe(n.fm.domande).some((r) => !r.fatta));
  const fazioni = p.indice
    .diTipo("fazione")
    .filter((n) => n.fm.stato !== "sciolta" && leggiRighe(n.fm.progetti, 6).some((r) => !r.fatta));
  // In vista solo le fazioni che toccano la sessione o il gruppo; le altre si muovono lo stesso.
  const intorno = (nn: Iterable<Nota>) =>
    new Set([...nn].flatMap((n) => [n, ...p.indice.legami(n).flatMap((l) => l.altra ?? [])]));
  const primi = intorno(usate);
  // Chi sta nel posto della sessione porta con sé la sua fazione.
  const vicine = new Set(
    [...primi, ...intorno([...primi].filter((n) => n.tipo === "personaggio"))].map((n) => n.file.path),
  );
  const [coinvolte, altre] = [true, false].map((si) => fazioni.filter((n) => vicine.has(n.file.path) === si)) as [
    Nota[],
    Nota[],
  ];
  const una = (n: Nota) => (
    <div key={n.file.path} class="gdr-fila">
      <LinkNota p={p} nota={n} da={path} />{" "}
      {!!numero(n.fm.turno_ogni) && <small>avanza ogni {numero(n.fm.turno_ogni)} giorni</small>}
      <Righe p={p} nota={n} campo={campoDi(p, n, "progetti")!} aggiungi={false} solo={(r) => !r.fatta} />
    </div>
  );
  const rifugi = p.indice.alTavolo("luogo").filter((n) => n.fm.genere === "rifugio");
  /** Chi avanza da solo coi giorni non tira anche il dado: si muoverebbe due volte. */
  const aDado = fazioni.filter((n) => !numero(n.fm.turno_ogni));
  /** Ogni fazione si muove su un obiettivo solo, il primo non finito: un mondo che corre troppo non si segue. */
  const turno = async () => {
    const righe: string[] = [];
    for (const n of aDado) {
      const quanto = avanza(1 + Math.floor(Math.random() * 6), n.fm.tenuta !== "debole");
      if (!quanto) continue;
      await p.note.aggiorna(n.file, (fm) => {
        const tutte = leggiRighe(fm.progetti, 6),
          r = tutte.find((x) => !x.fatta);
        if (!r) return;
        r.passi = Math.min(r.totali, r.passi + quanto);
        fm.progetti = tutte.map(scriviRiga);
        const fine = r.passi >= r.totali;
        if (fine) ricorda(fm, p.tempo.adesso(), `obiettivo raggiunto, ${r.testo}`);
        righe.push(`[[${n.nome}]]: ${r.testo}, ${fine ? "obiettivo raggiunto" : `${r.passi} di ${r.totali}`}.`);
      });
    }
    new Notice(righe.length ? senzaLink(righe.join("\n")) : "Nessuna fazione ha obiettivi in corso.", 8000);
    annota(["**Turno delle fazioni.**", ...(righe.length ? righe : ["Nessuna si muove."])].join("\n\n"));
  };
  return (
    <>
      {attive.length > 0 && (
        <Sezione p={p} titolo="Missioni attive">
          {attive.map((n) => (
            <div key={n.file.path} class="gdr-fila">
              <div class="gdr-riga">
                <LinkNota p={p} nota={n} da={path} />
                <StatoMissione p={p} nota={n} annota={annota} />
              </div>
              <Avanzamento p={p} nota={n} tipo={p.config.tipo(n.tipo)!} />
            </div>
          ))}
        </Sezione>
      )}
      {conDomande.length > 0 && (
        <Sezione p={p} titolo="Domande aperte">
          <p class="gdr-piano">Selezionare le domande risolte. Toccare il testo per scrivere la risposta.</p>
          {conDomande.map((n) => (
            <div key={n.file.path} class="gdr-fila">
              <LinkNota p={p} nota={n} da={path} />
              <Righe p={p} nota={n} campo={campoDi(p, n, "domande")!} aggiungi={false} solo={(r) => !r.fatta} />
            </div>
          ))}
        </Sezione>
      )}
      {fazioni.length > 0 && (
        <Sezione p={p} titolo="Turno delle fazioni">
          {aDado.length > 0 && (
            <button class="gdr-piccolo" onClick={() => void turno()}>
              <Icona nome="dices" /> {fatto ? "Tira di nuovo" : "Tira per tutte"}
            </button>
          )}
          {coinvolte.map(una)}
          {altre.length > 0 && (
            <details>
              <summary>
                {altre.length === 1 ? "Una fazione lontana" : `${altre.length} fazioni lontane`} dal gruppo
              </summary>
              {altre.map(una)}
            </details>
          )}
        </Sezione>
      )}
      <Progetti p={p} path={path} annota={annota} />
      <Affetti p={p} path={path} />
      {rifugi.map((n) => (
        <Sezione key={n.file.path} p={p} titolo="Rifugio" chiusa>
          <LinkNota p={p} nota={n} da={path} />
          <Rifugio p={p} nota={n} tipo={p.config.tipo(n.tipo)!} />
        </Sezione>
      ))}
    </>
  );
}
