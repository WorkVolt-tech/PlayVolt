/** Which style is being drawn: 0 today's, 1 a light cartoon, 2 a full one. Live bindings, so one build can draw all three. */
export let TOON = 0; const wipe: (() => void)[] = []; export const onToon = (f: () => void) => { wipe.push(f); }; export function setToon(n: number) { TOON = n; for (const f of wipe) f(); }
/** Head size, leg and arm length, hands, feet, by style. */
export const SIZE = [{ head: 1.12, leg: 1, arm: 1, hand: 1, foot: 1 }, { head: 1.42, leg: 0.88, arm: 0.95, hand: 1.15, foot: 1.1 }, { head: 1.82, leg: 0.7, arm: 0.86, hand: 1.35, foot: 1.28 }] as const;
