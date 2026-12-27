// REGOLE AGGIUNTIVE: quello che un tavolo mette sopra il suo gioco, qualunque sia. Una traccia sale o scende e a certe soglie
// pesa; se si spende, è una riserva. Quali valgono lo dice la nota della campagna, e finché non ce n'è una quella del mondo.
import { stringify } from "yaml";
import { leggiCorpo } from "./blocchi";
import { forse } from "./regole";
import { lista, numero, oggetto, testo, type Dati } from "./valori";

export type Traccia = {
  id: string;
  nome: string;
  /** Di ognuno dei giocanti, o una sola per tutti. */
  del: "giocante" | "gruppo";
  massimo: number;
  /** Ognuno ha il suo massimo, scritto nella sua nota. */
  suo: boolean;
  parte: number;
  /** Comincia piena e si consuma: le soglie contano scendendo. */
  scende: boolean;
  soglie: { a: number; testo: string }[];
};
export type Aggiunta = {
  id: string;
  nome: string;
  descrizione: string;
  tracce: Traccia[];
  /** Da farsi a voce alla fine di ogni sessione. */
  domande: string[];
  /** Che cosa dà ogni sì. */
  premio: string;
  /** La sua traccia che sale di uno per ogni sì. */
  vale: string;
};
const ID = /^[a-z][a-z0-9_]*$/;
const CHIAVI = ["id", "nome", "descrizione", "tracce", "domande", "premio", "vale"];
const DI_UNA_TRACCIA = ["nome", "del", "massimo", "suo_massimo", "parte_da", "scende", "soglie"];

export function leggiAggiunta(yaml: string, file: string, guai: string[]): Aggiunta | null {
  let g: Dati;
  try {
    g = leggiCorpo(yaml);
  } catch (e) {
    guai.push(`${file}: ${(e as Error).message}`);
    return null;
  }
  const solo = (d: Dati, chiavi: string[], dove = "") => {
    for (const k of Object.keys(d))
      if (!chiavi.includes(k)) {
        const suo = forse(k, chiavi);
        guai.push(`${file}: ${dove}«${k}» non è riconosciuto${suo && `. Forse «${suo}»?`}`);
      }
  };
  solo(g, CHIAVI);
  const id = testo(g.id);
  if (!ID.test(id)) {
    guai.push(`${file}: manca un id valido, con lettere minuscole, numeri e _`);
    return null;
  }
  const tracce = Object.entries(oggetto(g.tracce)).flatMap(([k, x]): Traccia[] => {
    const t = oggetto(x),
      nome = testo(t.nome) || k,
      massimo = numero(t.massimo) ?? 0;
    solo(t, DI_UNA_TRACCIA, `${k}: `);
    if (!ID.test(k)) guai.push(`${file}: «${k}» non è un nome valido per una traccia: lettere minuscole, numeri e _`);
    else if (!Number.isInteger(massimo) || massimo < 1 || massimo > 999)
      guai.push(`${file}: a «${nome}» serve un massimo, da 1 a 999`);
    else {
      const del = testo(t.del) || "giocante",
        scende = t.scende === true;
      if (del !== "giocante" && del !== "gruppo")
        guai.push(`${file}: «${nome}» è del giocante o del gruppo, non di «${del}»`);
      const soglie = Object.entries(oggetto(t.soglie)).flatMap(([a, d]) => {
        const n = numero(a);
        if (n !== undefined) return [{ a: n, testo: testo(d) }];
        guai.push(`${file}: «${nome}», soglie: «${a}» non è un numero`);
        return [];
      });
      return [
        {
          id: k,
          nome,
          del: del === "gruppo" ? "gruppo" : "giocante",
          massimo,
          suo: t.suo_massimo === true,
          parte: numero(t.parte_da) ?? (scende ? massimo : 0),
          scende,
          soglie: soglie.sort((a, b) => a.a - b.a),
        },
      ];
    }
    return [];
  });
  const vale = testo(g.vale);
  if (vale && !tracce.some((t) => t.id === vale)) guai.push(`${file}: vale «${vale}», che non è una sua traccia`);
  return {
    id,
    nome: testo(g.nome) || id,
    descrizione: testo(g.descrizione),
    tracce,
    domande: lista(g.domande).map(testo).filter(Boolean),
    premio: testo(g.premio),
    vale: tracce.some((t) => t.id === vale) ? vale : "",
  };
}

/** A che punto è una traccia in questa nota, e che cosa comporta. */
export function stato(t: Traccia, fm: Dati): { ora: number; massimo: number; pesa: string } {
  const sue = oggetto(fm.tracce),
    massimo = Math.max(1, (t.suo && numero(sue[`${t.id}_max`])) || t.massimo),
    // Chi ha un massimo suo comincia da quello, se la traccia parte piena.
    parte = t.scende && t.parte === t.massimo ? massimo : Math.min(t.parte, massimo),
    ora = Math.max(0, Math.min(massimo, numero(sue[t.id]) ?? parte)),
    soglia = t.scende ? t.soglie.find((s) => ora <= s.a) : t.soglie.filter((s) => ora >= s.a).at(-1);
  return { ora, massimo, pesa: soglia?.testo ?? "" };
}
/** Scrive un valore, o lo toglie. Una nota senza più tracce torna com'era. */
export function segna(fm: Dati, chiave: string, n: number | null): void {
  const sue = { ...oggetto(fm.tracce) };
  if (n === null) delete sue[chiave];
  else sue[chiave] = n;
  if (Object.keys(sue).length) fm.tracce = sue;
  else delete fm.tracce;
}

/** Una regola con una sola traccia, da poche risposte. */
export type BozzaAggiunta = {
  nome: string;
  del: Traccia["del"];
  massimo: string;
  scende: boolean;
  /** Una per riga: «6: si vede da fuori». */
  soglie: string;
};
export function scriviAggiunta(b: BozzaAggiunta, id: string): string {
  const soglie = b.soglie.split("\n").flatMap((r): [number, string][] => {
    const m = /^\s*(\d+)\s*[:.)\-–]?\s*(\S.*)$/.exec(r);
    return m ? [[Number(m[1]), m[2]!.trim()]] : [];
  });
  const nome = b.nome.trim();
  return stringify(
    {
      id,
      nome,
      tracce: {
        [id]: {
          nome,
          ...(b.del === "gruppo" && { del: "gruppo" }),
          massimo: Math.max(1, Math.min(999, Math.floor(numero(b.massimo) ?? 5))),
          ...(b.scende && { scende: true }),
          ...(soglie.length && { soglie: Object.fromEntries(soglie) }),
        },
      },
    },
    { lineWidth: 0 },
  );
}
