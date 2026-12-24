import { citati, INDIZI } from "../cuore/meccaniche";
import type { Campo } from "../cuore/modello";
import { ScegliNota } from "../finestre/scegli";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { Icona } from "./comuni";
import { Righe } from "./righe";

/** Gli indizi che una rivelazione cita, contati una volta ciascuno. */
export const indiziDi = (p: Nucleo, testo: string, da: string): Nota[] => [
  ...new Set(
    citati(testo).flatMap((l) => {
      const f = p.note.risolvi(l, da),
        n = f && p.indice.nota(f.path);
      return n?.tipo === "indizio" ? [n] : [];
    }),
  ),
];

/** Le righe di un campo; una rivelazione dice anche quanti indizi ci portano, e ne aggiunge. */
export function RigheDi({ p, nota, campo }: { p: Nucleo; nota: Nota; campo: Campo }) {
  if (campo.chiave !== "rivelazioni") return <Righe p={p} nota={nota} campo={campo} />;
  const indizio = (cita: (link: string) => void) =>
    new ScegliNota(p, new Set(["indizio"]), "", (v) => {
      void (async () => {
        const file = typeof v === "string" ? await p.note.crea("indizio", v) : "file" in v ? v.file : null;
        if (!file) return;
        cita(p.note.link(file, nota.file.path));
        const relazione = p.config.modello.relazioni.find((r) => r.id === "porta_a");
        const n = { file, nome: file.basename, tipo: "indizio", fm: {} };
        if (relazione) await p.legami.lega(n, nota, { relazione, inversa: false });
      })();
    }).open();
  return (
    <Righe
      p={p}
      nota={nota}
      campo={campo}
      coda={(r, cambia) => {
        const n = indiziDi(p, r.testo, nota.file.path).length;
        return (
          <>
            {!r.fatta && n < INDIZI && (
              <small class="gdr-errore">
                {n ? `${n} ${n === 1 ? "indizio" : "indizi"} su ${INDIZI}` : "nessun indizio"}
              </small>
            )}{" "}
            <button
              class="gdr-lieve gdr-piccolo"
              onClick={() => indizio((l) => cambia({ ...r, testo: `${r.testo} ${l}` }))}
            >
              <Icona nome="plus" /> Indizio
            </button>
          </>
        );
      }}
    />
  );
}
