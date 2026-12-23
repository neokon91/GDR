import { testo } from "../cuore/valori";
import type { Campo } from "../cuore/modello";
import type Nucleo from "../main";
import { Md } from "./comuni";

const fra = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
/** Il campo come lo scrive Meta Bind. */
function ingresso(c: Campo, chiave: string): string {
  const arg =
    c.tipo === "numero"
      ? "number(placeholder('—'))"
      : c.tipo === "si_no"
        ? "toggle"
        : c.tipo === "scelta"
          ? `inlineSelect(option(null, ${fra("scegli…")}), ${c.opzioni.map((o) => `option(${fra(o)})`).join(", ")})`
          : "text(placeholder('scrivi…'))";
  return `\`INPUT[${arg}:${chiave}]\``;
}
/** Un campo: modificabile con Meta Bind; senza, il suo valore (mai codice grezzo). */
export function CampoNota({
  p,
  campo,
  chiave,
  valore,
  path,
}: {
  p: Nucleo;
  campo: Campo;
  chiave: string;
  valore: unknown;
  path: string;
}) {
  if (p.metaBind()) return <Md p={p} testo={ingresso(campo, chiave)} path={path} classe="gdr-ingresso" />;
  return <span>{typeof valore === "boolean" ? (valore ? "sì" : "no") : testo(valore) || "—"}</span>;
}
