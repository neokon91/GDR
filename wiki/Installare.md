## Requisiti

- [Obsidian](https://obsidian.md) 1.13.1 o successivo. I test coprono le versioni dalla 1.13.4 alla 1.16.2.
- Circa 20 MB di spazio su disco per il vault iniziale.

## Procedura

1. Scaricare `gdr-vault` dalla [pagina dei rilasci](https://github.com/neokon91/GDR/releases/latest) ed estrarlo in una nuova cartella.
2. In Obsidian, scegliere «Apri cartella come vault» e selezionare la cartella estratta.
3. Alla richiesta di conferma, scegliere «Mi fido degli autori, abilita i plugin».
4. Inserire il nome del mondo, selezionare il regolamento e premere «Crea il mondo». Gli altri campi sono facoltativi.

![Finestra del primo avvio](immagini/primo-avvio.webp)

La lingua si imposta in _Impostazioni → Generale → Lingua_ e viene applicata anche ad Atlas VTT.

## Vault esistente

Si consiglia un vault separato per ogni mondo. Per usare GDR in un vault che contiene già altre note:

1. Creare una copia di sicurezza della cartella del vault e chiudere Obsidian.
2. Scaricare `gdr-aggiornamento` ed estrarlo nella cartella del vault. Contiene il plugin e il catalogo.
3. Riaprire Obsidian e abilitare _GDR Nucleo_ in _Impostazioni → Plugin di terze parti_.
4. Dalla Home, creare il mondo.

Le note esistenti non vengono modificate e l'aspetto di Obsidian resta invariato; la «Modalità app» si attiva dalle impostazioni. Per aggiungere una nota al mondo: clic destro sul file, «Assegna un tipo». Il testo resta invariato e il file viene spostato nella cartella del tipo. Per nascondere le proprietà in cima alle note: _Impostazioni → Editor → Proprietà nel documento → Nascoste_.

GDR riconosce le note dalla proprietà `tipo`. Una nota personale con un valore uguale a un tipo di GDR, per esempio `tipo: evento`, compare nel mondo: rinominare la proprietà per escluderla.

[Atlas VTT](https://github.com/atlas-vtt/atlas-vtt) è facoltativo e si installa separatamente. Senza, restano disponibili tutte le funzioni tranne mappe, token e combattimento su mappa.

## Aggiornamento

1. Creare una copia di sicurezza della cartella del vault.
2. Chiudere Obsidian.
3. Scaricare `gdr-aggiornamento` ed estrarlo nella cartella del vault, sovrascrivendo i file esistenti.
4. Riaprire Obsidian.

Il pacchetto contiene solo il plugin e il catalogo: note e impostazioni non vengono modificate. La disponibilità di nuove versioni si verifica in _Impostazioni → GDR Nucleo → Cerca aggiornamenti_.

> Il pacchetto `gdr-vault` è destinato alle nuove installazioni e non va estratto in un vault esistente: ne sostituirebbe le impostazioni.

## Aspetto

GDR adotta il tema impostato in _Impostazioni → Aspetto_, chiaro o scuro.

![Tema scuro](immagini/scuro.webp)

I titoli principali usano un carattere d'epoca. Per ripristinare quello di Obsidian, disattivare _Impostazioni → GDR Nucleo → Caratteri antichi_.

## Mondi e campagne

Ogni vault contiene un solo mondo. Più gruppi di gioco nella stessa ambientazione si gestiscono con le campagne, da _Crea → Campagna_: ciascuna ha la propria data, le proprie sessioni e le informazioni già rivelate ai giocatori.
