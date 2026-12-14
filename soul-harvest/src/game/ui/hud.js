import {MAX_PLAYER_LEVEL} from '../combat/playerLevelRules.js';
import { skillIconMarkup } from './skillIcons.js';
// DOM HUD updates: HP/MP/XP bars, souls, skill bar, potions, soul ranks, messages.
import { RANK_AT, rankOf } from '../combat/skills.js';
import { SOULS } from '../combat/souls.js';
import { primaryLabel } from '../controls.js';
import { S, soulInv } from '../core/state.js';
import { notif } from '../core/util.js';
import { player } from '../entities/player.js';
import { game } from '../game.js';

// ── HUD helpers ───────────────────────────────────
export function updateHP() { document.getElementById('hp-fill').style.width = (Math.max(0, player.hp) / player.maxHp * 100) + '%'; document.getElementById('hp-txt').textContent = Math.max(0, Math.round(player.hp)) + '/' + player.maxHp; }
export function updateXP() { const max=player.level>=MAX_PLAYER_LEVEL;document.getElementById('xp-fill').style.width = (max?100:player.xp / player.xpNext * 100) + '%'; const label=document.getElementById('level-display');label.textContent = player.level;label.title=max?'Maximum level reached':'';document.getElementById('xp-fill').parentElement.title=max?'MAX LEVEL':''; }
export function updateSouls() { document.getElementById('souls-display').textContent = player.souls; }
export function showMsg(t) { const e = document.getElementById('msg'); e.innerHTML = t.replace('\n', '<br>'); e.style.display = 'block'; }
export function levelUpBanner() { const b = document.getElementById('lvlup'); b.style.opacity = 1; setTimeout(() => b.style.opacity = 0, 2200); notif('✦ LEVEL ' + player.level + (player.level===MAX_PLAYER_LEVEL?' · MAX LEVEL':'') + ' — +5 AP to spend in the Armory ✦'); }
const slotEls = i => document.querySelectorAll(`[data-sl="${i}"]`);
export function updateSkillBar() {
  for (let i = 0; i < 2; i++) for (const el of slotEls(i)) {
    const sk = game.equip[i];
    const key = primaryLabel(S.binds, 'skill' + (i + 1)), r = sk ? (sk.cls ? sk.rank : rankOf(sk.id)) : 0;
    el.querySelector('.sk-body').innerHTML = sk ? `<span class="sk-name">${sk.name}</span><span class="sk-icon">${skillIconMarkup(sk.id)}</span><span class="sk-key">${key}</span><span class="sk-cost">${sk.mp} MP</span><span class="sk-rank">${r?'R'+r:''}</span>` : `<span class="sk-name">empty</span><span class="sk-icon">—</span><span class="sk-key">${key}</span><span class="sk-cost"></span>`;
    el.classList.toggle('has', !!sk); el.style.boxShadow = sk ? `0 0 8px ${sk.col}55` : '';
  }
}
export function updateMP() {
  const f = document.getElementById('mp-fill'), t = document.getElementById('mp-txt'); if (!f) return;
  f.style.width = (player.mp / player.maxMp * 100) + '%'; t.textContent = Math.floor(player.mp) + '/' + player.maxMp;
  for (let i = 0; i < 2; i++) for (const el of slotEls(i)) { const sk = game.equip[i]; el.classList.toggle('nomp', !!sk && player.mp < sk.mp); }
}
export function updatePotions() {
  for (const k of ['hp', 'mp']) {
    for (const el of document.querySelectorAll(`[data-pot="${k}"]`)) {
      el.querySelector('.pot-n').textContent = player.potions[k];
      const key = el.querySelector('.pot-key'); if (key) key.textContent = primaryLabel(S.binds, k + 'Potion');
      el.classList.toggle('empty', player.potions[k] <= 0);
    }
  }
}
export function updateSkillCD(i) {
  const rem = game.skillCD[i];
  for (const el of slotEls(i)) {
    const ov = el.querySelector('.cd-ov'); if (!ov) continue;
    if (rem > 0) { el.classList.add('cd'); ov.textContent = (rem / 1000).toFixed(1) + 's'; }
    else { el.classList.remove('cd'); ov.textContent = ''; }
  }
}
export function updateSoulPanel() {
  const cont = document.getElementById('soul-entries'); cont.innerHTML = '';
  SOULS.filter(s => soulInv[s.id] > 0).forEach(s => {
    const r = rankOf(s.id), n = soulInv[s.id], lo = RANK_AT[r - 1], hi = RANK_AT[r];
    const pct = hi ? (n - lo) / (hi - lo) * 100 : 100;
    const div = document.createElement('div'); div.className = 'soul-entry';
    div.title = hi ? (hi - n) + ' more for rank ' + (r + 1) : 'max rank · '+n+' collected';
    div.innerHTML = `<span class="se-icon">${skillIconMarkup(s.id)}</span><span class="se-rank">R${r}</span><div class="se-bar"><div class="se-fill" style="width:${pct}%;background:${s.col}"></div></div><span class="se-count">${hi ? n + '/' + hi : 'MAX'}</span>`;
    div.style.cursor = 'pointer'; div.onclick = () => S.openWorldUI && S.openWorldUI({ kind: 'wsoul' });   // tap a soul: put it in your weapon
    cont.appendChild(div);
  });
  if (cont.children.length) { const b = document.createElement('button'); b.className = 'soul-infuse'; b.textContent = '✦ Put a soul in your weapon'; b.onclick = e => { e.currentTarget.blur(); if (S.openWorldUI) S.openWorldUI({ kind: 'wsoul' }); }; cont.appendChild(b); }
}
