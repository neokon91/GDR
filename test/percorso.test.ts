import assert from "node:assert/strict";
import { test } from "node:test";
import { cambi, crescita, dici, leggi, registra, type Cambio } from "../src/cuore/percorso";

const LEGAMI = [{ id: "fa_parte_di", nome: "Fa parte di" }];
const fra = (a: object, b: object) => cambi({ ...a }, { ...b }, (fm) => fm.livello, LEGAMI).map(dici);

test("di un giocante si nota quello che cambia, non quello con cui nasce", () => {
  assert.deepEqual(fra({}, { livello: 3, stato: "vivo" }), []);
  assert.deepEqual(fra({ livello: 3 }, { livello: 4, stato: "ferito" }), ["livello 3 → 4", "stato vivo → ferito"]);
  assert.deepEqual(fra({ stato: "ferito" }, {}), ["stato ferito → vivo"]);
  assert.deepEqual(
    fra({ possiede: ["[[Spada]]", "[[Torcia|×5]]"] }, { possiede: ["[[Torcia|×2]]", "[[Luna|dal padre]]"] }),
    ["cede [[Spada]]", "cede [[Torcia]] ×3", "ottiene [[Luna]]"],
  );
  assert.deepEqual(fra({}, { fa_parte_di: ["[[Corsari|mozzo]]"] }), ["fa parte di [[Corsari]]"]);
  // Un cambio di ruolo non è un nuovo ingresso; il passaggio a «ex» è un'uscita.
  assert.deepEqual(fra({ fa_parte_di: ["[[Corsari|mozzo]]"] }, { fa_parte_di: ["[[Corsari|capitano]]"] }), []);
  assert.deepEqual(fra({ fa_parte_di: ["[[Corsari]]"] }, { fa_parte_di: ["[[Corsari|ex mozzo]]"] }), [
    "non più: fa parte di [[Corsari]]",
  ]);
});

test("nella stessa sessione i cambi si uniscono, e quelli che si annullano spariscono", () => {
  const S = "[[Sessione 5]]",
    liv = (da: number, a: number): Cambio => ({ che: "livello", da, a }),
    ogg = (quanti: number): Cambio => ({ che: "oggetto", link: "[[Torcia]]", quanti });
  let r = registra(["[[Sessione 4]]: livello 2 → 3", "Una cosa scritta a mano"], S, [liv(3, 4), ogg(2)]);
  r = registra(r, S, [liv(4, 5), ogg(1)]);
  assert.deepEqual(r.slice(2), [`${S}: livello 3 → 5`, `${S}: ottiene [[Torcia]] ×3`]);
  r = registra(r, S, [liv(5, 3), ogg(-3)]);
  assert.deepEqual(r, ["[[Sessione 4]]: livello 2 → 3", "Una cosa scritta a mano"]);
  const entra: Cambio = { che: "legame", nome: "Fa parte di", link: "[[Corsari]]", finito: false };
  assert.deepEqual(registra(registra([], S, [entra]), S, [{ ...entra, finito: true }]), []);
  assert.equal(registra(registra([], S, [entra]), "[[Sessione 6]]", [{ ...entra, finito: true }]).length, 2);
});

test("una riga dice la sua sessione, e la crescita si ricava da tutte", () => {
  assert.deepEqual(leggi("[[Sessione 5]]: promette di tornare"), {
    sessione: "[[Sessione 5]]",
    testo: "promette di tornare",
  });
  assert.equal(leggi("[[Bruno]] lo tradisce").sessione, "");
  assert.deepEqual(crescita(["[[S 1]]: livello 1 → 2", "x", "[[S 4]]: livello 2 → 5"]), { da: 1, a: 5 });
  assert.equal(crescita(["x"]), null);
});
