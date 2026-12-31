/** @file Navigazione a schede, accessibile da tastiera. */
type Voce = { chiave: string; nome: string; quante?: number };
/** Schede interne: ci si entra con Tab, ci si muove con le frecce. Il numero dice quanto c'è già scritto dentro. */
export function Linguette({ voci, aperta, apri }: { voci: Voce[]; aperta: string; apri: (chiave: string) => void }) {
  const frecce = (e: KeyboardEvent & { currentTarget: HTMLElement }) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!passo) return;
    const i = (voci.findIndex((v) => v.chiave === aperta) + passo + voci.length) % voci.length;
    apri(voci[i]!.chiave);
    (e.currentTarget.children[i] as HTMLElement).focus();
  };
  return (
    <div class="gdr-schede" role="tablist" onKeyDown={frecce}>
      {voci.map((v) => (
        <button
          key={v.chiave}
          role="tab"
          tabIndex={v.chiave === aperta ? 0 : -1}
          aria-selected={v.chiave === aperta}
          onClick={() => apri(v.chiave)}
        >
          {v.nome}
          {!!v.quante && <small> {v.quante}</small>}
        </button>
      ))}
    </div>
  );
}
