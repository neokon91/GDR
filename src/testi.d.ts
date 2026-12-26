// File che la build include: testi, e caratteri come indirizzi `data:`.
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
