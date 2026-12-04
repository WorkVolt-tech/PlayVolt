
(function() {
'use strict';

/* ─────────────────────────────────────────
   RIPPLE EFFECT ON VOTE OPTIONS
───────────────────────────────────────── */
function addRipple(e, el) {
    const rect = el.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    const size = Math.max(rect.width, rect.height) * 1.5;
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.cssText = `
        width: ${size}px; height: ${size}px;
        left: ${x - size/2}px; top: ${y - size/2}px;
    `;
    el.appendChild(ripple);
    setTimeout(() => ripple.remove(), 650);
}

/* Attach ripple to vote options (delegated, works after DOM updates) */
document.addEventListener('pointerdown', (e) => {
    const vo = e.target.closest('.vote-option');
    if (vo) addRipple(e, vo);
}, { passive: true });

/* ─────────────────────────────────────────
   POP ANIMATION ON VOTE SELECTION
───────────────────────────────────────── */
const _origSelectVoteCandidate = window.selectVoteCandidate;
window.selectVoteCandidate = function(targetId) {
    // Pop animation on the clicked option
    const el = document.getElementById(`vote-${targetId}`);
    if (el) {
        el.classList.remove('vote-popping');
        void el.offsetWidth;
        el.classList.add('vote-popping');
        // Remove after animation finishes so .selected takes over
        setTimeout(() => el.classList.remove('vote-popping'), 450);
    }
    haptic([15, 20]);
    return _origSelectVoteCandidate.apply(this, arguments);
};

/* ─────────────────────────────────────────
   QUESTION CARD REVEAL ANIMATION
───────────────────────────────────────── */
function animateQuestionCard(cardEl) {
    if (!cardEl) return;
    cardEl.classList.remove('question-reveal');
    void cardEl.offsetWidth;
    cardEl.classList.add('question-reveal');
}

/* Patch actuallySelectCard to animate the question card */
const _origActuallySelectCard = window.actuallySelectCard;
window.actuallySelectCard = async function(cardIndex) {
    await _origActuallySelectCard.apply(this, arguments);
    setTimeout(() => animateQuestionCard(document.getElementById('readerQuestionCard')), 80);
};

/* ─────────────────────────────────────────
   SCORE BUMP ANIMATION ON CHANGE
───────────────────────────────────────── */
let _scoreBumpTimeout = null;
const _origUpdateScoreboardGF = window.updateScoreboard;
window.updateScoreboard = function() {
    const before = {};
    document.querySelectorAll('.score-item').forEach(el => {
        const id = el.id?.replace('score-', '');
        if (id) before[id] = parseInt(el.querySelector('.score-value')?.textContent) || 0;
    });

    _origUpdateScoreboardGF.apply(this, arguments);

    // After DOM update, bump changed values
    requestAnimationFrame(() => {
        document.querySelectorAll('.score-item').forEach(el => {
            const id = el.id?.replace('score-', '');
            if (!id) return;
            const valEl = el.querySelector('.score-value');
            if (!valEl) return;
            const newVal = parseInt(valEl.textContent) || 0;
            if (before[id] !== undefined && newVal > before[id]) {
                valEl.classList.remove('bumping');
                void valEl.offsetWidth;
                valEl.classList.add('bumping');
                setTimeout(() => valEl.classList.remove('bumping'), 550);
            }
        });
    });
};

/* ─────────────────────────────────────────
   VOTED STATUS PULSE — when player card flips to voted
───────────────────────────────────────── */
let _prevVotedPlayers = new Set();
const _origUpdateVotingStatus = window.updateVotingStatus;
window.updateVotingStatus = function() {
    _origUpdateVotingStatus.apply(this, arguments);
    // After update, check for newly voted players
    requestAnimationFrame(() => {
        document.querySelectorAll('#votingStatus .player-card.voted').forEach(el => {
            const name = el.querySelector('.player-name')?.textContent;
            if (name && !_prevVotedPlayers.has(name)) {
                _prevVotedPlayers.add(name);
                haptic([10]);
                // Trigger the bounce-in animation
                el.style.animation = 'none';
                void el.offsetWidth;
                el.style.animation = '';
            }
        });
    });
};

/* ─────────────────────────────────────────
   SCREEN TRANSITIONS — CLEAR STALE ANIM
───────────────────────────────────────── */
const _origShowScreen = window.showScreen;
window.showScreen = function(screenId) {
    _origShowScreen.apply(this, arguments);
    // Reset voted player tracking on new screen
    if (screenId === 'gameScreen') {
        _prevVotedPlayers = new Set();
    }
};

/* ─────────────────────────────────────────
   INSTIGATOR VOTER PICKER — RIPPLE
───────────────────────────────────────── */
document.addEventListener('pointerdown', (e) => {
    const iv = e.target.closest('[id^="instigator-vote-"]');
    if (iv) addRipple(e, iv);
}, { passive: true });

/* ─────────────────────────────────────────
   FLIP CARD SOUND ALREADY EXISTS — but
   also add a slight haptic on card flip
───────────────────────────────────────── */
/* flip card haptic is now built into flipAndSelectCard directly */

/* ─────────────────────────────────────────
   RESULTS: Re-run stagger with longer delays
   and animate question card reveal
───────────────────────────────────────── */
const _origShowResults = window.showResults;
window.showResults = function() {
    _origShowResults.apply(this, arguments);
    // Animate the result question card
    setTimeout(() => {
        animateQuestionCard(document.getElementById('resultQuestion'));
    }, 50);
    // Re-stagger results
    setTimeout(() => {
        document.querySelectorAll('.result-item').forEach((el, i) => {
            el.style.animationDelay = (i * 0.11 + 0.05) + 's';
        });
    }, 60);
};

/* ─────────────────────────────────────────
   VOTER QUESTION CARD: animate when question arrives
───────────────────────────────────────── */
const _origUpdateGameView = window.updateGameView;
window.updateGameView = function() {
    const wasBefore = document.getElementById('voterQuestionCard')?.textContent;
    _origUpdateGameView.apply(this, arguments);
    requestAnimationFrame(() => {
        const card = document.getElementById('voterQuestionCard');
        if (card && card.textContent !== wasBefore && !card.classList.contains('waiting')) {
            animateQuestionCard(card);
        }
    });
};

/* ─────────────────────────────────────────
   ADD VOTE GRID ENTRANCE ANIMATION
───────────────────────────────────────── */
const _origUpdateVoteOptions = window.updateVoteOptions;
window.updateVoteOptions = function() {
    _origUpdateVoteOptions.apply(this, arguments);
    requestAnimationFrame(() => {
        document.querySelectorAll('.vote-option').forEach((el, i) => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(20px) scale(0.92)';
            el.style.transition = 'none';
            setTimeout(() => {
                el.style.transition = 'opacity 0.35s ease, transform 0.4s cubic-bezier(0.34,1.56,0.64,1)';
                el.style.opacity = '1';
                el.style.transform = 'translateY(0) scale(1)';
            }, i * 80 + 40);
        });
    });
};

/* ─────────────────────────────────────────
   BUTTON RIPPLE (primary/secondary buttons)
───────────────────────────────────────── */
document.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('button:not(#muteBtn)');
    if (!btn || btn.disabled) return;
    addRipple(e, btn);
}, { passive: true });

