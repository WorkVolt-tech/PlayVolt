
/* ╔══════════════════════════════════════════════════════════════╗
   ║           ABILITY SYSTEM v3 — FULLY CORRECTED               ║
   ║  All abilities fixed per spec:                              ║
   ║  • Pills cleared at round start                             ║
   ║  • Dice Roll: instant, no pill, correct effect logic        ║
   ║  • Marked Target: pill shows target name                    ║
   ║  • Anonymous: hides voter name AND target in results        ║
   ║  • Reflect: votes aimed at reflector bounce back            ║
   ║  • Triple Threat: ×3 correct / −3 wrong                    ║
   ║  • Immunity: removes you from vote options                  ║
   ║  • Vote Shuffle: randomises all voter targets               ║
   ╚══════════════════════════════════════════════════════════════╝ */

/* ── ABILITY DEFINITIONS ── */
const ABILITIES = {
    triple_threat: {
        id: 'triple_threat', icon: '💥', name: 'Triple Threat',
        desc: 'Correct = +3 pts. Wrong = −3 pts. High risk, high reward.',
        rarity: 'rare', cost: 80, type: 'offensive',
        useTiming: 'before_vote', showPill: true
    },
    marked_target: {
        id: 'marked_target', icon: '🎯', name: 'Marked Target',
        desc: 'Pick a player. Anyone (including you) who correctly votes for them gets +1 bonus point.',
        rarity: 'common', cost: 40, type: 'offensive',
        useTiming: 'before_vote', needsTarget: true, showPill: true
    },
    curse: {
        id: 'curse', icon: '🔥', name: 'Curse',
        desc: 'Pick a player — if anyone votes them this round, they lose 1 pt.',
        rarity: 'rare', cost: 70, type: 'offensive',
        useTiming: 'before_vote', needsTarget: true, showPill: true
    },
    anon_strike: {
        id: 'anon_strike', icon: '🕶️', name: 'Anonymous',
        desc: 'Your name AND your vote are hidden from everyone in the results.',
        rarity: 'common', cost: 35, type: 'offensive',
        useTiming: 'before_vote', showPill: true
    },
    immunity: {
        id: 'immunity', icon: '🛡️', name: 'Immunity',
        desc: "You're removed from everyone else's vote options this round (you can still vote).",
        rarity: 'rare', cost: 75, type: 'defensive',
        useTiming: 'before_vote', showPill: true
    },
    reflect: {
        id: 'reflect', icon: '🪞', name: 'Reflect',
        desc: "Anyone who votes for you has their vote nullified — they earn no points (Double Play penalties still apply).",
        rarity: 'epic', cost: 100, type: 'defensive',
        useTiming: 'before_vote', showPill: true
    },
    second_chance: {
        id: 'second_chance', icon: '❤️', name: 'Second Chance',
        desc: "If your wrong Double Play would cost you points this round, cancel the penalty.",
        rarity: 'common', cost: 45, type: 'defensive',
        useTiming: 'before_vote', showPill: true
    },
    vote_shuffle: {
        id: 'vote_shuffle', icon: '🔀', name: 'Vote Shuffle',
        desc: 'Randomly swaps ALL voter targets before reveal — pure chaos.',
        rarity: 'epic', cost: 90, type: 'chaos',
        useTiming: 'before_vote', showPill: true
    },
    dice_roll: {
        id: 'dice_roll', icon: '🎲', name: 'Dice Roll',
        desc: 'Instant: +2 pts / −1 pt / steal 1 pt from someone / nothing. No pill — acts immediately.',
        rarity: 'common', cost: 30, type: 'chaos',
        useTiming: 'instant', showPill: false  // no pill — instant effect
    },
    kingmaker: {
        id: 'kingmaker', icon: '👑', name: 'Kingmaker',
        desc: 'Override the round. The player YOU choose wins +2 points. All other voters get nothing.',
        rarity: 'legendary', cost: 150, type: 'rare',
        useTiming: 'before_vote', needsTarget: true, showPill: true
    }
};

/* ── Shop rotation per round ── */
const SHOP_POOL = Object.keys(ABILITIES);

