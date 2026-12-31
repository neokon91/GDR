/** @file Vista della sessione nelle fasi «Prepara», «Gioca» e «Chiudi». */
import { Platform } from "obsidian";
import type { Document } from "yaml";
import { useEffect, useRef, useState } from "preact/hooks";
import { ScenaInGioco } from "./scene";
import { aggiungi, leggiBlocco } from "../cuore/blocchi";
import { campoLibero, senzaLink } from "../cuore/modello";
import { cheCose, nomiPropri } from "../cuore/nomi";
import { riassumi, voci, type VoceSessione } from "../cuore/sessione";
import { lista, oggetto, testo, type Dati } from "../cuore/valori";
import type Nucleo from "../main";
import type { Legame, Nota } from "../servizi/indice";
import type { Fase } from "../servizi/sessioni";
import {
  Aggiungi,
  BloccoRotto,
  BottoneAnnulla,
  ConLink,
  Icona,
  LinkNota,
  Md,
  Quando,
  Sezione,
  useMondo,
  useNome,
  AltreAzioni,
  type AltraAzione,
} from "./comuni";
import { Elenco, Indizio } from "./elenco";
import { CampoNota } from "./campo";
import { useLink } from "./link";
import { Campi } from "./campi";
import { Salta } from "./salta";
import { Bilancio, TracceDelGruppo } from "./aggiunte";
import { ProveLunghe, TempoVero } from "./al-tavolo";
import { InSospeso } from "./in-sospeso";
import { FinestraGiocatori } from "../finestre/giocatori";
import { GruppoInBreve, Regole } from "./a-portata";
import { Incarichi } from "./incarichi";
import { NelleSchede } from "./nelle-schede";
import { SchermoDeiGiocatori } from "./platea";
import { FraLeSessioni, Rapporti } from "./fra-le-sessioni";
import { Linguette } from "./linguette";
import { Minaccia } from "./orologio";
import { Presenti } from "./presenti";
import { Generatori } from "./generatori";
import { Sorti } from "./sorti";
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
  /** Da scoprire qui, anche se nessuno li ha messi fra le note utili. */
  vicini: { nota: Nota; perche: string }[];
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
    vicini: p.sessioni.indiziVicini(nota),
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
  const [, ridisegna] = useState(0),
    fase = p.sessioni.fase(path);
  const nota = p.indice.nota(path);
  if (errore) return <BloccoRotto errore={errore} />;
  if (!nota) return <p class="gdr-piano">Preparo la sessione…</p>;
  const props = leggiSessione(p, nota, dati);
  const apri = (k: Fase) => {
    p.sessioni.ricordaFase(path, k);
    ridisegna((n) => n + 1);
  };
  const strumenti: AltraAzione[] = [
    ...(p.contenuti.voci().length
      ? [
          {
            icona: "book-open",
            titolo: "Catalogo",
            sotto: "Mostri, incantesimi, oggetti e regole",
            fai: () => p.contenuti.consulta(),
          },
        ]
      : []),
    {
      icona: "users-round",
      titolo: "Per i giocatori",
      sotto: "Sito, bacheca, schermo, pagine personali, carte",
      fai: () => new FinestraGiocatori(p).open(),
    },
    ...(!Platform.isPhone && !p.note.affiancata()
      ? [
          {
            icona: "columns-2",
            titolo: "Dividi lo schermo",
            sotto: "Sessione e note affiancate",
            fai: () => void p.note.affianca(nota.file, p.qui.luogo()?.file ?? null),
          },
        ]
      : []),
    {
      icona: "printer",
      titolo: "Stampa",
      sotto: "Pagina per il master, con i segreti",
      fai: () => void p.riepiloghi.genera(nota),
    },
  ];
  return (
    <div class="gdr gdr-sessione" style={{ "--gdr-tinta": "var(--color-cyan)" }}>
      <header class="gdr-testata">
        <div class="gdr-testa">
          <span class="gdr-tipo-nota">
            <Icona nome="dices" /> Sessione
          </span>
          <span class="gdr-riga gdr-comandi-testa">
            <BottoneAnnulla p={p} path={path} />
            {p.atlas.api && (
              <button class="gdr-piccolo" onClick={() => void p.atlas.regia()}>
                <Icona nome="map" /> Apri sulla mappa
              </button>
            )}
            <AltreAzioni voci={strumenti} />
          </span>
        </div>
        <Data p={p} nota={nota} />
      </header>
      <Linguette voci={FASI.map(([chiave, nome]) => ({ chiave, nome }))} aperta={fase} apri={(k) => apri(k as Fase)} />
      <div class="gdr-pannello" role="tabpanel">
        {Platform.isPhone && <Salta key={fase} />}
        {fase === "prepara" && <Prepara {...props} />}
        {fase === "gioca" && <Gioca {...props} />}
        {fase === "chiudi" && <Chiudi {...props} />}
      </div>
    </div>
  );
}

