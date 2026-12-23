# GDR Nucleo

Un vault Obsidian **vuoto**, pronto da riempire: mondo, relazioni, sessioni. Nessun regolamento
dentro; il gioco è un modulo YAML. Vive accanto al vault GDR attuale e non lo tocca.

```
npm ci && npm run check      # tipi, test, e il vault in ../dist/nucleo-vault/
```

Serve Obsidian 1.13.1 o successivo (lo chiede Meta Bind).

## Com'è fatto

| Dove | Cosa |
|---|---|
| `dati/tipi.yaml` | I 6 tipi di nota, i loro campi, le relazioni. L'utente li estende con `_gdr/tipi.yaml` |
| `dati/moduli/*.yaml` | I giochi: campi, tiri, scheda (Handlebars che produce Markdown). Oggi D&D 5.5e e Cairn |
| `src/motore.ts`, `dadi.ts`, `modello.ts` | Il cuore, senza Obsidian: è quello che provano i test |
| `src/indice.ts` | Il mondo letto dalla cache di Obsidian |
| `src/viste/` | I componenti Preact: Home, scheda, legami, sessione |
| `vault/` | I file con cui nasce il vault |

## Regole

1. **Il nucleo non nomina un gioco** (c'è un test). I valori di gioco stanno sotto `gioco.<id>`.
2. **La nota è la verità.** Relazioni e campi nel frontmatter; scene, segreti e note della sessione nel blocco `gdr-sessione`. Cosa è aperto a schermo non si scrive nella nota.
3. **Una relazione si scrive una volta.** L'inversa si ricava.
4. **Mai codice grezzo.** Senza Meta Bind i campi si leggono; con uno YAML rotto il blocco lo dice e non scrive.
5. **Una funzione resta visibile solo se serve a preparare, giocare o ricordare una sessione.**

`strumenti/impronte.json` fissa i file di Meta Bind (GPL-3.0, incluso non modificato): per
aggiornarlo si cambia la versione in `costruisci.mjs` e si cancella quel file.
