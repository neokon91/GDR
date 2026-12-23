---
nome: "Korbin Salmastro"
categoria: personaggio
tipo: pg
mondo: "[[Astaria]]"
fazione: "[[Corsari dell'Ombra]]"
titolo: "Contrabbandiere"
allineamento: "Caotico Neutrale"
pronomi: "lui"
eta: 34
classe: ladro
classi:
  - { id: ladro, livello: 1, sottoclasse: "" }
specie: umano
background: criminale
livello: 1
competenza: 2
taglia: Piccola o Media
velocita: 9
scurovisione: false
ca: 14
pf: 10
pf_max: 10
dado_vita: 8
dadi_vita_max: 1
armatura: cuoio
scudo: false
forza: 8
destrezza: 17
costituzione: 15
intelligenza: 12
saggezza: 13
carisma: 10
mod_forza: -1
mod_destrezza: 3
mod_costituzione: 2
mod_intelligenza: 1
mod_saggezza: 1
mod_carisma: 0
ts_forza: 0
ts_destrezza: 1
ts_costituzione: 0
ts_intelligenza: 1
ts_saggezza: 0
ts_carisma: 0
prof_acrobazia: 1
prof_addestrare_animali: 0
prof_arcano: 0
prof_atletica: 0
prof_furtivita: 1
prof_indagare: 0
prof_inganno: 1
prof_intimidire: 0
prof_intrattenere: 0
prof_intuizione: 1
prof_medicina: 0
prof_natura: 0
prof_percezione: 1
prof_persuasione: 1
prof_rapidita_di_mano: 1
prof_religione: 0
prof_sopravvivenza: 0
prof_storia: 0
tratti_specie: "intraprendente, pluriabilita e un talento Origini a scelta"
competenze_armi: "Armi semplici e armi da guerra con proprieta accurata o leggera."
competenze_armature: "Armature leggere."
competenze_strumenti: "Arnesi da scasso"
lingue:
  - "Comune"
  - "Sottocomune"
  - "Goblin"
privilegi_classe:
  - "Maestria"
  - "Attacco furtivo"
  - "Gergo ladresco"
  - "Padronanza d'armi"
inventario:
  - "armatura di cuoio"
  - "2 pugnali"
  - "spada corta"
  - "arco corto"
  - "20 frecce"
  - "faretra"
  - "arnesi da scasso"
  - "dotazione da scassinatore e 8 mo"
incantatore: false
trucchetti: []
incantesimi: []
talenti:
  - allerta
  - aggressore_selvaggio
padronanze_armi:
  - "Pugnale — Graffio"
  - "Arco corto — Vessazione"
stato: bozza
---

# `=this.nome`

> [!infobox|personaggio] 🎭 PG
> `INPUT[ritratto][:ritratto]`
>
> | | |
> |:--|:--|
> | **Tipo** | `VIEW[{tipo} ?? "—"]` |
> | **Mondo** | `VIEW[{mondo}][link]` |
> | **Ruolo narrativo** | `VIEW[{famiglia} ?? "—"]` |
> | **Titolo** | `INPUT[text:titolo]` |
> | **Rango** | `INPUT[rango][:rango]` |
> | **Allineamento** | `INPUT[allineamento][:allineamento]` |
> | **Pronomi** | `INPUT[text(placeholder(es. lei / lui / loro)):pronomi]` |
> | **Età** | `INPUT[text(placeholder(es. 34 o «secoli»)):eta]` |
> | **Occupazione** | `INPUT[text:occupazione]` |
> | **Come si scopre** | `INPUT[text(placeholder(es. un PNG o una diceria)):scoperta]` |
> | **Cosa possono fare** | `INPUT[text(placeholder(la scelta o ricompensa al tavolo)):interazione]` |
> | **Perché gli importa** | `INPUT[text(placeholder(il gancio per i PG)):movente]` |
> | **Stato** | `INPUT[stato][:stato]` |

> [!opzioni]- ⚙️ Opzioni
> **Tipo**: `INPUT[inlineSelect(option(pg), option(png)):tipo]`
> **Ruolo narrativo**: `INPUT[inlineSelect(option(alleato), option(antagonista), option(mentore), option(patrono), option(rivale), option(mercante), option(contatto), option(gregario)):famiglia]`
> **Canonico**: `INPUT[toggle:canonico]`
> **Visibilità** *(dm = solo DM, fuori dal sito giocatori)*: `INPUT[inlineSelect(option(normale), option(dm)):visibilita]`
> **Rivelazione**: `INPUT[rivelazione][:rivelazione]`