/* ── ABILITY POINTS state ── */
const AP = {
    points: {},          // playerId → AP amount
    inventory: {},       // playerId → [abilityId, ...]
    activeThisRound: {}, // playerId → {abilityId, params}
    streaks: {},
    lootboxPending: null,

    get myAP()        { return AP.points[state.currentUser?.id] || 0; },
    get myInventory() { return AP.inventory[state.currentUser?.id] || []; },

    _saveKey() {
        return `wtw_ap_${state.roomCode || 'default'}_${state.currentUser?.id || 'x'}`;
    },
    save() {
        try {
            const myId = state.currentUser?.id;
            if (!myId) return;
            localStorage.setItem(AP._saveKey(), JSON.stringify({
                points:    AP.points[myId]    || 0,
                inventory: AP.inventory[myId] || [],
                streaks:   AP.streaks[myId]   || 0
            }));
        } catch(e) {}
    },
    load() {
        try {
            const myId = state.currentUser?.id;
            if (!myId) return;
            const raw = localStorage.getItem(AP._saveKey());
            if (!raw) return;
            const data = JSON.parse(raw);
            AP.points[myId]    = data.points    || 0;
            AP.inventory[myId] = data.inventory || [];
            AP.streaks[myId]   = data.streaks   || 0;
        } catch(e) {}
    },
    clearSave() {
        try { localStorage.removeItem(AP._saveKey()); } catch(e) {}
    },

    addAP(playerId, amount) {
        AP.points[playerId] = (AP.points[playerId] || 0) + amount;
        AP.renderBar();
        AP.save();
    },
    spendAP(amount) {
        const me = state.currentUser?.id;
        AP.points[me] = Math.max(0, (AP.points[me] || 0) - amount);
        AP.renderBar();
        AP.save();
    },
    giveAbility(playerId, abilityId) {
        if (!AP.inventory[playerId]) AP.inventory[playerId] = [];
        if (AP.inventory[playerId].length >= 4) AP.inventory[playerId].shift();
        AP.inventory[playerId].push(abilityId);
        AP.renderTray();
        AP.save();
    },

    /* Activate an ability — removes from inventory, registers as active */
    activateAbility(abilityId, params = {}) {
        const me = state.currentUser?.id;
        const ab = ABILITIES[abilityId];
        if (!ab) return;

        // Dice Roll is instant — no active registration needed
        if (ab.useTiming === 'instant') {
            // Remove from inventory
            const inv = AP.inventory[me] || [];
            const idx = inv.indexOf(abilityId);
            if (idx > -1) inv.splice(idx, 1);
            AP.inventory[me] = inv;
            AP.renderTray();
            AP.save();
            return;
        }

        AP.activeThisRound[me] = { abilityId, params };
        // Remove from inventory
        const inv = AP.inventory[me] || [];
        const idx = inv.indexOf(abilityId);
        if (idx > -1) inv.splice(idx, 1);
        AP.inventory[me] = inv;
        AP.renderTray();
        AP.showUsedEffect(abilityId);
        AP.save();
        AP._syncActiveToRoom(me, abilityId, params);
    },

    async _syncActiveToRoom(playerId, abilityId, params) {
        try {
            if (!state.currentUser?.room_id) return;
            for (let attempt = 0; attempt < 3; attempt++) {
                const { data: room } = await supabaseClient
                    .from('rooms').select('ability_actions').eq('id', state.currentUser.room_id).single();
                const actions = room?.ability_actions || {};
                actions[playerId] = { abilityId, params };
                const { error } = await supabaseClient
                    .from('rooms').update({ ability_actions: actions })
                    .eq('id', state.currentUser.room_id);
                if (!error) break;
                await new Promise(r => setTimeout(r, 50 + Math.random() * 100));
            }
            state.abilityActions = state.abilityActions || {};
            state.abilityActions[playerId] = { abilityId, params };
            // ── Immunity: re-render vote grid immediately on caster's client ──
            // Other clients get the update via realtime → handleRoomChange → updateGameView
            if (abilityId === 'immunity' && document.getElementById('voteOptions')) {
                updateVoteOptions();
            }
        } catch(e) { console.warn('AP sync error:', e); }
    },

    getMyActive() {
        return AP.activeThisRound[state.currentUser?.id] || null;
    },

    /* Called at start of every new round — clears pills + active flags */
    resetRound() {
        AP.activeThisRound = {};
        AP.renderTray();
        AP.renderBar();
        AP.save();
    },

    /* ── Render AP bar ── */
    renderBar() {
        let bar = document.getElementById('apBar');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'apBar';
            const scoreboard = document.getElementById('scoreboard');
            if (scoreboard) scoreboard.after(bar);
        }
        const myId  = state.currentUser?.id;
        const myAP  = AP.points[myId] || 0;
        const active = AP.activeThisRound[myId];
        const ab     = active ? ABILITIES[active.abilityId] : null;

        // Build pill label — Marked Target shows target name, others show ability name
        let pillLabel = '';
        if (ab && ab.showPill !== false) {
            if (ab.id === 'marked_target' && active.params?.targetId) {
                const tname = state.players.find(p => p.id === active.params.targetId)?.name || '?';
                pillLabel = `${ab.icon} Marked: ${tname}`;
            } else if (ab.id === 'curse' && active.params?.targetId) {
                const tname = state.players.find(p => p.id === active.params.targetId)?.name || '?';
                pillLabel = `${ab.icon} Cursed: ${tname}`;
            } else if (ab.id === 'kingmaker' && active.params?.targetId) {
                const tname = state.players.find(p => p.id === active.params.targetId)?.name || '?';
                pillLabel = `${ab.icon} King: ${tname}`;
            } else {
                pillLabel = `${ab.icon} ${ab.name}`;
            }
        }

        const activePill = pillLabel
            ? `<div class="ap-chip" style="border-color:rgba(254,202,87,0.7);background:rgba(254,202,87,0.12);animation:abilityActivePulse 1.5s ease-in-out infinite;" title="${ab.name} active this round">${pillLabel}</div>`
            : '';

        bar.innerHTML = `<div class="ap-chip me">⚡ <span class="ap-num">${myAP}</span> AP</div>${activePill}`;
        const lbl = document.getElementById('myApLabel');
        if (lbl) lbl.textContent = `${myAP} AP`;
    },

    /* ── Render ability tray (4 slots) ── */
    renderTray() {
        const tray = document.getElementById('abilityTray');
        if (!tray) return;
        const myId = state.currentUser?.id;
        const inv  = AP.inventory[myId] || [];

        const slots = [0,1,2,3].map(i => {
            const abilId = inv[i];
            if (!abilId) return `<div class="ability-slot empty"><span class="ability-icon" style="opacity:0.2">🔳</span><div class="ability-name" style="opacity:0.3">Empty</div></div>`;
            const ab = ABILITIES[abilId];
            const rarityClass = `rarity-${ab.rarity}`;
            const isActive = AP.activeThisRound[myId]?.abilityId === abilId;
            return `<div class="ability-slot ${isActive ? 'active-ability' : ''}" onclick="useAbility('${abilId}')" title="${ab.desc}">
                <span class="ability-rarity ${rarityClass}">${ab.rarity}</span>
                <span class="ability-icon">${ab.icon}</span>
                <div class="ability-name">${ab.name}</div>
            </div>`;
        }).join('');

        tray.querySelector('.ability-slots').innerHTML = slots;
    },

    showUsedEffect(abilityId) {
        const ab = ABILITIES[abilityId];
        if (!ab) return;
        const el = document.createElement('div');
        el.className = 'ability-used-toast';
        el.innerHTML = `<span class="ability-used-icon">${ab.icon}</span><div class="ability-used-name">${ab.name} activated!</div>`;
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 2000);
        haptic([20, 10, 30]);
    }
};

/* ══════════════════════════════════════
   ABILITY TRAY INJECTION
══════════════════════════════════════ */
function injectAbilityTray() {
    if (document.getElementById('abilityTray')) return;
    const voterView = document.getElementById('voterView');
    if (!voterView) return;
    const tray = document.createElement('div');
    tray.id = 'abilityTray';
    tray.innerHTML = `
        <h4>⚡ Your Abilities <span id="myApLabel">0 AP</span>
            <button id="infoOpenBtn" onclick="playSound('click'); openAbilityInfo()" title="What does each ability do?">ℹ️ Info</button>
            <button id="shopOpenBtn" onclick="playSound('openShop'); openShop()">🛒 Shop</button>
        </h4>
        <div class="ability-slots"></div>
    `;
    voterView.appendChild(tray);
    AP.renderTray();
}

/* ══════════════════════════════════════
   ABILITY INFO MODAL
══════════════════════════════════════ */
function openAbilityInfo() {
    const list = document.getElementById('abilityInfoList');
    if (!list) return;
    // Order: by rarity then by name
    const rarityRank = { common: 0, rare: 1, epic: 2, legendary: 3 };
    const sorted = Object.values(ABILITIES).sort((a, b) => {
        return (rarityRank[a.rarity] || 0) - (rarityRank[b.rarity] || 0) || a.name.localeCompare(b.name);
    });
    list.innerHTML = sorted.map(ab => `
        <div class="info-item">
            <div class="info-item-icon">${ab.icon}</div>
            <div class="info-item-body">
                <div class="info-item-head">
                    <span class="info-item-name">${ab.name}</span>
                    <span class="info-item-rarity rarity-${ab.rarity}">${ab.rarity}</span>
                    <span class="info-item-cost">⚡ ${ab.cost} AP</span>
                </div>
                <div class="info-item-desc">${ab.desc}</div>
            </div>
        </div>
    `).join('');
    document.getElementById('abilityInfoModal').classList.add('active');
}

