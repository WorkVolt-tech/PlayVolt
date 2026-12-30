import React from 'react';
import { skillIconUrl } from '../game/ui/skillIcons.js';
// Adjacent skill names provide the accessible label; images are decorative.
export default function SkillIcon({id, fallback='—'}) {
  const src=skillIconUrl(id);
  return src?<img className="ability-icon" src={src} alt="" draggable={false}/>:fallback;
}
