/** @file Passaggi della procedura guidata di creazione di un personaggio. */
import { useEffect, useRef } from "preact/hooks";
import { intuito, type Voce } from "../cuore/catalogo";
import { distribuisci, scambia, type Metodo, type Creazione as Regole } from "../cuore/creazione";
import { conSegno, modificatore } from "../cuore/giocante";
import { sottoclassi } from "../cuore/progressione";
import { SceltaAumento } from "../viste/aumento";
import { Icona } from "../viste/comuni";
import type { Stato } from "./creazione-stato";

const NOMI: Record<Metodo, [string, string]> = {
  serie: ["Serie standard", "Punteggi predefiniti da assegnare alle caratteristiche."],
  punti: ["Acquisto a punti", "Ogni punteggio ha un costo, entro un totale di punti."],
  tiro: ["Tiro dei dadi", "Punteggi tirati con i dadi, da assegnare alle caratteristiche."],
};
const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Props = { s: Stato };
/** `c`: regole di creazione del gioco selezionato. */
type ConRegole = Props & { c: Regole };

type PropsElenco = {
  id: string;
  etichetta: string;
  valore: string;
  cambia: (v: string) => void;
  voci: Voce[];
  aiuto: string;
};
/** Casella con le voci del catalogo; un nome incompleto è completato all'uscita. */
function DalCatalogo({ id, etichetta, valore, cambia, voci, aiuto }: PropsElenco) {
  return (
    <label>
      <span>{etichetta}</span>
      <input
        type="text"
        list={`gdr-${id}`}
        value={valore}
        placeholder={aiuto}
        onInput={(e) => cambia(e.currentTarget.value)}
        onChange={(e) => {
          const intero = intuito(
            voci.map((x) => x.nome),
            e.currentTarget.value,
          );
          if (intero !== valore) cambia(intero);
        }}
      />
      <datalist id={`gdr-${id}`}>
        {voci.map((x) => (
          <option key={x.id} value={x.nome} />
        ))}
      </datalist>
    </label>
  );
}

