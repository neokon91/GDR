# GDR

Un vault Obsidian **vuoto**, pronto da riempire: mondo, relazioni, sessioni, scontri.
Nessun regolamento dentro: il gioco è un modulo, e i suoi contenuti sono un file a parte.

| Consulta | Sessione | Scontro |
|---|---|---|
| ![Il catalogo aperto su un mostro](immagini/consulta.png) | ![La sessione mentre si gioca](immagini/sessione.png) | ![I turni di uno scontro](immagini/scontro.png) |

## Usarlo

1. Costruisci il vault (sotto), oppure scaricalo dall'ultima esecuzione riuscita in *Actions → vault*.
2. In Obsidian (1.13.1 o successivo): «Apri cartella come vault» su `vault/`, e accetta i plugin.
3. Per D&D 5.5e: *Impostazioni → GDR Nucleo → Contenuti*, aggiungi `SRD 5.2.1 italiano.json`.

Il resto è nel `Leggimi` dentro il vault. Chi ha un vault GDR precedente può importarne le note.

## Costruirlo

Serve Node 22. Nient'altro: né altri repository, né chiavi.

```
npm ci
npm run check      # tipi, test, contenuti e vault, in dist/
```

| Comando | Cosa fa |
|---|---|
| `npm run tipi` | Controlla i tipi |
| `npm test` | Prova il cuore del plugin, senza Obsidian |
| `npm run contenuti` | `contenuti/srd` → `dist/contenuti/SRD 5.2.1 italiano.json` |
| `npm run build` | Plugin e Meta Bind → `dist/vault/`. Le note già presenti non si toccano |

## Com'è fatto

| Dove | Cosa |
|---|---|
| `src/` | Il plugin. `motore`, `dadi`, `modello`, `scontro`, `tabelle`, `catalogo`, `sito`, `importa` non conoscono Obsidian: è quello che provano i test. `indice` legge il mondo dalla sua cache; `viste/` sono i componenti Preact |
| `dati/tipi.yaml` | I 9 tipi di nota, i campi, le relazioni. Chi usa il vault li estende con `_gdr/tipi.yaml` |
| `dati/moduli/` | I giochi: campi, tiri, scheda (Handlebars che produce Markdown). Oggi D&D 5.5e e Cairn |
| `dati/pacchetti/` | Tipi facoltativi: popoli, culture, divinità, epoche |
| `contenuti/` | L'SRD 5.2.1 in italiano, una voce per file. Un numero che manca resta vuoto: non si inventa |
| `vault/` | I file con cui nasce il vault |
| `strumenti/` | Build, contenuti, test. `impronte.json` fissa i file di Meta Bind: per aggiornarlo cambia la versione in `costruisci.mjs` e cancella quel file |
| `test/` | I test; `vecchie/` sono note del vault precedente, per provare l'importazione |

## Regole

1. **Il nucleo non nomina un gioco** (c'è un test). I valori di gioco stanno sotto `gioco.<id>`.
2. **La nota è la verità.** Relazioni e campi nel frontmatter; sessione, scontro e tabella nel loro blocco `gdr-…`. Cosa è aperto a schermo non si scrive nella nota.
3. **Una relazione si scrive una volta.** L'inversa si ricava.
4. **Mai codice grezzo.** Senza Meta Bind i campi si leggono; con uno YAML rotto il blocco lo dice e non scrive.
5. **Una funzione resta visibile solo se serve a preparare, giocare o ricordare una sessione.**
6. **Un segreto non esce per sbaglio.** Nel sito entra solo una nota con `svelata: true`, e di lei solo la sezione «Per i giocatori», i campi senza `segreto` e i legami `svelabile` fra note svelate.
7. **I plugin consigliati possono mancare.** Maps, Excalidraw e Atlas VTT arricchiscono una mappa; senza, la nota lo dice.

## Contenuti per un altro gioco

Un file JSON con `formato: "gdr-contenuti"`, `versione: 1`, `id`, `nome`, `gioco` e `voci`. Ogni voce ha
`id`, `nome`, `genere`, `riga` e `testo` (Markdown). Con `tipo` si può portare nel mondo; con `gioco` porta
i suoi valori, e un `personaggio` entra negli scontri coi suoi punti.

## Licenze

Codice MIT. SRD 5.2.1 CC-BY-4.0. Meta Bind GPL-3.0, scaricato dalla build e non modificato. Dettagli in [LICENSE](LICENSE).
