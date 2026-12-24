# Leggimi

La **Home** si apre dal globo nella barra a sinistra. Da lì cerchi, crei note e prepari le sessioni.

## Le note

- **Creare:** premi «Crea» e scegli il tipo, oppure clicca un `[[nome]]` che non esiste ancora.
- **Schede:** ogni nota ha una scheda con i campi del suo tipo. Clicca un valore per modificarlo. «Compila» mostra tutti i campi, «Aggiungi campo» li cerca per nome.
- **Campi riservati:** l'occhio barrato indica i campi visibili solo al master.
- **Relazioni:** cita un'altra nota nel testo con `[[`, poi scegli la relazione in fondo alla nota. La relazione inversa si aggiorna da sola. Con la matita aggiungi ruolo, motivo o durata, per esempio «capitano, fino al 1015».
- **Mondo:** clicca il suo nome nella Home per descrivere premessa, tono, cosmologia e argomenti da escludere.
- **Creature:** spunta «Creatura unica» per aggiungere tana, piano e atteggiamento.
- **Stanze:** in un dungeon premi «Elenca le stanze». Ogni stanza può diventare una nota.
- **Pericoli:** trappole, malattie, maledizioni e pericoli ambientali, con innesco, effetti e rimedio.
- **Da completare:** nella Home elenca che cosa manca per giocare, come antagonisti senza piano o indagini con pochi indizi.
- **Archivio:** «Archivio» nella Home apre il mondo in forma di tabella, una vista per tipo.
- **Mappe:** «Aggiungi campo → Mappa». Un'immagine può diventare una scena di Atlas.

## Tempo e missioni

- **Data:** impostala nella Home. La Cronologia ordina eventi, missioni e sessioni.
- **Orologi:** eventi, fazioni, missioni, luoghi, personaggi e creature possono avere un conto alla rovescia a segmenti, anche con avanzamento automatico ogni tot giorni.
- **Fai passare il tempo:** mostra in anteprima orologi, scadenze e festività, poi applica le modifiche.
- **Missioni:** compaiono anche in Atlas, nella campagna con lo stesso nome del mondo. Sono nascoste ai giocatori finché non cambi lo stato.

## Al tavolo

- **Sessioni:** ogni sessione ha tre schede: Prepara, Gioca, Chiudi.
- **Proposte dal mondo:** in Prepara trovi orologi in scadenza, avversari, missioni attive e chi si trova dove sta il gruppo. Un clic le aggiunge alla sessione.
- **Apri sulla mappa:** porta la sessione sopra la mappa di Atlas. La vede solo il master.
- **Scontri:** scrivi `goblin x3` oppure `lupo x2d4`. «Porta in Atlas» crea i token; iniziativa e punti ferita si gestiscono in Atlas.
- **Gruppo:** aggiungi i personaggi dei giocatori nella Home. Lì compaiono anche PNG e fazioni ostili o alleati.
- **Consulta:** cerca mostri, incantesimi e regole. I contenuti si caricano in *Impostazioni → GDR Nucleo → Contenuti*.
- **Tabelle:** una voce per riga. `3x` ne aumenta la probabilità, `{1d4}` tira un dado, `[[Altra tabella]]` tira su un'altra tabella.
- **Dadi e catalogo nel testo:** `` `dado: 2d6+3` `` crea un bottone per tirare, `` `voce: palla di fuoco` `` apre la voce del catalogo.
- **Sito dei giocatori:** spunta «Pubblica nel sito dei giocatori» e scrivi la sezione «Per i giocatori». Il file si crea dalla Home; i campi riservati non vengono mai inclusi.

## Personalizzazione

- **Gioco:** si sceglie nelle impostazioni e si può cambiare senza modificare il mondo. *Copia* crea un modulo modificabile in `_gdr/moduli/`.
- **Tipi, campi, relazioni e schede:** crea `_gdr/tipi.yaml` e scrivi solo le differenze.
- **Calendario:** *Copia* crea `_gdr/calendario.yaml`.
- **Worldbuilding profondo:** aggiunge culture, popoli, divinità, epoche, lingue, leggende, leggi, risorse e magia. Si attiva nelle impostazioni.
- Dopo ogni modifica a mano: *Impostazioni → GDR Nucleo → Rileggi*.

Le note sono file Markdown, leggibili anche senza il plugin.

> Questo vault include **Atlas VTT** di Fabian Urbanek, non modificato, licenza AGPL-3.0: github.com/atlas-vtt/atlas-vtt
