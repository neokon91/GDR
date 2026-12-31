/**
 * @file Riconoscimento negli appunti dei cambi di stato di un personaggio. Il risultato è una proposta da confermare.
 */
const LINK = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;
/** Espressione e prefisso dell'opzione corrispondente del campo «stato». */
const MODI: [detto: RegExp, opzione: string][] = [
  [/(?:mort[oaie]|muore|muoiono|uccis[oaie]|uccid\p{L}+|assassinat[oaie]|perde la vita)(?!\p{L})/iu, "mort"],
  [
    /(?:cattura(?:no|t[oaie])?|arresta(?:no|t[oaie])?|imprigiona(?:no|t[oaie])?|prigionier[oaie])(?!\p{L})/iu,
    "prigionier",
  ],
  [/(?:scompar(?:e|s[oaie])|sparit[oaie]|sparisce)(?!\p{L})/iu, "scompars"],
  [/(?:sciolt[oa]|si scioglie|sbaragliat[oa])(?!\p{L})/iu, "sciolt"],
  [/(?:sotto assedio|assediat[oa])(?!\p{L})/iu, "sotto assedio"],
  [/(?:abbandonat[oa])(?!\p{L})/iu, "abbandonat"],
];
/** Distanza massima tra nome e verbo. */
const VICINO = 24;
const NEGA = /(?:^|\P{L})(?:non|quasi|né)(?!\p{L})/iu;
/** Forme in cui il soggetto dello stato segue il verbo: «il gruppo uccide [[Bruno]]». */
const SUBISCE = /^(?:uccid|cattura(?:no)?$|arresta(?:no)?$|imprigiona(?:no)?$)/i;

export type Sorte = { link: string; opzione: string };

export function sorti(testo: string): Sorte[] {
  const nomi = [...testo.matchAll(LINK)].map((m) => ({ link: m[1]!, da: m.index, a: m.index + m[0].length }));
  const out: Sorte[] = [];
  for (const [detto, opzione] of MODI)
    for (const m of testo.matchAll(new RegExp(detto.source, "giu"))) {
      const da = m.index,
        a = da + m[0].length;
      // Verifica del confine di parola senza lookbehind, non supportato dalle versioni di iOS precedenti alla 16.4.
      if (/\p{L}$/u.test(testo.slice(0, da))) continue;
      const prima = nomi.filter((n) => n.a <= da).pop(),
        dopo = nomi.find((n) => n.da >= a);
      const chi = SUBISCE.test(m[0]) ? dopo : prima;
      if (!chi) continue;
      const fra = chi === dopo ? testo.slice(a, chi.da) : testo.slice(chi.a, da);
      if (fra.length > VICINO || /[.;:]/.test(fra) || NEGA.test(testo.slice(Math.max(0, da - VICINO), da))) continue;
      out.push({ link: chi.link, opzione });
    }
  return out;
}
