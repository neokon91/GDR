/** @file Pulsante di aggiunta alle carte da stampare. */
import type Nucleo from "../main";
import { Icona } from "./comuni";

/** Aggiunge una nota o una voce del catalogo alle carte da stampare. */
export function AlleCarte({ p, id }: { p: Nucleo; id: string }) {
  const c = p.mazzo.ha(id);
  return (
    <button aria-pressed={c} onClick={() => void p.mazzo.cambia(id)}>
      <Icona nome={c ? "check" : "wallet-cards"} /> {c ? "Fra le carte da stampare" : "Aggiungi alle carte"}
    </button>
  );
}