function closeAbilityInfo() {
    playSound('click');
    document.getElementById('abilityInfoModal').classList.remove('active');
}

/* ══════════════════════════════════════
   USE ABILITY — entry point
══════════════════════════════════════ */
function useAbility(abilityId) {
    const ab = ABILITIES[abilityId];
    if (!ab) return;
    const myId = state.currentUser?.id;
    const inv  = AP.inventory[myId] || [];
    if (!inv.includes(abilityId)) return;

    // Don't allow stacking — one active ability per round (except dice which is instant)
    if (AP.activeThisRound[myId] && ab.useTiming !== 'instant') {
        showToast('You already have an ability active this round!');
        return;
    }
    playSound('useAbility');

    if (ab.needsTarget) {
        showAbilityTargetPicker(abilityId);
        return;
    }

    if (ab.useTiming === 'instant') {
        // DICE ROLL — immediate, no pill
        resolveDiceRoll(abilityId);
        return;
    }

    AP.activateAbility(abilityId);

    // Friendly toast per ability
    const msgs = {
        triple_threat:  '💥 Triple Threat active — +3 if right, −3 if wrong!',
        anon_strike:    '🕶️ Anonymous active — your target is hidden!',
        immunity:       '🛡️ Immunity active — you\'re off the board!',
        reflect:        '🪞 Reflect active — votes aimed at you bounce back!',
        second_chance:  '❤️ Second Chance active — one point loss cancelled!',
        vote_shuffle:   '🔀 Vote Shuffle active — votes scrambled at reveal!',
    };
    showToast(msgs[abilityId] || `${ab.icon} ${ab.name} active this round!`, 3000);
}

/* ── Target picker for abilities that need a target ── */
function showAbilityTargetPicker(abilityId) {
    const ab = ABILITIES[abilityId];
    const targets = state.players.filter(p => p.id !== state.currentUser?.id);
    const modal = document.createElement('div');
    modal.id = 'abilityTargetModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.88);display:flex;align-items:center;justify-content:center;z-index:7000;padding:20px;backdrop-filter:blur(4px);';
    modal.innerHTML = `
        <div style="background:linear-gradient(160deg,#1a0030,#0f0f1a);border-radius:22px;padding:24px;width:100%;max-width:360px;border:1px solid rgba(163,84,255,0.4);">
            <div style="font-size:2rem;text-align:center;margin-bottom:8px;">${ab.icon}</div>
            <h3 style="text-align:center;color:#feca57;margin-bottom:6px;">${ab.name}</h3>
            <p style="text-align:center;color:#8a8a9a;font-size:0.82rem;margin-bottom:16px;">${ab.desc}</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                ${targets.map(p => `
                    <div onclick="confirmAbilityTarget('${abilityId}','${p.id}',this)"
                         style="background:rgba(255,255,255,0.05);border:2px solid rgba(255,255,255,0.1);
                                border-radius:12px;padding:12px;text-align:center;cursor:pointer;transition:all 0.2s;">
                        <div style="width:36px;height:36px;border-radius:50%;${avatarColor(p.name)};
                                    display:flex;align-items:center;justify-content:center;
                                    font-weight:bold;color:#fff;margin:0 auto 6px;">
                            ${p.name[0].toUpperCase()}
                        </div>
                        <div style="font-size:0.85rem;font-weight:700;">${p.name}</div>
                    </div>
                `).join('')}
            </div>
            <button onclick="document.getElementById('abilityTargetModal').remove()" class="btn-secondary" style="margin-top:14px;">Cancel</button>
        </div>
    `;
    document.body.appendChild(modal);
}

function confirmAbilityTarget(abilityId, targetId, el) {
    playSound('target');
    document.querySelectorAll('#abilityTargetModal [onclick*="confirmAbilityTarget"]').forEach(e => {
        e.style.borderColor = 'rgba(255,255,255,0.1)';
        e.style.background  = 'rgba(255,255,255,0.05)';
    });
    el.style.borderColor = '#2ecc71';
    el.style.background  = 'rgba(46,204,113,0.15)';

    setTimeout(() => {
        document.getElementById('abilityTargetModal')?.remove();
        AP.activateAbility(abilityId, { targetId });
        const ab = ABILITIES[abilityId];
        const targetName = state.players.find(p => p.id === targetId)?.name || '?';
        showToast(`${ab.icon} ${ab.name} → ${targetName}!`, 3000);
    }, 400);
}

/* ══════════════════════════════════════
   DICE ROLL — instant effect
══════════════════════════════════════ */
async function resolveDiceRoll(abilityId) {
    const myId = state.currentUser?.id;
    const roll = Math.floor(Math.random() * 4);
    // 0=+2pts  1=−1pt  2=steal1pt  3=nothing
    const outcomes = ['+2pts', '-1pt', 'steal', 'nothing'];
    const outcome  = outcomes[roll];

    // Remove from inventory immediately (instant-use)
    AP.activateAbility(abilityId);   // clears inventory entry without registering as active

    if (outcome === '+2pts') {
        // Add 2 to this player's game score directly
        const newScores = { ...state.scores };
        newScores[myId] = (newScores[myId] || 0) + 2;
        state.scores = newScores;
        await supabaseClient.from('rooms').update({ scores: newScores }).eq('id', state.currentUser.room_id);
        AP.addAP(myId, 10); // small AP bonus too
        showToast('🎲 Dice Roll: +2 points!', 3500);
        updateScoreboard();
        launchConfetti();

    } else if (outcome === '-1pt') {
        const newScores = { ...state.scores };
        newScores[myId] = Math.max(0, (newScores[myId] || 0) - 1);
        state.scores = newScores;
        await supabaseClient.from('rooms').update({ scores: newScores }).eq('id', state.currentUser.room_id);
        showToast('🎲 Dice Roll: −1 point. Unlucky!', 3500);
        updateScoreboard();
        haptic([40, 20, 40]);

    } else if (outcome === 'steal') {
        // Pick a random OTHER player who has >0 points to steal from
        const candidates = state.players.filter(p => p.id !== myId && (state.scores[p.id] || 0) > 0);
        if (candidates.length === 0) {
            showToast('🎲 Dice Roll: Steal — but nobody has points to steal!', 3500);
        } else {
            const victim = candidates[Math.floor(Math.random() * candidates.length)];
            const newScores = { ...state.scores };
            newScores[victim.id] = Math.max(0, (newScores[victim.id] || 0) - 1);
            newScores[myId]      = (newScores[myId] || 0) + 1;
            state.scores = newScores;
            await supabaseClient.from('rooms').update({ scores: newScores }).eq('id', state.currentUser.room_id);
            showToast(`🎲 Dice Roll: Stole 1 point from ${victim.name}!`, 4000);
            updateScoreboard();
            haptic([20, 10, 30]);
        }

    } else {
        showToast('🎲 Dice Roll: Nothing happened… this time.', 3000);
    }

    AP.renderTray();
}