> [!info]- ℹ️ Guida — PG
> **Cos'è** · Una persona del mondo — PG giocabile o PNG da interpretare (lo stesso tipo serve entrambi).
> **Campi chiave** · **Tipo** (pg/png); per i PNG il **Ruolo narrativo** (alleato, mentore, rivale…) e l'**Affiliazione** (fazione); **Allineamento** per la bussola morale.
> **Spunti** · Cosa vuole, e cosa lo ferma? Un segreto, una paura, una contraddizione. Come può intrecciarsi con i personaggi giocanti?

````tabs
--- 📋 Scheda

> [!info] In gioco
> CA `INPUT[number:ca]` · PF `INPUT[number:pf]`/`INPUT[number:pf_max]` · PF temp `INPUT[number:pf_temp]` · Velocità `INPUT[number:velocita]` m
>
> Competenza +`INPUT[number:competenza]` · Iniziativa `VIEW[floor(({destrezza} - 10) / 2)]` → tira `dice: 1d20 + mod_destrezza`
>
> 🎲 **Ispirazione eroica** `INPUT[toggle:ispirazione]` — quando ce l'hai, ritira un tiro per colpire, una prova o un TS (2024).
>
> **A 0 PF** — TS morte (CD 10) `dice: 1d20` · successi `INPUT[inlineSelect(option(0, "—"), option(1, "1"), option(2, "2"), option(3, "3 ✓")):ts_morte_successi]` · fallimenti `INPUT[inlineSelect(option(0, "—"), option(1, "1"), option(2, "2"), option(3, "3 ☠")):ts_morte_fallimenti]`
>
> **Esaurimento** (Indebolimento 2024) `INPUT[inlineSelect(option(0, "0 —"), option(1, "1"), option(2, "2"), option(3, "3"), option(4, "4"), option(5, "5"), option(6, "6 ☠")):esaurimento]` → −`VIEW[2 * ({esaurimento} ?? 0)]` a OGNI prova d20 · velocità −`VIEW[1.5 * ({esaurimento} ?? 0)]` m
>
> **Dadi Vita** d`VIEW[{dado_vita} ?? "?"]` · spesi `INPUT[number:dadi_vita_spesi]` / `VIEW[{dadi_vita_max} ?? "—"]` → rimasti `VIEW[({dadi_vita_max} ?? 0) - ({dadi_vita_spesi} ?? 0)]`
>
> **🌀 Concentrazione** su `INPUT[text:concentrazione_su]` — quando subisci danni: TS Costituzione (CD 10 o metà danni); finisce a 0 PF o se incapacitato
>
> Riposo: `BUTTON[riposo-breve]` (spendi 1 Dado Vita → +tiro+mod COS ai PF · ricarica le risorse a riposo breve) · `BUTTON[riposo-lungo]` (PF al massimo, slot e TS morte azzerati, risorse di classe e metà Dadi Vita recuperati, −1 Esaurimento)
>
> Risorse di classe (Ki/Ira/Incanalare/…): `BUTTON[usa-risorsa]` (spendi 1 uso) — le barre 🩸 sopra mostrano i rimasti; 🌙 si ricaricano al riposo breve, ☀ solo al lungo.

```gdr
renderRisorsePG
```