/** Che giorno è nel mondo quando la sessione comincia. */
function Data({ p, nota }: { p: Nucleo; nota: Nota }) {
  // Chi scrive qui un giorno più avanti sposta la sessione, non il mondo: orologi e scadenze restano fermi finché non lo dice.
  const mancano = p.indice.ultimaSessione()?.file === nota.file ? p.tempo.mancano(testo(nota.fm.quando)) : 0;
  return (
    <div class="gdr-riga gdr-quando-sessione">
      <span class="gdr-piano">Nel mondo è il</span>
      <CampoNota
        p={p}
        campo={campoLibero("quando", "Quando, nel mondo", "12 marzo 1021")}
        valore={nota.fm.quando}
        scrivi={(v) =>
          void p.note.cambiaFm(nota.file, (fm) => void (fm.quando = v && p.tempo.conAnno(testo(v), "quando")))
        }
      />
      {!p.tempo.riconosce(testo(nota.fm.quando)) && <Quando p={p} data={testo(nota.fm.quando)} />}
      {mancano > 0 && (
        <button
          class="gdr-piccolo"
          title={`Nel mondo è ancora il ${p.dati.oggi}`}
          onClick={() => p.tempo.chiedi(mancano, `Fino alla data di ${nota.nome}`)}
        >
          <Icona nome="hourglass" /> Avanza il tempo fino a questa data
        </button>
      )}
      {p.avventure.di(nota) && <LinkNota p={p} nota={p.avventure.di(nota)!} da={nota.file.path} />}
    </div>
  );
}

