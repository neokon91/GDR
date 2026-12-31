/** @file Dichiarazione dei file inclusi dalla build come testo o indirizzo `data:`. */
declare module "*.yaml" {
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