> [!note]- Slot incantesimo (caster) — slot a livello + Patto del Warlock
> | Liv | Max | Spesi | Rimasti |
> |:-:|:-:|:-:|:-:|
> | 1° | `VIEW[{slot_1} ?? "—"]` | `INPUT[number:slot_uso_1]` | `VIEW[({slot_1} ?? 0) > 0 ? (({slot_1}) - ({slot_uso_1} ?? 0)) : "—"]` |
> | 2° | `VIEW[{slot_2} ?? "—"]` | `INPUT[number:slot_uso_2]` | `VIEW[({slot_2} ?? 0) > 0 ? (({slot_2}) - ({slot_uso_2} ?? 0)) : "—"]` |
> | 3° | `VIEW[{slot_3} ?? "—"]` | `INPUT[number:slot_uso_3]` | `VIEW[({slot_3} ?? 0) > 0 ? (({slot_3}) - ({slot_uso_3} ?? 0)) : "—"]` |
> | 4° | `VIEW[{slot_4} ?? "—"]` | `INPUT[number:slot_uso_4]` | `VIEW[({slot_4} ?? 0) > 0 ? (({slot_4}) - ({slot_uso_4} ?? 0)) : "—"]` |
> | 5° | `VIEW[{slot_5} ?? "—"]` | `INPUT[number:slot_uso_5]` | `VIEW[({slot_5} ?? 0) > 0 ? (({slot_5}) - ({slot_uso_5} ?? 0)) : "—"]` |
> | 6° | `VIEW[{slot_6} ?? "—"]` | `INPUT[number:slot_uso_6]` | `VIEW[({slot_6} ?? 0) > 0 ? (({slot_6}) - ({slot_uso_6} ?? 0)) : "—"]` |
> | 7° | `VIEW[{slot_7} ?? "—"]` | `INPUT[number:slot_uso_7]` | `VIEW[({slot_7} ?? 0) > 0 ? (({slot_7}) - ({slot_uso_7} ?? 0)) : "—"]` |
> | 8° | `VIEW[{slot_8} ?? "—"]` | `INPUT[number:slot_uso_8]` | `VIEW[({slot_8} ?? 0) > 0 ? (({slot_8}) - ({slot_uso_8} ?? 0)) : "—"]` |
> | 9° | `VIEW[{slot_9} ?? "—"]` | `INPUT[number:slot_uso_9]` | `VIEW[({slot_9} ?? 0) > 0 ? (({slot_9}) - ({slot_uso_9} ?? 0)) : "—"]` |
> | 🩸 Patto `VIEW[({slot_patto_liv} ?? 0) > 0 ? ({slot_patto_liv} + "º") : ""]` | `VIEW[{slot_patto} ?? "—"]` | `INPUT[number:slot_patto_uso]` | `VIEW[({slot_patto} ?? 0) > 0 ? (({slot_patto}) - ({slot_patto_uso} ?? 0)) : "—"]` |

**Caratteristiche**

| Car | Valore | Mod | Prova 🎲 | TS 🎲 | Comp |
|:--|:-:|:-:|:-:|:-:|:-:|
| **FOR** | `INPUT[number:forza]` | `VIEW[floor(({forza} - 10) / 2)][math:mod_forza]` | `dice: 1d20 + mod_forza` | `dice: 1d20 + mod_forza + ts_forza * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓")):ts_forza]` |
| **DES** | `INPUT[number:destrezza]` | `VIEW[floor(({destrezza} - 10) / 2)][math:mod_destrezza]` | `dice: 1d20 + mod_destrezza` | `dice: 1d20 + mod_destrezza + ts_destrezza * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓")):ts_destrezza]` |
| **COS** | `INPUT[number:costituzione]` | `VIEW[floor(({costituzione} - 10) / 2)][math:mod_costituzione]` | `dice: 1d20 + mod_costituzione` | `dice: 1d20 + mod_costituzione + ts_costituzione * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓")):ts_costituzione]` |
| **INT** | `INPUT[number:intelligenza]` | `VIEW[floor(({intelligenza} - 10) / 2)][math:mod_intelligenza]` | `dice: 1d20 + mod_intelligenza` | `dice: 1d20 + mod_intelligenza + ts_intelligenza * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓")):ts_intelligenza]` |
| **SAG** | `INPUT[number:saggezza]` | `VIEW[floor(({saggezza} - 10) / 2)][math:mod_saggezza]` | `dice: 1d20 + mod_saggezza` | `dice: 1d20 + mod_saggezza + ts_saggezza * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓")):ts_saggezza]` |
| **CAR** | `INPUT[number:carisma]` | `VIEW[floor(({carisma} - 10) / 2)][math:mod_carisma]` | `dice: 1d20 + mod_carisma` | `dice: 1d20 + mod_carisma + ts_carisma * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓")):ts_carisma]` |

**Abilità**

