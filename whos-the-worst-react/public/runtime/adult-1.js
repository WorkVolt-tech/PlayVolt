
    function showRules() {
        playSound('click');
        document.getElementById('rulesModal').classList.add('active');
    }

    function hideRules(event) {
        if (!event || event.target.id === 'rulesModal' || event.target.tagName === 'BUTTON') {
            playSound('click');
            document.getElementById('rulesModal').classList.remove('active');
        }
    }
    // ==========================================
    // SOUND SYSTEM
    // ==========================================
    const SOUND_BASE = 'https://raw.githubusercontent.com/WorkVolt-tech/PlayVolt/main/sounds/';

    const SOUNDS = {
        cardFlip:    new Audio(SOUND_BASE + 'card-flip.opus'),
        voteClick:   new Audio(SOUND_BASE + 'vote-click.opus'),
        correct:     new Audio(SOUND_BASE + 'correct-guess.opus'),
        wrong:       new Audio(SOUND_BASE + 'wrong-guess.opus'),
        reveal:      new Audio(SOUND_BASE + 'reveal.opus'),
        win:         new Audio(SOUND_BASE + 'win.opus'),
        doubleDown:  new Audio(SOUND_BASE + 'double-play.opus'),
        lost:        new Audio(SOUND_BASE + 'lost.opus'),
        penalty:     new Audio(SOUND_BASE + 'penalty.opus'),
        openShop:    new Audio(SOUND_BASE + 'open-shop.opus'),
        closeShop:   new Audio(SOUND_BASE + 'close-shop.opus'),
        purchase:    new Audio(SOUND_BASE + 'purchase.opus'),
        useAbility:  new Audio(SOUND_BASE + 'use-ability.opus'),
        target:      new Audio(SOUND_BASE + 'target.opus'),
        openBox:     new Audio(SOUND_BASE + 'open-box.opus'),
        closeBox:    new Audio(SOUND_BASE + 'close-box.opus'),
    };

    // Preload all sounds
    Object.values(SOUNDS).forEach(s => { s.preload = 'auto'; });

    let isMuted = localStorage.getItem('wtw_muted') === 'true';

    function playSound(name) {
        if (isMuted) return;
        const s = SOUNDS[name];
        if (!s) {
            console.warn('Sound not found:', name);
            return;
        }
        s.currentTime = 0;
        s.play().catch((e) => {
            console.log('Sound play failed:', e.message);
        });
    }

    // Trigger animation on element
    function triggerAnimation(element, animationClass) {
        if (!element) return;
        element.classList.remove(animationClass);
        void element.offsetWidth; // Force reflow
        element.classList.add(animationClass);
    }

    // Animate vote selection
    function animateVoteSelection(element) {
        triggerAnimation(element, 'vote-snap');
        playSound('click');
        haptic([20, 30]);
    }

    // Animate card selection
    function animateCardSelection(element) {
        triggerAnimation(element, 'card-selected');
        playSound('cardFlip');
        haptic([30, 50, 30]);
    }

    // Animate button press
    function animateButtonPress(element) {
        triggerAnimation(element, 'button-press');
    }

    // Animate score increment
    function animateScoreIncrement(playerId, points) {
        const scoreEl = document.getElementById(`score-${playerId}`);
        if (scoreEl) {
            const floatEl = document.createElement('div');
            floatEl.className = 'score-float';
            floatEl.textContent = `+${points}`;
            floatEl.style.color = points > 0 ? 'var(--success)' : 'var(--danger)';
            scoreEl.appendChild(floatEl);
            setTimeout(() => floatEl.remove(), 1200);
        }
    }

    function toggleMute() {
        isMuted = !isMuted;
        localStorage.setItem('wtw_muted', isMuted);
        document.getElementById('muteBtn').textContent = isMuted ? '🔇' : '🔊';
    }

    // Set initial mute icon once DOM ready
    (() => {
        const btn = document.getElementById('muteBtn');
        if (btn) btn.textContent = isMuted ? '🔇' : '🔊';
    })();


    // ==========================================
    // VISUAL ENHANCEMENTS (pure UI, no game logic)
    // ==========================================

    // ── Avatar color palette ──
    const AVATAR_COLORS = [
        ['#ff6b6b','#ee5a24'],['#feca57','#f9ca24'],['#48dbfb','#00a8ff'],
        ['#ff9ff3','#f368e0'],['#54a0ff','#2e86de'],['#5f27cd','#341f97'],
        ['#1dd1a1','#10ac84'],['#ff9f43','#ee5a24'],['#c8d6e5','#8395a7'],
        ['#fd79a8','#e84393'],['#a29bfe','#6c5ce7'],['#00b894','#00cec9'],
    ];
    function avatarColor(name) {
        let h = 0;
        for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xffff;
        const [a,b] = AVATAR_COLORS[h % AVATAR_COLORS.length];
        return `background: linear-gradient(135deg, ${a}, ${b})`;
    }

    // ── Haptic feedback ──
    function haptic(pattern = [10]) {
        if (navigator.vibrate) navigator.vibrate(pattern);
    }

    // ── Confetti ──
    let _confettiAnim = null;
    function launchConfetti() {
        const canvas = document.getElementById('confettiCanvas');
        if (!canvas) return;
        canvas.style.display = 'block';
        canvas.width  = window.innerWidth;
        canvas.height = window.innerHeight;
        const ctx = canvas.getContext('2d');
        const colors = ['#ff6b6b','#feca57','#48dbfb','#ff9ff3','#54a0ff','#1dd1a1','#ff9f43'];
        const pieces = Array.from({length: 120}, () => ({
            x: Math.random() * canvas.width,
            y: -10 - Math.random() * 120,
            r: 5 + Math.random() * 7,
            c: colors[Math.floor(Math.random() * colors.length)],
            vx: -2 + Math.random() * 4,
            vy: 3 + Math.random() * 5,
            rot: Math.random() * 360,
            spin: -3 + Math.random() * 6,
            shape: Math.random() > 0.5 ? 'rect' : 'circle',
        }));
        let start = null;
        function draw(ts) {
            if (!start) start = ts;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            pieces.forEach(p => {
                p.x  += p.vx; p.y += p.vy; p.rot += p.spin; p.vy += 0.08;
                ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * Math.PI / 180);
                ctx.fillStyle = p.c;
                if (p.shape === 'rect') ctx.fillRect(-p.r, -p.r/2, p.r*2, p.r);
                else { ctx.beginPath(); ctx.arc(0,0,p.r,0,Math.PI*2); ctx.fill(); }
                ctx.restore();
            });
            if (ts - start < 3500) {
                _confettiAnim = requestAnimationFrame(draw);
            } else {
                ctx.clearRect(0,0,canvas.width,canvas.height);
                canvas.style.display = 'none';
            }
        }
        if (_confettiAnim) cancelAnimationFrame(_confettiAnim);
        _confettiAnim = requestAnimationFrame(draw);
    }

    // ── Animate results appearing one by one ──
    function animateResultItems() {
        const items = document.querySelectorAll('.result-item');
        items.forEach((el, i) => {
            el.style.animationDelay = (i * 0.12) + 's';
            if (el.classList.contains('wrong')) {
                setTimeout(() => el.classList.add('anim-done'), (i * 120) + 400);
            }
        });
    }

    // ── Float a score increment ──
    function floatScore(playerId, delta) {
        if (delta <= 0) return;
        const board = document.getElementById('scoreboard');
        if (!board) return;
        const items = board.querySelectorAll('.score-item');
        items.forEach(item => {
            const name = item.querySelector('.score-name')?.textContent;
            const player = state.players.find(p => p.name === name && p.id === playerId);
            if (player) {
                const floater = document.createElement('div');
                floater.className = 'score-float';
                floater.textContent = '+' + delta;
                item.style.position = 'relative';
                item.appendChild(floater);
                setTimeout(() => floater.remove(), 1300);
            }
        });
    }

    // ── Update round indicator ──
    function updateRoundIndicator() {
        const el = document.getElementById('roundNum');
        if (el) el.textContent = state.round || 1;
    }

    // ── Patch updateScoreboard to add progress bars + store prev scores ──
    let _prevScores = {};
    const _origUpdateScoreboard = typeof updateScoreboard === 'function' ? updateScoreboard : null;

    // ==========================================
    // CONFIGURATION
    // ==========================================
    const SUPABASE_URL = 'https://porpqvphytecuidomcgy.supabase.co';
    const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBvcnBxdnBoeXRlY3VpZG9tY2d5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQyMzQwODUsImV4cCI6MjA4OTgxMDA4NX0.IFECuGpxl4HcMfFx7oqmbsVdeOLMK_4wvEi2L-NGNzI';
    const ADMIN_PASSWORD = 'worst123';

    // ==========================================
    // GLOBAL VARIABLES
    // ==========================================
    let supabaseClient = null;
    let realtimeChannel = null;
    let isAdminLoggedIn = false;

    const CONFIG = {
        MIN_PLAYERS: 3,
        POINTS_TO_WIN: 7,
        QUESTIONS: []
    };

    const state = {
        currentUser: null,
        roomCode: null,
        isHost: false,
        players: [],
        gameState: 'waiting',
        currentQuestion: null,
        currentReader: null,
        votes: {},
        scores: {},
        doubleDownUsed: false,
        hasVoted: false,
        round: 1,
        instigatorVote: null,
        instigatorVoteConfirmed: false,
        doubleDownPenalty: 'lose_card', // 'lose_card' or 'minus_two'
        pointsToWin: 7
    };

    // ==========================================
    // INITIALIZATION
    // ==========================================
    window.__wtwStart = function() {
        console.log('Window loaded, initializing...');
        initSupabase();
    };

    async function initSupabase() {
        try {
            supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
            const { error } = await supabaseClient.from('rooms').select('count', { count: 'exact', head: true });
            if (error && error.code !== 'PGRST116') throw error;
            updateConnectionStatus(true);
            await loadQuestionsFromSupabase();
            const restored = await tryRestoreSession();
            if (!restored) {
                showScreen('joinScreen');
                showToast(`Connected! ${CONFIG.QUESTIONS.length} questions ready`);
            }
        } catch (error) {
            console.error('Connection error:', error);
            updateConnectionStatus(false);
            showScreen('joinScreen');
            showToast('Connection failed. Check console.');
        }
    }

    // ==========================================
    // SESSION PERSISTENCE (survive refresh)
    // ==========================================
    function saveSession() {
        if (!state.currentUser) return;
        sessionStorage.setItem('wtw_adult_session', JSON.stringify({
            playerId: state.currentUser.id,
            roomCode: state.roomCode
        }));
    }

    function clearSession() {
        sessionStorage.removeItem('wtw_adult_session');
    }

    async function tryRestoreSession() {
        try {
            const raw = sessionStorage.getItem('wtw_adult_session');
            if (!raw) return false;
            const { playerId, roomCode } = JSON.parse(raw);
            if (!playerId || !roomCode) return false;

            const { data: player, error: pErr } = await supabaseClient
                .from('players').select('*').eq('id', playerId).single();
            if (pErr || !player) { clearSession(); return false; }

            const { data: room, error: rErr } = await supabaseClient
                .from('rooms').select('*').eq('code', roomCode).single();
            if (rErr || !room) { clearSession(); return false; }

            state.currentUser = player;
            state.roomCode = roomCode;
            state.isHost = player.is_host;

            showToast('Welcome back, ' + player.name + '! \u{1F44B}');

            if (room.game_state === 'playing' || room.game_state === 'results') {
                state.gameState = room.game_state;
                state.currentQuestion = room.current_question;
                state.currentReader = room.current_reader;
                state.round = room.current_round || 1;
                state.instigatorVote = room.instigator_vote;
                state.instigatorVoteConfirmed = !!room.instigator_vote;
                if (room.double_down_penalty) state.doubleDownPenalty = room.double_down_penalty;
                if (room.points_to_win) { state.pointsToWin = room.points_to_win; CONFIG.POINTS_TO_WIN = room.points_to_win; }
                if (room.scores) state.scores = room.scores;
                if (room.ability_actions) state.abilityActions = room.ability_actions;
                // Restore AP from localStorage on session resume
                try { if (typeof AP !== 'undefined') AP.load(); } catch(e) {}
                showScreen('gameScreen');
                await loadPlayers(room.id);
                await loadVotes(room.id);
                subscribeToRoom(room.id);
                setTimeout(() => {
                    if (room.game_state === 'results') showResults();
                    else initGameView();
                }, 200);
            } else {
                enterLobby(room.id);
            }
            return true;
        } catch (e) {
            console.error('Session restore error:', e);
            clearSession();
            return false;
        }
    }

    // ==========================================
    // QUESTIONS MANAGEMENT
    // ==========================================
    async function loadQuestionsFromSupabase() {
        try {
            console.log('Fetching questions from Supabase...');
            const { data: questions, error } = await supabaseClient
                .from('questions')
                .select('*')
                .order('created_at', { ascending: true });
            
            if (error) {
                console.error('Error fetching questions:', error);
                throw error;
            }
            
            console.log(`Fetched ${questions?.length || 0} questions from database`);
            
            if (questions && questions.length > 0) {
                CONFIG.QUESTIONS = questions.map(q => ({
                    id: q.id,
                    text: q.question_text,
                    category: q.category || 'General'
                }));
            } else {
                console.warn('No questions in database, using defaults');
                CONFIG.QUESTIONS = getDefaultQuestions();
            }
            
        } catch (error) {
            console.error('Error loading questions:', error);
            CONFIG.QUESTIONS = getDefaultQuestions();
        }
    }

    function getDefaultQuestions() {
        return [
            { id: 'default-1', text: "Who would survive the longest in a zombie apocalypse?", category: "Random" },
            { id: 'default-2', text: "Who has the worst taste in romantic partners?", category: "Savage" },
            { id: 'default-3', text: "Who would sell their soul for the least amount of money?", category: "Savage" },
            { id: 'default-4', text: "Who would be the most likely to fake their own death?", category: "Random" },
            { id: 'default-5', text: "Who would be the worst parent?", category: "Brutal" },
            { id: 'default-6', text: "Who has done the most 'walks of shame'?", category: "Embarrassing" },
            { id: 'default-7', text: "Who would start a cult and actually succeed?", category: "Random" },
            { id: 'default-8', text: "Who is most likely to get catfished online?", category: "Embarrassing" },
            { id: 'default-9', text: "Who would throw their friend under the bus to save themselves?", category: "Brutal" },
            { id: 'default-10', text: "Who has the most embarrassing search history?", category: "Embarrassing" }
        ];
    }

    // ==========================================
    // ADMIN FUNCTIONS
    // ==========================================
    function showAdminLogin() { showScreen('adminLoginScreen'); }
    
    function adminLogin() {
        playSound('click');
        const password = document.getElementById('adminPassword').value;
        if (password === ADMIN_PASSWORD) {
            isAdminLoggedIn = true;
            showScreen('adminScreen');
            document.getElementById('adminLoginError').classList.remove('show');
            document.getElementById('adminPassword').value = '';
        } else {
            showError('adminLoginError', 'Wrong password');
        }
    }

    function logoutAdmin() {
        isAdminLoggedIn = false;
        showScreen('joinScreen');
    }

    function setPointsToWin(pts) {
        state.pointsToWin = pts;
        [7, 10, 15].forEach(n => {
            const el = document.getElementById('points' + n);
            if (!el) return;
            const selected = n === pts;
            el.style.borderColor = selected ? '#feca57' : 'rgba(255,255,255,0.15)';
            el.style.background = selected ? 'rgba(254,202,87,0.12)' : 'rgba(255,255,255,0.05)';
            el.querySelector('div').style.color = selected ? '#feca57' : '#fff';
        });
    }

    function setPenalty(type) {
        state.doubleDownPenalty = type;
        const ids = ['penaltyLoseCard', 'penaltyMinusTwo', 'penaltyReusable', 'penaltyReusableMinusTwo'];
        const vals = ['lose_card', 'minus_two', 'reusable', 'reusable_minus_two'];
        ids.forEach((id, i) => {
            const el = document.getElementById(id);
            if (!el) return;
            const selected = vals[i] === type;
            el.style.borderColor = selected ? '#ff6b6b' : 'rgba(255,255,255,0.15)';
            el.style.background = selected ? 'rgba(255,107,107,0.12)' : 'rgba(255,255,255,0.05)';
        });
    }

    function switchTab(tab) {
        playSound('click');
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
        event.target.classList.add('active');
        document.getElementById(tab + 'Tab').classList.add('active');
        if (tab === 'view') loadQuestionsList();
    }

    async function addNewQuestion() {
        playSound('click');
        const input = document.getElementById('newQuestionInput');
        const category = document.getElementById('questionCategory');
        const text = input.value.trim();
        
        if (!text) return showError('adminError', 'Enter a question');
        if (!text.toLowerCase().startsWith('who')) return showError('adminError', 'Question should start with "Who"');
        
        try {
            const { error } = await supabaseClient
                .from('questions')
                .insert({ question_text: text, category: category.value, is_default: false });
            
            if (error) throw error;
            input.value = '';
            showToast('Question added!');
            await loadQuestionsFromSupabase();
        } catch (error) {
            showError('adminError', error.message);
        }
    }

    async function loadQuestionsList() {
        const { data: questions, error } = await supabaseClient
            .from('questions')
            .select('*')
            .order('created_at', { ascending: false });
        
        if (error) {
            document.getElementById('questionsList').innerHTML = 'Error loading questions';
            return;
        }
        
        document.getElementById('questionCount').textContent = questions.length;
        document.getElementById('questionsList').innerHTML = questions.map(q => `
            <div class="question-item" style="border-left-color: ${q.is_default ? '#feca57' : '#3ec1d3'};">
                <div class="question-category">${q.category}</div>
                <div>${q.question_text}</div>
            </div>
        `).join('');
    }

    // ==========================================
    // ROOM MANAGEMENT
    // ==========================================
    async function createRoom() {
        const username = document.getElementById('usernameInput').value.trim();
        if (!username) return showError('joinError', 'Enter your name first');
        if (username.length < 2) return showError('joinError', 'Name too short');
        
        const code = Math.random().toString(36).substring(2, 8).toUpperCase();
        
        try {
            const { data: room, error } = await supabaseClient
                .from('rooms')
                .insert({ code: code, game_state: 'waiting', current_round: 1, created_at: new Date().toISOString() })
                .select()
                .single();
            
            if (error) throw error;
            
            const { data: player, error: playerError } = await supabaseClient
                .from('players')
                .insert({ room_id: room.id, name: username, is_host: true, double_down_used: false, joined_at: new Date().toISOString() })
                .select()
                .single();
            
            if (playerError) throw playerError;
            
            state.currentUser = player;
            state.roomCode = code;
            state.isHost = true;
            enterLobby(room.id);
            
        } catch (error) {
            console.error('Create room error:', error);
            showError('joinError', 'Failed to create room: ' + error.message);
        }
    }

    async function joinGame() {
        const username = document.getElementById('usernameInput').value.trim();
        const roomCode = document.getElementById('roomCodeInput').value.trim().toUpperCase();
        const btn = document.getElementById('joinBtn');
        
        if (!username) return showError('joinError', 'Enter your name');
        if (!roomCode) return showError('joinError', 'Enter room code');
        if (username.length < 2) return showError('joinError', 'Name too short');
        
        btn.disabled = true;
        btn.innerHTML = 'Joining... <div class="loading"></div>';
        
        try {
            const { data: room, error: roomError } = await supabaseClient
                .from('rooms')
                .select('*')
                .eq('code', roomCode)
                .single();
            
            if (roomError || !room) throw new Error('Room not found');
            if (room.game_state !== 'waiting') throw new Error('Game already started');
            
            const { data: existingPlayers } = await supabaseClient
                .from('players')
                .select('*')
                .eq('room_id', room.id);
            
            if (existingPlayers && existingPlayers.length >= 15) throw new Error('Room full');
            if (existingPlayers && existingPlayers.find(p => p.name === username)) throw new Error('Name taken');
            
            const { data: player, error: playerError } = await supabaseClient
                .from('players')
                .insert({ room_id: room.id, name: username, is_host: existingPlayers.length === 0, double_down_used: false, joined_at: new Date().toISOString() })
                .select()
                .single();
            
            if (playerError) throw playerError;
            
            state.currentUser = player;
            state.roomCode = roomCode;
            state.isHost = existingPlayers.length === 0;
            enterLobby(room.id);
            
        } catch (error) {
            console.error('Join game error:', error);
            showError('joinError', error.message);
            btn.disabled = false;
            btn.textContent = 'Join Game';
        }
    }

    function enterLobby(roomId) {
        showScreen('lobbyScreen');
        document.getElementById('displayRoomCode').textContent = state.roomCode;
        
        if (state.isHost) {
            document.getElementById('hostControls').style.display = 'block';
            document.getElementById('waitingMessage').style.display = 'none';
            document.getElementById('playerRole').textContent = 'Host';
        } else {
            document.getElementById('playerRole').textContent = 'Player';
        }
        
        subscribeToRoom(roomId);
        saveSession();
    }

    // ==========================================
    // FIXED REALTIME SUBSCRIPTION
    // ==========================================
    function subscribeToRoom(roomId) {
        console.log('Subscribing to room:', roomId);
        
        // First, immediately load players to ensure we have data
        loadPlayers(roomId);
        
        realtimeChannel = supabaseClient
            .channel('room:' + roomId)
            .on('postgres_changes', 
                { event: '*', schema: 'public', table: 'rooms' },
                (payload) => {
                    console.log('Room change received:', payload);
                    // Only handle if it's our room
                    if (payload.new && payload.new.id === roomId) {
                        handleRoomChange(payload.new);
                    }
                }
            )
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'players' },
                (payload) => {
                    console.log('Player change received:', payload);
                    loadPlayers(roomId);
                }
            )
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'votes' },
                (payload) => {
                    console.log('Vote change received:', payload);
                    loadVotes(roomId);
                }
            )
            .subscribe((status) => {
                console.log('Subscription status:', status);
                if (status === 'SUBSCRIBED') {
                    updateConnectionStatus(true);
                    // Reload players to ensure we have latest data
                    loadPlayers(roomId);
                }
            });
    }

    async function loadPlayers(roomId) {
    console.log('Loading players for room:', roomId);
    const { data: players, error } = await supabaseClient
        .from('players')
        .select('*')
        .eq('room_id', roomId)
        .order('joined_at', { ascending: true });
    
    if (error) {
        console.error('Load players error:', error);
        return;
    }
    
    console.log('Loaded players:', players?.length || 0, players?.map(p => p.name));
    state.players = players || [];
    updateLobby();
    
    // CRITICAL: Always update currentUser to match our player record
    const updatedMe = players?.find(p => p.id === state.currentUser?.id);
    if (updatedMe) {
        console.log('Updated current user:', updatedMe.name, 'ID:', updatedMe.id);
        state.currentUser = updatedMe;
        state.isHost = updatedMe.is_host;
    }
}

    async function loadVotes(roomId) {
        const { data: votes, error } = await supabaseClient
            .from('votes')
            .select('*')
            .eq('room_id', roomId)
            .eq('round', state.round);
        
        if (error) {
            console.error('Load votes error:', error);
            return;
        }
        
        state.votes = {};
        votes?.forEach(v => {
            state.votes[v.player_id] = { target: v.target_id, doubleDown: v.double_down };
        });
        
        updateVotingStatus();
    }

    function handleRoomChange(room) {
    if (!room) return;
    
    console.log('Handling room change:', { 
        gameState: room.game_state, 
        currentReader: room.current_reader,
        currentQuestion: room.current_question,
        round: room.current_round
    });

    // Host has left — kick all remaining players back to join screen
    if (room.game_state === 'host_left') {
        if (realtimeChannel) {
            supabaseClient.removeChannel(realtimeChannel);
            realtimeChannel = null;
        }
        clearSession();
        state.currentUser = null;
        state.roomCode = null;
        state.isHost = false;
        state.players = [];
        state.gameState = 'waiting';
        state.hasVoted = false;
        state.scores = {};
        const joinBtn = document.getElementById('joinBtn');
        if (joinBtn) { joinBtn.disabled = false; joinBtn.textContent = 'Join Game'; }
        showScreen('joinScreen');
        document.getElementById('usernameInput').value = '';
        document.getElementById('roomCodeInput').value = '';
        // Show a prominent toast
        showToast('👑 The host left — session ended', 5000, true);
        return;
    }
    
    // Host reset the game — all clients return to lobby with clean state
    if (room.game_state === 'waiting') {
        state.gameState               = 'waiting';
        state.currentQuestion         = null;
        state.currentReader           = null;
        state.instigatorVote          = null;
        state.instigatorVoteConfirmed = false;
        state.hasVoted                = false;
        state.votes                   = {};
        state.scores                  = room.scores || {};
        state.round                   = 1;
        state.abilityActions          = {};
        showScreen('lobbyScreen');
        return;
    }

    // Check if we're transitioning to a new round before updating state
    const isNewRound = room.game_state === 'playing' && !room.current_question && state.currentQuestion;
    const wasResults = state.gameState === 'results';
    
    state.gameState = room.game_state;
    state.currentQuestion = room.current_question;
    state.currentReader = room.current_reader;
    state.round = room.current_round;
    state.instigatorVote = room.instigator_vote;
    state.instigatorVoteConfirmed = !!room.instigator_vote;
    if (room.double_down_penalty) state.doubleDownPenalty = room.double_down_penalty;
    if (room.points_to_win) { state.pointsToWin = room.points_to_win; CONFIG.POINTS_TO_WIN = room.points_to_win; }
        
    if (room.scores) state.scores = room.scores;
    // Sync ability_actions so showResults can read them on all clients
    if (room.ability_actions !== undefined) {
        state.abilityActions = room.ability_actions || {};
        // If the vote grid is visible, re-render it so immunity takes effect immediately
        const voteGrid = document.getElementById('voteOptions');
        if (voteGrid && voteGrid.children.length > 0) {
            updateVoteOptions();
        }
    }
    
    // If winner screen is showing, only allow the host's "waiting" reset to pull us away
    if (document.getElementById('winnerScreen').classList.contains('active') && room.game_state !== 'waiting') return;
    // Also guard by local state flag (but not if host is resetting)
    if (state.gameState === 'winner' && room.game_state !== 'waiting') return;

    // If game is playing or results, switch to game screen
    if (state.gameState === 'playing' || state.gameState === 'results') {
        if (document.getElementById('lobbyScreen').classList.contains('active')) {
            console.log('Switching to game screen');
            showScreen('gameScreen');
            
            setTimeout(() => {
                console.log('Initializing game view after delay');
                console.log('Current user ID:', state.currentUser?.id);
                console.log('Current reader ID:', state.currentReader);
                console.log('Are they equal?', state.currentReader === state.currentUser?.id);
                initGameView();
            }, 100);
        } else {
            // Already on game screen
            if (state.gameState === 'results') {
                // Check for winner BEFORE showing results — only when a results event arrives
                if (state.scores && Object.entries(state.scores).length > 0) {
                    const winner = Object.entries(state.scores).find(([id, score]) => score >= CONFIG.POINTS_TO_WIN);
                    if (winner) {
                        state.gameState = 'winner';
                        showWinner(winner[0]);
                        return;
                    }
                }
                showResults();
            } else if (isNewRound || wasResults) {
                // NEW ROUND: Clear stale votes immediately before reinitializing
                console.log('New round detected - reinitializing game view');
                state.votes = {};
                initGameView();
            } else {
                // Same round, just update
                updateGameView();
            }
        }
    }
    
    // Winner check for clients joining from lobby (they land on game screen via the block above)
    // For already-on-game-screen clients the check is handled inside the results block above.
    // This handles only the lobby→game transition case.
    if (state.gameState === 'results' && state.scores && Object.entries(state.scores).length > 0) {
        const winner = Object.entries(state.scores).find(([id, score]) => score >= CONFIG.POINTS_TO_WIN);
        if (winner && !document.getElementById('winnerScreen').classList.contains('active')) {
            state.gameState = 'winner';
            showWinner(winner[0]);
        }
    }
}

    function updateLobby() {
        document.getElementById('playerCount').textContent = state.players.length;
        
        const grid = document.getElementById('lobbyPlayers');
        if (state.players.length === 0) {
            grid.innerHTML = '<div style="grid-column: 1/-1; padding: 20px; text-align: center; color: #a0a0a0;">No players yet</div>';
        } else {
            grid.innerHTML = state.players.map(p => `
                <div class="player-card ${p.id === state.currentUser?.id ? 'current-user' : ''}">
                    <div class="player-avatar" style="${avatarColor(p.name)}">${p.name.charAt(0).toUpperCase()}</div>
                    <div class="player-name">${p.name}</div>
                    <div class="player-status">${p.is_host ? '👑 Host' : '🎮 Player'}</div>
                </div>
            `).join('');
        }
        
        if (state.isHost) {
            const canStart = state.players.length >= CONFIG.MIN_PLAYERS;
            const startBtn = document.getElementById('startBtn');
            const status = document.getElementById('startStatus');
            
            startBtn.disabled = !canStart;
            if (canStart) {
                status.textContent = `Ready to start! (${state.players.length} players)`;
                status.classList.add('active');
            } else {
                status.textContent = `Need ${CONFIG.MIN_PLAYERS - state.players.length} more player(s)`;
                status.classList.remove('active');
            }
        }
    }

    // ==========================================
    // FIXED START GAME - ENSURES PLAYERS LOADED
    // ==========================================
    async function startGame() {
        if (!state.isHost) return;
        playSound('click');
        
        console.log('Starting game...');
        console.log('Current players:', state.players.length, state.players.map(p => p.name));
        
        // Ensure we have players loaded
        if (state.players.length === 0) {
            console.log('No players loaded, reloading...');
            await loadPlayers(state.currentUser.room_id);
        }
        
        if (state.players.length < CONFIG.MIN_PLAYERS) {
            showToast(`Need at least ${CONFIG.MIN_PLAYERS} players to start`);
            return;
        }
        
        const btn = document.getElementById('startBtn');
        btn.disabled = true;
        btn.textContent = 'Starting...';
        
        try {
            const roomId = state.currentUser.room_id;
            
            // Pick random starting reader
            const randomIndex = Math.floor(Math.random() * state.players.length);
            const startingReader = state.players[randomIndex]?.id;
            
            console.log('Random index:', randomIndex, 'Starting reader:', startingReader, 'Reader name:', state.players[randomIndex]?.name);
            
            const scores = {};
            state.players.forEach(p => scores[p.id] = 0);
            
            console.log('Updating room with game_state=playing, current_reader=', startingReader);
            
            const { error } = await supabaseClient
                .from('rooms')
                .update({ 
                    game_state: 'playing', 
                    current_reader: startingReader, 
                    scores: scores,
                    double_down_penalty: state.doubleDownPenalty,
                    points_to_win: state.pointsToWin || 7,
                    started_at: new Date().toISOString(),
                    // ── Reset all stale state from previous game ──
                    current_question:  null,
                    instigator_vote:   null,
                    current_round:     1,
                    last_majority:     null,
                    majority_fallback: false,
                    ability_actions:   {},
                })
                .eq('id', roomId);

            // Also reset double_down_used on every player so they get their card back
            await supabaseClient
                .from('players')
                .update({ double_down_used: false })
                .eq('room_id', roomId);
            
            if (error) throw error;
            
            console.log('Room updated successfully');
            
            // Set local state BEFORE calling initGameView so isInstigator works correctly
            state.currentReader           = startingReader;
            state.gameState               = 'playing';
            state.scores                  = scores;
            state.doubleDownPenalty       = state.doubleDownPenalty || 'lose_card';
            CONFIG.POINTS_TO_WIN          = state.pointsToWin || 7;
            // ── Clear ALL stale state from previous game ──
            state.currentQuestion         = null;
            state.instigatorVote          = null;
            state.instigatorVoteConfirmed = false;
            state.hasVoted                = false;
            state.votes                   = {};
            state.round                   = 1;
            state.abilityActions          = {};

            showScreen('gameScreen');
            initGameView();
            
        } catch (error) {
            console.error('Start game error:', error);
            showToast('Failed to start: ' + error.message);
            btn.disabled = false;
            btn.textContent = 'Start Game';
        }
    }

    function updateInstigatorBanner() {
        const banner = document.getElementById('instigatorBanner');
        const avatarEl = document.getElementById('instigatorBannerAvatar');
        const nameEl = document.getElementById('instigatorBannerName');
        if (!banner || !avatarEl || !nameEl) return;

        const instigator = state.players.find(p => p.id === state.currentReader);
        if (!instigator) return;

        avatarEl.style.cssText += '; ' + avatarColor(instigator.name);
        avatarEl.textContent = instigator.name.charAt(0).toUpperCase();
        nameEl.textContent = instigator.name;
    }

    function initGameView() {
    console.log('Initializing game view...');
    console.log('Current user ID:', state.currentUser?.id);
    console.log('Current reader ID:', state.currentReader);
    
    setTimeout(() => {
        const isInstigator = state.currentReader === state.currentUser?.id;
        console.log('Is Instigator?', isInstigator);
        
        const readerView = document.getElementById('readerView');
        const voterView = document.getElementById('voterView');
        const resultsView = document.getElementById('resultsView');
        
        if (!readerView || !voterView) {
            console.error('View elements not found!');
            return;
        }

        // Always hide results when initializing a fresh round
        resultsView.style.display = 'none';
        // Always hide reveal button at start — only shown when conditions are truly met
        const revealBtnInit = document.getElementById('revealBtn');
        if (revealBtnInit) revealBtnInit.classList.add('hidden');
        
        if (isInstigator) {
            console.log('SHOWING INSTIGATOR VIEW');
            readerView.style.display = 'block';
            voterView.style.display = 'none';

            // Update status bar
            document.getElementById('instigatorStatusBar').textContent = '🎯 You are the Instigator';

            const questionCard = document.getElementById('readerQuestionCard');
            const drawBtn = document.getElementById('drawCardBtn');
            const revealBtn = document.getElementById('revealBtn');
            const nextRoundBtn = document.getElementById('nextRoundBtn');

            // Clean up any leftover pickers
            document.getElementById('cardPicker')?.remove();
            document.getElementById('instigatorPicker')?.remove();

            if (!state.currentQuestion) {
                // Step 1: Draw cards
                questionCard.style.display = 'flex';
                questionCard.textContent = 'Draw 3 cards to begin your round';
                if (drawBtn) {
                    drawBtn.textContent = '🃏 Draw Cards';
                    drawBtn.disabled = false;
                    drawBtn.onclick = drawCard;
                    drawBtn.classList.remove('hidden');
                }
            } else if (!state.instigatorVoteConfirmed) {
                // Step 2: Card picked, now choose a player
                questionCard.style.display = 'flex';
                questionCard.style.flexDirection = 'column';
                questionCard.innerHTML = `<div style="color:#feca57;font-size:0.75rem;text-transform:uppercase;margin-bottom:10px;">📁 Question</div><div>${state.currentQuestion}</div>`;
                showInstigatorVoteOptions();
                if (drawBtn) {
                    drawBtn.textContent = 'Confirm Vote';
                    drawBtn.disabled = true;
                    drawBtn.onclick = confirmInstigatorVote;
                    drawBtn.classList.remove('hidden');
                }
            } else {
                // Step 3: Vote confirmed, waiting for others
                questionCard.style.display = 'flex';
                questionCard.style.flexDirection = 'column';
                questionCard.innerHTML = `<div style="color:#feca57;font-size:0.75rem;text-transform:uppercase;margin-bottom:10px;">📁 Question</div><div>${state.currentQuestion}</div>`;
                document.getElementById('instigatorPicker')?.remove();
                if (drawBtn) drawBtn.classList.add('hidden');
                
                // Check if all non-instigator players have voted
                const voters = state.players.filter(p => p.id !== state.currentReader);
                const allVoted = voters.length > 0 && voters.every(p => state.votes[p.id]);
                if (allVoted) {
                    revealBtn.classList.remove('hidden');
                    revealBtn.disabled = false;
                    revealBtn.textContent = '🎉 Reveal Votes';
                    showToast('Everyone voted! Reveal when ready.');
                } else {
                    revealBtn.classList.add('hidden');
                }
            }

            if (nextRoundBtn) nextRoundBtn.classList.add('hidden');
            updateVotingStatus();

        } else {
            console.log('SHOWING VOTER VIEW');
            readerView.style.display = 'none';
            voterView.style.display = 'block';
            updateInstigatorBanner();

            const voterQuestion = document.getElementById('voterQuestionCard');
            const voterStatus = document.getElementById('voterStatus');

            if (state.currentQuestion) {
                voterQuestion.textContent = state.currentQuestion;
                voterQuestion.classList.remove('waiting');

                if (state.instigatorVoteConfirmed && !state.hasVoted) {
                    voterStatus.textContent = 'Guess who the Instigator picked!';
                    voterStatus.classList.add('active');
                    document.getElementById('doubleDownSection').style.display = 'block';
                    document.getElementById('votingSection').style.display = 'block';
                    document.getElementById('waitingSection').style.display = 'none';

                    updatePokerCard(state.currentUser?.double_down_used);
                    updateVoteOptions();
                } else if (state.hasVoted) {
                    voterStatus.textContent = 'Vote submitted! Waiting...';
                    document.getElementById('doubleDownSection').style.display = 'none';
                    document.getElementById('votingSection').style.display = 'none';
                    document.getElementById('waitingSection').style.display = 'block';
                } else {
                    voterStatus.textContent = 'Instigator is choosing their player...';
                    voterStatus.classList.remove('active');
                    document.getElementById('doubleDownSection').style.display = 'none';
                    document.getElementById('votingSection').style.display = 'none';
                    document.getElementById('waitingSection').style.display = 'none';
                }
            } else {
                voterQuestion.textContent = 'The Instigator is drawing a card...';
                voterQuestion.classList.add('waiting');
                voterStatus.textContent = 'Waiting for Instigator...';
                voterStatus.classList.remove('active');
                document.getElementById('doubleDownSection').style.display = 'none';
                document.getElementById('votingSection').style.display = 'none';
                document.getElementById('waitingSection').style.display = 'none';
            }
        }
        
        updateScoreboard();
    }, 200);
    
    // Only reset hasVoted when starting a fresh round (no question yet)
    if (!state.currentQuestion) {
        state.hasVoted = false;
    }
}
    function showInstigatorVoteOptions() {
        // Remove existing picker if any
        let picker = document.getElementById('instigatorPicker');
        if (picker) picker.remove();
        
        picker = document.createElement('div');
        picker.id = 'instigatorPicker';
        picker.innerHTML = `
            <div class="card" style="margin-top: 15px;">
                <h4 style="color: #feca57; margin-bottom: 5px; text-align: center;">🤫 Secretly pick a player</h4>
                <p style="color: #a0a0a0; font-size: 0.8rem; text-align:center; margin-bottom: 14px;">You cannot pick yourself. Others will guess who you picked.</p>
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;">
                    ${state.players.filter(p => p.id !== state.currentUser.id).map(p => `
                        <div onclick="selectInstigatorVote('${p.id}')" 
                             id="instigator-vote-${p.id}"
                             style="background: rgba(255,255,255,0.05); border: 2px solid rgba(255,255,255,0.1); 
                                    border-radius: 14px; padding: 16px; text-align: center; cursor: pointer; transition: all 0.2s;">
                            <div style="width:40px;height:40px;border-radius:50%;${avatarColor(p.name)};display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:1.1rem;color:#fff;margin:0 auto 8px;">${p.name.charAt(0).toUpperCase()}</div>
                            <div style="font-weight: 600; font-size: 0.9rem;">${p.name}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        
        // Insert BEFORE the question card so user doesn't need to scroll
        const qCardEl = document.getElementById('readerQuestionCard');
        if (qCardEl && qCardEl.parentNode) {
            qCardEl.parentNode.insertBefore(picker, qCardEl);
        } else {
            const actionButtons = document.querySelector('#readerView .action-buttons');
            actionButtons.parentNode.insertBefore(picker, actionButtons.nextSibling);
        }
        // Scroll to top so both question and player picker are visible
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

        function selectInstigatorVote(playerId) {
        state.instigatorVote = playerId;
        
        // Highlight selected
        document.querySelectorAll('[id^="instigator-vote-"]').forEach(el => {
            if (el.id === `instigator-vote-${playerId}`) {
                el.style.borderColor = '#2ecc71';
                el.style.background = 'rgba(46, 204, 113, 0.2)';
            } else {
                el.style.borderColor = 'rgba(255,255,255,0.1)';
                el.style.background = 'rgba(255,255,255,0.05)';
            }
        });
        
        const drawBtn = document.getElementById('drawCardBtn');
        drawBtn.disabled = false;
        drawBtn.textContent = 'Confirm Vote ✓';
        drawBtn.onclick = confirmInstigatorVote;
        drawBtn.classList.remove('hidden');
        
        showToast('Player selected! Tap Confirm to lock in');
    }

    async function confirmInstigatorVote() {
        if (!state.instigatorVote) return;
        playSound('click');
        
        state.instigatorVoteConfirmed = true;
        document.getElementById('instigatorPicker')?.remove();
        
        const drawBtn = document.getElementById('drawCardBtn');
        drawBtn.classList.add('hidden');

        document.getElementById('instigatorStatusBar').textContent = '🎯 Vote locked — waiting for everyone to vote...';
        
        const roomId = state.currentUser.room_id;
        const { error } = await supabaseClient
            .from('rooms')
            .update({ instigator_vote: state.instigatorVote })
            .eq('id', roomId);

        if (error) {
            console.error('Failed to save instigator vote:', error);
            showToast('Error saving vote: ' + error.message);
            return;
        }
        
        showToast('Vote locked in! 🤫 Waiting for players...');
        updateVotingStatus();
    }
        
    function updateScoreboard() {
        const board = document.getElementById('scoreboard');
        const sorted = Object.entries(state.scores).sort((a, b) => b[1] - a[1]);
        const maxScore = sorted.length > 0 ? sorted[0][1] : 0;
        const POINTS_TO_WIN = CONFIG.POINTS_TO_WIN || state.pointsToWin || 7;

        board.innerHTML = sorted.map(([playerId, score]) => {
            const player = state.players.find(p => p.id === playerId);
            if (!player) return '';
            const isLeading = score === maxScore && score > 0;
            const pct = Math.min(100, Math.round((score / POINTS_TO_WIN) * 100));
            const crown = isLeading ? '👑 ' : '';
            return `
                <div class="score-item ${isLeading ? 'leading' : ''}" id="score-${playerId}">
                    <div class="score-value">${crown}${score}</div>
                    <div class="score-name">${player.name}</div>
                    <div class="score-progress">
                        <div class="score-progress-fill" style="width:${pct}%"></div>
                    </div>
                </div>
            `;
        }).join('');

        // Float deltas
        sorted.forEach(([playerId, score]) => {
            const prev = _prevScores[playerId] ?? score;
            if (score > prev) floatScore(playerId, score - prev);
        });
        _prevScores = { ...state.scores };

        updateRoundIndicator();
    }

    function updateGameView() {
        updateScoreboard();
        
        const isInstigator = state.currentReader === state.currentUser?.id;

        if (state.gameState === 'results') {
            showResults();
            return;
        }
        
        if (state.currentQuestion) {
            if (isInstigator) {
                // Update question card
                const qCard = document.getElementById('readerQuestionCard');
                qCard.style.display = 'flex';
                qCard.style.flexDirection = 'column';
                qCard.innerHTML = `<div style="color:#feca57;font-size:0.75rem;text-transform:uppercase;margin-bottom:10px;">📁 Question</div><div>${state.currentQuestion}</div>`;
                document.getElementById('drawCardBtn').classList.add('hidden');
                document.getElementById('cardPicker')?.remove();
                
                if (state.instigatorVoteConfirmed) {
                    // Waiting for voters — check if all voted
                    document.getElementById('instigatorPicker')?.remove();
                    const voters = state.players.filter(p => p.id !== state.currentReader);
                    const allVoted = voters.length > 0 && voters.every(p => state.votes[p.id]);
                    const revealBtn = document.getElementById('revealBtn');
                    if (allVoted) {
                        revealBtn.classList.remove('hidden');
                        showToast('Everyone voted! Reveal when ready.');
                    } else {
                        revealBtn.classList.add('hidden');
                    }
                }
                updateVotingStatus();
            } else if (!state.hasVoted) {
                updateInstigatorBanner();
                if (state.instigatorVoteConfirmed) {
                    document.getElementById('voterQuestionCard').textContent = state.currentQuestion;
                    document.getElementById('voterQuestionCard').classList.remove('waiting');
                    document.getElementById('voterStatus').textContent = 'Guess who the Instigator picked!';
                    document.getElementById('voterStatus').classList.add('active');
                    document.getElementById('doubleDownSection').style.display = 'block';
                    document.getElementById('votingSection').style.display = 'block';
                    document.getElementById('waitingSection').style.display = 'none';
                    
                    updatePokerCard(state.currentUser?.double_down_used);
                    updateVoteOptions();
                } else {
                    document.getElementById('voterQuestionCard').textContent = state.currentQuestion;
                    document.getElementById('voterQuestionCard').classList.remove('waiting');
                    document.getElementById('voterStatus').textContent = 'Instigator is choosing their player...';
                    document.getElementById('voterStatus').classList.remove('active');
                    document.getElementById('doubleDownSection').style.display = 'none';
                    document.getElementById('votingSection').style.display = 'none';
                }
            }
        }
    }

    function updateVotingStatus() {
        const container = document.getElementById('votingStatus');
        if (!container) return;
        const voters = state.players.filter(p => p.id !== state.currentReader);
        
        container.innerHTML = voters.map(p => {
            const hasVoted = !!state.votes[p.id];
            return `
                <div class="player-card ${hasVoted ? 'voted' : ''}" style="padding: 8px;">
                    <div class="player-avatar" style="width: 35px; height: 35px; font-size: 1rem; ${avatarColor(p.name)}">${p.name.charAt(0).toUpperCase()}</div>
                    <div style="font-size: 0.7rem; margin-top: 3px;">${hasVoted ? '✅' : '⏳'}</div>
                </div>
            `;
        }).join('');

        // Always manage reveal button: only show when instigator confirmed AND all voters have voted
        const revealBtn = document.getElementById('revealBtn');
        if (revealBtn) {
            const allVoted = voters.length > 0 && voters.every(p => state.votes[p.id]);
            if (state.instigatorVoteConfirmed && allVoted) {
                revealBtn.classList.remove('hidden');
                revealBtn.disabled = false;
                revealBtn.textContent = '🎉 Reveal Votes';
            } else {
                revealBtn.classList.add('hidden');
            }
        }
    }

    // Tracks which player the voter has tapped (pending confirmation)
    let _pendingVoteTarget = null;

    function selectVoteCandidate(targetId) {
        if (state.hasVoted) return;
        haptic([15]);
        playSound('voteClick');
        _pendingVoteTarget = targetId;

        // Highlight selection
        document.querySelectorAll('.vote-option').forEach(el => el.classList.remove('selected'));
        const el = document.getElementById(`vote-${targetId}`);
        if (el) el.classList.add('selected');

        // Show / update the confirm button
        const confirmBtn = document.getElementById('voteConfirmBtn');
        if (confirmBtn) {
            const player = state.players.find(p => p.id === targetId);
            confirmBtn.textContent = `✓ Confirm — ${player ? player.name : '?'}`;
            confirmBtn.style.display = 'block';
            confirmBtn.disabled = false;
        }
    }

    function updateVoteOptions() {
        const container = document.getElementById('voteOptions');
        // Voters guess who the Instigator picked — Instigator can't pick themselves,
        // so valid targets are all players EXCEPT the instigator
        const options = state.players.filter(p => p.id !== state.currentReader);
        
        container.innerHTML = options.map(p => {
            const isMe = p.id === state.currentUser?.id;
            return `
                <div class="vote-option" onclick="selectVoteCandidate('${p.id}')" id="vote-${p.id}">
                    <div style="width:44px;height:44px;border-radius:50%;${avatarColor(p.name)};display:flex;align-items:center;justify-content:center;font-size:1.2rem;font-weight:bold;color:#fff;margin:0 auto 6px;">${p.name.charAt(0).toUpperCase()}</div>
                    <div style="font-weight:700; font-size:0.95rem;">${p.name}${isMe ? ' <span style="opacity:0.6;font-size:0.75rem;">(You)</span>' : ''}</div>
                </div>
            `;
        }).join('');

        // Reset pending selection whenever options are re-rendered
        _pendingVoteTarget = null;
        const confirmBtn = document.getElementById('voteConfirmBtn');
        if (confirmBtn) confirmBtn.style.display = 'none';
    }

    function updatePokerCard(isUsed) {
        const card = document.getElementById('pokerCard');
        const label = document.getElementById('ddLabel');
        if (!card) return;
        card.classList.remove('active-card', 'used-card');
        if (isUsed) {
            card.classList.add('used-card');
            if (label) { label.textContent = 'Card spent'; label.className = 'dd-label used-label'; }
        } else {
            if (label) { label.textContent = 'Tap to activate 2× points'; label.className = 'dd-label'; }
        }
    }

    function toggleDoubleDown() {
        const card = document.getElementById('pokerCard');
        const label = document.getElementById('ddLabel');
        const wrap = document.getElementById('pokerCardWrap');
        if (!card || card.classList.contains('used-card')) return;
        haptic([20, 30]);
        const isActive = card.classList.toggle('active-card');
        if (isActive) playSound('doubleDown');
        if (label) {
            label.textContent = isActive ? '🔥 Double Play ACTIVE!' : 'Tap to activate 2× points';
            label.className = 'dd-label' + (isActive ? ' active-label' : '');
        }
    }

    // ==========================================
    // DRAW CARD - SIMPLIFIED VERSION
    // ==========================================
            async function drawCard() {
        const btn = document.getElementById('drawCardBtn');
        btn.disabled = true;
        btn.textContent = 'Drawing...';
        
        console.log('=== DRAW CARD ===');
        console.log('Questions available:', CONFIG.QUESTIONS.length);
        
        try {
            const roomId = state.currentUser.room_id;
            
            // Get used questions
            const { data: usedQs, error: usedError } = await supabaseClient
                .from('used_questions')
                .select('question_id')
                .eq('room_id', roomId);
            
            if (usedError) throw usedError;
            
            const usedIds = usedQs?.map(uq => uq.question_id) || [];
            console.log('Used questions:', usedIds.length);
            
            // Filter available questions
            let available = CONFIG.QUESTIONS.filter(q => !usedIds.includes(q.id));
            console.log('Available:', available.length);
            
            // Reset if needed
            if (available.length < 3) {
                console.log('Resetting used questions...');
                await supabaseClient.from('used_questions').delete().eq('room_id', roomId);
                available = CONFIG.QUESTIONS;
            }
            
            // Draw 3 cards
            const drawn = [];
            const temp = [...available];
            for (let i = 0; i < Math.min(3, temp.length); i++) {
                const idx = Math.floor(Math.random() * temp.length);
                drawn.push(temp[idx]);
                temp.splice(idx, 1);
            }
            
            console.log('Drawn:', drawn.map(d => d.category));
            
            // Show card picker
            showSimpleCardPicker(drawn, roomId);
            
        } catch (error) {
            console.error('Draw error:', error);
            showToast('Error: ' + error.message);
            btn.disabled = false;
            btn.textContent = 'Draw Card';
        }
    }

    // Safe card data store — avoids escaping issues in onclick attrs
    let _cardPickerData = [];

    function showSimpleCardPicker(cards, roomId) {
        const readerView = document.getElementById('readerView');
        const btn = document.getElementById('drawCardBtn');
        
        // Remove existing
        const existing = document.getElementById('cardPicker');
        if (existing) existing.remove();

        // Store card data safely
        _cardPickerData = cards.map(c => ({ ...c, roomId }));
        
        // Create picker with 3D flip cards
        const picker = document.createElement('div');
        picker.id = 'cardPicker';
        picker.className = 'card-picker-wrapper';
        picker.innerHTML = `
            <div class="card-picker-title">🎴 Pick a Question Card</div>
            <div class="cards-row">
                ${cards.map((card, i) => `
                    <div class="flip-card-container" id="flipcard-${i}" onclick="flipAndSelectCard(${i})">
                        <div class="flip-card-inner">
                            <div class="flip-card-front">
                                <div class="card-emoji">🃏</div>
                                <div class="card-category">${card.category || 'Question'}</div>
                                <div class="card-label">Card ${i + 1}</div>
                            </div>
                            <div class="flip-card-back">
                                <div class="card-category-back">${card.category || 'Question'}</div>
                                <div class="card-question-text">${card.text}</div>
                                <button class="pick-this-btn" onclick="event.stopPropagation(); playSound('click'); actuallySelectCard(${i})">Pick This Card ✓</button>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
            <p class="card-picker-hint">Tap a card to peek • Tap "Pick This Card" to choose</p>
        `;
        
        // Insert before action buttons
        const actionBtns = readerView.querySelector('.action-buttons');
        readerView.insertBefore(picker, actionBtns);
        
        document.getElementById('readerQuestionCard').style.display = 'none';
        btn.classList.add('hidden');
    }

    // Track which card index is currently peeked
    let _peekingCardIndex = null;

    // Flip card on click — spins card in place, opens bottom sheet with question
    function flipAndSelectCard(cardIndex) {
        const container = document.getElementById(`flipcard-${cardIndex}`);
        if (!container) return;
        playSound('cardFlip');
        haptic([12, 8]);

        // If this card is already flipped, close the sheet and unflip
        if (container.classList.contains('flipped') && _peekingCardIndex === cardIndex) {
            closeCardPeekSheet();
            return;
        }

        // Unflip any previously flipped card
        if (_peekingCardIndex !== null && _peekingCardIndex !== cardIndex) {
            const prev = document.getElementById(`flipcard-${_peekingCardIndex}`);
            if (prev) prev.classList.remove('flipped');
        }

        // Flip this card
        container.classList.add('flipped');
        _peekingCardIndex = cardIndex;

        // Populate and open the bottom sheet
        const data = _cardPickerData[cardIndex];
        if (!data) return;
        document.getElementById('sheetCategory').textContent = data.category || 'Question';
        document.getElementById('sheetQuestion').textContent = data.text;
        document.getElementById('sheetPickBtn').dataset.idx = cardIndex;

        document.getElementById('cardPeekOverlay').classList.add('open');
        document.getElementById('cardPeekSheet').classList.add('open');
    }

    function closeCardPeekSheet() {
        playSound('click');
        document.getElementById('cardPeekSheet').classList.remove('open');
        document.getElementById('cardPeekOverlay').classList.remove('open');
        // Unflip the card
        if (_peekingCardIndex !== null) {
            const c = document.getElementById(`flipcard-${_peekingCardIndex}`);
            if (c) c.classList.remove('flipped');
            _peekingCardIndex = null;
        }
    }

    function pickSheetCard() {
        playSound('click');
        const idx = parseInt(document.getElementById('sheetPickBtn').dataset.idx);
        // Close sheet first (no unflip — card stays flipped as "selected")
        document.getElementById('cardPeekSheet').classList.remove('open');
        document.getElementById('cardPeekOverlay').classList.remove('open');
        _peekingCardIndex = null;
        actuallySelectCard(idx);
    }

    async function actuallySelectCard(cardIndex) {
        const data = _cardPickerData[cardIndex];
        if (!data) return;
        const { id: questionId, text: questionText, category, roomId } = data;
        console.log('Selected card:', category);
        
        try {
            // Remove picker
            document.getElementById('cardPicker')?.remove();
            
            // Show question
            const card = document.getElementById('readerQuestionCard');
            card.style.display = 'flex';
            card.style.flexDirection = 'column';
            card.innerHTML = `
                <div style="color: #feca57; font-size: 0.75rem; text-transform: uppercase; margin-bottom: 10px;">📁 ${category || 'Question'}</div>
                <div>${questionText}</div>
            `;
            
            // Mark used
            if (questionId && !String(questionId).startsWith('default-')) {
                await supabaseClient.from('used_questions').insert({
                    room_id: roomId,
                    question_id: questionId,
                    round_number: state.round
                });
            }
            
            // Update room with question (NOT instigator_vote yet)
            await supabaseClient
                .from('rooms')
                .update({ current_question: questionText })
                .eq('id', roomId);
            
            // Show player picker for Instigator
            showInstigatorVoteOptions();
            
            const drawBtn = document.getElementById('drawCardBtn');
            drawBtn.textContent = 'Confirm Vote';
            drawBtn.disabled = true;
            drawBtn.onclick = confirmInstigatorVote;
            drawBtn.classList.remove('hidden');
            
        } catch (error) {
            console.error('Select error:', error);
            showToast('Error: ' + error.message);
        }
    }

    async function submitVote(targetId) {
        if (state.hasVoted) return;
        // If called without a targetId (from confirm button), use the pending selection
        const resolvedTarget = targetId || _pendingVoteTarget;
        if (!resolvedTarget) { showToast('Pick a player first!'); return; }

        if (!state.instigatorVoteConfirmed && state.currentReader !== state.currentUser?.id) {
            showToast('Wait for the Instigator to vote first!');
            return;
        }
        
        const card = document.getElementById('pokerCard');
        const doubleDown = card ? card.classList.contains('active-card') : false;
        
        // Lock UI immediately so double-taps can't fire twice
        state.hasVoted = true;
        const confirmBtn = document.getElementById('voteConfirmBtn');
        if (confirmBtn) { confirmBtn.disabled = true; confirmBtn.textContent = 'Submitting…'; }

        document.querySelectorAll('.vote-option').forEach(el => el.classList.remove('selected'));
        const selectedEl = document.getElementById(`vote-${resolvedTarget}`);
        if (selectedEl) selectedEl.classList.add('selected');

        haptic([15]);
        playSound('voteClick');
        
        try {
            const { error } = await supabaseClient
                .from('votes')
                .insert({
                    room_id: state.currentUser.room_id,
                    player_id: state.currentUser.id,
                    target_id: resolvedTarget,
                    round: state.round,
                    double_down: doubleDown
                });
            
            if (error) throw error;
            
            // For 'lose_card' and 'minus_two': mark as used permanently
            // For 'reusable': only mark used if they win (handled at reveal); here just flag it was used this round
            // For 'reusable_minus_two': card is NEVER lost — don't mark used here
            if (doubleDown && state.doubleDownPenalty !== 'reusable' && state.doubleDownPenalty !== 'reusable_minus_two') {
                await supabaseClient
                    .from('players')
                    .update({ double_down_used: true })
                    .eq('id', state.currentUser.id);
            }
            
            document.getElementById('votingSection').style.display = 'none';
            document.getElementById('waitingSection').style.display = 'block';
            document.getElementById('voterStatus').textContent = 'Vote submitted!';
            
        } catch (error) {
            console.error('Vote error:', error);
            showToast('Failed to vote: ' + error.message);
            state.hasVoted = false;
            if (confirmBtn) { confirmBtn.disabled = false; confirmBtn.textContent = 'Confirm Vote'; }
        }
    }

    async function revealVotes() {
        haptic([10, 40, 80]);
        playSound('reveal');
        const btn = document.getElementById('revealBtn');
        btn.disabled = true;
        btn.textContent = 'Revealing...';
        
        try {
            const roomId = state.currentUser.room_id;
            const instigatorTarget = state.instigatorVote;
            const newScores = { ...state.scores };
            const penalty = state.doubleDownPenalty || 'lose_card';
            let usedMajorityFallback = false;
            let majorityTargetId = null;

            // Load ability_actions from DB so we get all players' active abilities
            const { data: roomData } = await supabaseClient
                .from('rooms').select('ability_actions').eq('id', roomId).single();
            const abilityActions = roomData?.ability_actions || {};

            // Count votes from non-instigator players
            const voterEntries = Object.entries(state.votes).filter(([vid]) => vid !== state.currentReader);

            // ── VOTE SHUFFLE: randomize targets before scoring ──
            const shufflerEntry = Object.entries(abilityActions).find(([, a]) => a.abilityId === 'vote_shuffle');
            if (shufflerEntry) {
                const shufflerPlayer = state.players.find(p => p.id === shufflerEntry[0]);
                const shufflerName = shufflerPlayer?.name || 'Someone';
                const voterIds = voterEntries.map(([id]) => id);
                const targets = voterEntries.map(([, v]) => v.target);
                for (let i = targets.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [targets[i], targets[j]] = [targets[j], targets[i]];
                }
                voterIds.forEach((id, i) => {
                    const entry = voterEntries.find(([vid]) => vid === id);
                    if (entry) entry[1] = { ...entry[1], target: targets[i] };
                });
                showToast(`🔀 ${shufflerName} used Vote Shuffle — all votes scrambled!`, 4000);
            }

            // ── IMMUNITY: UI only — does not affect scoring ──
            // Votes cast for an immune player (before or after immunity) score normally.
            // Immunity only hides the player from the vote grid UI.
            const immunePlayers = new Set(); // empty — not used in scoring

            // ── REFLECT: build reflect set ──
            const reflectors = new Set(
                Object.entries(abilityActions)
                    .filter(([, a]) => a.abilityId === 'reflect')
                    .map(([id]) => id)
            );

            // ── CURSE: cursed targets ──
            const cursedTargets = {};
            Object.entries(abilityActions).forEach(([curserId, a]) => {
                if (a.abilityId === 'curse' && a.params?.targetId) {
                    cursedTargets[a.params.targetId] = curserId;
                }
            });

            // ── KINGMAKER: override winner ──
            const kingmakerEntry = Object.entries(abilityActions).find(([, a]) => a.abilityId === 'kingmaker');
            const kingmakerTarget = kingmakerEntry?.[1]?.params?.targetId || null;

            // ── Determine who matched, respecting immunity ──
            // Immunity does not affect scoring — use raw instigatorTarget always
            const effectiveTarget = instigatorTarget;
            const matchers = voterEntries.filter(([, vote]) => vote.target === effectiveTarget && effectiveTarget);
            const wrongVoters = voterEntries.filter(([, vote]) => vote.target !== effectiveTarget || !effectiveTarget);
            const wrongDoubleDowners = voterEntries.filter(([, vote]) => vote.doubleDown && (vote.target !== effectiveTarget || !effectiveTarget));

            if (kingmakerTarget) {
                // Kingmaker overrides: that player gets all the points this round
                newScores[kingmakerTarget] = (newScores[kingmakerTarget] || 0) + 2;
            } else if (matchers.length > 0) {
                matchers.forEach(([voterId, vote]) => {
                    // REFLECT: if this voter voted for a reflector, the vote bounces back on them
                    if (reflectors.has(vote.target)) {
                        // No point for them, they get reflected (they voted the wrong effective person)
                        if (vote.doubleDown) {
                            if (penalty === 'minus_two') newScores[voterId] = (newScores[voterId] || 0) - 2;
                            if (penalty === 'reusable') supabaseClient.from('players').update({ double_down_used: true }).eq('id', voterId);
                        }
                        return;
                    }

                    // TRIPLE THREAT: voter's match counts as 3
                    const ab = abilityActions[voterId];
                    const weight = ab?.abilityId === 'triple_threat' ? 3 : 1;
                    const base = vote.doubleDown ? 2 : 1;
                    let pts = base * weight;

                    // DICE ROLL: apply bonus/penalty
                    if (ab?.abilityId === 'dice_roll' && ab?.params?.diceResult !== undefined) {
                        pts = ab.params.diceResult === 'double' ? pts * 2
                            : ab.params.diceResult === 'minus' ? Math.max(0, pts - 1) : pts;
                    }

                    // SECOND CHANCE: if they would lose points, cancel it — but for correct voters they gain, so irrelevant
                    newScores[voterId] = (newScores[voterId] || 0) + pts;

                    // MARKED TARGET: +1 point per other player who also voted this same target
                    if (ab?.abilityId === 'marked_target') {
                        const sameCount = voterEntries.filter(([oid, ov]) => oid !== voterId && ov.target === vote.target).length;
                        if (sameCount > 0) newScores[voterId] = (newScores[voterId] || 0) + sameCount;
                    }
                });

                // Wrong Double-Players: apply penalty
                wrongDoubleDowners.forEach(([voterId, vote]) => {
                    const ab = abilityActions[voterId];
                    // SECOND CHANCE: cancel the penalty
                    if (ab?.abilityId === 'second_chance') {
                        // No penalty applied
                        return;
                    }
                    if (penalty === 'minus_two') {
                        newScores[voterId] = (newScores[voterId] || 0) - 2;
                    }
                    if (penalty === 'reusable') {
                        supabaseClient.from('players').update({ double_down_used: true }).eq('id', voterId);
                    }
                    if (penalty === 'reusable_minus_two') {
                        newScores[voterId] = (newScores[voterId] || 0) - 2;
                        // Card is NOT lost — intentionally no double_down_used update
                    }
                });
            } else {
                // Nobody matched — fall back to majority vote
                usedMajorityFallback = true;
                const voteCounts = {};
                voterEntries.forEach(([, vote]) => {
                    // Immunity does not affect scoring — count all votes including immune players
                    voteCounts[vote.target] = (voteCounts[vote.target] || 0) + 1;
                });
                let maxVotes = 0;
                Object.entries(voteCounts).forEach(([target, count]) => {
                    if (count > maxVotes) { maxVotes = count; majorityTargetId = target; }
                });
                voterEntries.forEach(([voterId, vote]) => {
                    const ab = abilityActions[voterId];
                    const weight = ab?.abilityId === 'triple_threat' ? 3 : 1;
                    if (vote.target === majorityTargetId) {
                        const base = vote.doubleDown ? 2 : 1;
                        let pts = base * weight;
                        // MARKED TARGET: +1 per other matcher
                        if (ab?.abilityId === 'marked_target') {
                            const sameCount = voterEntries.filter(([oid, ov]) => oid !== voterId && ov.target === vote.target).length;
                            pts += sameCount;
                        }
                        newScores[voterId] = (newScores[voterId] || 0) + pts;
                    } else if (vote.doubleDown) {
                        // SECOND CHANCE cancels penalty
                        if (ab?.abilityId === 'second_chance') return;
                        if (penalty === 'minus_two') {
                            newScores[voterId] = (newScores[voterId] || 0) - 2;
                        }
                        if (penalty === 'reusable') {
                            supabaseClient.from('players').update({ double_down_used: true }).eq('id', voterId);
                        }
                        if (penalty === 'reusable_minus_two') {
                            newScores[voterId] = (newScores[voterId] || 0) - 2;
                            // Card is NOT lost — no double_down_used update
                        }
                    }
                });
            }

            // ── CURSE: subtract 1 from cursed player if they were voted ──
            Object.entries(cursedTargets).forEach(([targetId]) => {
                const wasVoted = voterEntries.some(([, v]) => v.target === targetId);
                if (wasVoted) newScores[targetId] = (newScores[targetId] || 0) - 1;
            });

            // Ensure no negative scores
            Object.keys(newScores).forEach(id => { if (newScores[id] < 0) newScores[id] = 0; });

            const { error } = await supabaseClient
                .from('rooms')
                .update({
                    game_state: 'results',
                    scores: newScores,
                    last_majority: majorityTargetId,
                    majority_fallback: usedMajorityFallback,
                    // Keep ability_actions intact so all clients can read them in showResults.
                    // They are cleared in nextRound() instead.
                })
                .eq('id', roomId);
            
            if (error) throw error;
            
        } catch (error) {
            console.error('Reveal error:', error);
            showToast('Failed to reveal: ' + error.message);
            btn.disabled = false;
            btn.textContent = '🎉 Reveal Votes';
        }
    }

    function showResults() {
        document.getElementById('readerView').style.display = 'none';
        document.getElementById('voterView').style.display = 'none';
        document.getElementById('resultsView').style.display = 'block';
        
        document.getElementById('resultQuestion').textContent = state.currentQuestion || '';

        // Show who instigator actually picked
        const instigatorPlayer = state.players.find(p => p.id === state.currentReader);
        const pickedPlayer = state.players.find(p => p.id === state.instigatorVote);
        document.getElementById('instigatorPickDisplay').textContent =
            pickedPlayer ? pickedPlayer.name : '???';

        // Non-instigator votes
        const voterEntries = Object.entries(state.votes).filter(([vid]) => vid !== state.currentReader);
        const instigatorTarget = state.instigatorVote;

        // Did anyone match?
        const anyMatched = voterEntries.some(([, v]) => v.target === instigatorTarget);

        // Majority fallback
        let majorityTargetId = null;
        if (!anyMatched) {
            const voteCounts = {};
            voterEntries.forEach(([, v]) => { voteCounts[v.target] = (voteCounts[v.target] || 0) + 1; });
            let maxVotes = 0;
            Object.entries(voteCounts).forEach(([target, count]) => {
                if (count > maxVotes) { maxVotes = count; majorityTargetId = target; }
            });
            const majorityCard = document.getElementById('majorityFallbackCard');
            const majorityName = state.players.find(p => p.id === majorityTargetId)?.name || '?';
            majorityCard.style.display = 'block';
            document.getElementById('majorityTarget').textContent = majorityName;
        } else {
            const majorityCard = document.getElementById('majorityFallbackCard');
            if (majorityCard) majorityCard.style.display = 'none';
        }

        const penalty = state.doubleDownPenalty || 'lose_card';
        const list = document.getElementById('resultsList');
        const instigatorId = state.currentReader;

        // Load ability_actions from state (synced from DB via room state)
        const abilityActions = state.abilityActions || {};

        // Vote Shuffle announcement
        const shufflerEntry = Object.entries(abilityActions).find(([, a]) => a.abilityId === 'vote_shuffle');
        const shufflerName = shufflerEntry ? state.players.find(p => p.id === shufflerEntry[0])?.name : null;

        // Reflect announcement
        const reflectors = Object.entries(abilityActions).filter(([, a]) => a.abilityId === 'reflect');
        const reflectNames = reflectors.map(([id]) => state.players.find(p => p.id === id)?.name).filter(Boolean);

        // Build results list — show instigator first (no points), then voters
        let rows = [];

        // Vote Shuffle banner row
        if (shufflerName) {
            rows.push(`
                <div class="result-item" style="border-left-color:#48dbfb;background:rgba(72,219,251,0.07);opacity:0.9;">
                    <div style="width:100%;text-align:center;font-size:0.82rem;color:#48dbfb;font-weight:700;">
                        🔀 ${shufflerName} used Vote Shuffle — all votes were randomised!
                    </div>
                </div>
            `);
        }

        // Reflect announcement row
        if (reflectNames.length > 0) {
            rows.push(`
                <div class="result-item" style="border-left-color:#c39eff;background:rgba(163,84,255,0.07);opacity:0.9;">
                    <div style="width:100%;text-align:center;font-size:0.82rem;color:#c39eff;font-weight:700;">
                        🪞 ${reflectNames.join(', ')} used Reflect — votes aimed at them bounce back!
                    </div>
                </div>
            `);
        }

        // Instigator row
        if (instigatorPlayer) {
            rows.push(`
                <div class="result-item" style="border-left-color: #feca57; opacity: 0.7;">
                    <div>
                        <div class="voter-name">🎯 ${instigatorPlayer.name} <span style="font-size:0.7rem;color:#feca57;">(Instigator)</span></div>
                        <div class="voted-for">picked ${pickedPlayer?.name || '?'}</div>
                    </div>
                    <div style="color:#a0a0a0; font-size:0.9rem;">No pts</div>
                </div>
            `);
        }

        // Voter rows
        voterEntries.forEach(([voterId, vote]) => {
            const voter = state.players.find(p => p.id === voterId);
            const target = state.players.find(p => p.id === vote.target);
            const voterAbility = abilityActions[voterId];
            const isAnon = voterAbility?.abilityId === 'anon_strike';
            const isTriple = voterAbility?.abilityId === 'triple_threat';
            const isMarked = voterAbility?.abilityId === 'marked_target';
            const isReflected = Object.entries(abilityActions).some(([pid, a]) =>
                a.abilityId === 'reflect' && vote.target === pid);

            // Determine correctness
            let correct, points, penaltyText = '';
            const effectiveInstigatorTarget = Object.entries(abilityActions).some(([pid, a]) =>
                a.abilityId === 'immunity' && pid === instigatorTarget) ? instigatorTarget : instigatorTarget; // immunity never nullifies target

            if (anyMatched) {
                correct = vote.target === effectiveInstigatorTarget && effectiveInstigatorTarget;
                // Reflect: voter aimed at a reflector = treated as wrong
                if (isReflected) correct = false;
                const weight = isTriple ? 3 : 1;
                points = correct ? (vote.doubleDown ? 2 : 1) * weight : 0;
                // Marked target: +1 bonus point per other player who voted same
                if (isMarked && correct) {
                    const sameCount = voterEntries.filter(([oid, ov]) => oid !== voterId && ov.target === vote.target).length;
                    points += sameCount;
                }
                if (!correct) {
                    // Triple threat wrong = -3
                    if (isTriple) { points = -3; penaltyText = '💥 Triple Threat backfire!'; }
                    if (vote.doubleDown) {
                        if (penalty === 'minus_two') { penaltyText = '💀 -2 pts'; points = isTriple ? points - 2 : -2; }
                        else if (penalty === 'reusable') { penaltyText = '♻️ Card lost'; if (!isTriple) points = 0; if (voterId === state.currentUser?.id) state.currentUser.double_down_used = true; }
                        else if (penalty === 'reusable_minus_two') { penaltyText = '🔁 -2 pts (card kept)'; points = isTriple ? points - 2 : -2; }
                        else { penaltyText = '🃏 Lost Double Play'; if (!isTriple) points = 0; }
                    }
                }
            } else {
                correct = vote.target === majorityTargetId;
                if (isReflected) correct = false;
                const weight = isTriple ? 3 : 1;
                points = correct ? (vote.doubleDown ? 2 : 1) * weight : 0;
                if (isMarked && correct) {
                    const sameCount = voterEntries.filter(([oid, ov]) => oid !== voterId && ov.target === vote.target).length;
                    points += sameCount;
                }
                if (!correct) {
                    if (isTriple) { points = -3; penaltyText = '💥 Triple Threat backfire!'; }
                    if (vote.doubleDown) {
                        if (penalty === 'minus_two') { penaltyText = '💀 -2 pts'; points = isTriple ? points - 2 : -2; }
                        else if (penalty === 'reusable') { penaltyText = '♻️ Card lost'; if (!isTriple) points = 0; if (voterId === state.currentUser?.id) state.currentUser.double_down_used = true; }
                        else if (penalty === 'reusable_minus_two') { penaltyText = '🔁 -2 pts (card kept)'; points = isTriple ? points - 2 : -2; }
                        else { penaltyText = '🃏 Lost Double Play'; if (!isTriple) points = 0; }
                    }
                }
            }

            // ── Display strings — anon hides everything in grey ──
            const displayName  = isAnon ? `<span style="color:#6c6c7e;font-style:italic;">🕶️ Anonymous</span>` : (voter?.name || 'Unknown');
            const displayTarget = isAnon ? `<span style="color:#6c6c7e;">?</span>` : (target?.name || 'Unknown');
            const displayPoints = isAnon
                ? `<div class="points-earned" style="color:#6c6c7e;">?</div>`
                : `<div class="points-earned" style="color:${points > 0 ? '#2ecc71' : points < 0 ? '#ff4757' : '#a0a0a0'}">${points > 0 ? '+'+points : points < 0 ? points : '0'}</div>`;

            // Ability tag line
            let abilityTag = '';
            if (isAnon)    abilityTag = `<div style="font-size:0.68rem;color:#6c6c7e;margin-top:2px;">🕶️ Vote hidden</div>`;
            if (isTriple && correct) abilityTag = `<div style="font-size:0.68rem;color:#48dbfb;margin-top:2px;">💥 Triple Threat ×3</div>`;
            if (isTriple && !correct && !isAnon) abilityTag = `<div style="font-size:0.68rem;color:#ff4757;margin-top:2px;">💥 Triple Threat backfire</div>`;
            if (isMarked && correct) {
                const sc = voterEntries.filter(([oid, ov]) => oid !== voterId && ov.target === vote.target).length;
                if (sc > 0) abilityTag = `<div style="font-size:0.68rem;color:#feca57;margin-top:2px;">🎯 Marked Target +${sc} pt${sc>1?'s':''}</div>`;
            }
            if (isReflected && !isAnon) abilityTag = `<div style="font-size:0.68rem;color:#c39eff;margin-top:2px;">🪞 Vote reflected back</div>`;

            const rowClass = isAnon ? '' : (correct ? 'correct' : 'wrong');

            rows.push(`
                <div class="result-item ${rowClass}" ${isAnon ? 'style="border-left-color:#4a4a5a;"' : ''}>
                    <div>
                        <div class="voter-name">${displayName}</div>
                        <div class="voted-for">guessed → ${displayTarget}</div>
                        ${vote.doubleDown && !isAnon ? `<div style="color:#f5576c;font-size:0.75rem;margin-top:2px;">🚀 Double Play${penaltyText ? ' · '+penaltyText : ''}</div>` : (!isAnon && penaltyText ? `<div style="color:#ff4757;font-size:0.75rem;">${penaltyText}</div>` : '')}
                        ${abilityTag}
                    </div>
                    ${displayPoints}
                </div>
            `);
        });

        list.innerHTML = rows.join('');
        updateScoreboard();

        // Animate result rows in one-by-one
        setTimeout(animateResultItems, 80);

        // Confetti + haptic + sounds on results
        haptic([30, 50, 30]);
        const anyCorrect = voterEntries.some(([vid, vote]) => {
            if (vid === state.currentReader) return false;
            if (anyMatched) return vote.target === instigatorTarget;
            return vote.target === majorityTargetId;
        });
        if (anyCorrect) setTimeout(launchConfetti, 300);

        // Play sound based on THIS player's result
        const myVote = state.votes[state.currentUser?.id];
        if (state.currentUser?.id !== state.currentReader && myVote) {
            const myCorrect = anyMatched
                ? myVote.target === instigatorTarget
                : myVote.target === majorityTargetId;
            const myPenalty = !myCorrect && myVote.doubleDown;
            setTimeout(() => {
                if (myPenalty && (state.doubleDownPenalty === 'minus_two' || state.doubleDownPenalty === 'reusable_minus_two')) {
                    playSound('penalty');
                } else if (myPenalty) {
                    playSound('lost');
                } else if (myCorrect) {
                    playSound('correct');
                } else {
                    playSound('wrong');
                }
            }, 400);
        }

        // Only host gets the continue button
        const continueBtn = document.getElementById('continueBtn');
        if (state.isHost) {
            continueBtn.classList.remove('hidden');
            continueBtn.textContent = 'Continue';
            continueBtn.disabled = false;
        } else {
            continueBtn.classList.add('hidden');
        }
    }

    function acknowledgeResults() {
        if (state.isHost) {
            document.getElementById('continueBtn').textContent = 'Starting next round...';
            nextRound();
        } else {
            document.getElementById('continueBtn').textContent = 'Waiting for host...';
            document.getElementById('continueBtn').disabled = true;
        }
    }

    async function nextRound() {
        playSound('click');
        try {
            const roomId = state.currentUser.room_id;
            const currentIdx = state.players.findIndex(p => p.id === state.currentReader);
            const nextIdx = (currentIdx + 1) % state.players.length;
            const nextReader = state.players[nextIdx]?.id;
            
            // Delete old votes first
            await supabaseClient
                .from('votes')
                .delete()
                .eq('room_id', roomId)
                .eq('round', state.round);

            const { error } = await supabaseClient
                .from('rooms')
                .update({
                    game_state: 'playing',
                    current_question: null,
                    current_reader: nextReader,
                    current_round: state.round + 1,
                    last_majority: null,
                    majority_fallback: false,
                    instigator_vote: null,
                    ability_actions: {}
                })
                .eq('id', roomId);
            
            if (error) throw error;

            // Reset local instigator state
            state.instigatorVote = null;
            state.instigatorVoteConfirmed = false;
            state.hasVoted = false;
            
            document.getElementById('continueBtn').textContent = 'Continue';
            document.getElementById('continueBtn').disabled = false;
            
        } catch (error) {
            console.error('Next round error:', error);
            showToast('Failed to advance: ' + error.message);
        }
    }

    function showWinner(winnerId) {
        showScreen('winnerScreen');
        setTimeout(launchConfetti, 400);
        haptic([50, 30, 50, 30, 100]);
        setTimeout(() => playSound('win'), 200);
        
        const winner = state.players.find(p => p.id === winnerId);
        document.getElementById('winnerName').textContent = winner?.name || 'Unknown';
        
        const sorted = Object.entries(state.scores).sort((a, b) => b[1] - a[1]);
        
        document.getElementById('finalStandings').innerHTML = sorted.map(([id, score], i) => {
            const player = state.players.find(p => p.id === id);
            return `
                <div class="standing-item">
                    <div class="standing-rank">#${i + 1}</div>
                    <div class="standing-name">${player?.name || 'Unknown'}</div>
                    <div class="standing-score">${score} pts</div>
                </div>
            `;
        }).join('');
    }

    async function leaveRoom() {
        if (realtimeChannel) {
            supabaseClient.removeChannel(realtimeChannel);
            realtimeChannel = null;
        }
        
        try {
            if (state.currentUser) {
                const roomId = state.currentUser.room_id;

                if (state.isHost && roomId) {
                    // Signal to all other clients that the host has left, then give them
                    // a moment to receive it before we wipe the data
                    await supabaseClient
                        .from('rooms')
                        .update({ game_state: 'host_left' })
                        .eq('id', roomId);

                    await new Promise(resolve => setTimeout(resolve, 800));

                    // Now wipe everything in order (votes → used_questions → players → room)
                    await supabaseClient.from('votes').delete().eq('room_id', roomId);
                    await supabaseClient.from('used_questions').delete().eq('room_id', roomId);
                    await supabaseClient.from('players').delete().eq('room_id', roomId);
                    await supabaseClient.from('rooms').delete().eq('id', roomId);
                } else {
                    // Regular player leaving: remove their votes and their player row
                    await supabaseClient.from('votes').delete().eq('player_id', state.currentUser.id);
                    await supabaseClient.from('players').delete().eq('id', state.currentUser.id);
                }
            }
        } catch (e) {
            console.error('Error leaving:', e);
        }
        
        clearSession();
        state.currentUser = null;
        state.roomCode = null;
        state.isHost = false;
        state.players = [];
        state.gameState = 'waiting';
        state.doubleDownUsed = false;
        state.hasVoted = false;
        state.scores = {};
        // Clear AP local state
        try { AP.clearSave(); } catch(e) {}
        AP.points = {}; AP.inventory = {}; AP.activeThisRound = {}; AP.streaks = {};
        
        // Always reset the join button so it's never stuck in loading state
        const joinBtn = document.getElementById('joinBtn');
        if (joinBtn) { joinBtn.disabled = false; joinBtn.textContent = 'Join Game'; }

        showScreen('joinScreen');
        document.getElementById('usernameInput').value = '';
        document.getElementById('roomCodeInput').value = '';
    }

    function confirmLeaveRoom() {
        const isHost = state.isHost;
        const msg = isHost
            ? "You're the host — leaving will end the game for everyone!"
            : "Are you sure you want to leave the game?";
        document.getElementById('leaveModalMsg').textContent = msg;
        document.getElementById('leaveModal').classList.add('active');
    }

    function hideLeaveModal(event) {
        if (!event || event.target.id === 'leaveModal' || event.target.tagName === 'BUTTON') {
            playSound('click');
            document.getElementById('leaveModal').classList.remove('active');
        }
    }

    async function playAgain() {
        playSound('click');
        const roomId = state.currentUser?.room_id;

        // ── Reset the room in the DB so all clients return to a clean lobby ──
        if (roomId) {
            try {
                await supabaseClient.from('rooms').update({
                    game_state:        'waiting',
                    current_question:  null,
                    current_reader:    null,
                    instigator_vote:   null,
                    current_round:     1,
                    last_majority:     null,
                    majority_fallback: false,
                    ability_actions:   {},
                    scores:            {},
                }).eq('id', roomId);

                // Reset double_down_used for all players
                await supabaseClient.from('players')
                    .update({ double_down_used: false })
                    .eq('room_id', roomId);

                // Clear all votes from this room
                await supabaseClient.from('votes').delete().eq('room_id', roomId);
                // Clear used questions so deck is fresh
                await supabaseClient.from('used_questions').delete().eq('room_id', roomId);
            } catch(e) {
                console.error('playAgain reset error:', e);
            }
        }

        // ── Reset all local state ──
        state.gameState               = 'waiting';
        state.doubleDownUsed          = false;
        state.scores                  = {};
        state.round                   = 1;
        state.currentQuestion         = null;
        state.instigatorVote          = null;
        state.instigatorVoteConfirmed = false;
        state.hasVoted                = false;
        state.votes                   = {};
        state.currentReader           = null;
        state.abilityActions          = {};

        showScreen('lobbyScreen');
        if (roomId) loadPlayers(roomId);
    }

    function copyRoomCode() {
        playSound('click');
        const code = document.getElementById('displayRoomCode').textContent;
        navigator.clipboard.writeText(code).then(() => showToast('Room code copied!'));
    }

   function showScreen(screenId) {
    // Hide all screens
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    
    // Show target screen
    const target = document.getElementById(screenId);
    if (target) {
        target.classList.add('active');
        console.log('Switched to screen:', screenId);
    } else {
        console.error('Screen not found:', screenId);
    }
}

    function showToast(message, duration = 3000, warn = false) {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.style.borderColor = warn ? 'rgba(255, 71, 87, 0.5)' : 'rgba(255, 255, 255, 0.1)';
        toast.style.background = warn ? 'rgba(40, 0, 0, 0.95)' : 'rgba(0, 0, 0, 0.9)';
        toast.style.fontSize = warn ? '1rem' : '';
        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
            toast.style.borderColor = '';
            toast.style.background = '';
            toast.style.fontSize = '';
        }, duration);
    }

    function showError(elementId, message) {
        const el = document.getElementById(elementId);
        el.textContent = message;
        el.classList.add('show');
        setTimeout(() => el.classList.remove('show'), 5000);
    }

    function updateConnectionStatus(connected) {
        const el = document.getElementById('connectionStatus');
        el.classList.remove('online', 'offline', 'connecting');
        
        if (connected === true) {
            el.classList.add('online');
            el.innerHTML = '<div class="pulse-dot"></div><span>Live</span>';
        } else {
            el.classList.add('offline');
            el.innerHTML = '<div class="pulse-dot"></div><span>Offline</span>';
        }
    }

    // Prevent zoom on double tap
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (e) => {
        const now = Date.now();
        if (now - lastTouchEnd <= 300) {
            e.preventDefault();
        }
        lastTouchEnd = now;
    }, false);
