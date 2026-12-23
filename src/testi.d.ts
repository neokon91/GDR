// File che la build include come testo.
declare module "*.yaml" {
  const testo: string;
  export default testo;
}
declare module "*.atlastemplate" {
  const testo: string;
  export default testo;
}
