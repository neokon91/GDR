/** @file Dichiarazione dei file inclusi dalla build: YAML già interpretato, testo o indirizzo `data:`. */
declare module "*.yaml" {
  const dati: Record<string, unknown>;
  export default dati;
}
declare module "*.yaml?testo" {
  const testo: string;
  export default testo;
}
declare module "*.woff2" {
  const dati: string;
  export default dati;
}
declare module "*.atlastemplate" {
  const testo: string;
  export default testo;
}
