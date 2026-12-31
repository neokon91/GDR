/** @file Associazione tra i blocchi `gdr-…` e i componenti che li visualizzano. */
import type { ComponentChild } from "preact";
import { leggiCorpo } from "../cuore/blocchi";
import type { Dati } from "../cuore/valori";
import type Nucleo from "../main";
import { Breve, Contesto } from "./breve";
import { Fondo, Scheda } from "./scheda";
import { BloccoElenco } from "./filtrate";
import { Esagoni } from "./esagoni";
import { BloccoScene } from "./scene";
import { Scontro } from "./scontro";
import { Sessione } from "./sessione";
import { Stanze } from "./stanze";
import { Tabella } from "./tabella";

type Vista = (p: Nucleo, path: string, corpo: string) => ComponentChild;
/** Un blocco che contiene YAML: se è rotto, la vista riceve l'errore. */
const conDati =
  (V: (props: { p: Nucleo; path: string; dati: Dati; errore: string; corpo: string }) => ComponentChild): Vista =>
  (p, path, corpo) => {
    let dati: Dati = {};
    let errore = "";
    try {
      dati = leggiCorpo(corpo);
    } catch (e) {
      errore = (e as Error).message;
    }
    return <V p={p} path={path} dati={dati} errore={errore} corpo={corpo} />;
  };

/** Che cosa disegna ogni blocco ```gdr-…```. */
export const BLOCCHI: Record<string, Vista> = {
  scheda: (p, path) => <Contesto intera={<Scheda p={p} path={path} />} breve={<Breve p={p} path={path} />} />,
  legami: (p, path) => <Contesto intera={<Fondo p={p} path={path} />} breve={null} />,
  tabella: (p, path, corpo) => <Tabella p={p} path={path} corpo={corpo} />,
  sessione: conDati(Sessione),
  scontro: conDati(Scontro),
  stanze: conDati(Stanze),
  scene: conDati(BloccoScene),
  esagoni: conDati(Esagoni),
  elenco: conDati(BloccoElenco),
};
