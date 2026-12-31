/** @file Confronto tra numeri di versione. */
/** Indica se `nuova` è successiva a `questa`: «0.10.0» segue «0.9.2». */
export function dopo(nuova: string, questa: string): boolean {
  const n = (v: string) =>
    v
      .replace(/^v/, "")
      .split(/[.-]/)
      .slice(0, 3)
      .map((x) => Number.parseInt(x, 10) || 0);
  const a = n(nuova),
    b = n(questa);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  return false;
}