/* ══════════════════════════════════════
   SHOP
══════════════════════════════════════ */
function getShopRotation() {
    const seed = (state.round || 1) * 7;
    const pool = [...SHOP_POOL];
    const result = [];
    let s = seed;
    while (result.length < 6 && pool.length > 0) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        const idx = s % pool.length;
        result.push(pool.splice(idx, 1)[0]);
    }
    return result;
}

function openShop() {
    playSound('openShop');
    const myId  = state.currentUser?.id;
    const myAP  = AP.points[myId] || 0;
    const scores = Object.entries(state.scores || {});
    const minScore = scores.length ? Math.min(...scores.map(([,s]) => s)) : 0;
    const myScore  = state.scores[myId] || 0;
    const maxScore = scores.length ? Math.max(...scores.map(([,s]) => s)) : 0;
    const isUnderdog = myScore <= minScore && scores.length > 1 && maxScore - myScore >= 2;

    document.getElementById('shopApDisplay').textContent = myAP;
    document.getElementById('underdogNotice').style.display = isUnderdog ? 'block' : 'none';

    const rotation = getShopRotation();
    const myInv   = AP.inventory[myId] || [];
    const grid    = document.getElementById('shopGrid');

    grid.innerHTML = rotation.map(abilId => {
        const ab = ABILITIES[abilId];
        if (!ab) return '';
        const cost      = isUnderdog ? Math.floor(ab.cost * 0.5) : ab.cost;
        const owned     = myInv.includes(abilId);
        const cantAfford = !owned && myAP < cost;
        return `
            <div class="shop-item ${owned ? 'owned' : cantAfford ? 'cant-afford' : ''}"
                 onclick="buyAbility('${abilId}', ${cost})">
                <span class="ability-rarity rarity-${ab.rarity}" style="position:static;display:inline-block;margin-bottom:6px;">${ab.rarity}</span>
                <span class="s-icon">${ab.icon}</span>
                <div class="s-name">${ab.name}</div>
                <div class="s-desc">${ab.desc}</div>
                <div class="s-cost">${owned ? '✓ Owned' : `⚡ ${cost} AP`}</div>
            </div>
        `;
    }).join('');

    document.getElementById('shopModal').classList.add('active');
}

function buyAbility(abilityId, cost) {
    playSound('purchase');
    const myId = state.currentUser?.id;
    const myAP = AP.points[myId] || 0;
    const inv  = AP.inventory[myId] || [];

    if (inv.includes(abilityId)) { showToast('Already owned!'); return; }
    if (myAP < cost)              { showToast('Not enough AP! Keep guessing correctly.'); return; }

    AP.spendAP(cost);
    AP.giveAbility(myId, abilityId);
    closeShop();
    const ab = ABILITIES[abilityId];
    showToast(`${ab.icon} ${ab.name} added to your tray!`);
    haptic([15, 25, 15]);
}

function closeShop() {
    playSound('closeShop');
    document.getElementById('shopModal').classList.remove('active');
    AP.renderTray();
}

/* ══════════════════════════════════════
   LOOT BOX
══════════════════════════════════════ */
function showLootBox(abilityId) {
    AP.lootboxPending = abilityId;
    const modal = document.getElementById('lootBoxModal');
    document.getElementById('lootBoxIcon').textContent    = '📦';
    document.getElementById('lootBoxReveal').style.display = 'none';
    document.getElementById('lootBoxSub').textContent      = 'Tap the box to open your reward!';
    document.getElementById('lootBoxIcon').style.animation = '';
    modal.classList.add('active');
}

function openLootBox() {
    playSound('openBox');
    const abilityId = AP.lootboxPending;
    if (!abilityId) return;
    const ab = ABILITIES[abilityId];
    document.getElementById('lootBoxIcon').textContent        = '✨';
    document.getElementById('lootBoxIcon').style.animation    = 'none';
    document.getElementById('lootBoxAbilityIcon').textContent = ab.icon;
    document.getElementById('lootBoxAbilityName').textContent = ab.name;
    document.getElementById('lootBoxAbilityDesc').textContent = ab.desc;
    document.getElementById('lootBoxReveal').style.display    = 'block';
    haptic([20, 40, 20, 60]);
    launchConfetti();
}

function closeLootBox() {
    playSound('closeBox');
    const abilityId = AP.lootboxPending;
    AP.lootboxPending = null;
    document.getElementById('lootBoxModal').classList.remove('active');
    if (abilityId) {
        const myId = state.currentUser?.id;
        AP.giveAbility(myId, abilityId);
        const ab = ABILITIES[abilityId];
        showToast(`${ab.icon} ${ab.name} added to your tray!`);
    }
}

function getLootBoxAbility() {
    const r = Math.random();
    let pool;
    if (r < 0.03)      pool = Object.values(ABILITIES).filter(a => a.rarity === 'legendary');
    else if (r < 0.15) pool = Object.values(ABILITIES).filter(a => a.rarity === 'epic');
    else if (r < 0.40) pool = Object.values(ABILITIES).filter(a => a.rarity === 'rare');
    else               pool = Object.values(ABILITIES).filter(a => a.rarity === 'common');
    if (!pool.length) pool = Object.values(ABILITIES);
    return pool[Math.floor(Math.random() * pool.length)].id;
}

/* ══════════════════════════════════════
   STREAK BANNER
══════════════════════════════════════ */
function showStreakBanner(text) {
    const el = document.getElementById('streakBanner');
    el.textContent = text;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 3000);
}

/* ══════════════════════════════════════
   UNDERDOG FREE SHIELD
══════════════════════════════════════ */
let _underdogGivenForRound = -1;
function checkUnderdogReward() {
    const myId = state.currentUser?.id;
    if (!myId || !state.scores) return;
    const thisRound = state.round || 1;
    if (_underdogGivenForRound === thisRound) return;

    const scores   = Object.entries(state.scores);
    if (scores.length < 2) return;
    const minScore = Math.min(...scores.map(([,s]) => s));
    const maxScore = Math.max(...scores.map(([,s]) => s));
    const myScore  = state.scores[myId] || 0;
    if (myScore > minScore || maxScore - myScore < 2) return;

    _underdogGivenForRound = thisRound;
    const inv = AP.inventory[myId] || [];
    if (state.doubleDownPenalty === 'minus_two' && !inv.includes('second_chance')) {
        AP.giveAbility(myId, 'second_chance');
        showToast('🛡️ Underdog bonus: Free Second Chance!', 4000);
    }
}

function checkLootBoxDrop() {
    if (!state.round) return;
    if (state.round % 3 === 0) {
        setTimeout(() => showLootBox(getLootBoxAbility()), 1800);
    }
}

