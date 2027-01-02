/** @file Avviso per le note con un tipo mancante, non riconosciuto o con proprietà non valide. */
import { useEffect, useState } from "preact/hooks";
import { proprietaRotte } from "../cuore/blocchi";
import { testo } from "../cuore/valori";
import type Nucleo from "../main";
import { useMondo } from "./comuni";

const piano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
/** Tipo mancante o non riconosciuto, con le azioni per correggerlo. */
export function SenzaTipo({ p, path }: { p: Nucleo; path: string }) {
  const file = p.note.file(path),
    giro = useMondo(p),
    [rotta, setRotta] = useState(0);
  useEffect(() => {
    if (file) void p.app.vault.cachedRead(file).then((t) => setRotta(proprietaRotte(t)));
  }, [path, giro]);
  if (!file) return null;
  if (rotta)
    return (
      <div class="gdr">
        <p class="gdr-errore">
          Errore di sintassi nelle proprietà della nota, vicino alla riga {rotta}: i valori che contengono i due punti
          vanno racchiusi tra virgolette. Fino alla correzione la scheda non è disponibile e la nota non viene
          modificata.
        </p>
      </div>
    );
  const scritto = testo(p.app.metadataCache.getFileCache(file)?.frontmatter?.tipo),
    simile = scritto && p.config.modello.tipi.find((t) => [t.id, t.nome].some((x) => piano(x) === piano(scritto)));
  return (
    <div class="gdr gdr-riga">
      <span class="gdr-piano">
        {simile
          ? `Il tipo di questa nota è scritto «${scritto}».`
          : scritto
            ? `Il tipo «${scritto}» non esiste o appartiene a un pacchetto disattivato nelle impostazioni.`
            : "Questa nota non ha ancora un tipo."}
      </span>
      {simile ? (
        <button onClick={() => void p.note.cambiaFm(file, (fm) => void (fm.tipo = simile.id))}>
          Correggi in «{simile.id}»
        </button>
      ) : (
        <button onClick={() => p.finestraCrea(file.basename, file)}>Scegli il tipo</button>
      )}
    </div>
  );
}
