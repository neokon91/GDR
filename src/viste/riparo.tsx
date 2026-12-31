/** @file Contenimento degli errori di rendering a livello di singolo componente. */
import { Component, type ComponentChildren } from "preact";
import { ricorda } from "../cuore/segnalazione";

/** Se un pezzo si rompe lo dice al suo posto, e tutto il resto della nota continua a funzionare. */
export class Riparo extends Component<{ children: ComponentChildren }, { errore: string }> {
  state = { errore: "" };
  componentDidCatch(e: unknown) {
    console.error("GDR", e);
    ricorda(e);
    this.setState({ errore: e instanceof Error ? (e.message.split("\n")[0] ?? "") : String(e) });
  }
  render() {
    if (!this.state.errore) return this.props.children;
    return (
      <p class="gdr-errore">
        Impossibile visualizzare questa sezione: {this.state.errore}. Il contenuto della nota non è stato modificato.{" "}
        <button class="gdr-piccolo" onClick={() => this.setState({ errore: "" })}>
          Riprova
        </button>
      </p>
    );
  }
}
