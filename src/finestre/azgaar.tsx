/** @file Finestra di importazione e sincronizzazione di una mappa di Azgaar. */
import { Modal, Notice, Platform } from "obsidian";
import { render } from "preact";
import { useMemo, useState } from "preact/hooks";
import { nascite, type Scelte } from "../cuore/azgaar/nascite";
import type Nucleo from "../main";
import { SITO, type Aperta, type Esito } from "../servizi/azgaar";
import { Conferma } from "./conferma";

/** Importazione della mappa e successivi aggiornamenti. */
export class FinestraAzgaar extends Modal {
  constructor(private p: Nucleo) {
    super(p.app);
  }
  onOpen() {
    this.setTitle("Mappa di Azgaar");
    const chiudi = () => this.close();
    render(
      this.p.azgaar.registro ? <AlPasso p={this.p} chiudi={chiudi} /> : <Importa p={this.p} chiudi={chiudi} />,
      this.contentEl,
    );
    // Evita che un pulsante riceva il focus all'apertura.
    window.setTimeout(() => (activeDocument.activeElement as HTMLElement | null)?.blur());
  }
  onClose() {
    render(null, this.contentEl);
  }
}

/** Selezione e lettura di un file dal dispositivo. */
function ScegliMappa({ p, nome, fatto }: { p: Nucleo; nome: string; fatto: (a: Aperta) => void }) {
  const [male, setMale] = useState(""),
    [via, setVia] = useState(false);
  const apri = async (f: File) => {
    setVia(true);
    const a = await p.azgaar.leggi(f.name, await f.arrayBuffer());
    setVia(false);
    if (typeof a === "string") return setMale(a);
    setMale("");
    fatto(a);
  };
  return (
    <>
      <label class="gdr-scegli-file" data-spento={via || undefined}>
        {via ? "Lettura della mappa…" : nome}
        <input
          type="file"
          // Su dispositivi mobili il filtro per estensione renderebbe il file non selezionabile.
          accept={Platform.isMobile ? undefined : ".map,.json,.gz"}
          disabled={via}
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            if (f) void apri(f);
          }}
        />
      </label>
      {male && <p class="gdr-errore">{male}</p>}
    </>
  );
}

const quante = (n: number, una: string, tante: string) => `${n} ${n === 1 ? una : tante}`;