/* ══════════════════════════════════════
   PATCH revealVotes — full ability scoring
══════════════════════════════════════ */
const _origRevealVotes = window.revealVotes;
window.revealVotes = async function() {
    // Override the full reveal with ability-aware scoring
    haptic([10, 40, 80]);
    playSound('reveal');
    const btn = document.getElementById('revealBtn');
    btn.disabled = true;
    btn.textContent = 'Revealing...';

    try {
        const roomId          = state.currentUser.room_id;
        const instigatorTarget = state.instigatorVote;
        const newScores        = { ...state.scores };
        const penalty          = state.doubleDownPenalty || 'lose_card';
        let majorityTargetId   = null;

        // Load DB ability_actions
        const { data: roomData } = await supabaseClient
            .from('rooms').select('ability_actions').eq('id', roomId).single();
        const abilityActions = roomData?.ability_actions || {};

        // All voter entries (non-instigator)
        let voterEntries = Object.entries(state.votes).filter(([vid]) => vid !== state.currentReader);

        /* ── VOTE SHUFFLE: randomise targets ── */
        const shufflerEntry = Object.entries(abilityActions).find(([, a]) => a.abilityId === 'vote_shuffle');
        if (shufflerEntry) {
            const [shufflerId, shufflerAction] = shufflerEntry;
            // If the shuffle has already been computed (idempotent across re-runs), reuse it.
            // Otherwise compute a fresh permutation and persist it so every client (and showResults) sees it.
            let shuffleMap = shufflerAction?.params?.shuffleMap;
            if (!shuffleMap || typeof shuffleMap !== 'object') {
                const voterIds = voterEntries.map(([id]) => id);
                const shuffledTargets = voterEntries.map(([, v]) => v.target);
                // Fisher–Yates
                for (let i = shuffledTargets.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [shuffledTargets[i], shuffledTargets[j]] = [shuffledTargets[j], shuffledTargets[i]];
                }
                shuffleMap = {};
                voterIds.forEach((id, i) => { shuffleMap[id] = shuffledTargets[i]; });
                // Persist the map onto the shuffler's ability_action so showResults can re-apply it
                abilityActions[shufflerId] = {
                    ...shufflerAction,
                    params: { ...(shufflerAction.params || {}), shuffleMap }
                };
                try {
                    await supabaseClient
                        .from('rooms')
                        .update({ ability_actions: abilityActions })
                        .eq('id', roomId);
                } catch (e) { console.warn('vote_shuffle persist failed', e); }
            }
            // Apply the (persisted) shuffle map to voterEntries for scoring
            voterEntries = voterEntries.map(([id, vote]) => [id, { ...vote, target: shuffleMap[id] ?? vote.target }]);
        }

        // Immunity does not affect scoring — votes for immune players count normally
        const immunePlayers = new Set(); // empty — immunity is UI only

        /* ── REFLECT set ── */
        const reflectors = new Set(
            Object.entries(abilityActions)
                .filter(([, a]) => a.abilityId === 'reflect')
                .map(([id]) => id)
        );

        /* ── CURSE targets ── */
        const cursedTargets = {};
        Object.entries(abilityActions).forEach(([curserId, a]) => {
            if (a.abilityId === 'curse' && a.params?.targetId) {
                cursedTargets[a.params.targetId] = curserId;
            }
        });

        /* ── KINGMAKER override ── */
        const kingmakerEntry  = Object.entries(abilityActions).find(([, a]) => a.abilityId === 'kingmaker');
        const kingmakerTarget = kingmakerEntry?.[1]?.params?.targetId || null;

        /* ── Effective instigator target — immunity does not nullify it ── */
        const effectiveTarget = instigatorTarget;

        const matchers      = voterEntries.filter(([, v]) => v.target === effectiveTarget && effectiveTarget);
        const anyMatched    = matchers.length > 0;

        /* ── KINGMAKER: override who wins ── */
        if (kingmakerTarget) {
            newScores[kingmakerTarget] = (newScores[kingmakerTarget] || 0) + 2;

        } else if (anyMatched) {
            matchers.forEach(([voterId, vote]) => {
                const ab = abilityActions[voterId];

                // REFLECT: if this voter aimed at a reflector, their vote bounces — no points
                if (reflectors.has(vote.target)) {
                    if (vote.doubleDown) {
                        if (penalty === 'minus_two') newScores[voterId] = (newScores[voterId] || 0) - 2;
                        if (penalty === 'reusable')  supabaseClient.from('players').update({ double_down_used: true }).eq('id', voterId);
                    }
                    return;
                }

                // TRIPLE THREAT: ×3 points if correct
                const weight = (ab?.abilityId === 'triple_threat') ? 3 : 1;
                const base   = vote.doubleDown ? 2 : 1;
                let pts      = base * weight;

                // MARKED TARGET (own use): marker gets +1 if they voted for their OWN marked target
                if (ab?.abilityId === 'marked_target' && ab?.params?.targetId === vote.target) {
                    pts += 1;
                }
                // MARKED TARGET (by someone else): anyone voting for a marked player gets +1
                const markerEntry = Object.entries(abilityActions).find(([mid, a]) => mid !== voterId && a.abilityId === 'marked_target' && a.params?.targetId === vote.target);
                if (markerEntry) {
                    pts += 1;
                }

                newScores[voterId] = (newScores[voterId] || 0) + pts;
            });

            // Wrong voters who used Double Play: apply penalty
            const wrongDoubles = voterEntries.filter(([, v]) => v.doubleDown && v.target !== effectiveTarget);
            wrongDoubles.forEach(([voterId, vote]) => {
                const ab = abilityActions[voterId];
                // SECOND CHANCE cancels penalty
                if (ab?.abilityId === 'second_chance') return;
                if (penalty === 'minus_two') newScores[voterId] = (newScores[voterId] || 0) - 2;
                if (penalty === 'reusable')  supabaseClient.from('players').update({ double_down_used: true }).eq('id', voterId);
                if (penalty === 'reusable_minus_two') {
                    newScores[voterId] = (newScores[voterId] || 0) - 2;
                    // Card is NOT lost — no double_down_used update
                }
            });

            // TRIPLE THREAT wrong: −3
            voterEntries.filter(([vid, vote]) => {
                const ab = abilityActions[vid];
                return ab?.abilityId === 'triple_threat' && vote.target !== effectiveTarget && !reflectors.has(vote.target);
            }).forEach(([vid]) => {
                const ab = abilityActions[vid];
                if (ab?.abilityId === 'second_chance') return;
                newScores[vid] = (newScores[vid] || 0) - 3;
            });

        } else {
            // Nobody matched — majority fallback
            const voteCounts = {};
            voterEntries.forEach(([, v]) => {
                if (!immunePlayers.has(v.target)) {
                    voteCounts[v.target] = (voteCounts[v.target] || 0) + 1;
                }
            });
            let maxVotes = 0;
            Object.entries(voteCounts).forEach(([target, count]) => {
                if (count > maxVotes) { maxVotes = count; majorityTargetId = target; }
            });

            voterEntries.forEach(([voterId, vote]) => {
                const ab      = abilityActions[voterId];
                const correct = vote.target === majorityTargetId;
                if (reflectors.has(vote.target) && correct) return; // reflect cancels

                const weight = (ab?.abilityId === 'triple_threat') ? 3 : 1;
                if (correct) {
                    const base = vote.doubleDown ? 2 : 1;
                    let pts    = base * weight;
                    // MARKED TARGET (own use): marker gets +1 if they voted for their OWN marked target
                    if (ab?.abilityId === 'marked_target' && ab?.params?.targetId === vote.target) {
                        pts += 1;
                    }
                    const markerEntry = Object.entries(abilityActions).find(([mid, a]) => mid !== voterId && a.abilityId === 'marked_target' && a.params?.targetId === vote.target);
                    if (markerEntry) pts += 1;
                    newScores[voterId] = (newScores[voterId] || 0) + pts;
                } else {
                    if (vote.doubleDown) {
                        if (ab?.abilityId === 'second_chance') return;
                        if (penalty === 'minus_two') newScores[voterId] = (newScores[voterId] || 0) - 2;
                        if (penalty === 'reusable')  supabaseClient.from('players').update({ double_down_used: true }).eq('id', voterId);
                        if (penalty === 'reusable_minus_two') {
                            newScores[voterId] = (newScores[voterId] || 0) - 2;
                            // Card is NOT lost — no double_down_used update
                        }
                    }
                    if (ab?.abilityId === 'triple_threat') {
                        if (ab?.abilityId === 'second_chance') return;
                        newScores[voterId] = (newScores[voterId] || 0) - 3;
                    }
                }
            });
        }

        /* ── CURSE: −1 if cursed player was voted ── */
        Object.entries(cursedTargets).forEach(([targetId]) => {
            const wasVoted = voterEntries.some(([, v]) => v.target === targetId);
            if (wasVoted) newScores[targetId] = Math.max(0, (newScores[targetId] || 0) - 1);
        });

        /* ── REFLECT: negate points for those who aimed at a reflector ── */
        voterEntries.forEach(([voterId, vote]) => {
            if (reflectors.has(vote.target) && voterId !== vote.target) {
                // They lost their correct score — already handled by early-return above
                // Additionally apply double-down penalty if applicable
                if (vote.doubleDown) {
                    const ab = abilityActions[voterId];
                    if (ab?.abilityId !== 'second_chance') {
                        if (penalty === 'minus_two') newScores[voterId] = (newScores[voterId] || 0) - 2;
                    }
                }
            }
        });

        // No negatives
        Object.keys(newScores).forEach(id => { if (newScores[id] < 0) newScores[id] = 0; });

        const { error } = await supabaseClient.from('rooms').update({
            game_state:       'results',
            scores:           newScores,
            last_majority:    majorityTargetId,
            majority_fallback: !anyMatched && !kingmakerTarget,
        }).eq('id', roomId);

        if (error) throw error;

    } catch (error) {
        console.error('Reveal error:', error);
        showToast('Failed to reveal: ' + error.message);
        btn.disabled    = false;
        btn.textContent = '🎉 Reveal Votes';
    }
};