/* ─────────────────────────────────────────
   ENHANCE INSTIGATOR PICKER ENTRANCE
───────────────────────────────────────── */
const _origShowInstigatorVoteOptions = window.showInstigatorVoteOptions;
window.showInstigatorVoteOptions = function() {
    _origShowInstigatorVoteOptions.apply(this, arguments);
    requestAnimationFrame(() => {
        const picker = document.getElementById('instigatorPicker');
        if (!picker) return;
        picker.style.opacity = '0';
        picker.style.transform = 'translateY(18px)';
        picker.style.transition = 'opacity 0.4s ease, transform 0.45s cubic-bezier(0.34,1.56,0.64,1)';
        setTimeout(() => {
            picker.style.opacity = '1';
            picker.style.transform = 'translateY(0)';
        }, 30);
        // Stagger individual cards
        picker.querySelectorAll('[id^="instigator-vote-"]').forEach((el, i) => {
            el.style.opacity = '0';
            el.style.transform = 'scale(0.88) translateY(12px)';
            el.style.transition = 'none';
            setTimeout(() => {
                el.style.transition = 'opacity 0.3s ease, transform 0.35s cubic-bezier(0.34,1.56,0.64,1), border-color 0.2s, background 0.2s';
                el.style.opacity = '1';
                el.style.transform = 'scale(1) translateY(0)';
            }, i * 70 + 80);
        });
    });
};

/* ─────────────────────────────────────────
   WINNER SCREEN — HAPTIC + CONFETTI
   (already has these, just enhance timing)
───────────────────────────────────────── */
const _origShowWinner = window.showWinner;
window.showWinner = function(winnerId) {
    _origShowWinner.apply(this, arguments);
    // Extra confetti wave
    setTimeout(launchConfetti, 1200);
    setTimeout(launchConfetti, 2400);
};

/* ─────────────────────────────────────────
   LOBBY PLAYER CARDS STAGGER IN
───────────────────────────────────────── */
const _origUpdateLobby = window.updateLobby;
window.updateLobby = function() {
    _origUpdateLobby.apply(this, arguments);
    requestAnimationFrame(() => {
        document.querySelectorAll('#lobbyPlayers .player-card').forEach((el, i) => {
            el.style.animation = 'none';
            el.style.opacity = '0';
            el.style.transform = 'scale(0.85) translateY(10px)';
            setTimeout(() => {
                el.style.transition = 'opacity 0.3s ease, transform 0.35s cubic-bezier(0.34,1.56,0.64,1)';
                el.style.opacity = '1';
                el.style.transform = 'scale(1) translateY(0)';
            }, i * 60 + 20);
        });
    });
};

console.log('🎮 Game-feel enhancements loaded');
})();
