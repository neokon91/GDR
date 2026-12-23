# Leggimi

Apri la **Home** dal globo nella barra a sinistra. Da lì si fa tutto: cercare, creare, preparare la sessione.

## Tre cose da sapere

- **Scrivi e collega.** Cita un'altra nota nel testo con `[[`. In fondo alla nota trovi la proposta: «vive qui», «è nemico di». L'altra nota lo sa da sola.
- **I campi sono a richiesta.** Una nota nasce quasi vuota. «Aggiungi» mostra il resto.
- **Il gioco è un modulo.** Si sceglie nelle impostazioni del plugin GDR Nucleo. Cambiarlo non tocca il mondo.

Nel testo, `` `dado: 2d6+3` `` diventa un bottone per tirare e `` `voce: palla di fuoco` `` apre il catalogo.

Un `[[nome]]` che non esiste ancora: cliccalo, scegli che cos'è, e la nota nasce già pronta.

## Il mondo si muove

- **Che giorno è:** scrivilo nella Home. Da lì la «Cronologia» mette in fila eventi, missioni e sessioni.
- **Orologi:** un evento, una fazione o una missione possono averne uno. Scrivi che cosa si vede a ogni passo, e ogni quanti giorni avanza da solo.
- **Fai passare il tempo:** scegli quanti giorni. Prima vedi che cosa succederebbe, poi decidi. Quando un orologio si compie, «E adesso?» crea l'evento che ne nasce.
- **Missioni:** chi l'affida, entro quando, che cosa succede se nessuno la fa. Nascono nascoste ai giocatori. In Atlas compaiono nella campagna che ha lo stesso nome del tuo mondo.

## Al tavolo e dopo

- **Scontri:** dalla sessione, «Comincia uno scontro». Turni, punti e condizioni per qualunque gioco.
- **Consulta:** mostri, incantesimi, regole, equipaggiamento. Si aggiungono in *Impostazioni → GDR Nucleo → Contenuti*. «Porta nel mondo» ne fa una nota tua. In uno scontro basta scrivere `goblin capo x3`.
- **Tabelle:** una riga per risultato. `3x` davanti pesa di più, `{1d4}` si tira, `[[Altra tabella]]` tira anche lì.
- **Indizi:** ognuno dice dove porta. Spuntali mentre giochi: finiscono nel riassunto per i giocatori.
- **Sito dei giocatori:** spunta «Nel sito dei giocatori» in una nota e scrivi che cosa ne sanno. Esce **solo** la sezione «Per i giocatori», mai il resto. Il bottone è nella Home; il file si manda così com'è.
- **Mappe:** «Aggiungi → Mappa». Un'immagine funziona da sola; «Gioca questa mappa in Atlas» la trasforma in una scena.
- **Atlas VTT** (solo su computer) è il tuo tavolo: mappe, nebbia, suoni e schermo dei giocatori. «Token in Atlas» porta un personaggio o tutto uno scontro sulla mappa, coi suoi numeri. I dadi 3D si usano da soli quando c'è una mappa aperta.

## Se vuoi cambiare qualcosa

- **Tipi di nota, campi e relazioni:** crea `_gdr/tipi.yaml`. Basta scriverci le differenze.
- **Un altro calendario:** nelle impostazioni premi *Copia* accanto a Calendario, poi cambia mesi, settimana e feste in `_gdr/calendario.yaml`.
- **Un altro gioco:** nelle impostazioni premi *Copia*, poi cambia il file in `_gdr/moduli/`.
- Poi: *Impostazioni → GDR Nucleo → Rileggi*.
- **Popoli, culture, divinità, epoche:** si accendono nelle impostazioni.

I tuoi testi sono normali file Markdown: restano leggibili anche senza questo plugin.

> Questo vault include **Atlas VTT** di Fabian Urbanek, non modificato, licenza AGPL-3.0: github.com/atlas-vtt/atlas-vtt
