// Mappa di Azgaar minima per i test: un'isola, due regni in guerra, tre città. I nomi sono configurabili.
// Il formato è quello della 1.165; `vecchia` produce quello della 1.120, con impostazioni, note e disegno separati.
export function mappaAzgaar({ capitale = "Portoscuro", nota = "", aggiunta = false, vecchia = false } = {}) {
  const larga = 60,
    alta = 40,
    punti = [],
    bordo = [];
  for (let y = 0; y < alta; y++)
    for (let x = 0; x < larga; x++) punti.push([x * 10 + 5 + ((x * 7 + y * 3) % 5) / 2, y * 10 + 5]);
  for (let x = -1; x <= larga; x += 2) bordo.push([x * 10, -10], [x * 10, alta * 10 + 10]);
  for (let y = 0; y < alta; y += 2) bordo.push([-10, y * 10], [larga * 10 + 10, y * 10]);
  const terra = ([x, y]) => ((x - 300) / 230) ** 2 + ((y - 200) / 150) ** 2 < 1;
  const mie = punti.filter(terra);
  const righe = Array(vecchia ? 40 : 58).fill("");
  const j = JSON.stringify;
  righe[0] = `${vecchia ? "1.120.0" : "1.165.0"}|File can be loaded|2026-12-26|7|${larga * 10}|${alta * 10}|1`;
  if (vecchia) {
    righe[1] = "km|3|square|m|2|°C|||||||1000|1|||||||Isola di Prova|";
    righe[4] = j(nota ? [{ id: "burg3", name: "Guado", legend: nota }] : []);
    righe[5] = `<svg><text id="burgLabel1" x="1">${capitale}</text></svg>`;
  } else {
    righe[1] = j({
      graph: { width: larga * 10, height: alta * 10, points: 2400, sampling: "square", jitter: 0.9 },
      lore: { name: "Isola di Prova", calendar: { year: 640, month: 7, day: 15, era: "Prima era", eraShort: "PE" } },
      units: {
        distance: { unit: "km", scale: 3 },
        population: { scale: 1000, urbanization: { rate: 1, density: 10 } },
      },
    });
    const guerra = { type: "war", tags: ["war"], auto: true, attackers: [1], defenders: [2] };
    righe[56] = j([
      { ...guerra, i: 0, name: "Salarian-Karrathian War", start: "521", end: "526" },
      { ...guerra, i: 1, name: "Salarian-Karrathian War", start: "638" },
      {
        ...{ i: 2, type: "battle", name: "Battle of Guado", start: "638-04-02T10:00", parent: 1, x: 260, y: 180 },
        ...{ cell: 5, attackers: [1], defenders: [2], winner: "defenders", status: ["", ""] },
      },
      { i: 3, type: "custom", name: "La notte dei fari", start: "-12", states: [1], note: "<p>Tutti spenti.</p>" },
      { i: 4, type: "war", name: "Senza data", attackers: [1], defenders: [] },
    ]);
  }
  righe[6] = j({ points: punti, boundary: bordo, spacing: 10, features: [0, { i: 1, type: "island" }] });
  righe[7] = punti.map((p) => (terra(p) ? 40 : 5)).join();
  righe[9] = punti.map((p) => (terra(p) ? 1 : 0)).join();
  righe[10] = punti.map((p) => (terra(p) ? 5 : -5)).join();
  righe[13] = j([
    { i: 0, name: "Wildlands" },
    { i: 1, name: "Salati (Human)", type: "Naval" },
    { i: 2, name: "Karrak (Dwarven)", type: "Highland" },
  ]);
  const regno = (i, name, form, capital, pole, altro) => ({
    ...{
      i,
      name,
      formName: form,
      fullName: `${form} of ${name}`,
      capital,
      culture: i,
      pole,
      rural: 90,
      urban: 12,
      cells: 500,
    },
    coa: { t1: "azure", charges: [{ charge: "lionRampant", t: "or", p: "e" }] },
    diplomacy: altro,
  });
  righe[14] = j([
    { i: 0, name: "Neutrals", diplomacy: [] },
    regno(1, "Salaria", "Duchy", 1, [180, 200], ["x", "x", "Enemy"]),
    regno(2, "Karrath", "Kingdom", 2, [420, 200], ["x", "Enemy", "x"]),
  ]);
  const citta = (i, name, x, y, state, population, altro = {}) => ({
    i,
    name,
    x,
    y,
    state,
    population,
    culture: state,
    cell: 5,
    ...altro,
  });
  righe[15] = j([
    {},
    citta(1, capitale, 120, 200, 1, 14, { capital: 1, port: 1, walls: 1 }),
    citta(2, "Karr", 440, 190, 2, 9, { capital: 1, citadel: 1 }),
    citta(3, "Guado", 260, 180, 1, 1.4, vecchia || !nota ? {} : { note: nota }),
    ...(aggiunta ? [citta(4, "Torrenera", 380, 260, 2, 30)] : []),
  ]);
  righe[16] = mie.map(() => 6).join();
  righe[25] = mie.map(([x]) => (x < 300 ? 1 : 2)).join();
  righe[26] = mie.map(() => 1).join();
  righe[29] = j([
    { i: 0, name: "No religion" },
    { i: 1, name: "Chiesa di Olu", type: "Organized", form: "Monotheism", deity: "Olu, il Faro", culture: 1 },
  ]);
  righe[30] = j([0]);
  righe[32] = "[]";
  righe[35] = j([{ i: 1, type: "volcanoes", x: 300, y: 200, cell: 3 }]);
  righe[37] = j([
    {
      group: "roads",
      points: [
        [120, 200],
        [260, 180],
        [440, 190],
      ],
    },
  ]);
  return righe.join("\r\n");
}
