// Only in the owner's preview: a hero that version 0.19.0 saved, to see how it is moved over. Nothing is kept. Other builds leave this file's data out.
import heroes from '../../tests/fixtures/old-heroes.json'; import { readSave, type Save } from '../sim/save.ts';
export const OLDER = import.meta.env.VITE_WILDREACH_OPEN_EDITOR === '1', OLDER_TRIAL = 99;
export const olderSave = (): Save | null => OLDER ? readSave(structuredClone(heroes.find(h => h.v === 10 && h.cls === 1)!.save)) : null;