/** Nome, giocatore e voci del catalogo. */
export function PassoIdentita({ s }: Props) {
  const {
    conClasse,
    genere,
    nome,
    setNome,
    giocatore,
    setGiocatore,
    classe,
    cambiaClasse,
    laSpecie,
    setSpecie,
    ilBackground,
    setBackground,
    livello,
    setLivello,
    classi,
    specie,
    background,
    voci,
    conSottoclasse,
    sottoclasse,
    setSottoclasse,
    sconosciuti,
    p,
    nota,
  } = s;
  const campoNome = useRef<HTMLInputElement>(null);
  // Imposta il cursore sul nome, invece che sulla prima linguetta come da comportamento predefinito di Obsidian.
  useEffect(() => {
    if (nota) return;
    const t = window.setTimeout(() => {
      // Il cursore non viene spostato se un altro campo è attivo.
      const scrive = activeDocument.activeElement?.matches("input, textarea, select");
      if (!scrive) campoNome.current?.focus();
    }, 50);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div class="gdr-modulo">
      <label>
        <span>Nome</span>
        <span class="gdr-riga">
          <input
            ref={campoNome}
            type="text"
            value={nome}
            disabled={!!nota}
            onInput={(e) => setNome(e.currentTarget.value)}
          />
          {!nota && (
            <button class="gdr-x clickable-icon" aria-label="Genera un nome" onClick={() => setNome(p.qui.dal("nome"))}>
              <Icona nome="dices" />
            </button>
          )}
        </span>
      </label>
      {genere === "giocante" && (
        <label>
          <span>Giocatore</span>
          <input
            type="text"
            value={giocatore}
            placeholder="Chi lo gioca"
            onInput={(e) => setGiocatore(e.currentTarget.value)}
          />
        </label>
      )}
      {conClasse && (
        <>
          <DalCatalogo
            id="classe"
            etichetta="Classe"
            valore={classe}
            cambia={cambiaClasse}
            voci={classi}
            aiuto="Es. Guerriero"
          />
          <DalCatalogo
            id="specie"
            etichetta="Specie"
            valore={laSpecie}
            cambia={setSpecie}
            voci={specie}
            aiuto="Es. Nano"
          />
          <DalCatalogo
            id="background"
            etichetta="Background"
            valore={ilBackground}
            cambia={setBackground}
            voci={background}
            aiuto="Es. Soldato"
          />
          <label>
            <span>Livello</span>
            <input type="number" min={1} max={20} value={livello} onInput={(e) => setLivello(e.currentTarget.value)} />
          </label>
          {conSottoclasse && (
            <label>
              <span>Sottoclasse</span>
              <select class="dropdown" value={sottoclasse} onChange={(e) => setSottoclasse(e.currentTarget.value)}>
                <option value="">scegli…</option>
                {sottoclassi(voci, classe).map((x) => (
                  <option key={x.id} value={x.nome}>
                    {x.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
          {sconosciuti.length > 0 && (
            <p class="gdr-piano" aria-live="polite">
              {sconosciuti.map((x) => `«${x}»`).join(", ")}: non {sconosciuti.length === 1 ? "è" : "sono"} nel catalogo,
              e la scheda ne tiene solo il nome.
            </p>
          )}
          <small class="gdr-piano">
            Le voci del catalogo compilano la scheda automaticamente. Classi, specie e background mancanti si aggiungono
            da «Catalogo», «Aggiungi un contenuto».
          </small>
        </>
      )}
    </div>
  );
}

/** Scelta del metodo per i punteggi. */
function Metodi({ s, c }: ConRegole) {
  const { possibili, metodo, scegliMetodo } = s;
  return (
    <div class="gdr-metodi" role="radiogroup" aria-label="Metodo per i punteggi">
      {possibili.map((k) => (
        <button key={k} role="radio" aria-checked={metodo === k} onClick={() => scegliMetodo(k)}>
          <b>{NOMI[k][0]}</b>
          <small>
            {NOMI[k][1]} {k === "tiro" && `(${c.tiro.replace("kh", " tenendo i migliori ")})`}
          </small>
        </button>
      ))}
    </div>
  );
}

/** Punteggi tirati, con i dadi scartati. */
function Tiri({ s }: Props) {
  const { tirati, tiraTutti } = s;
  return (
    <div class="gdr-riga">
      {tirati.map((t, k) => (
        <span key={k} class="gdr-tirato">
          <b>{t.valore}</b>{" "}
          <small>
            {t.dadi.map((d, j) => (
              <span key={j} class={d.tenuto ? "" : "gdr-scartato"}>
                {d.valore}
              </span>
            ))}
          </small>
        </span>
      ))}
      <button class="gdr-piccolo" onClick={tiraTutti}>
        <Icona nome="dices" /> Tira di nuovo
      </button>
    </div>
  );
}

/** Punti ancora da spendere. */
function PuntiRimasti({ s, c }: ConRegole) {
  const { classe, setBase, resta, troppo, vClasse } = s;
  return (
    <p class={troppo ? "gdr-errore" : ""} aria-live="polite">
      Punti rimasti: <b>{resta}</b> su {c.punti!.totale}{" "}
      {/* La serie predefinita ha lo stesso costo del totale dei punti disponibili. */}
      {c.serie.length > 0 && (
        <button class="gdr-piccolo" onClick={() => setBase(distribuisci(c, c.serie, classe, vClasse))}>
          Proponi una distribuzione
        </button>
      )}
    </p>
  );
}

/** Un punteggio per caratteristica, con il valore finale. */
function Punteggi({ s, c }: ConRegole) {
  const { m, metodo, base, setBase, setAMano, finiti } = s;
  return (
    <div class="gdr-punteggi">
      {c.caratteristiche.map((k) => {
        const campo = m!.campi.personaggio?.find((x) => x.chiave === k),
          fine = finiti[k]!,
          mod = m!.regole.giocante.modificatori.includes(k) ? modificatore(fine) : undefined,
          valori =
            metodo === "punti"
              ? Object.keys(c.punti!.costi)
                  .map(Number)
                  .sort((x, y) => x - y)
              : [...new Set(Object.values(base))].sort((x, y) => y - x);
        return (
          <label key={k}>
            <span>{campo?.etichetta ?? maiuscola(k)}</span>
            <select
              class="dropdown"
              value={base[k]}
              onChange={(e) => {
                const v = Number(e.currentTarget.value);
                setAMano(true);
                setBase(metodo === "punti" ? { ...base, [k]: v } : scambia(base, k, v));
              }}
            >
              {valori.map((v) => (
                <option key={v} value={v}>
                  {v}
                  {metodo === "punti" && ` (${c.punti!.costi[String(v)]})`}
                </option>
              ))}
            </select>
            <small>
              {fine !== base[k] && `diventa ${fine}`} {mod !== undefined && <b>{conSegno(mod)}</b>}
            </small>
          </label>
        );
      })}
    </div>
  );
}

/** Distribuzione degli aumenti del background. */
function AumentiDelBackground({ s, c }: ConRegole) {
  const { modo, setModo, modoOra, fra, aChi, setDove, vBackground } = s;
  return (
    <div class="gdr-riga">
      <span>Aumenti{vBackground ? ` di ${vBackground.nome}` : " del background"}</span>
      <select
        class="dropdown"
        aria-label="Distribuzione degli aumenti"
        value={modo}
        onChange={(e) => {
          setModo(Number(e.currentTarget.value));
          setDove([]);
        }}
      >
        {c.aumenti.map((x, k) => (
          <option key={k} value={k}>
            {x.map((n) => `+${n}`).join(", ")}
          </option>
        ))}
      </select>
      {modoOra.map((quanto, k) => (
        <label key={k}>
          +{quanto} a{" "}
          <select
            class="dropdown"
            aria-label={`Caratteristica con +${quanto}`}
            value={aChi(k)}
            onChange={(e) => {
              const nuovo = modoOra.map((_, j) => aChi(j)),
                v = e.currentTarget.value,
                altro = nuovo.indexOf(v);
              // I due aumenti riguardano caratteristiche diverse.
              if (altro >= 0 && altro !== k) nuovo[altro] = nuovo[k] ?? "";
              nuovo[k] = v;
              setDove(nuovo);
            }}
          >
            <option value="">scegli…</option>
            {fra.map((x) => (
              <option key={x} value={x}>
                {maiuscola(x)}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

/** Armatura e scudo iniziali. */
function Protezioni({ s }: Props) {
  const { armature, armatura, setArmatura, scudo, setScudo } = s;
  return (
    <div class="gdr-riga">
      <label>
        Armatura{" "}
        <select class="dropdown" value={armatura} onChange={(e) => setArmatura(e.currentTarget.value)}>
          <option value="">nessuna</option>
          {armature.map((x) => (
            <option key={x.id} value={x.nome}>
              {x.nome}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input type="checkbox" checked={scudo} onChange={(e) => setScudo(e.currentTarget.checked)} /> Scudo
      </label>
    </div>
  );
}

/** Abilità previste dalla classe; quelle del background sono già incluse. */
function Abilita({ s }: Props) {
  const { vBackground, sceglie, sa, abilita, setAbilita } = s;
  if (!sceglie?.quante) return null;
  return (
    <fieldset class="gdr-abilita">
      <legend>
        Abilità: scegline {sceglie.quante} <small>({abilita.length} scelte)</small>
      </legend>
      {sceglie.fra.map((x) => {
        const suo = sa.includes(x),
          scelta = abilita.includes(x);
        return (
          <label key={x} title={suo ? `Già dal background ${vBackground?.nome}` : ""}>
            <input
              type="checkbox"
              checked={suo || scelta}
              disabled={suo || (!scelta && abilita.length >= sceglie.quante)}
              onChange={() => setAbilita(scelta ? abilita.filter((y) => y !== x) : [...abilita, x])}
            />{" "}
            {maiuscola(x)}
          </label>
        );
      })}
    </fieldset>
  );
}

export function PassoPunteggi({ s, c }: ConRegole) {
  const { armature, conClasse, daSalire, m, metodo, p, saliti, setSaliti } = s;
  return (
    <>
      <Metodi s={s} c={c} />
      {metodo === "tiro" && <Tiri s={s} />}
      {metodo === "punti" && <PuntiRimasti s={s} c={c} />}
      {metodo && <Punteggi s={s} c={c} />}
      {metodo && c.aumenti.length > 0 && <AumentiDelBackground s={s} c={c} />}
      {daSalire.map((l) => (
        <SceltaAumento
          key={l}
          p={p}
          c={c}
          livello={l}
          dono={l === m?.regole.livelli?.dono}
          valore={saliti[l] ?? { dove: [], talento: "" }}
          cambia={(x) => setSaliti({ ...saliti, [l]: x })}
        />
      ))}
      {metodo && conClasse && armature.length > 0 && <Protezioni s={s} />}
      {metodo && <Abilita s={s} />}
      {!metodo && <p class="gdr-piano">Se i punteggi sono già stati definiti, saltare questo passaggio.</p>}
    </>
  );
}
