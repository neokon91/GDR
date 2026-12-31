/** @file Stato del mondo in una data scelta. */
import { useState } from "preact/hooks";
import { leggiData } from "../cuore/calendario";
import type { cronologia } from "../cuore/tempo";
import { inAnni } from "../cuore/vita";
import type Nucleo from "../main";
import type { Carica, NotaDatata } from "../servizi/tempo";
import { Icona, LinkNota, Sezione } from "./comuni";

const TANTI = 40,
  VICINI = 3;
/** Quello che si stava guardando: tornando dalla scheda di qualcuno si riprende da lì. */
let ultima = "";

const NOMI: Record<string, [string, string]> = {
  personaggio: ["personaggio", "personaggi"],
  luogo: ["luogo", "luoghi"],
  epoca: ["epoca", "epoche"],
};

/** Un anno, un mese o un giorno: si scrive, o si scorre. */
export function SceltaAnno(props: {
  scritta: string;
  vai: (x: string) => void;
  anno: number;
  min: number;
  max: number;
}) {
  const { scritta, vai, anno, min, max } = props;
  return (
    <div class="gdr-riga gdr-scelta-anno">
      <button class="gdr-x clickable-icon" aria-label="Anno precedente" onClick={() => vai(String(anno - 1))}>
        <Icona nome="chevron-left" />
      </button>
      <input
        type="text"
        aria-label="Data da mostrare"
        title="Un anno, un mese o un giorno del calendario"
        value={scritta}
        onInput={(e) => vai(e.currentTarget.value)}
      />
      <button class="gdr-x clickable-icon" aria-label="Anno successivo" onClick={() => vai(String(anno + 1))}>
        <Icona nome="chevron-right" />
      </button>
      {max > min && (
        <input
          type="range"
          aria-label="Anno"
          min={min}
          max={max}
          value={anno}
          onInput={(e) => vai(e.currentTarget.value)}
        />
      )}
    </div>
  );
}

/** Il mondo in un anno qualsiasi: chi era in vita e quanti anni aveva, chi guidava ogni fazione, che cosa era appena successo. */
export function InData({ p, datate }: { p: Nucleo; datate: ReturnType<typeof cronologia<NotaDatata>>["datate"] }) {
  const c = p.config.calendario,
    annoDi = (g: number) => Math.floor(g / c.anno),
    oggi = p.tempo.oggi(),
    anni = [...datate.map((x) => annoDi(x.data.giorno)), ...(oggi === null ? [] : [annoDi(oggi)])],
    [min, max] = [Math.min(...anni), Math.max(...anni)];
  const [scritta, setScritta] = useState(ultima || String(oggi === null ? max : annoDi(oggi))),
    d = leggiData(c, scritta);
  const vai = (x: string) => {
    ultima = x;
    setScritta(x);
  };
  const anno = d ? annoDi(d.giorno) : max;
  const mondo = d && p.tempo.nel(d);
  // Di un anno intero contano anche i fatti successi durante l'anno.
  const fino = d ? d.giorno + (d.precisione === "anno" ? c.anno - 1 : 0) : 0,
    fatti = datate.filter((x) => x.nota.tipo !== "epoca" && x.nota.tipo !== "sessione" && !x.nota.scade),
    prima = fatti.filter((x) => x.data.giorno <= fino).slice(-VICINI),
    dopo = fatti.filter((x) => x.data.giorno > fino).slice(0, VICINI);
  const riga = ({ nota: n, data }: (typeof datate)[number]) => {
    const quanti = Math.abs(annoDi(data.giorno) - anno);
    return (
      <li key={n.file.path + (n.cosa ?? "")}>
        <span class="gdr-quando">{n.data}</span>
        <LinkNota p={p} nota={n} />
        {n.cosa && <small>{n.cosa}</small>}
        <small>
          {quanti === 0 ? "in questo anno" : data.giorno > fino ? `${inAnni(quanti)} dopo` : `${inAnni(quanti)} prima`}
        </small>
      </li>
    );
  };
  const chi = (cc: Carica[], come: string) =>
    cc.length > 0 && (
      <span class="gdr-piano">
        {come}{" "}
        {cc.map((x, i) => (
          <span key={x.nota.file.path}>
            {i > 0 && ", "}
            <LinkNota p={p} nota={x.nota} />
          </span>
        ))}
      </span>
    );
  const senza = mondo
    ? [...mondo.senza].flatMap(([t, n]) => (NOMI[t] ? [`${n} ${n === 1 ? NOMI[t][0] : NOMI[t][1]}`] : []))
    : [];
  return (
    <div class="gdr-in-data">
      <SceltaAnno scritta={scritta} vai={vai} anno={anno} min={min} max={max} />
      {!mondo ? (
        <p class="gdr-errore">
          Data non riconosciuta dal calendario. Es. {anno} oppure {p.tempo.esempio()}
        </p>
      ) : (
        <>
          {mondo.epoche.length > 0 && (
            <p class="gdr-riga">
              {mondo.epoche.map((n) => (
                <LinkNota key={n.file.path} p={p} nota={n} />
              ))}
            </p>
          )}
          <div class="gdr-riquadri">
            {prima.length + dopo.length > 0 && (
              <Sezione titolo="Eventi vicini">
                <ol class="gdr-cronologia">
                  {prima.map(riga)}
                  <li class="gdr-adesso">
                    <b>{scritta}</b>
                  </li>
                  {dopo.map(riga)}
                </ol>
              </Sezione>
            )}
            {mondo.fazioni.length > 0 && (
              <Sezione titolo="Fazioni">
                <ul class="gdr-cronologia">
                  {mondo.fazioni.map((x) => (
                    <li key={x.nota.file.path}>
                      <LinkNota p={p} nota={x.nota} />
                      {x.anni !== null && <small>da {inAnni(x.anni)}</small>}
                      {chi(x.guida, "guidata da")}
                    </li>
                  ))}
                </ul>
              </Sezione>
            )}
            {mondo.personaggi.length > 0 && (
              <Sezione titolo={`Personaggi in vita: ${mondo.personaggi.length}`}>
                <ul class="gdr-cronologia">
                  {mondo.personaggi.slice(0, TANTI).map((x) => (
                    <li key={x.nota.file.path}>
                      <LinkNota p={p} nota={x.nota} />
                      {x.anni !== null && <small>{inAnni(x.anni)}</small>}
                    </li>
                  ))}
                </ul>
                {mondo.personaggi.length > TANTI && <p class="gdr-piano">e altri {mondo.personaggi.length - TANTI}</p>}
              </Sezione>
            )}
            {mondo.luoghi.length > 0 && (
              <Sezione titolo="Luoghi">
                <ul class="gdr-cronologia">
                  {mondo.luoghi.slice(0, TANTI).map((x) => (
                    <li key={x.nota.file.path}>
                      <LinkNota p={p} nota={x.nota} />
                      {x.anni !== null && <small>da {inAnni(x.anni)}</small>}
                      {chi(x.di, "controllato da")}
                    </li>
                  ))}
                </ul>
              </Sezione>
            )}
          </div>
          {senza.length > 0 && <p class="gdr-piano">Esclusi perché senza date: {senza.join(", ")}.</p>}
        </>
      )}
    </div>
  );
}
