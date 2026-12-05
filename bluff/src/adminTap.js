// Same hidden gesture as Dekabess and Pin & Spin; not authentication.
export function adminTap(taps,now,on){const within=on?1000:2000,need=on?2:5;const next=[...taps.filter(t=>now-t<within),now];return {taps:next.length>=need?[]:next,toggle:next.length>=need};}