function Importa({ p, chiudi, gia }: { p: Nucleo; chiudi: () => void; gia?: { aperta: Aperta; scelte: Scelte } }) {
  const [a, setA] = useState<Aperta | null>(gia?.aperta ?? null),
    [s, setS] = useState<Scelte | null>(gia?.scelte ?? null),
    [conto, setConto] = useState("");
  const m = a?.mappa,
    profondo = p.azgaar.puo("cultura");
  const nn = useMemo(
    // Dopo la prima importazione sono conteggiati solo gli elementi mancanti.
    () => (m && s ? nascite(m, s).filter((x) => !p.azgaar.registro?.cose[x.id]) : []),
    [m, s],
  );
  const quanti = (...che: string[]) => nn.filter((x) => che.includes(x.id.split(":")[0]!)).length;
  if (!m || !s)
    return (
      <div class="gdr gdr-crea">
        <p>
          Una mappa creata con{" "}
          <a class="external-link" href={SITO}>
            Fantasy Map Generator di Azgaar
          </a>{" "}
          può essere importata nel mondo: regni, città e rapporti diventano note collegate tra loro.
        </p>
        <p class="gdr-piano">
          Nel sito: «Save», poi «machine». Il file scaricato ha estensione <code>.map</code>.
        </p>
        <ScegliMappa
          p={p}
          nome="Scegli il file della mappa"
          fatto={(x) => {
            const { regni, citta } = x.mappa;
            setA(x);
            setS({
              regni: Math.min(8, regni.length),
              citta: Math.min(24, citta.length),
              province: false,
              culture: profondo,
              fedi: p.azgaar.puo("divinita"),
              segni: false,
              storia: false,
            });
          }}
        />
      </div>
    );
  const numero = (nome: string, k: "regni" | "citta", max: number, aiuto: string) => (
    <label class="gdr-importa-quanti">
      <b>{nome}</b>
      <input
        type="range"
        min={k === "regni" ? 1 : 0}
        max={Math.min(max, 300)}
        value={s[k]}
        onInput={(e) => setS({ ...s, [k]: Number(e.currentTarget.value) })}
      />
      <span>
        {s[k]} su {max}
      </span>
      <small>{aiuto}</small>
    </label>
  );
  const anche = (nome: string, k: "province" | "culture" | "fedi" | "segni" | "storia", aiuto: string) => (
    <label>
      <input type="checkbox" checked={!!s[k]} onChange={(e) => setS({ ...s, [k]: e.currentTarget.checked })} /> {nome}{" "}
      <small>{aiuto}</small>
    </label>
  );
  const inoltre = [
    [quanti("provincia"), "provincia", "province"] as const,
    [quanti("segno"), "luogo notevole", "luoghi notevoli"] as const,
    [quanti("evento"), "evento storico", "eventi storici"] as const,
  ].flatMap(([n, una, tante]) => (n ? [quante(n, una, tante)] : []));
  const importa = async (e: Event) => {
    e.preventDefault();
    if (conto || !a) return;
    setConto("Importazione…");
    try {
      const conta = (n: number, di: number) => setConto(`${n} note su ${di}…`),
        esito = gia ? await p.azgaar.prendi(s, conta) : await p.azgaar.importa(a, s, conta);
      new Notice(typeof esito === "string" ? esito : racconta(esito), 8000);
      chiudi();
      if (gia) return;
      const mondo = await p.notaMondo();
      if (mondo) await p.note.apri(mondo);
    } catch (x) {
      console.error("GDR, Azgaar", x);
      if (!gia) p.azgaar.registro = null;
      setConto("");
      new Notice(
        "Importazione interrotta. Le note già create restano: ripetendo l'operazione si riprende da quel punto.",
      );
    }
  };
  return (
    <form class="gdr gdr-crea" onSubmit={(e) => void importa(e)}>
      <p>
        <b>{m.nome || a.nome}</b>: {quante(m.regni.length, "regno", "regni")},{" "}
        {quante(m.citta.length, "città", "città")}.{" "}
        {gia
          ? "Le note esistenti restano invariate."
          : "Indicare quanto importare. Il resto si può aggiungere in seguito."}
      </p>
      {!m.terra && (
        <p class="gdr-errore">
          Il file non contiene il terreno: mancheranno l'immagine della mappa, il clima e gli esagoni. Per includerli,
          salvare da Azgaar in formato <code>.map</code>.
        </p>
      )}
      {m.regni.length > 0 &&
        numero("Regni", "regni", m.regni.length, "In ordine di popolazione. Per ognuno si creano territorio e governo")}
      {numero("Città", "citta", m.citta.length, "Prima le capitali dei regni importati, poi le città più popolose")}
      <fieldset>
        <legend>
          <b>Altri elementi</b>
        </legend>
        {profondo && m.culture.length > 0 && anche("Culture", "culture", "Popoli dei regni importati")}
        {p.azgaar.puo("divinita") && m.fedi.length > 0 && anche("Fedi", "fedi", "Divinità e relativi culti")}
        {m.province.length > 0 && anche("Province", "province", "Suddivisioni dei regni importati")}
        {m.segni.length > 0 && anche("Luoghi notevoli", "segni", "Rovine, vulcani, locande, miniere")}
        {m.eventi.length > 0 && anche("Storia", "storia", "Guerre, battaglie, alleanze e vassallaggi, con le date")}
      </fieldset>
      <p class="gdr-piano">
        {nn.length === 1 ? "Sarà creata" : "Saranno create"} {quante(nn.length, "nota", "note")}
        {inoltre.length > 0 && `, di cui ${inoltre.join(", ")}`}. I nomi sono quelli della mappa. Una nota esistente con
        lo stesso nome viene collegata, senza crearne una nuova.
      </p>
      <div class="modal-button-container">
        <button type="submit" class="mod-cta" disabled={!!conto || !nn.length}>
          {conto || "Importa"}
        </button>
        <button type="button" disabled={!!conto} onClick={chiudi}>
          Annulla
        </button>
      </div>
    </form>
  );
}

const elenca = (nn: string[]) =>
  nn.length > 6 ? `${nn.slice(0, 6).join(", ")} e altre ${nn.length - 6}` : nn.join(", ");
function racconta({ nate, trovate, cambiate, sparite }: Esito): string {
  const righe = [
    ...(nate ? [`${quante(nate, "nota nuova", "note nuove")}.`] : []),
    ...(trovate.length ? [`Già presenti, ora collegate alla mappa: ${elenca(trovate)}.`] : []),
    ...(cambiate.length ? [`Aggiornate: ${elenca(cambiate)}.`] : []),
    ...(sparite.length ? [`Non più presenti sulla mappa, note conservate: ${elenca(sparite)}.`] : []),
  ];
  return righe.join(" ") || "Le note sono già aggiornate alla mappa.";
}

