// Apre il vault costruito in un Obsidian vero, senza schermo, e lo guida come farebbe una persona.
// La prima volta scarica Obsidian in `.obsidian-prova/`. Serve Linux con `xvfb-run`. `OBSIDIAN_VERSIONE=1.13.4` ne prova
// un'altra versione, `OBSIDIAN` un programma già scaricato.
import { execFileSync, spawn } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const VERSIONE = process.env.OBSIDIAN_VERSIONE || "1.16.2";
const CASA = resolve(".obsidian-prova", VERSIONE);
const PORTA = 9333;
const ATTIVA = ".mod-root .workspace-leaf.mod-active ";

/** Il programma: quello di `OBSIDIAN`, o una copia scaricata dagli autori. */
async function programma() {
  if (process.env.OBSIDIAN) return process.env.OBSIDIAN;
  const eseguibile = join(CASA, "squashfs-root", "obsidian");
  if (existsSync(eseguibile)) return eseguibile;
  mkdirSync(CASA, { recursive: true });
  const nome = `Obsidian-${VERSIONE}.AppImage`;
  const r = await fetch(`https://github.com/obsidianmd/obsidian-releases/releases/download/v${VERSIONE}/${nome}`);
  if (!r.ok) throw new Error(`Obsidian ${VERSIONE}: ${r.status}`);
  const file = join(CASA, nome);
  writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  chmodSync(file, 0o755);
  execFileSync(file, ["--appimage-extract"], { cwd: CASA, stdio: "ignore" });
  rmSync(file);
  return eseguibile;
}

/** Un vault aperto: torna le mani con cui lavorarci. Senza dirgli quale, è una copia nuova di quello costruito. */
export async function apri(esistente = "") {
  const lavoro = mkdtempSync(join(tmpdir(), "gdr-prova-"));
  const vault = esistente || join(lavoro, "vault");
  if (!esistente) cpSync("dist/vault", vault, { recursive: true });
  // Il giorno in cui esce un Atlas nuovo il suo avviso coprirebbe i pulsanti: le prove non devono dipendere da questo.
  const suo = join(vault, ".obsidian", "plugins", "atlas-vtt", "data.json"),
    impostazioni = existsSync(suo) ? JSON.parse(readFileSync(suo, "utf8")) : {};
  if (existsSync(join(suo, ".."))) writeFileSync(suo, JSON.stringify({ ...impostazioni, checkForUpdates: false }));
  mkdirSync(join(lavoro, "cfg", "obsidian"), { recursive: true });
  writeFileSync(
    join(lavoro, "cfg", "obsidian", "obsidian.json"),
    JSON.stringify({ vaults: { a1: { path: vault, ts: 1, open: true } } }),
  );
  const lancia = async () =>
    spawn(
      "xvfb-run",
      [
        ...[
          "-a",
          "-s",
          "-screen 0 1300x1000x24",
          await programma(),
          "--no-sandbox",
          "--disable-dev-shm-usage",
          `--remote-debugging-port=${PORTA}`,
        ],
        ...["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
      ],
      { env: { ...process.env, XDG_CONFIG_HOME: join(lavoro, "cfg"), HOME: lavoro }, stdio: "ignore", detached: true },
    );
  let processo;
  const uccidi = () => {
    try {
      process.kill(-processo.pid);
    } catch {
      /* si è già chiuso */
    }
  };
  const chiudi = async () => {
    await browser?.close().catch(() => {});
    uccidi();
    await new Promise((ok) => setTimeout(ok, 500));
    rmSync(lavoro, { recursive: true, force: true });
  };
  let browser;
  // Su una macchina carica lo schermo finto a volte non parte: si riprova da capo, invece di dare la colpa al vault.
  for (let volta = 0; volta < 3 && !browser; volta++) {
    if (processo) {
      uccidi();
      await new Promise((ok) => setTimeout(ok, 3000));
    }
    processo = await lancia();
    for (let i = 0; i < 60 && !browser; i++) {
      await new Promise((ok) => setTimeout(ok, 1000));
      browser = await chromium.connectOverCDP(`http://localhost:${PORTA}`).catch(() => undefined);
    }
  }
  if (!browser) {
    await chiudi();
    throw new Error("Obsidian non si è aperto");
  }
  const contesto = browser.contexts()[0];
  const pagina = contesto.pages()[0] ?? (await contesto.waitForEvent("page"));
  const errori = [];
  pagina.on("pageerror", (e) => errori.push(e.message));
  const attendi = (ms) => pagina.waitForTimeout(ms);

  await pagina
    .getByRole("button", { name: /Trust author/i })
    .click({ timeout: 30000 })
    .catch(() => {});
  await pagina.waitForFunction(() => window.app?.plugins?.plugins?.["gdr-nucleo"]?.config.modello.tipi.length, null, {
    timeout: 60000,
  });
  await attendi(3000);
  // Atlas al primo avvio apre una finestra sua: le finestre di dialogo andrebbero lì.
  for (const altra of contesto.pages()) if (altra !== pagina) await altra.close().catch(() => {});
  for (let i = 0; i < 4 && (await pagina.locator(".modal-container").count()); i++) {
    await pagina.keyboard.press("Escape");
    await attendi(300);
  }

  return {
    pagina,
    errori,
    attendi,
    chiudi,
    /** Quello che sta nella scheda attiva. */
    qui: (selettore, opzioni) => pagina.locator(ATTIVA + selettore, opzioni),
    /** Esegue una funzione dentro Obsidian: `n` è il nostro plugin, `x` quello che le si passa. */
    dentro: (fn, x) =>
      pagina.evaluate(
        async ([codice, dato]) => {
          const esito = await (0, eval)(`(${codice})`)(window.app.plugins.plugins["gdr-nucleo"], dato);
          // Un file di Obsidian si porta dietro tutto il programma: riportarlo qui esaurisce la memoria.
          return esito?.vault ? null : esito;
        },
        [fn.toString(), x],
      ),
    leggi: (path) => pagina.evaluate((f) => window.app.vault.adapter.read(f), path),
    async nota(nome) {
      await pagina.evaluate((x) => window.app.workspace.openLinkText(x, "", false), nome);
      await attendi(1200);
    },
  };
}
