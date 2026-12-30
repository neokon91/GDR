import assert from "node:assert/strict";
import { test } from "node:test";
import { primaDi, suggerito } from "../src/cuore/frase";
import { leggiModello, relazioniFra } from "../src/cuore/modello";
import { BASE } from "../src/cuore/modello-base";

const modello = leggiModello(BASE, null, []);
const dice = (testo: string, da: string, a: string, chi: string) =>
  suggerito(primaDi(testo).get(chi) ?? [], relazioniFra(modello, da, a))?.nome ?? "";

test("la frase attorno a un nome dice il rapporto più probabile", () => {
  const casi: [testo: string, da: string, a: string, atteso: string][] = [
    ["Moli su palafitte. Vi comanda [[X]].", "luogo", "personaggio", "Controllato da"],
    ["Governa le saline. La guida [[X]].", "fazione", "personaggio", "Guidata da"],
    ["Guida l'[[X]]. Cammina sul fondo.", "personaggio", "fazione", "Guida"],
    ["Capitana dei [[X]].", "personaggio", "fazione", "Guida"],
    ["Fratello di [[X]].", "personaggio", "personaggio", "Parente di"],
    ["Governatrice, rivale della [[X]].", "personaggio", "fazione", "Nemico di"],
    ["Deve la vita a [[X]].", "personaggio", "personaggio", "In debito con"],
    ["Ha sede a [[X]].", "fazione", "luogo", "Ha sede in"],
    ["Sorge a [[X]].", "luogo", "luogo", "Si trova in"],
    ["Dice di essere nato sull'[[X]].", "personaggio", "luogo", "Viene da"],
    ["Pesatore al servizio di [[X]].", "personaggio", "fazione", "Serve"],
    ["Ultima luce, tenuta da [[X]].", "luogo", "personaggio", "Controllato da"],
    ["Vi siedono [[Y]] e [[X]].", "fazione", "personaggio", "Membri"],
    ["Pesatore capo della [[X]].", "personaggio", "fazione", "Fa parte di"],
    ["Ripescata da [[X]].", "oggetto", "personaggio", "Posseduto da"],
    ["Rifugio dei [[X]].", "luogo", "fazione", "Sede di"],
    ["Affondò l'[[X]] in una notte.", "evento", "luogo", "Coinvolge"],
    ["Vive nelle case sommerse dell'[[X]].", "creatura", "luogo", "Vive in"],
    ["Conosce la canzone che ricorda [[X]].", "personaggio", "personaggio", ""],
  ];
  for (const [testo, da, a, atteso] of casi) assert.equal(dice(testo, da, a, "X"), atteso, testo);
});
