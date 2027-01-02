/** @file Acquisizione e composizione delle immagini della documentazione. */
import { mkdirSync, writeFileSync } from "node:fs";
import { apri } from "../../prove/obsidian.mjs";

/** Cartella delle immagini. */
const DOVE = "wiki/immagini",
  solo = process.argv.slice(2);
export const o = await apri();
export const { pagina, dentro, attendi, qui, nota } = o;
export const finestra = pagina.locator(".modal"),
  cdp = await pagina.context().newCDPSession(pagina);
mkdirSync(DOVE, { recursive: true });
pagina.setDefaultTimeout(8000);

/** Densità doppia, per mantenere nitido il testo. */
export const schermo = (width, height) =>
  cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: false });
/** Ritaglia, arrotonda e compone su uno sfondo; restituisce un WebP. Più immagini sono affiancate. */
export const incornicia = (immagini, { fondo = true } = {}) =>
  dentro(
    async (_, { immagini, fondo }) => {
      const im = await Promise.all(
        immagini.map(
          (d) =>
            new Promise((ok) => {
              const i = new Image();
              i.onload = () => ok(i);
              i.src = `data:image/png;base64,${d}`;
            }),
        ),
      );
      const b = fondo ? 56 : 0,
        r = 22,
        larga = im.reduce((s, i) => s + i.width, 0) + b * (im.length + 1),
        alta = Math.max(...im.map((i) => i.height)) + b * 2,
        t = document.createElement("canvas"),
        g = t.getContext("2d");
      [t.width, t.height] = [larga, alta];
      if (fondo) {
        const s = g.createLinearGradient(0, 0, larga, alta);
        s.addColorStop(0, "#efe6d2");
        s.addColorStop(0.55, "#dcd3ea");
        s.addColorStop(1, "#c6d9dd");
        g.beginPath();
        g.roundRect(0, 0, larga, alta, 34);
        g.fillStyle = s;
        g.fill();
      }
      let x = b;
      for (const i of im) {
        const y = (alta - i.height) / 2;
        g.save();
        g.shadowColor = "rgba(45,30,60,.32)";
        g.shadowBlur = fondo ? 44 : 0;
        g.shadowOffsetY = fondo ? 16 : 0;
        g.beginPath();
        g.roundRect(x, y, i.width, i.height, r);
        g.fillStyle = "#fff";
        g.fill();
        g.restore();
        g.save();
        g.beginPath();
        g.roundRect(x, y, i.width, i.height, r);
        g.clip();
        g.drawImage(i, x, y);
        g.restore();
        x += i.width + b;
      }
      // Larghezza massima mostrata da GitHub.
      const k = Math.min(1, 1800 / larga),
        f = document.createElement("canvas");
      [f.width, f.height] = [Math.round(larga * k), Math.round(alta * k)];
      const h = f.getContext("2d");
      h.imageSmoothingQuality = "high";
      h.drawImage(t, 0, 0, f.width, f.height);
      return f.toDataURL("image/webp", 0.86).split(",")[1];
    },
    { immagini, fondo },
  );
/** `largo`: margine esterno. */
export const scatto = async (dove, largo = 0) => {
  // Rimuove le notifiche temporanee.
  await dentro(() => document.querySelectorAll(".notice").forEach((x) => x.remove()));
  // Sposta il puntatore in un'area vuota, per evitare suggerimenti e anteprime.
  await pagina.mouse.move(700, 20);
  await attendi(500);
  const b = dove && (await dove.first().boundingBox()),
    clip = b && { x: b.x - largo, y: b.y - largo, width: b.width + largo * 2, height: b.height + largo * 2, scale: 1 };
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", ...(clip && { clip }) });
  return data;
};
export const salva = async (nome, immagini, come) =>
  writeFileSync(`${DOVE}/${nome}.webp`, Buffer.from(await incornicia(immagini, come), "base64"));
/** Acquisisce un'immagine. In caso di errore lo segnala e prosegue. */
export const foto = async (nome, prepara) => {
  if (solo.length && !solo.includes(nome)) return;
  try {
    const x = await prepara();
    if (x) await salva(nome, [x].flat());
    console.log(nome);
  } catch (e) {
    console.log(`${nome}: ${e.message.split("\n")[0]}`);
    writeFileSync(`/tmp/vetrina-${nome}.png`, Buffer.from(await scatto(), "base64"));
  }
  await pagina.keyboard.press("Escape");
  await attendi(300);
};
export const comando = (c) => dentro((_, c) => app.commands.executeCommandById(`gdr-nucleo:${c}`), c);
export const linguetta = async (t) => {
  await qui('[role="tab"]', { hasText: t }).first().click();
  await attendi(600);
};
/** Riporta la Home allo stato iniziale. */
export const casa = async () => {
  await comando("home");
  await attendi(1200);
  const aperta = pagina.locator('.gdr-home .gdr-filtri button[aria-pressed="true"]');
  if (await aperta.count()) await aperta.first().click();
  await pagina.locator(".gdr-home > header").evaluate((e) => e.scrollIntoView({ block: "end" }));
  await dentro(() => document.querySelectorAll(".gdr-home").forEach((e) => (e.closest(".view-content").scrollTop = 0)));
  await attendi(700);
};
export const aLato = (si) =>
  dentro((_, si) => (si ? app.workspace.leftSplit.expand() : app.workspace.leftSplit.collapse()), si);
