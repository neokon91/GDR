// Leggere l'SRD: i file, i nomi delle voci, e le piccole cose che servono a scriverle in italiano.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

const SRD = "contenuti/srd";
const leggi = (dir, est) =>
  readdirSync(join(SRD, dir), { recursive: true })
    .filter((f) => f.endsWith(est))
    .sort()
    .map((f) => {
      const t = readFileSync(join(SRD, dir, f), "utf8"),
        m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(t);
      return m ? { ...parse(m[1]), corpo: m[2] } : est === ".yaml" ? parse(t) : null;
    })
    .filter((x) => x?.id && x?.nome);

// Ogni voce per nome: i collegamenti e gli id dentro i testi diventano parole.
const nomi = new Map();
for (const est of [".yaml", ".md"])
  for (const v of leggi(".", est)) {
    nomi.set(v.id, v.nome);
    nomi.set(v.id.split(".").slice(1).join("."), v.nome);
    nomi.set(v.id.split(".").pop(), v.nome);
  }
// Nella fonte qualche parola ha perso l'accento: queste non hanno un'altra lettura.
const SENZA =
  /(?<!\p{L})(puo|piu|gia|cosi|perche|poiche|finche|(?:veloc|capac|abil|divin|furtiv|oscur|opportun|quant|ent|modal|profond|invisibil|immun|vulnerabil|affin|rapid|penal|possibil|qual|prior|attiv|inferm|mostruos|probabil|personal|miscibil|ident|rar|disponibil|ripetibil|grav|mobil|integr|agil|pluriabil)ita|difficolta)(?!\p{L})/giu;
export const accenti = (t) =>
  t.replace(SENZA, (p) => p.slice(0, -1) + { a: "à", e: "é", i: "ì", o: "ò", u: "ù" }[p.at(-1)]);
export const parole = (v) =>
  String(v)
    .replace(/^dnd\.[\w-]+\./, "")
    .replace(/[_-]/g, " ")
    .trim();
export const prosa = (t) =>
  String(t ?? "")
    .replace(
      /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
      (_, id, alias) =>
        alias ?? (nomi.get(id) ?? nomi.get(id.split("/").pop()) ?? parole(id.split("/").pop())).toLowerCase(),
    )
    .replace(/^\w+:[ \t]*$/gm, "")
    .replace(/ \|$/gm, (m, i, s) => (s.slice(s.lastIndexOf("\n", i) + 1).startsWith("|") ? m : ""))
    .replace(/[ \t]{2,}/g, " ")
    .replace(/([a-zà-ù])-\n?\s?pol/g, "$1pol")
    .trim();
export const metri = (n) => (typeof n === "number" ? `${String(n).replace(".", ",")} m` : parole(n));
export const segno = (n) => (n >= 0 ? `+${n}` : `${n}`);
export const elenco = (v) =>
  (Array.isArray(v) ? v : [v])
    .map((x) =>
      typeof x !== "object"
        ? parole(x)
        : x.scelta
          ? `a scelta (${parole(x.scelta)})`
          : x.tipo && x.condizione
            ? `${parole(x.tipo)} (${x.condizione})`
            : `${x}`,
    )
    .join(", ");
export const nome = (id) => nomi.get(id) ?? nomi.get(String(id).split(".").pop()) ?? parole(id);
export const nomiDi = (v) => (v ?? []).map((x) => x.nome).join(", ");
export const righe = (coppie) =>
  coppie
    .filter(([, v]) => v !== undefined && v !== "" && v !== false && v !== null)
    .map(([k, v]) => `**${k}** ${v}`)
    .join("\n");
export const numero = (n) =>
  String(n)
    .replace(".", ",")
    .replace(/\B(?=(\d{3})+$)/g, ".");
export const tutti = (dir) => [...leggi(dir, ".yaml"), ...leggi(dir, ".md")];