| Abilità | Bonus | Tiro 🎲 | Comp |
|:--|:-:|:-:|:-:|
| Acrobazia (DES) | `VIEW[floor(({destrezza} - 10) / 2) + ({prof_acrobazia} * {competenza})]` | `dice: 1d20 + mod_destrezza + prof_acrobazia * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_acrobazia]` |
| Addestrare Animali (SAG) | `VIEW[floor(({saggezza} - 10) / 2) + ({prof_addestrare_animali} * {competenza})]` | `dice: 1d20 + mod_saggezza + prof_addestrare_animali * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_addestrare_animali]` |
| Arcano (INT) | `VIEW[floor(({intelligenza} - 10) / 2) + ({prof_arcano} * {competenza})]` | `dice: 1d20 + mod_intelligenza + prof_arcano * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_arcano]` |
| Atletica (FOR) | `VIEW[floor(({forza} - 10) / 2) + ({prof_atletica} * {competenza})]` | `dice: 1d20 + mod_forza + prof_atletica * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_atletica]` |
| Furtività (DES) | `VIEW[floor(({destrezza} - 10) / 2) + ({prof_furtivita} * {competenza})]` | `dice: 1d20 + mod_destrezza + prof_furtivita * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_furtivita]` |
| Indagare (INT) | `VIEW[floor(({intelligenza} - 10) / 2) + ({prof_indagare} * {competenza})]` | `dice: 1d20 + mod_intelligenza + prof_indagare * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_indagare]` |
| Inganno (CAR) | `VIEW[floor(({carisma} - 10) / 2) + ({prof_inganno} * {competenza})]` | `dice: 1d20 + mod_carisma + prof_inganno * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_inganno]` |
| Intimidire (CAR) | `VIEW[floor(({carisma} - 10) / 2) + ({prof_intimidire} * {competenza})]` | `dice: 1d20 + mod_carisma + prof_intimidire * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_intimidire]` |
| Intrattenere (CAR) | `VIEW[floor(({carisma} - 10) / 2) + ({prof_intrattenere} * {competenza})]` | `dice: 1d20 + mod_carisma + prof_intrattenere * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_intrattenere]` |
| Intuizione (SAG) | `VIEW[floor(({saggezza} - 10) / 2) + ({prof_intuizione} * {competenza})]` | `dice: 1d20 + mod_saggezza + prof_intuizione * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_intuizione]` |
| Medicina (SAG) | `VIEW[floor(({saggezza} - 10) / 2) + ({prof_medicina} * {competenza})]` | `dice: 1d20 + mod_saggezza + prof_medicina * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_medicina]` |
| Natura (INT) | `VIEW[floor(({intelligenza} - 10) / 2) + ({prof_natura} * {competenza})]` | `dice: 1d20 + mod_intelligenza + prof_natura * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_natura]` |
| Percezione (SAG) | `VIEW[floor(({saggezza} - 10) / 2) + ({prof_percezione} * {competenza})]` | `dice: 1d20 + mod_saggezza + prof_percezione * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_percezione]` |
| Persuasione (CAR) | `VIEW[floor(({carisma} - 10) / 2) + ({prof_persuasione} * {competenza})]` | `dice: 1d20 + mod_carisma + prof_persuasione * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_persuasione]` |
| Rapidità di Mano (DES) | `VIEW[floor(({destrezza} - 10) / 2) + ({prof_rapidita_di_mano} * {competenza})]` | `dice: 1d20 + mod_destrezza + prof_rapidita_di_mano * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_rapidita_di_mano]` |
| Religione (INT) | `VIEW[floor(({intelligenza} - 10) / 2) + ({prof_religione} * {competenza})]` | `dice: 1d20 + mod_intelligenza + prof_religione * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_religione]` |
| Sopravvivenza (SAG) | `VIEW[floor(({saggezza} - 10) / 2) + ({prof_sopravvivenza} * {competenza})]` | `dice: 1d20 + mod_saggezza + prof_sopravvivenza * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_sopravvivenza]` |
| Storia (INT) | `VIEW[floor(({intelligenza} - 10) / 2) + ({prof_storia} * {competenza})]` | `dice: 1d20 + mod_intelligenza + prof_storia * competenza` | `INPUT[inlineSelect(option(0, "—"), option(1, "✓"), option(2, "✓✓")):prof_storia]` |

> [!tip]- Tiri
> Normale `dice: 1d20` · Vantaggio `dice: 2d20kh1` · Svantaggio `dice: 2d20kl1`

