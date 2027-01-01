![GDR](wiki/immagini/copertina.webp)

# GDR

Vault di Obsidian in italiano per il worldbuilding e la gestione di campagne di gioco di ruolo.

GDR comprende un plugin dedicato (`gdr-nucleo`), un catalogo dell'SRD 5.2.1 in italiano e [Atlas VTT](https://github.com/atlas-vtt/atlas-vtt) come tavolo virtuale. Il vault non contiene ambientazioni: al primo avvio si crea un mondo vuoto.

[Download](https://github.com/neokon91/GDR/releases/latest) · [Documentazione](https://github.com/neokon91/GDR/wiki) · [Note di versione](CHANGELOG.md)

| Mondo                                                                       | Sessione                                                         |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| ![Scheda di un insediamento](wiki/immagini/nota.webp)                       | ![Pagina di una sessione](wiki/immagini/sessione.webp)           |
| ![Mappa a esagoni di una regione](wiki/immagini/esagoni.webp)               | ![Schema delle scene di un'avventura](wiki/immagini/schema.webp) |
| ![Mappa dei rapporti tra fazioni e personaggi](wiki/immagini/rapporti.webp) | ![Documento per i giocatori](wiki/immagini/lettera.webp)         |

## Funzionalità

- **Worldbuilding:** 25 tipi di nota con campi e relazioni specifici, cronologia, calendario personalizzabile, mappa dei rapporti, stemmi. Il mondo si può impaginare in un volume da stampare.
- **Mappe:** piante di città generate, mappe a esagoni, importazione da [Fantasy Map Generator](https://azgaar.github.io/Fantasy-Map-Generator/) con aggiornamento in entrambe le direzioni.
- **Avventure:** missioni, scene e indizi, con uno schema che segnala le scene irraggiungibili. Le avventure si possono esportare per un altro master.
- **Sessioni:** preparazione, appunti con collegamenti automatici, regole a portata di mano, riassunto per i giocatori.
- **Tempo:** orologi di fazioni ed eventi, scadenze, festività, meteo. Più campagne possono condividere lo stesso mondo.
- **Giocatori:** finestra per un secondo schermo, sito in un unico file HTML con bacheca delle missioni, documenti e carte da stampare. I campi riservati al master sono esclusi.
- **D&D 5.5e:** creazione guidata dei personaggi, catalogo SRD, contenuti personalizzati, difficoltà degli scontri. È disponibile anche un modulo per Cairn; altri regolamenti si possono definire dalle impostazioni.

## Requisiti

- Obsidian 1.13.1 o successivo.
- Computer, Android o iOS. Atlas VTT è disponibile solo su computer.

## Installazione

1. Scaricare `gdr-vault` dalla [pagina dei rilasci](https://github.com/neokon91/GDR/releases/latest) ed estrarlo in una nuova cartella.
2. In Obsidian, scegliere «Apri cartella come vault» e selezionare la cartella.
3. Autorizzare i plugin quando richiesto.

Per aggiornare un vault esistente si usa il pacchetto `gdr-aggiornamento`, che sostituisce plugin e catalogo senza modificare le note. La procedura completa è nella [guida all'installazione](https://github.com/neokon91/GDR/wiki/Installare).

Il plugin si collega alla rete solo per la ricerca di aggiornamenti, su richiesta dell'utente.

## Sviluppo

È richiesto Node 22.

```
npm ci
npm run check
```

Il vault compilato si trova in `dist/vault`. La documentazione tecnica è nel wiki:

- [Sviluppo](https://github.com/neokon91/GDR/wiki/Sviluppo): comandi, struttura del repository, rilasci
- [Architettura](https://github.com/neokon91/GDR/wiki/Architettura): principi, integrazione con Atlas VTT e Azgaar
- [Modello dati](https://github.com/neokon91/GDR/wiki/Modello-dati): tipi, campi, relazioni e migrazioni
- [Moduli di gioco](https://github.com/neokon91/GDR/wiki/Moduli-di-gioco): schede, regole e formato dei contenuti

## Licenza

Il codice è distribuito con licenza MIT. I componenti di terze parti mantengono le proprie licenze:

| Componente                                                                                    | Licenza      |
| --------------------------------------------------------------------------------------------- | ------------ |
| SRD 5.2.1                                                                                     | CC BY 4.0    |
| [Cairn](https://cairnrpg.com) di Yochai Gal, modulo di gioco                                  | CC BY-SA 4.0 |
| [Atlas VTT](https://github.com/atlas-vtt/atlas-vtt), incluso senza modifiche                  | AGPL-3.0     |
| [Mapsmith](https://github.com/WickedCreativeSystems/mapsmith)                                 | MIT          |
| [Fantasy Map Generator](https://github.com/Azgaar/Fantasy-Map-Generator), lettura del formato | MIT          |
| [Delaunator](https://github.com/mapbox/delaunator)                                            | ISC          |
| [game-icons.net](https://game-icons.net), figure di Lorc, Delapouite e Caro Asercion          | CC BY 3.0    |
| IM Fell English, La Belle Aurore, Pirata One                                                  | OFL 1.1      |

I testi completi sono in [LICENSE](LICENSE) e nelle cartelle dei singoli componenti.
