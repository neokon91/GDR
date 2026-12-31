## Ambiente

È richiesto Node 22. Non servono altri repository né credenziali.

```
npm ci
npm run check
```

`check` verifica formattazione e tipi, esegue i test e genera il vault in `dist/vault`.

## Comandi

| Comando             | Descrizione                                               |
| ------------------- | --------------------------------------------------------- |
| `npm run riordina`  | Formatta il codice con Prettier                           |
| `npm run tipi`      | Controlla i tipi TypeScript                               |
| `npm run entita`    | Rigenera `src/cuore/entita.ts` da `dati/modello/`         |
| `npm run contratto` | Aggiunge a `test/contratto.json` i nomi nuovi del modello |
| `npm test`          | Esegue i test di `src/cuore`, senza Obsidian              |
| `npm run prove`     | Esegue i test end-to-end in Obsidian (Linux, `xvfb-run`)  |
| `npm run contenuti` | Genera il catalogo dell'SRD da `contenuti/srd`            |
| `npm run build`     | Compila plugin e vault in `dist/vault`                    |
| `npm run vetrina`   | Rigenera le immagini di `wiki/immagini` in Obsidian       |
| `npm run rilascio`  | Prepara i file di un rilascio in `dist/rilascio`          |

## Struttura del repository

```
src/
  main.tsx        punto di ingresso del plugin
  cuore/          logica indipendente da Obsidian, coperta dai test
  servizi/        integrazione con Obsidian; le note si modificano tramite note.ts
  viste/          componenti Preact; blocchi.tsx associa i blocchi gdr-… ai componenti
  finestre/       finestre di dialogo
  stile/          fogli di stile per area, uniti in ordine di nome
  esterni/        codice e risorse di terze parti, con le rispettive licenze
dati/
  README.md       significato di ogni file e chiavi del modello
  modello/        modello dati, un file per tipo
  calendario.yaml calendario predefinito
  aggiunte/       regole aggiuntive indipendenti dal regolamento
  moduli/         regolamenti inclusi: D&D 5.5e e Cairn
  pacchetti/      tipi di nota facoltativi
contenuti/        SRD 5.2.1 in italiano, una voce per file
strumenti/        script di compilazione, conversione dell'SRD e rilascio
prove/            test end-to-end
test/             test unitari
vault/            file iniziali del vault
wiki/             documentazione
```

## Dove intervenire

- **Nuova regola o calcolo:** `src/cuore/`, con il relativo test.
- **Nuova azione dell'utente:** `src/servizi/`.
- **Aspetto:** `src/stile/`. Un test segnala le classi inutilizzate e quelle definite in più file.
- **Nuovo regolamento incluso:** un file in `dati/moduli/`, registrato in `src/servizi/configurazione.ts`.
- **Aggiornamento di Atlas VTT:** modificare la versione in `strumenti/costruisci.mjs`, eliminare `strumenti/impronte.json` ed eseguire i test end-to-end.

## Rilasci

1. Aggiornare la versione in `manifest.json` e la voce corrispondente in `CHANGELOG.md`.
2. Pubblicare un tag `x.y.z` uguale alla versione.

Il workflow `rilascio` esegue i test e allega i pacchetti. Il workflow `atlas` verifica ogni settimana la compatibilità con l'ultima versione di Atlas VTT. Il workflow `obsidian` esegue i test end-to-end su più versioni di Obsidian, compresa l'ultima.

Per provare in locale una versione di Obsidian: `OBSIDIAN_VERSIONE=1.13.4 npm run prove`.

## Documentazione

Le pagine di questo wiki si trovano nella cartella [`wiki`](https://github.com/neokon91/GDR/tree/main/wiki) del repository e vengono pubblicate automaticamente a ogni modifica del ramo `main`. Le modifiche eseguite dal sito vengono sovrascritte.
