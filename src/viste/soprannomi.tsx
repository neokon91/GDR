// SOPRANNOMI: gli altri nomi di una nota. Obsidian li tiene in `aliases`, e tutta la ricerca li conosce già.
import { useEffect, useRef, useState } from "preact/hooks";
import { lista, testo } from "../cuore/valori";
import type Nucleo from "../main";
import type { Nota } from "../servizi/indice";
import { useNome } from "./comuni";

export const SOPRANNOMI = "aliases";
export const soprannomi = (n: Nota): string[] => lista(n.fm[SOPRANNOMI]).map(testo).filter(Boolean);

export function Soprannomi({ p, nota }: { p: Nucleo; nota: Nota }) {
  const [scrive, setScrive] = useState(false),
    campo = useRef<HTMLInputElement>(null),
    [nome, nascosto] = useNome("Soprannomi, separati da virgole"),
    nomi = soprannomi(nota),
    path = nota.file.path;
  useEffect(() => {
    const { chiede } = p.schermo;
    if (chiede?.path !== path || chiede.chiave !== SOPRANNOMI) return;
    p.schermo.chiede = null;
    setScrive(true);
  });
  useEffect(() => {
    if (scrive) campo.current?.focus();
  }, [scrive]);
  const salva = (t: string) => {
    setScrive(false);
    const nuovi = [...new Set(t.split(/[,;]/).map((x) => x.trim()))].filter((x) => x && x !== nota.nome);
    if (nuovi.join() === nomi.join()) return;
    void p.note.cambiaFm(nota.file, (fm) => {
      if (nuovi.length) fm[SOPRANNOMI] = nuovi;
      else delete fm[SOPRANNOMI];
    });
  };
  if (scrive)
    return (
      <div class="gdr-soprannomi">
        {nascosto}
        <input
          ref={campo}
          type="text"
          {...nome}
          placeholder="Es. il Corvo, Capitan Voss"
          defaultValue={nomi.join(", ")}
          onBlur={(e) => salva(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key !== "Escape") return;
            e.currentTarget.value = nomi.join(", ");
            e.currentTarget.blur();
          }}
        />
      </div>
    );
  if (!nomi.length) return null;
  return (
    <button class="gdr-lieve gdr-soprannomi" title="Modifica i soprannomi" onClick={() => setScrive(true)}>
      Noto anche come {nomi.join(", ")}
    </button>
  );
}
