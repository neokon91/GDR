import { Notice } from "obsidian";
import { useState } from "preact/hooks";
import { aggiungi } from "../cuore/blocchi";
import { campoLibero, senzaLink } from "../cuore/modello";
import { riassumi, voci, type VoceSessione } from "../cuore/sessione";
import { lista, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Legame, Nota } from "../servizi/indice";
import type { Fase } from "../servizi/sessioni";
import { Aggiungi, BloccoRotto, Icona, LinkNota, Md, Sezione, useMondo } from "./comuni";
import { Elenco, Indizio } from "./elenco";
import { CampoNota } from "./campo";
import { Campi } from "./campi";
import { Minaccia } from "./orologio";
import { Svela } from "./svela";
import { TabelleRapide } from "./tabelle-rapide";

const FASI: [Fase, string][] = [
  ["prepara", "Prepara"],
  ["gioca", "Gioca"],
  ["chiudi", "Chiudi"],
];
type Props = {
  p: Nucleo;
  path: string;
  nota: Nota;
  dati: Dati;
  scene: VoceSessione[];
  segreti: VoceSessione[];
  inGioco: Legame[];
  indizi: Nota[];
};

export function Sessione({ p, path, dati, errore }: { p: Nucleo; path: string; dati: Dati; errore: string }) {
  useMondo(p);
  const [fase, setFase] = useState(p.sessioni.fase(path));
  const nota = p.indice.nota(path);
  if (errore) return <BloccoRotto errore={errore} />;
  if (!nota) return <p class="gdr-piano">Preparo la sessione…</p>;
  const inGioco = p.indice.legami(nota).filter((l) => l.relazione.id === "in_gioco" && !l.inversa);
  const props: Props = {
    p,
    path,
    nota,
    dati,
    inGioco,
    scene: voci(dati.scene, "fatta"),
    segreti: voci(dati.segreti, "svelato"),
    indizi: inGioco.flatMap((l) => (l.altra?.tipo === "indizio" ? [l.altra] : [])),
  };
  const apri = (k: Fase) => {
    p.sessioni.ricordaFase(path, k);
    setFase(k);
  };
  // Come in ogni gruppo di schede: ci si entra con Tab, ci si muove con le frecce.
  const frecce = (e: KeyboardEvent & { currentTarget: HTMLElement }) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!passo) return;
    const i = (FASI.findIndex(([k]) => k === fase) + passo + FASI.length) % FASI.length;
    apri(FASI[i]![0]);
    (e.currentTarget.children[i] as HTMLElement).focus();
  };
  return (
    <div class="gdr gdr-sessione">
      <div class="gdr-schede" role="tablist" onKeyDown={frecce}>
        {FASI.map(([k, t]) => (
          <button key={k} role="tab" tabIndex={fase === k ? 0 : -1} aria-selected={fase === k} onClick={() => apri(k)}>
            {t}
          </button>
        ))}
      </div>
      <div class="gdr-pannello" role="tabpanel" aria-label={FASI.find(([k]) => k === fase)![1]}>
        {fase === "prepara" && <Prepara {...props} />}
        {fase === "gioca" && <Gioca {...props} />}
        {fase === "chiudi" && <Chiudi {...props} />}
      </div>
    </div>
  );
}

function Prepara({ p, path, nota, dati, scene, segreti, inGioco }: Props) {
  const apertura = (t: string) =>
    void p.note.cambiaBlocco(path, "sessione", (d) => {
      if (t) d.set("apertura", t);
      else d.delete("apertura");
    });
  return (
    <>
      <div class="gdr-riga gdr-quando-sessione">
        <span class="gdr-piano">Nel mondo è il</span>
        <CampoNota
          campo={campoLibero("quando", "Quando, nel mondo", "12 marzo 1021")}
          valore={nota.fm.quando}
          scrivi={(v) => void p.note.cambiaFm(nota.file, (fm) => void (fm.quando = v))}
        />
      </div>
      <Sezione titolo="Come si apre">
        <textarea
          rows={3}
          aria-label="Scena d'apertura"
          placeholder="La prima cosa che i giocatori vedono, sentono o devono affrontare"
          value={testo(dati.apertura)}
          onChange={(e) => apertura(e.currentTarget.value.trim())}
        />
      </Sezione>
      <Elenco
        p={p}
        path={path}
        titolo="Scene possibili"
        chiave="scene"
        spunta="fatta"
        tutte={scene}
        nuova="Una scena che potrebbe succedere"
      />
      <Elenco
        p={p}
        path={path}
        titolo="Segreti e indizi"
        chiave="segreti"
        spunta="svelato"
        tutte={segreti}
        nuova="Qualcosa che potrebbero scoprire"
      />
      <Sezione titolo="Chi e cosa serve">
        <div class="gdr-riga">
          {inGioco.map((l) => (
            <span key={l.link} class="gdr-pastiglia">
              {l.altra ? <LinkNota p={p} nota={l.altra} da={path} /> : l.link}
              <button
                class="gdr-x clickable-icon"
                aria-label={`Togli ${l.altra?.nome ?? l.link}`}
                onClick={() => void p.legami.scollega(l)}
              >
                <Icona nome="x" />
              </button>
            </span>
          ))}
          <button onClick={() => p.legami.collega(nota)}>
            <Icona nome="plus" /> Aggiungi
          </button>
        </div>
      </Sezione>
    </>
  );
}

