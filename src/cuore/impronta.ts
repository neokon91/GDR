/** @file Funzione di hash per rilevare le modifiche a un testo. */
/** L'impronta di un testo: basta a dire se qualcuno l'ha cambiato. */
export const impronta = (t: string): number => {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0;
  return h;
};
