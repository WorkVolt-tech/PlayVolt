
/* ══════════════════════════════════════════════════════════════════
   ALIVE PLAYERS — patch updateLobby & updateVotingStatus
   to inject status pips + labels + avatar color rings
══════════════════════════════════════════════════════════════════ */
(function() {
'use strict';

/* ── Helper: inject pip + label into a player card ── */
function injectPlayerStatus(cardEl, pipClass, labelClass, labelText) {
    // Remove any existing pip/label
    cardEl.querySelector('.status-pip')?.remove();
    cardEl.querySelector('.player-status-label')?.remove();

    // Pip
    const pip = document.createElement('div');
    pip.className = `status-pip ${pipClass}`;
    cardEl.appendChild(pip);

    // Label
    if (labelText) {
        const lbl = document.createElement('div');
        lbl.className = `player-status-label ${labelClass}`;
        lbl.innerHTML = labelText;
        cardEl.appendChild(lbl);
    }
}

/* ── Patch updateVotingStatus to add alive status ── */
const _origVotingStatus2 = window.updateVotingStatus;
window.updateVotingStatus = function() {
    _origVotingStatus2.apply(this, arguments);
    requestAnimationFrame(() => {
        const container = document.getElementById('votingStatus');
        if (!container) return;
        container.querySelectorAll('.player-card').forEach(card => {
            const hasVoted = card.classList.contains('voted');
            if (hasVoted) {
                injectPlayerStatus(card, 'pip-voted', 'lbl-done', '✔ done');
            } else {
                injectPlayerStatus(card, 'pip-waiting', 'lbl-voting', '👀 voting');
            }
        });
    });
};

/* ── Patch updateLobby to add YOU highlight + idle class ── */
const _origUpdateLobby2 = window.updateLobby;
window.updateLobby = function() {
    _origUpdateLobby2.apply(this, arguments);
    requestAnimationFrame(() => {
        document.querySelectorAll('#lobbyPlayers .player-card').forEach(card => {
            const isMe = card.classList.contains('current-user');
            const isHost = card.querySelector('.player-status')?.textContent?.includes('Host');
            if (isMe) {
                injectPlayerStatus(card, '', '', '');
                card.querySelector('.status-pip')?.remove();
            }
        });
    });
};

/* ── Patch initGameView to add instigator pip on vote-status grid ── */
const _origInitGameView2 = window.initGameView;
window.initGameView = function() {
    _origInitGameView2.apply(this, arguments);
    setTimeout(() => {
        // Also add instigator pip to the lobby/game player grids
        document.querySelectorAll('.players-grid .player-card').forEach(card => {
            const name = card.querySelector('.player-name')?.textContent;
            if (!name) return;
            const player = state.players.find(p => p.name === name);
            if (!player) return;
            const isInstigator = player.id === state.currentReader;
            if (isInstigator) {
                card.querySelector('.status-pip')?.remove();
                card.querySelector('.player-status-label')?.remove();
                injectPlayerStatus(card, 'pip-instigator', 'lbl-instigator', '🎯 instigator');
            }
        });
    }, 350);
};

/* snap-click animation is now built into flipAndSelectCard directly */

/* ══════════════════════════════════════════════════════════════════
   INSTIGATOR BANNER — re-animate each time it updates
══════════════════════════════════════════════════════════════════ */
const _origUpdateInstigatorBanner = window.updateInstigatorBanner;
window.updateInstigatorBanner = function() {
    _origUpdateInstigatorBanner.apply(this, arguments);
    const banner = document.getElementById('instigatorBanner');
    if (!banner) return;
    banner.style.animation = 'none';
    void banner.offsetWidth;
    banner.style.animation = '';
};

/* ══════════════════════════════════════════════════════════════════
   STATUS BAR active class — keep it pulsing as instigator bar
══════════════════════════════════════════════════════════════════ */
const _origInitGameView3 = window.initGameView;
window.initGameView = function() {
    _origInitGameView3.apply(this, arguments);
    setTimeout(() => {
        const bar = document.getElementById('instigatorStatusBar');
        if (bar) bar.classList.add('active');
    }, 250);
};

console.log('✨ Enhancement pack: Alive Players + Spotlight + Juicy Cards loaded');
})();