/* ══════════════════════════════════════
   PATCH showResults — full ability-aware display
══════════════════════════════════════ */
let _apGrantedForRound = -1;

window.showResults = function() {
    // ── Run base UI setup (question card, instigator pick display, continue btn) ──
    document.getElementById('readerView').style.display  = 'none';
    document.getElementById('voterView').style.display   = 'none';
    document.getElementById('resultsView').style.display = 'block';

    document.getElementById('resultQuestion').textContent = state.currentQuestion || '';
    const pickedPlayer = state.players.find(p => p.id === state.instigatorVote);
    document.getElementById('instigatorPickDisplay').textContent = pickedPlayer ? pickedPlayer.name : '???';

    const abilityActions   = { ...(state.abilityActions || {}) };
    let voterEntries       = Object.entries(state.votes).filter(([vid]) => vid !== state.currentReader);
    const instigatorTarget = state.instigatorVote;
    const penalty          = state.doubleDownPenalty || 'lose_card';

    /* ── VOTE SHUFFLE detection — apply persisted shuffle map so display matches scoring ── */
    const shufflerEntry = Object.entries(abilityActions).find(([, a]) => a.abilityId === 'vote_shuffle');
    const shufflerName  = shufflerEntry ? state.players.find(p => p.id === shufflerEntry[0])?.name : null;
    const shuffleMap    = shufflerEntry?.[1]?.params?.shuffleMap;
    if (shuffleMap && typeof shuffleMap === 'object') {
        voterEntries = voterEntries.map(([id, vote]) => [id, { ...vote, target: shuffleMap[id] ?? vote.target }]);
    }

    /* ── REFLECT set (display) ── */
    const reflectors    = new Set(Object.entries(abilityActions).filter(([,a]) => a.abilityId === 'reflect').map(([id]) => id));
    const reflectNames  = [...reflectors].map(id => state.players.find(p => p.id === id)?.name).filter(Boolean);

    // Immunity does not affect scoring — votes for immune players count normally
    const immunePlayers = new Set(); // empty — immunity is UI only
    const effectiveTarget = instigatorTarget; // always the real target

    const anyMatched = voterEntries.some(([, v]) => v.target === effectiveTarget && effectiveTarget);
    let majorityTargetId = null;

    if (!anyMatched) {
        const voteCounts = {};
        voterEntries.forEach(([, v]) => {
            voteCounts[v.target] = (voteCounts[v.target] || 0) + 1; // immunity does not affect scoring
        });
        let maxVotes = 0;
        Object.entries(voteCounts).forEach(([target, count]) => {
            if (count > maxVotes) { maxVotes = count; majorityTargetId = target; }
        });
        const mc = document.getElementById('majorityFallbackCard');
        if (mc) {
            mc.style.display = 'block';
            document.getElementById('majorityTarget').textContent = state.players.find(p => p.id === majorityTargetId)?.name || '?';
        }
    } else {
        const mc = document.getElementById('majorityFallbackCard');
        if (mc) mc.style.display = 'none';
    }

    // KINGMAKER
    const kingEntry  = Object.entries(abilityActions).find(([,a]) => a.abilityId === 'kingmaker');
    const kingTarget = kingEntry?.[1]?.params?.targetId;

    const instigatorPlayer = state.players.find(p => p.id === state.currentReader);
    let rows = [];

    // Vote shuffle banner
    if (shufflerName) {
        rows.push(`<div class="result-item" style="border-left-color:#48dbfb;background:rgba(72,219,251,0.07);">
            <div style="width:100%;text-align:center;font-size:0.82rem;color:#48dbfb;font-weight:700;">
                🔀 ${shufflerName} used Vote Shuffle — all votes scrambled!
            </div></div>`);
    }
    // Reflect banner
    if (reflectNames.length) {
        rows.push(`<div class="result-item" style="border-left-color:#c39eff;background:rgba(163,84,255,0.07);">
            <div style="width:100%;text-align:center;font-size:0.82rem;color:#c39eff;font-weight:700;">
                🪞 ${reflectNames.join(', ')} used Reflect — votes aimed at them bounce back!
            </div></div>`);
    }
    // Kingmaker banner
    if (kingTarget) {
        const kname = state.players.find(p => p.id === kingTarget)?.name || '?';
        const kuser = state.players.find(p => p.id === kingEntry[0])?.name || '?';
        rows.push(`<div class="result-item" style="border-left-color:#feca57;background:rgba(254,202,87,0.07);">
            <div style="width:100%;text-align:center;font-size:0.82rem;color:#feca57;font-weight:700;">
                👑 ${kuser} used Kingmaker — ${kname} wins the round!
            </div></div>`);
    }

    // Instigator row
    if (instigatorPlayer) {
        rows.push(`<div class="result-item" style="border-left-color:#feca57;opacity:0.7;">
            <div>
                <div class="voter-name">🎯 ${instigatorPlayer.name} <span style="font-size:0.7rem;color:#feca57;">(Instigator)</span></div>
                <div class="voted-for">picked ${pickedPlayer?.name || '?'}</div>
            </div>
            <div style="color:#a0a0a0;font-size:0.9rem;">No pts</div>
        </div>`);
    }

    // Voter rows
    voterEntries.forEach(([voterId, vote]) => {
        const voter  = state.players.find(p => p.id === voterId);
        const target = state.players.find(p => p.id === vote.target);
        const ab     = abilityActions[voterId];

        const isAnon        = ab?.abilityId === 'anon_strike';
        const isTriple      = ab?.abilityId === 'triple_threat';
        const isMarked      = ab?.abilityId === 'marked_target';
        const isReflected   = reflectors.has(vote.target);
        const isImmune      = immunePlayers.has(vote.target);

        // Determine correct
        let correct = false;
        if (anyMatched)  correct = vote.target === effectiveTarget && !!effectiveTarget && !isReflected;
        else             correct = vote.target === majorityTargetId && !isReflected;

        // Points calculation for display
        let pts = 0, penaltyText = '';
        if (kingTarget) {
            // Kingmaker round: only the chosen player wins (+2), all voters get 0
            correct = false;
            pts     = 0;
            penaltyText = '👑 Kingmaker round — chosen player wins';
        } else if (correct) {
            const weight = isTriple ? 3 : 1;
            pts = (vote.doubleDown ? 2 : 1) * weight;
            // MARKED TARGET (own use): marker gets +1 if they voted for their OWN marked target
            if (isMarked && ab?.params?.targetId === vote.target) {
                pts += 1;
            }
            const markerEntry2 = Object.entries(abilityActions).find(([mid, a]) => mid !== voterId && a.abilityId === 'marked_target' && a.params?.targetId === vote.target);
            if (markerEntry2) pts += 1;
        } else {
            if (isTriple) { pts = -3; penaltyText = '💥 Triple Threat backfire!'; }
            if (vote.doubleDown && ab?.abilityId !== 'second_chance') {
                if (penalty === 'minus_two') { penaltyText = '💀 -2 pts'; pts = isTriple ? pts - 2 : -2; }
                else if (penalty === 'reusable') { penaltyText = '♻️ Card lost'; if (!isTriple) pts = 0; }
                else if (penalty === 'reusable_minus_two') { penaltyText = '🔁 -2 pts (card kept)'; pts = isTriple ? pts - 2 : -2; }
                else { penaltyText = '🃏 Lost Double Play'; if (!isTriple) pts = 0; }
            } else if (vote.doubleDown && ab?.abilityId === 'second_chance') {
                penaltyText = '❤️ Second Chance saved you!'; pts = 0;
            }
        }

        /* ── ANONYMOUS: hide voter name and target ── */
        const displayName   = isAnon ? `<span style="color:#6c6c7e;font-style:italic;">🕶️ ???</span>` : (voter?.name || 'Unknown');
        const displayTarget = isAnon ? `<span style="color:#6c6c7e;">???</span>` : (target?.name || 'Unknown');
        const displayPoints = isAnon
            ? `<div class="points-earned" style="color:#6c6c7e;">?</div>`
            : `<div class="points-earned" style="color:${pts > 0 ? '#2ecc71' : pts < 0 ? '#ff4757' : '#a0a0a0'}">${pts > 0 ? '+'+pts : pts < 0 ? pts : '0'}</div>`;

        // Ability tag lines
        let abilityTag = '';
        if (isAnon)                                     abilityTag = `<div style="font-size:0.68rem;color:#6c6c7e;margin-top:2px;">🕶️ Identity hidden</div>`;
        else if (isTriple && correct)                   abilityTag = `<div style="font-size:0.68rem;color:#48dbfb;margin-top:2px;">💥 Triple Threat ×3</div>`;
        else if (isTriple && !correct)                  abilityTag = `<div style="font-size:0.68rem;color:#ff4757;margin-top:2px;">💥 Triple Threat backfire −3</div>`;
        else if (isMarked && correct && ab?.params?.targetId === vote.target) {
                                                         abilityTag = `<div style="font-size:0.68rem;color:#feca57;margin-top:2px;">🎯 Marked Target hit — +1 bonus</div>`;
        }
        // Bonus tag for any voter (not the marker) who hit a marked target
        const externalMarker = Object.entries(abilityActions).find(([mid, a]) => mid !== voterId && a.abilityId === 'marked_target' && a.params?.targetId === vote.target);
        if (externalMarker && correct && !isAnon)        abilityTag += `<div style="font-size:0.68rem;color:#feca57;margin-top:2px;">🎯 Hit a marked target — +1 bonus</div>`;
        if (isReflected && !isAnon)                     abilityTag += `<div style="font-size:0.68rem;color:#c39eff;margin-top:2px;">🪞 Reflected — vote bounced back</div>`;
        if (isImmune && !isAnon && vote.target !== effectiveTarget)
                                                         abilityTag += `<div style="font-size:0.68rem;color:#54a0ff;margin-top:2px;">🛡️ Target was immune</div>`;

        const rowClass = isAnon ? '' : (correct ? 'correct' : 'wrong');

        rows.push(`<div class="result-item ${rowClass}" ${isAnon ? 'style="border-left-color:#4a4a5a;"' : ''}>
            <div>
                <div class="voter-name">${displayName}</div>
                <div class="voted-for">guessed → ${displayTarget}</div>
                ${vote.doubleDown && !isAnon ? `<div style="color:#f5576c;font-size:0.75rem;margin-top:2px;">🚀 Double Play${penaltyText ? ' · '+penaltyText : ''}</div>` : (!isAnon && penaltyText ? `<div style="color:#ff4757;font-size:0.75rem;">${penaltyText}</div>` : '')}
                ${abilityTag}
            </div>
            ${displayPoints}
        </div>`);
    });

    document.getElementById('resultsList').innerHTML = rows.join('');
    updateScoreboard();
    setTimeout(animateResultItems, 80);

    // Sounds + confetti
    haptic([30, 50, 30]);
    const anyCorrect = voterEntries.some(([vid, vote]) => {
        if (vid === state.currentReader) return false;
        return anyMatched ? vote.target === instigatorTarget : vote.target === majorityTargetId;
    });
    if (anyCorrect) setTimeout(launchConfetti, 300);

    const myVote = state.votes[state.currentUser?.id];
    if (state.currentUser?.id !== state.currentReader && myVote) {
        const myCorrect  = anyMatched ? myVote.target === instigatorTarget : myVote.target === majorityTargetId;
        const myPenalty  = !myCorrect && myVote.doubleDown;
        setTimeout(() => {
            if      (myPenalty && (penalty === 'minus_two' || penalty === 'reusable_minus_two'))  playSound('penalty');
            else if (myPenalty)                              playSound('lost');
            else if (myCorrect)                              playSound('correct');
            else                                             playSound('wrong');
        }, 400);
    }

    // Continue button
    const continueBtn = document.getElementById('continueBtn');
    if (state.isHost) { continueBtn.classList.remove('hidden'); continueBtn.textContent = 'Continue'; continueBtn.disabled = false; }
    else               { continueBtn.classList.add('hidden'); }

    // AP grants (deduplicated per round)
    const myId2     = state.currentUser?.id;
    const thisRound = state.round || 1;
    if (myId2 && _apGrantedForRound !== thisRound) {
        _apGrantedForRound = thisRound;
        if (myId2 === state.currentReader) {
            AP.addAP(myId2, 20);
            setTimeout(() => showToast('🎯 +20 AP for being the Instigator!', 2500), 400);
        } else if (myVote) {
            const myCorrect2 = anyMatched ? myVote.target === instigatorTarget : myVote.target === majorityTargetId;
            if (myCorrect2) {
                AP.addAP(myId2, 20);
                setTimeout(() => showToast('✅ +20 AP — correct guess!', 2500), 400);
                if (!AP.streaks[myId2]) AP.streaks[myId2] = 0;
                AP.streaks[myId2]++;
                const streak = AP.streaks[myId2];
                if (streak === 3) { showStreakBanner('🔥 3 in a row!'); setTimeout(() => showLootBox(getLootBoxAbility()), 1400); }
                else if (streak === 5) { showStreakBanner('💥 5 STREAK!'); const rp = Object.values(ABILITIES).filter(a=>a.rarity==='rare'||a.rarity==='epic'); setTimeout(()=>showLootBox(rp[Math.floor(Math.random()*rp.length)].id),1400); }
                else if (streak === 6) { showStreakBanner('👑 6 STREAK! LEGENDARY!'); const lp=Object.values(ABILITIES).filter(a=>a.rarity==='legendary'); setTimeout(()=>showLootBox(lp[Math.floor(Math.random()*lp.length)].id),1400); }
                else if (streak >= 2) showStreakBanner(`🔥 ${streak}x Streak!`);
            } else {
                AP.addAP(myId2, 10);
                setTimeout(() => showToast('❌ +10 AP — wrong guess', 2000), 400);
                AP.streaks[myId2] = 0;
            }
        }
        setTimeout(checkLootBoxDrop, 1500);
    }
    AP.renderBar();
    AP.renderTray();
};

