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
export function updateXP() { document.getElementById('xp-fill').style.width = (player.xp / player.xpNext * 100) + '%'; document.getElementById('level-display').textContent = player.level; }
export function updateSouls() { document.getElementById('souls-display').textContent = player.souls; }
export function showMsg(t) { const e = document.getElementById('msg'); e.innerHTML = t.replace('\n', '<br>'); e.style.display = 'block'; }
export function levelUpBanner() { const b = document.getElementById('lvlup'); b.style.opacity = 1; setTimeout(() => b.style.opacity = 0, 2200); notif('✦ LEVEL ' + player.level + ' — Max HP +15, Spell Power +5 ✦'); }
export function updateSkillBar() {
  for (let i = 0; i < 5; i++) {
    const sk = game.equip[i], el = document.getElementById('sl' + i); if (!el) continue;
    const key = primaryLabel(S.binds, 'skill' + (i + 1)), r = sk ? rankOf(sk.id) : 0;
    el.innerHTML = sk ? `<span class="sk-name">${sk.name}</span><span>${sk.icon}</span><span class="sk-key">${key}</span><span class="sk-cost">${sk.mp} MP</span><span class="sk-rank">${'◆'.repeat(r)}</span><div class="cd-ov"></div>` : `<span class="sk-name">empty</span><span>—</span><span class="sk-key">${key}</span><span class="sk-cost"></span><div class="cd-ov"></div>`;
    el.classList.toggle('has', !!sk); el.style.boxShadow = sk ? `0 0 8px ${sk.col}55` : '';
  }
}
export function updateMP() {
  const f = document.getElementById('mp-fill'), t = document.getElementById('mp-txt'); if (!f) return;
  f.style.width = (player.mp / player.maxMp * 100) + '%'; t.textContent = Math.floor(player.mp) + '/' + player.maxMp;
  for (let i = 0; i < 5; i++) { const sk = game.equip[i], el = document.getElementById('sl' + i); if (el) el.classList.toggle('nomp', !!sk && player.mp < sk.mp); }
}
export function updatePotions() {
  for (const k of ['hp', 'mp']) {
    const el = document.getElementById('pot-' + k); if (!el) continue;
    el.querySelector('.pot-n').textContent = player.potions[k];
    el.querySelector('.pot-key').textContent = primaryLabel(S.binds, k + 'Potion');
    el.classList.toggle('empty', player.potions[k] <= 0);
  }
}
export function updateSkillCD(i) {
  const el = document.getElementById('sl' + i), ov = el && el.querySelector('.cd-ov'), rem = game.skillCD[i];
  if (!ov) return;
  if (rem > 0) { el.classList.add('cd'); ov.textContent = (rem / 1000).toFixed(1) + 's'; }
  else { el.classList.remove('cd'); ov.textContent = ''; }
}
export function updateSoulPanel() {
  const cont = document.getElementById('soul-entries'); cont.innerHTML = '';
  SOULS.filter(s => soulInv[s.id] > 0).forEach(s => {
    const r = rankOf(s.id), n = soulInv[s.id], lo = RANK_AT[r - 1], hi = RANK_AT[r];
    const pct = hi ? (n - lo) / (hi - lo) * 100 : 100;
    const div = document.createElement('div'); div.className = 'soul-entry';
    div.title = hi ? (hi - n) + ' more for rank ' + (r + 1) : 'max rank';
    div.innerHTML = `<span class="se-icon">${s.icon}</span><span class="se-rank">R${r}</span><div class="se-bar"><div class="se-fill" style="width:${pct}%;background:${s.col}"></div></div><span class="se-count">${hi ? n + '/' + hi : 'MAX'}</span>`;
    cont.appendChild(div);
  });
}
