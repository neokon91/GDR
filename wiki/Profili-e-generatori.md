Assi, etichette, tabelle e generatori lavorano insieme: il profilo di una nota ne determina le etichette e orienta i suggerimenti proposti.

## Assi

Un asse è una scala da 1 a 5 tra due estremi, per esempio _Diplomazia – Violenza_. Il profilo si trova nella linguetta della scheda che riguarda carattere, struttura o società. Il valore 3 è neutro. Un secondo clic sullo stesso valore lo rimuove.

Le parole dipendono dal tipo di nota. Il valore 5 di _Uguaglianza – Gerarchia_ è «monarca assoluto» per un regno, «un solo profeta» per un culto e «la parola del capo è legge» per una banda.

Il dado accanto al titolo genera i valori mancanti. Se la nota è collegata a una cultura, a un luogo o a una fazione con un proprio profilo, i valori generati restano vicini a quelli.

Il profilo è riservato al master e non compare nel materiale per i giocatori.

## Etichette

Quando due o più assi si allontanano dal centro, la loro combinazione riceve un nome:

| Valori                                       | Etichetta        |
| -------------------------------------------- | ---------------- |
| Fazione: segretezza alta, influenza alta     | potere occulto   |
| Fazione: gerarchia rigida, poca unità        | trono conteso    |
| Personaggio: ambizione alta, poco coraggio   | regia nell'ombra |
| Insediamento: chiuso ai forestieri, ordinato | porte sbarrate   |
| Creatura: aggressiva, intelligente           | stratega         |

Ogni etichetta indica i valori da cui deriva e pone una domanda, per esempio «Chi sono i due pretendenti, e chi li finanzia?».

Criteri di assegnazione:

- servono almeno due assi, tutti diversi da 3;
- prevale l'etichetta che spiega più assi, poi quella con i valori più estremi;
- una nota ha al massimo due etichette, che non condividono assi.

### Tag

Le etichette diventano tag di Obsidian nel ramo `profilo/`, per esempio `#profilo/potere-occulto`, utilizzabili nella ricerca, nel grafo e nelle tabelle. Un clic sull'etichetta mostra le altre note che la condividono. Il plugin aggiorna solo questo ramo; gli altri tag non vengono modificati. L'opzione si disattiva da _Impostazioni → GDR Nucleo → Tag del profilo_.

### Confronto e mappa

- **Confronta con un'altra nota**, sotto gli assi, mostra i valori di entrambe ed elenca attriti e affinità.
- **Mappa dei profili**, nella Home dopo aver scelto un tipo di nota, dispone le note tra due assi a scelta. **Profilo** le raggruppa per etichetta.

## Generatori

Si aprono da «Generatori», nel menu «⋯» della Home, dal comando omonimo o da «Improvvisa» durante la sessione.

| Gruppo            | Generatori                                                                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Al tavolo         | persona, locanda, bottega, diceria, incontro, scoperta, complicazione, colpo di scena, tesoro, tasche, inseguimento, porta, evento al rifugio |
| Luoghi            | insediamento, quartiere, regione, dungeon, stanza, rovina, luogo naturale, trappola, pericolo naturale                                        |
| Trama             | missione, avventura, intrigo, segreto, indizio, malattia, maledizione                                                                         |
| Persone e poteri  | antagonista, fazione, creatura                                                                                                                |
| Popoli e credenze | cultura, popolo, divinità, leggenda, magia, lingua                                                                                            |
| Storia e leggi    | fatto storico, conflitto, festa, legge, risorsa, epoca                                                                                        |
| Oggetti e nomi    | oggetto magico, documento, nomi di persone, luoghi, locande, navi, fazioni, libri e armi                                                      |

Il generatore stabilisce prima il profilo, poi sceglie le voci coerenti: una fazione violenta non usa i metodi di una diplomatica. Dove possibile cita note esistenti, a partire da quelle vicine al gruppo. Ogni riga si rigenera singolarmente; «Crea la nota» salva il risultato con i campi compilati.

**Completa con suggerimenti**, nel menu «⋯» di una scheda, propone un testo per i campi vuoti di una nota esistente. I campi già compilati non cambiano.

## Tabelle casuali

Una nota di tipo Tabella contiene una voce per riga.

| Sintassi                     | Risultato                                                         |
| ---------------------------- | ----------------------------------------------------------------- |
| `3x Nebbia`                  | Probabilità tripla                                                |
| `1-4 Nebbia`, `96-00 Drago`  | Intervalli, come nei manuali. Devono essere presenti in ogni riga |
| `{2d4} lupi`                 | Tiro di dadi                                                      |
| `[[Altra tabella]]`          | Tiro su un'altra tabella                                          |
| `Una {[[Armi]]} arrugginita` | Tiro su un'altra tabella all'interno di una frase                 |
| `{personaggio}`, `{luogo}`   | Elemento del mondo, a partire da quelli vicini al gruppo          |
| `[durezza>3] un incendio`    | Voce disponibile solo per le note con quel profilo                |

- **Dado:** `2d6` o un'altra formula, al posto del dado uniforme.
- **Tira 3:** tre risultati diversi.
- **Incolla un elenco:** una voce per riga, un elenco puntato o una tabella Markdown.
- **Parti da un elenco pronto:** copia nella tabella uno degli elenchi del plugin.

### Sostituire gli elenchi del plugin

«Personalizza l'elenco», accanto ai suggerimenti di un campo, crea una tabella con le voci del plugin. Da quel momento i suggerimenti per quel campo provengono dalla tabella. Il nome la collega al campo, per esempio «Fazione, metodi».
