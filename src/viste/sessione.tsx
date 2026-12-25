import { Notice } from "obsidian";
import { useEffect, useRef, useState } from "preact/hooks";
import { aggiungi, leggiBlocco } from "../cuore/blocchi";
import { campoLibero, senzaLink } from "../cuore/modello";
import { riassumi, voci, type VoceSessione } from "../cuore/sessione";
import { lista, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Legame, Nota } from "../servizi/indice";
import type { Fase } from "../servizi/sessioni";
import {
  Aggiungi,
  BloccoRotto,
  BottoneAnnulla,
  Icona,
  LinkNota,
  Md,
  Quando,
  Sezione,
  useMondo,
  useNome,
} from "./comuni";
import { Elenco, Indizio } from "./elenco";
import { CampoNota } from "./campo";
import { useLink } from "./link";
import { Campi } from "./campi";
import { FraLeSessioni, Rapporti } from "./fra-le-sessioni";
import { Linguette } from "./linguette";
import { Minaccia } from "./orologio";
import { Generatori } from "./generatori";
import { Svela } from "./svela";
import { TabelleRapide } from "./tabelle-rapide";
import { MosseDelPosto, Viaggio } from "./viaggio";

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

/** Quello che serve alle tre fasi: le voci del blocco e le note collegate. */
export function leggiSessione(p: Nucleo, nota: Nota, dati: Dati): Props {
  const inGioco = p.indice.legami(nota).filter((l) => l.relazione.id === "in_gioco" && !l.inversa);
  return {
    p,
    path: nota.file.path,
    nota,
    dati,
    inGioco,
    scene: voci(dati.scene, "fatta"),
    segreti: voci(dati.segreti, "svelato"),
    indizi: inGioco.flatMap((l) => (["indizio", "segreto"].includes(l.altra?.tipo ?? "") ? [l.altra!] : [])),
  };
}
/** I dati di un blocco letti dalla nota, per chi li mostra fuori dalla nota; null finché non si leggono, o se sono rotti. */
export function useBlocco(p: Nucleo, path: string, blocco: string): Dati | null {
  const giro = useMondo(p),
    [dati, setDati] = useState<Dati | null>(null);
  useEffect(() => {
    let vivo = true;
    const f = p.note.file(path);
    void (async () => {
      try {
        const d = f && leggiBlocco(await p.app.vault.cachedRead(f), blocco);
        if (vivo) setDati(d ?? {});
      } catch {
        if (vivo) setDati(null);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [path, giro]);
  return dati;
}

export function Sessione({ p, path, dati, errore }: { p: Nucleo; path: string; dati: Dati; errore: string }) {
  useMondo(p);
  const [fase, setFase] = useState(p.sessioni.fase(path));
  const nota = p.indice.nota(path);
  if (errore) return <BloccoRotto errore={errore} />;
  if (!nota) return <p class="gdr-piano">Preparo la sessione…</p>;
  const props = leggiSessione(p, nota, dati);
  const apri = (k: Fase) => {
    p.sessioni.ricordaFase(path, k);
    setFase(k);
  };
  return (
    <div class="gdr gdr-sessione" style={{ "--gdr-tinta": "var(--color-cyan)" }}>
      <header class="gdr-testata">
        <div class="gdr-testa">
          <span class="gdr-tipo-nota">
            <Icona nome="dices" /> Sessione
          </span>
          <BottoneAnnulla p={p} path={path} />
          <button
            class="gdr-lieve gdr-piccolo"
            title="Una pagina da stampare, con i segreti"
            onClick={() => void p.riepiloghi.genera(nota)}
          >
            <Icona nome="printer" /> Riepilogo
          </button>
          {p.atlas.api && (
            <button class="gdr-piccolo" onClick={() => void p.atlas.regia()}>
              <Icona nome="map" /> Apri sulla mappa
            </button>
          )}
        </div>
        <Data p={p} nota={nota} />
      </header>
      <Linguette voci={FASI.map(([chiave, nome]) => ({ chiave, nome }))} aperta={fase} apri={(k) => apri(k as Fase)} />
      <div class="gdr-pannello" role="tabpanel" aria-label={FASI.find(([k]) => k === fase)![1]}>
        {fase === "prepara" && <Prepara {...props} />}
        {fase === "gioca" && <Gioca {...props} />}
        {fase === "chiudi" && <Chiudi {...props} />}
      </div>
    </div>
  );
}

/** Che giorno è nel mondo quando la sessione comincia. */
function Data({ p, nota }: { p: Nucleo; nota: Nota }) {
  return (
    <div class="gdr-riga gdr-quando-sessione">
      <span class="gdr-piano">Nel mondo è il</span>
      <CampoNota
        p={p}
        campo={campoLibero("quando", "Quando, nel mondo", "12 marzo 1021")}
        valore={nota.fm.quando}
        scrivi={(v) => void p.note.cambiaFm(nota.file, (fm) => void (fm.quando = v))}
      />
      {!p.tempo.riconosce(testo(nota.fm.quando)) && <Quando p={p} data={testo(nota.fm.quando)} />}
    </div>
  );
}

function Prepara({ p, path, nota, dati, scene, segreti, inGioco }: Props) {
  const apertura = (t: string) =>
    void p.note.cambiaBlocco(path, "sessione", (d) => {
      if (t) d.set("apertura", t);
      else d.delete("apertura");
    });
  const scena = (t: string) =>
    void p.note.cambiaBlocco(path, "sessione", (d) => aggiungi(d, "scene", { testo: t, fatta: false }));
  const relazione = p.config.modello.relazioni.find((r) => r.id === "in_gioco");
  const proposte = p.sessioni.proposte(
    nota,
    scene.map((s) => s.testo),
  );
  return (
    <>
      <Sezione titolo="Proposte dal mondo">
        {!proposte.length && (
          <p class="gdr-piano">
            Qui compaiono i luoghi, i guai, i segreti e le missioni del mondo che puoi portare in gioco. Per ora non c'è
            altro.
          </p>
        )}
        {proposte.map((x) => (
          <div key={x.nota.file.path} class="gdr-proposta">
            <div>
              <LinkNota p={p} nota={x.nota} da={path} /> <small>{x.perche}</small>
              {x.scena && <p>{senzaLink(x.scena).replace(/ \([^()]*\)$/, "")}</p>}
            </div>
            <button
              class="gdr-piccolo"
              onClick={() => {
                if (x.scena) scena(x.scena);
                else if (relazione) void p.legami.lega(nota, x.nota, { relazione, inversa: false });
              }}
            >
              <Icona nome="plus" /> {x.scena ? "Scena" : "Nota utile"}
            </button>
          </div>
        ))}
      </Sezione>
      <Rapporti p={p} path={path} scene={scene.map((s) => s.testo)} scena={scena} />
      <Sezione titolo="Scena iniziale">
        <Apertura p={p} valore={testo(dati.apertura)} scrivi={apertura} />
      </Sezione>
      <Elenco
        p={p}
        path={path}
        titolo="Scene previste"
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
      <Sezione titolo="Note utili">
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

function Apertura({ p, valore, scrivi }: { p: Nucleo; valore: string; scrivi: (t: string) => void }) {
  const r = useRef<HTMLTextAreaElement>(null);
  const [nome, nascosta] = useNome("Scena d'apertura");
  useLink(p, r);
  return (
    <>
      {nascosta}
      <textarea
        ref={r}
        rows={3}
        {...nome}
        placeholder="Situazione con cui comincia la sessione"
        value={valore}
        onChange={(e) => scrivi(e.currentTarget.value.trim())}
      />
    </>
  );
}

/** Gli scontri preparati e non ancora giocati, da portare sulla mappa con un clic. */
function ScontriPronti({ p, path, nota }: { p: Nucleo; path: string; nota: Nota }) {
  const pronti = p.scontri.pronti(nota);
  return (
    <Sezione titolo="Scontri">
      {pronti.map((n) => (
        <div key={n.file.path} class="gdr-riga">
          <LinkNota p={p} nota={n} da={path} />
          {p.atlas.api && (
            <button class="gdr-piccolo" onClick={() => void p.scontri.inAtlas(n)}>
              <Icona nome="swords" /> Porta in Atlas
            </button>
          )}
        </div>
      ))}
      <div class="gdr-riga">
        <button class="gdr-piccolo" onClick={() => void p.scontri.nuovo(nota)}>
          <Icona nome="plus" /> Nuovo scontro
        </button>
      </div>
    </Sezione>
  );
}

export function Gioca({ p, path, nota, dati, scene, segreti, inGioco, indizi }: Props) {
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
      <Elenco p={p} path={path} titolo="Informazioni rivelate" chiave="segreti" spunta="svelato" tutte={segreti}>
        {indizi.length > 0 && indizi.map((n) => <Indizio key={n.file.path} p={p} path={path} nota={n} />)}
      </Elenco>
      {minacce.length > 0 && (
        <Sezione titolo="Orologi">
          {minacce.map(({ nota: n, orologio }) => (
            <Minaccia key={n.file.path} p={p} nota={n} o={orologio} />
          ))}
        </Sezione>
      )}
      <ScontriPronti p={p} path={path} nota={nota} />
      <Viaggio p={p} prendi={annota} />
      <MosseDelPosto p={p} prendi={annota} />
      <TabelleRapide p={p} prendi={annota} />
      <Generatori p={p} prendi={annota} />
      <Sezione titolo="Note rapide">
        {lista(dati.note)
          .map(testo)
          .map((n, i) => (
            <Md key={i + n} p={p} testo={n} path={path} classe="gdr-nota" />
          ))}
        <Aggiungi p={p} id={path + "note"} etichetta="Annota un evento" fatto={annota} />
      </Sezione>
    </>
  );
}

function Chiudi({ p, path, nota, dati, scene, segreti, indizi, inGioco }: Props) {
  const annota = (t: string) => void p.note.aggiornaBlocco(path, "sessione", (d) => aggiungi(d, "note", t));
  const tipo = p.config.tipo(nota.tipo);
  const minacce = p.tempo.daSeguire(true);
  const appunti = lista(dati.note).map(testo).filter(Boolean);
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
      <Sezione titolo="Riassunto per i giocatori">
        {successo ? (
          <>
            <Md p={p} testo={riassunto} path={path} classe="gdr-riassunto" />
            <button onClick={() => void copia()}>
              <Icona nome="copy" /> Copia
            </button>
          </>
        ) : (
          <p class="gdr-piano">
            In «Gioca» spunta scene e segreti: qui trovi il riassunto, senza quello che non hanno scoperto.
          </p>
        )}
        <Svela p={p} path={path} senzaTesto />
      </Sezione>
      {tipo && <Campi p={p} nota={nota} tipo={tipo} />}
      {appunti.length > 0 && (
        <Sezione titolo="Note rapide">
          <p class="gdr-piano">Le vedi solo tu. Quello che conta riportalo nelle note di chi riguarda.</p>
          {appunti.map((n, i) => (
            <Md key={i + n} p={p} testo={n} path={path} classe="gdr-nota" />
          ))}
        </Sezione>
      )}
      <Sezione titolo="Avanzamento degli orologi">
        <button onClick={() => p.tempo.chiedi()}>
          <Icona nome="hourglass" /> Fai passare il tempo
        </button>
        {minacce.map(({ nota: n, orologio }) => (
          <Minaccia key={n.file.path} p={p} nota={n} o={orologio} />
        ))}
      </Sezione>
      <FraLeSessioni
        p={p}
        path={path}
        inGioco={inGioco}
        fatto={appunti.some((n) => n.startsWith("**Turno delle fazioni"))}
        annota={annota}
      />
      <Sezione titolo="Questioni aperte">
        {restano.length ? (
          <ul>
            {restano.map((v, i) => (
              <li key={i}>
                <Md p={p} testo={v.testo} path={path} />
              </li>
            ))}
          </ul>
        ) : (
          <p class="gdr-piano">Nessuna.</p>
        )}
        <button class="mod-cta" onClick={() => void p.sessioni.nuova(aperte)}>
          Prepara la prossima sessione
        </button>
      </Sezione>
    </>
  );
}