/** Tre quarti d'ora a scena. */
const IN_UNA_SERA = 5;
function Prepara({ p, path, nota, dati, scene, segreti, inGioco }: Props) {
  const apertura = (t: string) =>
    void p.note.cambiaBlocco(path, "sessione", (d) => {
      if (t) d.set("apertura", t);
      else d.delete("apertura");
    });
  const scena = (t: string) =>
    void p.note.cambiaBlocco(path, "sessione", (d) => aggiungi(d, "scene", { testo: t, fatta: false }));
  const daGiocare = scene.filter((s) => !s.si).length;
  const relazione = p.config.modello.relazioni.find((r) => r.id === "in_gioco");
  const [citate, setCitate] = useState<Nota[]>([]),
    giro = useMondo(p);
  useEffect(() => {
    let vivo = true;
    void p.sessioni.citate(nota).then((x) => vivo && setCitate(x));
    return () => {
      vivo = false;
    };
  }, [path, giro]);
  const proposte = p.sessioni.proposte(
    nota,
    scene.map((s) => s.testo),
    citate,
  );
  const daCominciare = (n: Nota) => n.tipo === "avventura" && p.avventure.daCominciare(n);
  const prendi = (x: (typeof proposte)[number]) =>
    p.annulla.insieme(async () => {
      if (!x.scena) {
        // Metterla in sessione vuol dire giocarla: da qui l'avventura è in corso.
        if (daCominciare(x.nota)) await p.avventure.comincia(x.nota);
        return relazione && p.legami.lega(nota, x.nota, { relazione, inversa: false });
      }
      await p.note.cambiaBlocco(path, "sessione", (d) => aggiungi(d, "scene", { testo: x.scena, fatta: false }));
    });
  return (
    <>
      <Ripresa p={p} nota={nota} inizio={testo(dati.apertura) ? null : apertura} />
      <InSospeso p={p} nota={nota} dati={dati} />
      <Sezione p={p} titolo="Proposte dal mondo">
        {!proposte.length && (
          <p class="gdr-piano">
            Propone luoghi, conflitti, segreti e missioni del mondo. Al momento non ci sono altri elementi.
          </p>
        )}
        {proposte.map((x) => (
          <div key={x.nota.file.path + (x.pronta ?? "")} class="gdr-proposta">
            <div>
              <LinkNota p={p} nota={x.nota} da={path} /> <small>{x.perche}</small>
              {x.scena && <p>{senzaLink(x.scena).replace(/ \([^()]*\)$/, "")}</p>}
            </div>
            <button class="gdr-lieve gdr-piccolo" onClick={() => void prendi(x)}>
              <Icona nome="plus" /> {x.scena ? "Scena" : daCominciare(x.nota) ? "Comincia" : "Nota utile"}
            </button>
          </div>
        ))}
        {proposte.length > 1 && (
          <button
            class="gdr-lieve gdr-piccolo gdr-inizio"
            onClick={() =>
              void p.annulla.insieme(async () => {
                for (const x of proposte) await prendi(x);
              })
            }
          >
            <Icona nome="list-plus" /> Aggiungi tutte
          </button>
        )}
      </Sezione>
      <Rapporti p={p} path={path} scene={scene.map((s) => s.testo)} scena={scena} />
      <Sezione p={p} titolo="Scena iniziale">
        <Apertura p={p} valore={testo(dati.apertura)} scrivi={apertura} />
      </Sezione>
      <Elenco p={p} path={path} titolo="Scene" chiave="scene" spunta="fatta" tutte={scene} nuova="Scena possibile">
        {daGiocare > IN_UNA_SERA && (
          <p class="gdr-piano">
            {daGiocare} scene in programma. In quattro ore se ne giocano di solito circa {IN_UNA_SERA}: quelle non
            giocate si riprendono nella sessione seguente.
          </p>
        )}
      </Elenco>
      <Elenco
        p={p}
        path={path}
        titolo="Segreti e indizi"
        chiave="segreti"
        spunta="svelato"
        tutte={segreti}
        nuova="Informazione che il gruppo può scoprire"
      />
      <Sezione p={p} titolo="Note utili">
        <div class="gdr-riga">
          {inGioco.map((l) => (
            <span key={l.link} class="gdr-pastiglia">
              {l.altra ? <LinkNota p={p} nota={l.altra} da={path} /> : l.link}
              <button
                class="gdr-x clickable-icon"
                aria-label={`Rimuovi ${l.altra?.nome ?? l.link}`}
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
    <Sezione p={p} titolo="Scontri">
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

export function Gioca(props: Props & { davanti?: Nota[] }) {
  const { p, path, nota, dati, scene, segreti, inGioco, indizi, vicini, davanti = [] } = props;
  const minacce = p.tempo.daSeguire();
  const apertura = testo(dati.apertura);
  const presenti = inGioco.flatMap((l) => (l.altra ? [l.altra] : []));
  const annota = (t: string) => void p.sessioni.annota(nota, t);
  const persone = p.sessioni.presenti(presenti, path, [apertura, ...scene.map((s) => s.testo)]),
    altro = presenti.filter((n) => !persone.includes(n) && n.tipo !== "missione");
  return (
    <>
      {apertura && (
        <blockquote>
          <Md p={p} testo={apertura} path={path} />
        </blockquote>
      )}
      {altro.length > 0 && (
        <div class="gdr-riga">
          {altro.map((n) => (
            <span key={n.file.path} class="gdr-pastiglia">
              <LinkNota p={p} nota={n} da={path} />
            </span>
          ))}
        </div>
      )}
      <Appunti p={p} path={path} note={lista(dati.note).map(testo).filter(Boolean)} annota={annota} />
      <GruppoInBreve p={p} sullaMappa={!!davanti} />
      <TracceDelGruppo p={p} />
      <SchermoDeiGiocatori p={p} note={presenti} />
      <Presenti p={p} path={path} persone={persone.filter((n) => !davanti.includes(n))} prendi={annota} />
      <Incarichi p={p} path={path} inGioco={presenti} note={dati.note} annota={annota} />
      {scene.length > 0 && (
        <Elenco
          p={p}
          path={path}
          titolo="Scene"
          chiave="scene"
          spunta="fatta"
          tutte={scene}
          sotto={(v) => <ScenaInGioco p={p} sessione={nota} scaletta={v.testo} fatta={v.si} />}
        />
      )}
      {segreti.length + indizi.length + vicini.length > 0 && (
        <Elenco p={p} path={path} titolo="Segreti e indizi" chiave="segreti" spunta="svelato" tutte={segreti}>
          {indizi.length + vicini.length > 0 && (
            <>
              {indizi.map((n) => (
                <Indizio key={n.file.path} p={p} path={path} nota={n} />
              ))}
              {vicini.map((x) => (
                <Indizio key={x.nota.file.path} p={p} path={path} nota={x.nota} perche={x.perche} sessione={nota} />
              ))}
            </>
          )}
        </Elenco>
      )}
      {minacce.length > 0 && (
        <Sezione p={p} titolo="Orologi">
          {minacce.map(({ nota: n, orologio }) => (
            <Minaccia key={n.file.path} p={p} nota={n} o={orologio} />
          ))}
        </Sezione>
      )}
      <Regole p={p} />
      <div class="gdr-riga gdr-si-aprono">
        <ProveLunghe p={p} path={path} dati={dati} />
        <TempoVero p={p} />
      </div>
      <ScontriPronti p={p} path={path} nota={nota} />
      <Viaggio p={p} prendi={annota} />
      <MosseDelPosto p={p} prendi={annota} />
      <TabelleRapide p={p} prendi={annota} />
      <Generatori p={p} prendi={annota} />
      <Limiti p={p} />
    </>
  );
}

/** Quello di cui a questo tavolo non si parla: a portata d'occhio quando si improvvisa. */
function Limiti({ p }: { p: Nucleo }) {
  const n = p.campagne.attiva() ?? p.indice.mondo(),
    tipo = n && p.config.tipo(n.tipo);
  const righe = ["fuori", "velati"].flatMap((k) => {
    const c = tipo?.campi.find((c) => c.chiave === k),
      cose = lista(n?.fm[k]).map(testo).filter(Boolean);
    return c && cose.length ? [`${c.etichetta}: ${cose.join(", ")}`] : [];
  });
  if (!n || !righe.length) return null;
  return (
    <Sezione p={p} titolo="Limiti del tavolo" chiusa>
      {righe.map((r) => (
        <p key={r}>{r}.</p>
      ))}
      <LinkNota p={p} nota={n} da="" />
    </Sezione>
  );
}

/** Come era finita: si rilegge prima di preparare, e un clic ne fa l'inizio di questa. */
function Ripresa({ p, nota, inizio }: { p: Nucleo; nota: Nota; inizio: ((t: string) => void) | null }) {
  const prima = p.sessioni.precedente(nota);
  const [righe, setRighe] = useState<string[]>([]);
  useEffect(() => {
    let vivo = true;
    if (prima) void p.sessioni.successo(prima).then((x) => vivo && setRighe(x.slice(-RIPRESA)));
    return () => {
      vivo = false;
    };
  }, [prima?.file.path]);
  if (!prima || !righe.length) return null;
  return (
    <Sezione p={p} titolo="Dalla sessione precedente">
      <ul class="gdr-ripresa">
        {righe.map((r, i) => (
          <li key={i}>
            <ConLink p={p} testo={r} da={prima.file.path} />
          </li>
        ))}
      </ul>
      <div class="gdr-riga">
        <LinkNota p={p} nota={prima} da={nota.file.path} />
        {inizio && (
          <button class="gdr-lieve gdr-piccolo" onClick={() => inizio(`L'ultima volta: ${righe.join("; ")}.`)}>
            Usala come scena iniziale
          </button>
        )}
      </div>
    </Sezione>
  );
}
const RIPRESA = 5;

const NASCONO = ["personaggio", "luogo", "fazione", "oggetto"];
/** Chi è stato nominato e non ha una nota: si dice che cos'è, e nasce già collegato. */
function NomiNuovi({ p, nota, righe }: { p: Nucleo; nota: Nota; righe: string[] }) {
  // «Turno delle fazioni», in grassetto, è un titolo del plugin: non è il nome di nessuno.
  const nuovi = nomiPropri(righe.map((r) => r.replace(/\*\*[^*]+\*\*/g, ""))).filter((n) => !p.indice.cerca(n).length);
  if (!nuovi.length) return null;
  return (
    <Sezione p={p} titolo="Nomi nuovi">
      {nuovi.map((n) => (
        <NomeNuovo key={n} p={p} nota={nota} nome={n} che={cheCose(n, righe)} />
      ))}
    </Sezione>
  );
}

/** Se dalle parole attorno si capisce che cos'è, basta un clic; gli altri tipi restano dietro «Altro». */
function NomeNuovo({ p, nota, nome, che }: { p: Nucleo; nota: Nota; nome: string; che: string }) {
  const [tutti, setTutti] = useState(!che),
    tipi = NASCONO.filter((id) => tutti || id === che).flatMap((id) => p.config.tipo(id) ?? []);
  return (
    <div class="gdr-riga">
      <b>{nome}</b> <span class="gdr-piano">crea come</span>
      {tipi.map((t) => (
        <button key={t.id} class="gdr-piccolo" onClick={() => void p.sessioni.nasce(nota, nome, t.id)}>
          <Icona nome={t.icona} /> {t.nome.toLowerCase()}
        </button>
      ))}
      {!tutti && (
        <button class="gdr-lieve gdr-piccolo" aria-label={`Altro tipo per ${nome}`} onClick={() => setTutti(true)}>
          Altro
        </button>
      )}
    </div>
  );
}

/** Al tavolo si scrive di continuo e in fretta: la casella sta in cima, con le ultime righe per ritrovare il filo. */
function Appunti(props: { p: Nucleo; path: string; note: string[]; annota: (t: string) => void }) {
  const { p, path, note, annota } = props;
  const riga = (n: string, i: number) => <Md key={i + n} p={p} testo={n} path={path} classe="gdr-nota" />;
  const prima = Math.max(0, note.length - ULTIME);
  return (
    <Sezione titolo="Appunti">
      <Aggiungi p={p} id={path + "note"} etichetta="Annota un evento" fatto={annota} />
      {note.slice(prima).reverse().map(riga)}
      {prima > 0 && (
        <details>
          <summary>Precedenti ({prima})</summary>
          {note.slice(0, prima).reverse().map(riga)}
        </details>
      )}
    </Sezione>
  );
}
const ULTIME = 3;

/** Quello che si ricordano loro: si incolla dalla chat, e resta separato dagli appunti di chi conduce. */
function DaiGiocatori(props: { p: Nucleo; nota: Nota; righe: string[]; diario: boolean }) {
  const { p, nota, righe, diario } = props;
  const [t, setT] = useState(""),
    path = nota.file.path;
  const sposta = (riga: string, nelRiassunto: boolean) =>
    void p.note.cambiaBlocco(path, "sessione", (d) => {
      const i = lista(oggetto(d.toJS()).giocatori).map(testo).indexOf(riga);
      if (i >= 0) d.deleteIn(["giocatori", i]);
      if (nelRiassunto) aggiungi(d, "scene", { testo: riga, fatta: true });
    });
  return (
    <Sezione p={p} titolo="Appunti dei giocatori" chiusa={!righe.length}>
      <textarea
        rows={t ? 5 : 2}
        aria-label="Appunti dei giocatori da aggiungere"
        placeholder="Messaggi della chat o diario di un giocatore"
        value={t}
        onInput={(e) => setT(e.currentTarget.value)}
      />
      {t.trim() && (
        <button
          class="gdr-inizio"
          onClick={() => {
            setT("");
            void p.sessioni.daiGiocatori(nota, t);
          }}
        >
          <Icona nome="plus" /> Aggiungi agli appunti dei giocatori
        </button>
      )}
      {!righe.length && !t && (
        <p class="gdr-piano">
          I nomi delle note diventano collegamenti. I testi dei giocatori restano separati dagli appunti del master.
        </p>
      )}
      {righe.length > 0 && (
        <label class="gdr-riga">
          <input
            type="checkbox"
            checked={diario}
            onChange={(e) => {
              const si = e.currentTarget.checked;
              void p.note.cambiaBlocco(path, "sessione", (d) => void (si ? d.set("diario", true) : d.delete("diario")));
            }}
          />
          Pubblica nel diario del sito
          {diario && nota.fm.svelata !== true && <small>Visibile quando la sessione è pubblicata.</small>}
        </label>
      )}
      {righe.map((r, i) => (
        <div key={i + r} class="gdr-voce gdr-nota">
          <Md p={p} testo={r} path={path} />
          <button class="gdr-lieve gdr-piccolo" onClick={() => sposta(r, true)}>
            Aggiungi al riassunto
          </button>
          <button class="gdr-x clickable-icon" aria-label="Rimuovi questa riga" onClick={() => sposta(r, false)}>
            <Icona nome="x" />
          </button>
        </div>
      ))}
    </Sezione>
  );
}

function Chiudi({ p, path, nota, dati, scene, segreti, indizi, inGioco }: Props) {
  const annota = (t: string) => void p.note.aggiornaBlocco(path, "sessione", (d) => aggiungi(d, "note", t));
  const tipo = p.config.tipo(nota.tipo);
  const minacce = p.tempo.daSeguire(true);
  const appunti = lista(dati.note).map(testo).filter(Boolean);
  // In grassetto cominciano i turni del mondo e le cose improvvisate, coi loro retroscena: tutti insieme non passano.
  const giocati = appunti.filter((n) => !n.startsWith("**"));
  const trovati = indizi.filter((n) => n.fm.svelato === true).map((n) => n.nome);
  const successo = [...scene, ...segreti].some((v) => v.si) || trovati.length > 0;
  /** Quello che è successo senza essere previsto diventa una scena già fatta: entra nel riassunto, ed esce dagli appunti. */
  const racconta = (...righe: string[]) =>
    void p.note.cambiaBlocco(path, "sessione", (d) => {
      for (const t of righe) diventaScena(d, t);
    });
  const diventaScena = (d: Document, t: string) => {
    const i = lista(oggetto(d.toJS()).note).map(testo).indexOf(t);
    if (i >= 0) d.deleteIn(["note", i]);
    // Da dove viene la riga («(Sessione 2, scontro 1)») serve a chi conduce, non a chi legge il riassunto.
    aggiungi(d, "scene", { testo: t.replace(/ \((?:\[\[[^\]]*scontro[^\]]*\]\]|esagono \d{4})\)$/i, ""), fatta: true });
  };
  const successoFinora = riassumi(nota.nome, dati, trovati, (l) => {
    const f = p.note.risolvi(l, nota.file.path);
    return !!f && p.indice.nota(f.path)?.fm.svelata === true;
  });
  const chi = p.sito.chiSono(successoFinora, path),
    riassunto = [successoFinora, ...(chi.length ? [`Personaggi:\n${chi.map((x) => `- ${x}`).join("\n")}`] : [])].join(
      "\n\n",
    );
  const aperte = { scene: scene.filter((s) => !s.si), segreti: segreti.filter((s) => !s.si) };
  const restano = [...aperte.scene, ...aperte.segreti];
  return (
    <>
      <Sezione titolo="Riassunto per i giocatori">
        {successo ? (
          <>
            <Md p={p} testo={riassunto} path={path} classe="gdr-riassunto" />
            <button onClick={() => void p.invia.testo(riassunto)}>
              <Icona nome={p.invia.condivide ? "share-2" : "copy"} />{" "}
              {p.invia.condivide ? "Condividi con il gruppo" : "Copia per la chat"}
            </button>
          </>
        ) : (
          <p class="gdr-piano">
            Il riassunto si compone selezionando scene e segreti in «Gioca», oppure aggiungendo gli appunti. Le
            informazioni non scoperte sono escluse.
          </p>
        )}
        <Svela p={p} path={path} senzaTesto />
      </Sezione>
      <Bilancio p={p} path={path} dati={dati} />
      {tipo && <Campi p={p} nota={nota} tipo={tipo} />}
      <NelleSchede p={p} nota={nota} dati={dati} />
      <NomiNuovi p={p} nota={nota} righe={[...scene.map((s) => s.testo), ...appunti]} />
      <Sorti p={p} path={path} righe={[...scene.filter((s) => s.si).map((s) => s.testo), ...appunti]} />
      {appunti.length > 0 && (
        <Sezione titolo="Appunti">
          <p class="gdr-piano">
            Visibili solo al master. Compaiono anche nelle note citate, nella sezione «Al tavolo».
          </p>
          {appunti.map((n, i) => (
            <div key={i + n} class="gdr-voce gdr-nota">
              <Md p={p} testo={n} path={path} />
              <button class="gdr-lieve gdr-piccolo" onClick={() => racconta(n)}>
                Aggiungi al riassunto
              </button>
            </div>
          ))}
          {giocati.length > 1 && (
            <button class="gdr-piccolo" onClick={() => racconta(...giocati)}>
              Aggiungi tutti al riassunto
            </button>
          )}
        </Sezione>
      )}
      <DaiGiocatori
        p={p}
        nota={nota}
        righe={lista(dati.giocatori).map(testo).filter(Boolean)}
        diario={dati.diario === true}
      />
      <Sezione p={p} titolo="Orologi">
        <button onClick={() => p.tempo.chiedi()}>
          <Icona nome="hourglass" /> Avanza il tempo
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
      <Sezione p={p} titolo="Questioni aperte">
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