function AlPasso({ p, chiudi }: { p: Nucleo; chiudi: () => void }) {
  const az = p.azgaar,
    file = az.file(),
    note = az.note();
  const [lavoro, setLavoro] = useState(""),
    [, ridisegna] = useState(0),
    [altri, setAltri] = useState<{ aperta: Aperta; scelte: Scelte } | null>(null);
  if (altri) return <Importa p={p} chiudi={chiudi} gia={altri} />;
  const cambi = [...az.daRiportare()];
  const fai = async (che: string, fn: () => Promise<string>) => {
    setLavoro(che);
    try {
      new Notice(await fn(), 10000);
    } catch (e) {
      console.error("GDR, Azgaar", e);
      new Notice(`Operazione non riuscita: ${(e as Error).message}`);
    }
    setLavoro("");
    ridisegna((n) => n + 1);
  };
  const aggiorna = () =>
    fai("Aggiornamento delle note…", async () => {
      const e = await az.aggiorna((n, di) => setLavoro(`${n} note su ${di}…`));
      return typeof e === "string" ? e : racconta(e);
    });
  return (
    <div class="gdr gdr-crea gdr-al-passo">
      {file ? (
        <p>
          La mappa è in <code>{file.path}</code>, con {quante(note.size, "nota collegata", "note collegate")}.
          {Platform.isDesktop && (
            <>
              {" "}
              <button type="button" class="gdr-quieto" onClick={() => az.mostraFile()}>
                Mostra il file
              </button>
            </>
          )}
        </p>
      ) : (
        <p class="gdr-errore">Il file della mappa non è più nel vault.</p>
      )}
      {file && az.affiancabile && (
        <button
          type="button"
          disabled={!!lavoro}
          title="Con il plugin Fantasy Map Generator: un clic sulla mappa apre la nota corrispondente"
          onClick={() =>
            void az.affianca().then((male) => {
              if (male) new Notice(male);
              else chiudi();
            })
          }
        >
          Apri la mappa accanto alle note
        </button>
      )}
      <section>
        <h3>Dalla mappa alle note</h3>
        <p class="gdr-piano">
          La mappa è stata modificata su{" "}
          <a class="external-link" href={SITO}>
            Azgaar
          </a>
          ? Sostituire quel file o selezionare quello nuovo. I testi scritti nelle note non vengono modificati.
        </p>
        {az.diversa ? (
          <button type="button" class="mod-cta" disabled={!!lavoro} onClick={() => void aggiorna()}>
            {lavoro || "Mappa modificata: aggiorna le note"}
          </button>
        ) : (
          file && (
            <ScegliMappa
              p={p}
              nome="Scegli il file nuovo"
              fatto={(a) =>
                void az.sostituisci(a).then((male) => {
                  if (male) new Notice(male);
                  else if (!az.diversa) new Notice("Identica a quella già presente.");
                  else return aggiorna();
                })
              }
            />
          )
        )}
        {file && !az.diversa && (
          <button
            type="button"
            disabled={!!lavoro}
            onClick={() =>
              void az.aperta().then((aperta) => {
                if (typeof aperta === "string") new Notice(aperta);
                else setAltri({ aperta, scelte: az.registro!.scelte });
              })
            }
          >
            Importa altri regni e città…
          </button>
        )}
      </section>
      <section>
        <h3>Dalle note alla mappa</h3>
        {cambi.length === 0 ? (
          <p class="gdr-piano">
            Riporta nella mappa i nomi delle note e le frasi «In breve» modificati. Confini, strade e terreno si
            modificano su Azgaar.
          </p>
        ) : (
          <>
            <ul>
              {cambi.slice(0, 8).map(([id, c]) => (
                <li key={id}>
                  {c.nome ? (
                    <>
                      {az.registro?.cose[id]?.scritto} diventa <b>{c.nome}</b>
                    </>
                  ) : (
                    <>
                      <b>{note.get(id)?.nome}</b>: la frase
                    </>
                  )}
                </li>
              ))}
              {cambi.length > 8 && <li>e altre {cambi.length - 8}</li>}
            </ul>
            <button
              type="button"
              class={az.diversa ? "" : "mod-cta"}
              disabled={!!lavoro || !file}
              onClick={() =>
                void fai("Scrittura della mappa…", async () => {
                  const n = await az.riporta();
                  return typeof n === "string"
                    ? n
                    : `${quante(n, "cambiamento è", "cambiamenti sono")} nella mappa. Su Azgaar si apre con «Load», poi «machine». La versione precedente è in _gdr/copie.`;
                })
              }
            >
              {lavoro || "Salva le modifiche nella mappa"}
            </button>
          </>
        )}
      </section>
      <section>
        <button
          type="button"
          class="gdr-quieto"
          disabled={!!lavoro}
          onClick={() =>
            new Conferma(
              p.app,
              "Rimuovere l'importazione?",
              [
                "Le note mai modificate e il file della mappa sono spostati nel cestino. Quelle modificate restano.",
                "Consente di ripetere l'importazione con un'altra mappa o altre opzioni.",
              ],
              "Rimuovi",
              () =>
                void az.togli().then(({ tolte, rimaste }) => {
                  new Notice(
                    `${quante(tolte, "nota è", "note sono")} nel cestino.${rimaste.length ? ` Restano: ${elenca(rimaste)}.` : ""}`,
                    8000,
                  );
                  chiudi();
                }),
            ).open()
          }
        >
          Rimuovi l'importazione…
        </button>
      </section>
    </div>
  );
}