> [!abstract] Sistema
> **Classe**: `= default(this.classe, "—")` · **Specie**: `= default(this.specie, "—")` · **Background**: `= default(this.background, "—")`
>
> **Taglia**: `= default(this.taglia, "—")` · **Velocità**: `= default(this.velocita, "—")` m · **Scurovisione**: `= default(this.scurovisione, "—")`
>
> **Armatura**: `= default(this.armatura, "—")` · **Scudo**: `= default(this.scudo, "—")`
>
> **TS competenti**: `= default(this.ts_competenti, "—")` · **Competenze (abilità)**: `= default(this.competenze_abilita, "—")`
>
> **Armi**: `= default(this.competenze_armi, "—")` · **Armature**: `= default(this.competenze_armature, "—")` · **Strumenti**: `= default(this.competenze_strumenti, "—")`
>
> **Lingue**: `= default(this.lingue, "—")`
>
> **Privilegi di classe**: `= default(this.privilegi_classe, "—")` · **Talenti**: `= default(this.talenti, "—")`
>
> **Padronanze d'arma**: `= default(this.padronanze_armi, "—")`
>
> **Tratti di specie**: `= default(this.tratti_specie, "—")`

```gdr
renderSpecieTratti
```
> [!note]- Inventario
> `= default(this.inventario, "—")`

```gdr
renderIncantesimi
```

```gdr
renderProgressione
```

> [!tip] Avanza di livello
> Applica PF/competenza/slot e guida le scelte (ASI/talento/sottoclasse/incantesimi): `BUTTON[sali-di-livello]`
--- 📖 Lore


> [!note]- Descrizione
> Chi è, com'è, cosa porta in scena.

> [!quote]- Versione player-safe
> `INPUT[text(placeholder(cosa possono sapere i giocatori)):player_safe]`

%%prosa%%
## Ruolo
> [!question]- 💡 Ruolo o occupazione

Contrabbandiere e galoppino dei **Corsari dell'Ombra**: utile perché non fa domande e conosce ogni vicolo della Città Bassa di Aster.

## Aspetto
> [!question]- 💡 Tratto distintivo: voce, aspetto, manierismo

Magro e nodoso, la pelle cotta dal sale. Una cicatrice gli taglia il sopracciglio sinistro; le mani non stanno mai ferme.

## Vuole
> [!question]- 💡 Cosa vuole davvero

Un colpo solo, abbastanza grosso da sparire dalla Costa per sempre — e, un giorno, una nave tutta sua.

## Teme
> [!question]- 💡 Cosa teme o evita

Di finire come l'ultima squadra che i Corsari hanno mandato alla Ziggurat: scomparsa, senza nemmeno un nome inciso sul molo.

## Storia
> [!question]- 💡 Storia: da dove viene, cosa l'ha formato

Cresciuto nei vicoli di Aster, dove ha imparato presto che un nome nuovo si compra come tutto il resto. Oggi corre per i Corsari, e finge che il committente scomparso non lo riguardi.

## Voce
> [!question]- 💡 Come parla: tono, tic, cadenza

## Oggetto
> [!question]- 💡 Un oggetto che porta sempre con sé

## Frase tipica
> [!question]- 💡 Una battuta tipica (da dire al tavolo)

> [!rivela|segreto]- Segreto
> 💡 *Segreto (non mostrare ai giocatori)*
>
> Sa più di quanto dica sull'ultima spedizione alla Ziggurat: c'era anche lui, ed è l'unico che ne è tornato indietro.

%%/prosa%%

> [!abstract] Tema natale
> Segno: `INPUT[segno][:segno]` · Arcano: `INPUT[arcano][:arcano]`
```gdr
renderTemaNatale
```
--- 🎲 Al tavolo

> [!tavolo] Uso al tavolo
> `INPUT[textArea(placeholder(es. i PG possono corrompere la guardia per entrare di notte)):uso_al_tavolo]`

> [!gancio]- Gancio
> `INPUT[textArea(placeholder(es. una taglia sul suo capo che nessuno osa riscuotere)):gancio]`

> [!warning] Pressione — `VIEW[{pressione} >= 7 ? "🔴 Crisi" : ({pressione} >= 4 ? "🟠 Tensione" : "🟢 Calma")]`
> Pressione: `INPUT[pressione][:pressione]`
>
> Prossima mossa: `INPUT[text(placeholder(es. il barone raddoppia le guardie)):prossima_mossa]`

