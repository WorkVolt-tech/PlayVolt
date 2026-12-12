import React, { memo } from 'react';

// Touch gamepad: D-pad on the left (Up is a direction: up attacks, aiming), face buttons on the right
// (A jump, B attack, X dash) with the two skill slots beside them, potions and menu in the middle.
// Each button holds its action while pressed, so several can be held at once (run + jump + attack).
// Shown only on touch screens (see style.css).
function Btn({ action, label, className, onPress, onRelease, children, ...rest }) {
  const down = e => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
    e.currentTarget.classList.add('pressed');
    if (navigator.vibrate) navigator.vibrate(6);
    onPress(action);
  };
  const up = e => { e.currentTarget.classList.remove('pressed'); onRelease(action); };
  return (
    <button className={'cbtn ' + (className || '')} aria-label={label} {...rest}
      onPointerDown={down} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onContextMenu={e => e.preventDefault()}>
      {children}
    </button>
  );
}

// A skill button: shows the equipped soul (filled in by the game's HUD code) and its cooldown; ⇄ opens the swap picker.
function SkillBtn({ slot, className, onSwap, ...p }) {
  return (
    <Btn action={'skill' + (slot + 1)} label={'Skill ' + (slot + 1)} className={'skb sk ' + className} data-sl={slot} {...p}>
      <div className="sk-body"><span className="sk-icon">—</span></div><div className="cd-ov" />
      <span className="sk-swap" role="button" aria-label={'Swap skill ' + (slot + 1)}
        onPointerDown={e => { e.stopPropagation(); e.preventDefault(); onSwap(slot); }}>⇄</span>
    </Btn>
  );
}

export default memo(function Controller({ onPress, onRelease, onSwap, onArmory }) {
  const p = { onPress, onRelease };
  return (
    <div className="controller">
      <div className="dpad">
        <Btn action="up" label="Up (aim / up attack)" className="d-up" {...p}>▲︎</Btn>
        <Btn action="left" label="Left" className="d-left" {...p}>◀︎</Btn>
        <Btn action="right" label="Right" className="d-right" {...p}>▶︎</Btn>
        <Btn action="down" label="Down / crouch" className="d-down" {...p}>▼︎</Btn>
        <span className="dpad-hub" />
      </div>
      <div className="mid">
        <button className="cbtn small" aria-label="Menu" onClick={onArmory}>☰<br />Menu</button>
        <div className="mid-pots">
          <Btn action="hpPotion" label="Health potion" className="pot potion hp" data-pot="hp" {...p}><span className="pot-flask" /><span className="pot-n">0</span></Btn>
          <Btn action="mpPotion" label="Mana potion" className="pot potion mp" data-pot="mp" {...p}><span className="pot-flask" /><span className="pot-n">0</span></Btn>
        </div>
      </div>
      <div className="face">
        <SkillBtn slot={0} className="s1" onSwap={onSwap} {...p} />
        <SkillBtn slot={1} className="s2" onSwap={onSwap} {...p} />
        <Btn action="dash" label="Defense" className="x" {...p}><b>X</b><i id="def-btn-label">Dash</i></Btn>
        <Btn action="attack" label="Attack" className="b" {...p}><b>B</b><i>Attack</i></Btn>
        <Btn action="jump" label="Jump" className="a" {...p}><b>A</b><i>Jump</i></Btn>
      </div>
    </div>
  );
});
