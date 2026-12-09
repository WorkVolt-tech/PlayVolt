import React from 'react';

// Touch gamepad: D-pad on the left, face buttons on the right. Each button holds its action while pressed,
// so several can be held at once (run + jump + attack). Shown only on touch screens (see style.css).
function Btn({ action, label, className, onPress, onRelease, children }) {
  const down = e => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
    e.currentTarget.classList.add('pressed');
    if (navigator.vibrate) navigator.vibrate(6);
    onPress(action);
  };
  const up = e => { e.currentTarget.classList.remove('pressed'); onRelease(action); };
  return (
    <button className={'cbtn ' + (className || '')} aria-label={label}
      onPointerDown={down} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onContextMenu={e => e.preventDefault()}>
      {children}
    </button>
  );
}

export default function Controller({ onPress, onRelease }) {
  const p = { onPress, onRelease };
  return (
    <div className="controller">
      <div className="dpad">
        <Btn action="jump" label="Up / jump" className="d-up" {...p}>▲︎</Btn>
        <Btn action="left" label="Left" className="d-left" {...p}>◀︎</Btn>
        <Btn action="right" label="Right" className="d-right" {...p}>▶︎</Btn>
        <Btn action="down" label="Down / crouch" className="d-down" {...p}>▼︎</Btn>
        <span className="dpad-hub" />
      </div>
      <div className="mid">
        <Btn action="armory" label="Menu" className="small" {...p}>☰<br />Menu</Btn>
      </div>
      <div className="face">
        <Btn action="skill1" label="Skill 1" className="y" {...p}><b>Y</b><i>Skill</i></Btn>
        <Btn action="dash" label="Dash" className="x" {...p}><b>X</b><i>Dash</i></Btn>
        <Btn action="attack" label="Attack" className="b" {...p}><b>B</b><i>Attack</i></Btn>
        <Btn action="jump" label="Jump" className="a" {...p}><b>A</b><i>Jump</i></Btn>
      </div>
    </div>
  );
}