> [!info]- 👁 Condivisione coi giocatori
> Rivelazione attuale: `VIEW[{rivelazione} ?? "—"]` — *si imposta in **⚙️ Opzioni*** (per non avere due controlli sullo stesso campo).
> Quando questa nota entra nel **sito dei giocatori** (lo generi con un clic da **[[Occhi del giocatore]]**), decide cosa i PG vedono.
>
> *pubblico* = noto da subito · *incontrato* = quando i PG lo scoprono · *segreto* = colpo di scena. Per non condividerla **mai**, imposta `visibilita: dm`.

```gdr
renderAttacchi
```

```gdr
renderCondizioni
```
```gdr
renderMaestrie
```
--- 📊 Carattere

```gdr
radar personaggio
```

> [!abstract] Carattere
> **Moralità** `INPUT[slider(minValue(1), maxValue(5), addLabels):moralita]` → `VIEW[{moralita} == 5 ? "5 · Spietato" : ({moralita} == 4 ? "4 · Interessato" : ({moralita} == 3 ? "3 · Pragmatico" : ({moralita} == 2 ? "2 · Generoso" : ({moralita} == 1 ? "1 · Altruista" : ("—")))))]`
> **Lealtà** `INPUT[slider(minValue(1), maxValue(5), addLabels):lealta]` → `VIEW[{lealta} == 5 ? "5 · Ribelle" : ({lealta} == 4 ? "4 · Insofferente" : ({lealta} == 3 ? "3 · Indipendente" : ({lealta} == 2 ? "2 · Affidabile" : ({lealta} == 1 ? "1 · Leale" : ("—")))))]`
> **Temperamento** `INPUT[slider(minValue(1), maxValue(5), addLabels):temperamento]` → `VIEW[{temperamento} == 5 ? "5 · Volatile" : ({temperamento} == 4 ? "4 · Impulsivo" : ({temperamento} == 3 ? "3 · Equilibrato" : ({temperamento} == 2 ? "2 · Calmo" : ({temperamento} == 1 ? "1 · Glaciale" : ("—")))))]`
> **Socievolezza** `INPUT[slider(minValue(1), maxValue(5), addLabels):socievolezza]` → `VIEW[{socievolezza} == 5 ? "5 · Magnetico" : ({socievolezza} == 4 ? "4 · Espansivo" : ({socievolezza} == 3 ? "3 · Cordiale" : ({socievolezza} == 2 ? "2 · Riservato" : ({socievolezza} == 1 ? "1 · Solitario" : ("—")))))]`
> **Approccio** `INPUT[slider(minValue(1), maxValue(5), addLabels):approccio]` → `VIEW[{approccio} == 5 ? "5 · Istintivo" : ({approccio} == 4 ? "4 · Pratico" : ({approccio} == 3 ? "3 · Versatile" : ({approccio} == 2 ? "2 · Riflessivo" : ({approccio} == 1 ? "1 · Metodico" : ("—")))))]`

> [!note]- Moralità — Quanto antepone gli altri a sé stesso.
> **1 · Altruista** — Si sacrifica per gli altri; il bene comune prima di tutto.
> **2 · Generoso** — Aiuta volentieri, ma bada anche a sé.
> **3 · Pragmatico** — Bilancia interesse proprio e altrui secondo il caso.
> **4 · Interessato** — Mette sé al primo posto; aiuta se ne ricava qualcosa.
> **5 · Spietato** — Usa gli altri senza scrupoli; solo il proprio tornaconto conta.

> [!note]- Lealtà — Rapporto con regole, autorità e patti.
> **1 · Leale** — Rispetta leggi e parola data; l'ordine è un valore.
> **2 · Affidabile** — Mantiene gli impegni, ma sa essere flessibile.
> **3 · Indipendente** — Segue il proprio codice; obbedisce se ha senso.
> **4 · Insofferente** — Mal sopporta regole e autorità; le aggira.
> **5 · Ribelle** — Rifiuta ogni vincolo; la libertà sopra tutto.

