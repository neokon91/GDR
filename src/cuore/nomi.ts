// NOMI NUOVI: chi è stato nominato in un appunto scritto in fretta e non ha ancora una nota.

const PAROLA = /[\p{L}'’]+/gu;
const PARTICELLE = new Set([
  "di",
  "del",
  "della",
  "dello",
  "dei",
  "degli",
  "delle",
  "da",
  "dal",
  "il",
  "la",
  "lo",
  "l",
  "e",
]);
const grande = (x: string) => /^\p{Lu}\p{Ll}+/u.test(x);
const VERBO = /(ano|ono|ate|ete|ite|iamo|ava|eva|iva)$/;
/** «PF», «CD», i giorni e i mesi cominciano grandi, ma non sono nessuno. */
const NESSUNO = /^(Lunedì|Martedì|Mercoledì|Giovedì|Venerdì|Sabato|Domenica|Dungeon|Master|Atlas)$/;

/**
 * I nomi propri di queste righe, una volta ciascuno: parole maiuscole di seguito, anche con una particella in mezzo
 * («Oreste del Molo»). La prima parola di una frase è maiuscola comunque: conta solo se il nome continua, o se torna altrove.
 */
export function nomiPropri(righe: string[]): string[] {
  const certi = new Set<string>(),
    incerti = new Set<string>();
  for (const riga of righe) {
    const t = riga.replace(/\[\[[^\]]*\]\]/g, (x) => " ".repeat(x.length));
    const parole = [...t.matchAll(PAROLA)].map((m) => ({ x: m[0], i: m.index }));
    for (let k = 0; k < parole.length; k++) {
      if (!grande(parole[k]!.x) || NESSUNO.test(parole[k]!.x)) continue;
      // «Incontrano Berta»: il verbo a inizio frase non fa parte del nome.
      if (/(^|[.!?:]\s*)$/.test(t.slice(0, parole[k]!.i)) && VERBO.test(parole[k]!.x)) continue;
      let fine = k;
      const attaccate = (a: number, b: number) =>
        /^\s$/.test(t.slice(parole[a]!.i + parole[a]!.x.length, parole[b]!.i));
      for (;;) {
        const a = fine + 1,
          b = fine + 2;
        if (parole[a] && attaccate(fine, a) && grande(parole[a].x)) fine = a;
        else if (
          parole[b] &&
          attaccate(fine, a) &&
          attaccate(a, b) &&
          PARTICELLE.has(parole[a]!.x) &&
          parole[a]!.x !== "e" &&
          grande(parole[b].x)
        )
          fine = b;
        else break;
      }
      const nome = t.slice(parole[k]!.i, parole[fine]!.i + parole[fine]!.x.length);
      const prima = /(^|[.!?:]\s*)$/.test(t.slice(0, parole[k]!.i));
      (prima && fine === k ? incerti : certi).add(nome);
      k = fine;
    }
  }
  const tutti = righe.join("\n");
  for (const n of incerti) if (new RegExp(`[\\p{L},] ${n}(?![\\p{L}])`, "u").test(tutti)) certi.add(n);
  return [...certi];
}

const TITOLI =
  /^(capitan[oa]?|re|regina|princip(e|essa)|duca|duchessa|cont(e|essa)|baron(e|essa)|marches[ea]|lord|lady|sir|ser|messer|monna|madonna|don|donna|frate|fra|suor|madre|padre|fratello|sorella|mastr[oa]|signor[ae]?|maestr[oa]|dottor(e|essa)?|general[e]?|sergente|comandante|colonnello|tenente|sindac[oa]|vescovo|abate|badessa|zi[oa]|vecchi[oa]|san|sant[oa'’]?)$/i;
/** La parola con cui lo si chiama al tavolo: «Tullia» per Tullia Ferro, «Vesna» per la Capitana Vesna. */
export function comeSiChiama(nome: string): string {
  const parole = nome.split(/\s+/);
  return parole.find((x, i) => i === parole.length - 1 || !TITOLI.test(x)) ?? nome;
}
