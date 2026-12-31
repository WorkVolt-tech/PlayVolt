// The offer to load a newer version, on the title screen, in play and on the Info page.
import { useSyncExternalStore } from 'react'; import { VERSION, updates } from '../client/update.ts'; import { UPDATE } from './copy.ts'; import type { Hold } from './logic.ts';
export const useUpdate = () => useSyncExternalStore(updates.listen, updates.ready);
/** On the title screen. Nothing is running there, so it can simply load again. */
export function TitleUpdate() { return useUpdate() ? <button className="resume" onClick={() => location.reload()}><b>{UPDATE.ready}</b> {UPDATE.go}</button> : null; }
export const Version = () => <p className="fine version">{UPDATE.version(VERSION)}</p>;
/** On the Info page: the version, and the same offer or why it has to wait. */
export function InfoUpdate({ hold, go }: { hold: Hold; go: () => void }) { const ready = useUpdate(); return <div className="info-update"><Version />{ready && <><p>{UPDATE.ready}. {hold ? UPDATE.hold[hold] : UPDATE.keeps}</p><button className="primary" disabled={hold !== ''} onClick={go}>{UPDATE.go}</button></>}</div>; }