> [!note]- Temperamento — Come reagisce sotto pressione.
> **1 · Glaciale** — Imperturbabile; nulla scalfisce la sua calma.
> **2 · Calmo** — Misurato; perde il controllo solo all'estremo.
> **3 · Equilibrato** — Reagisce in proporzione; emotivo ma controllato.
> **4 · Impulsivo** — Agisce d'istinto; l'emozione guida le scelte.
> **5 · Volatile** — Esplosivo e imprevedibile; un attimo e cambia tutto.

> [!note]- Socievolezza — Come si pone con le altre persone.
> **1 · Solitario** — Evita gli altri; sta bene da solo.
> **2 · Riservato** — Pochi legami scelti; diffida degli estranei.
> **3 · Cordiale** — Si adatta alla compagnia; né schivo né invadente.
> **4 · Espansivo** — Cerca gli altri; a suo agio in mezzo alla gente.
> **5 · Magnetico** — Calamita l'attenzione; trascina e influenza chi incontra.

> [!note]- Approccio — Come affronta i problemi.
> **1 · Metodico** — Pianifica tutto; niente lasciato al caso.
> **2 · Riflessivo** — Pondera prima di agire; valuta le opzioni.
> **3 · Versatile** — Pensa e agisce a seconda di ciò che serve.
> **4 · Pratico** — Impara facendo; preferisce l'azione all'analisi.
> **5 · Istintivo** — Si fida del proprio fiuto; decide nell'istante.

```gdr
renderCoerenza
```

--- 🔗 Collegamenti

> [!tip] Collega
> Modo rapido e **guidato**: `BUTTON[collega-nota]` — scegli relazione e nota da una lista (scrive anche l'inverso). In alternativa compila i campi qui sotto: l'icona **☰** apre la **lista** delle note, la **✏️** è solo la modifica a mano.

> [!example] Relazioni
> **Affiliazione**: `INPUT[suggester(optionQuery("Mondi/Fazioni"), useLinks(partial), allowOther):fazione]`
> **Parenti / stirpe**: `INPUT[inlineListSuggester(optionQuery("Mondi/Personaggi"), useLinks(partial), allowOther):parenti]`
> **Base**: `INPUT[suggester(optionQuery("Mondi/Luoghi"), useLinks(partial), allowOther):luogo]`
> **Alleati**: `INPUT[inlineListSuggester(optionQuery("Mondi/Personaggi"), useLinks(partial), allowOther):alleati]`
> **Rivali**: `INPUT[inlineListSuggester(optionQuery("Mondi/Personaggi"), useLinks(partial), allowOther):rivali]`
> **Profezie che lo riguardano**: `INPUT[inlineListSuggester(optionQuery("Mondi/Profezie"), useLinks(partial), allowOther):profezie]`
> **Missioni affidate**: `INPUT[inlineListSuggester(optionQuery("Mondi/Missioni"), useLinks(partial), allowOther):missioni_assegnate]`
> **Governa**: `INPUT[inlineListSuggester(optionQuery("Mondi/Regni"), useLinks(partial), allowOther):governa]`
> **Comanda**: `INPUT[inlineListSuggester(optionQuery("Mondi/Eserciti"), useLinks(partial), allowOther):comanda]`
> **Guida il culto**: `INPUT[inlineListSuggester(optionQuery("Mondi/Culti"), useLinks(partial), allowOther):culti_guidati]`
> **Possiede**: `INPUT[inlineListSuggester(optionQuery("Mondi/Oggetti"), useLinks(partial), allowOther):possiede]`
> **Opere / manufatti**: `INPUT[inlineListSuggester(optionQuery("Mondi/Oggetti"), useLinks(partial), allowOther):opere]`
> **Bastioni**: `INPUT[inlineListSuggester(optionQuery("Mondi/Bastioni"), useLinks(partial), allowOther):bastioni]`
> **Eventi**: `INPUT[inlineListSuggester(optionQuery("Mondi/Eventi"), useLinks(partial), allowOther):eventi]`
> **Percorsi / esempio vivente**: `INPUT[inlineListSuggester(optionQuery("Mondi/Alberi"), useLinks(partial), allowOther):alberi]`

> [!example] Collegamenti
> Mondo: `INPUT[mondo][:mondo]`
>
> Connessioni: `INPUT[connessioni][:connessioni]`
>
> Sessioni: `INPUT[sessioni][:sessioni]`

```gdr
renderConnessioni
```
```gdr
renderMemoria
```
--- 👁 Vista

```gdr
renderEntityPanel
```
````