function Gioca({ p, path, nota, dati, scene, segreti, inGioco, indizi }: Props) {
  const minacce = p.tempo.daSeguire();
  const apertura = testo(dati.apertura);
  const presenti = inGioco.flatMap((l) => (l.altra ? [l.altra] : []));
  const annota = (t: string) => void p.note.cambiaBlocco(path, "sessione", (d) => aggiungi(d, "note", t));
  return (
    <>
      {apertura && (
        <blockquote>
          <Md p={p} testo={apertura} path={path} />
        </blockquote>
      )}
      {inGioco.length > 0 && (
        <div class="gdr-riga">
          {presenti.map((n) => (
            <span key={n.file.path} class="gdr-pastiglia">
              <LinkNota p={p} nota={n} da={path} />
            </span>
          ))}
        </div>
      )}
      <Elenco p={p} path={path} titolo="Scene" chiave="scene" spunta="fatta" tutte={scene} />
      <Elenco p={p} path={path} titolo="Svelato ai giocatori" chiave="segreti" spunta="svelato" tutte={segreti}>
        {indizi.length > 0 && indizi.map((n) => <Indizio key={n.file.path} p={p} path={path} nota={n} />)}
      </Elenco>
      {minacce.length > 0 && (
        <Sezione titolo="Orologi">
          {minacce.map(({ nota: n, orologio }) => (
            <Minaccia key={n.file.path} p={p} nota={n} o={orologio} />
          ))}
        </Sezione>
      )}
      <div class="gdr-riga">
        <button onClick={() => void p.scontri.nuovo(nota)}>
          <Icona nome="swords" /> Prepara uno scontro
        </button>
      </div>
      <TabelleRapide p={p} prendi={annota} />
      <Sezione titolo="Note rapide">
        {lista(dati.note)
          .map(testo)
          .map((n, i) => (
            <Md key={i + n} p={p} testo={n} path={path} classe="gdr-nota" />
          ))}
        <Aggiungi p={p} id={path + "note"} etichetta="Che cosa è successo?" fatto={annota} />
      </Sezione>
    </>
  );
}

function Chiudi({ p, path, nota, dati, scene, segreti, indizi }: Props) {
  const tipo = p.config.tipo(nota.tipo);
  const minacce = p.tempo.daSeguire(true);
  const trovati = indizi.filter((n) => n.fm.svelato === true).map((n) => n.nome);
  const successo = [...scene, ...segreti].some((v) => v.si) || trovati.length > 0;
  const riassunto = riassumi(nota.nome, dati, trovati);
  const aperte = { scene: scene.filter((s) => !s.si), segreti: segreti.filter((s) => !s.si) };
  const restano = [...aperte.scene, ...aperte.segreti];
  const copia = () =>
    navigator.clipboard.writeText(senzaLink(riassunto)).then(
      () => new Notice("Riassunto copiato."),
      () => new Notice("Non riesco a copiare: seleziona il testo a mano."),
    );
  return (
    <>
      <Sezione titolo="Da mandare ai giocatori">
        {successo ? (
          <>
            <Md p={p} testo={riassunto} path={path} classe="gdr-riassunto" />
            <button onClick={() => void copia()}>
              <Icona nome="copy" /> Copia
            </button>
          </>
        ) : (
          <p class="gdr-piano">
            Spunta scene e segreti mentre giochi: qui trovi il riassunto, senza quello che non hanno scoperto.
          </p>
        )}
        <Svela p={p} path={path} senzaTesto />
      </Sezione>
      {tipo && <Campi p={p} nota={nota} tipo={tipo} />}
      <Sezione titolo="Che cosa si è mosso nel frattempo?">
        <button onClick={() => p.tempo.chiedi()}>
          <Icona nome="hourglass" /> Fai passare il tempo
        </button>
        {minacce.map(({ nota: n, orologio }) => (
          <Minaccia key={n.file.path} p={p} nota={n} o={orologio} />
        ))}
      </Sezione>
      <Sezione titolo="Resta aperto">
        {restano.length ? (
          <ul>
            {restano.map((v, i) => (
              <li key={i}>
                <Md p={p} testo={v.testo} path={path} />
              </li>
            ))}
          </ul>
        ) : (
          <p class="gdr-piano">Tutto chiuso.</p>
        )}
        <button class="mod-cta" onClick={() => void p.sessioni.nuova(aperte)}>
          Prepara la prossima sessione
        </button>
      </Sezione>
    </>
  );
}