/* ══════════════════════════════════════
   PATCH nextRound — clear abilities & pills
══════════════════════════════════════ */
const _origNextRoundAP = window.nextRound;
window.nextRound = async function() {
    AP.resetRound();         // clears activeThisRound → removes all pills
    _apGrantedForRound   = -1;
    _underdogGivenForRound = -1;
    return _origNextRoundAP.apply(this, arguments);
};

/* ══════════════════════════════════════
   PATCH initGameView — inject tray + load AP
══════════════════════════════════════ */
const _origInitGameViewAP = window.initGameView;
window.initGameView = function() {
    AP.load();
    // ── Reset ability pills for ALL clients at the start of every round ──
    // (host resets via nextRound patch; non-host clients come through here)
    AP.resetRound();
    _origInitGameViewAP.apply(this, arguments);
    setTimeout(() => {
        injectAbilityTray();
        AP.renderBar();
        AP.renderTray();
        checkUnderdogReward();
    }, 350);
};

/* ══════════════════════════════════════
   PATCH updateVoteOptions — hide immune players
══════════════════════════════════════ */
const _origUpdateVoteOptionsAP = window.updateVoteOptions;
window.updateVoteOptions = function() {
    const allActions    = { ...(state.abilityActions || {}), ...AP.activeThisRound };
    const immunePlayers = Object.entries(allActions)
        .filter(([, a]) => a.abilityId === 'immunity')
        .map(([id]) => id);

    if (immunePlayers.length > 0) {
        const myId = state.currentUser?.id;
        const iAmImmune = immunePlayers.includes(myId);
        const originalPlayers = state.players;

        // Immune players are hidden from everyone's grid EXCEPT their own view
        // (they can still vote for themselves)
        state.players = state.players.filter(p => {
            if (!immunePlayers.includes(p.id)) return true; // not immune — always visible
            return p.id === myId; // immune — only visible to themselves
        });

        _origUpdateVoteOptionsAP.apply(this, arguments);
        state.players = originalPlayers;

        if (iAmImmune) {
            setTimeout(() => showToast('🛡️ Immunity active — you are hidden from everyone else!', 4000), 300);
        }
    } else {
        _origUpdateVoteOptionsAP.apply(this, arguments);
    }
};

/* ══════════════════════════════════════
   PATCH startGame — init AP for all players
══════════════════════════════════════ */
const _origStartGameAP = window.startGame;
window.startGame = async function() {
    state.players.forEach(p => {
        if (!AP.points[p.id])    AP.points[p.id]    = 0;
        if (!AP.inventory[p.id]) AP.inventory[p.id] = [];
        if (!AP.streaks[p.id])   AP.streaks[p.id]   = 0;
    });
    return _origStartGameAP.apply(this, arguments);
};

/* Close shop when clicking outside */
document.getElementById('shopModal').addEventListener('click', function(e) {
    if (e.target === this) closeShop();
});

console.log('⚡ Ability System v3 loaded — all abilities fully corrected');
