import React from 'react';

// React renders the original screens; the compatibility runtime owns in-game updates until the state migration is complete.
function ConfettiCanvas() {
  return (
    <canvas id={"confettiCanvas"} />
  );
}

function MuteBtn() {
  return (
    <button id={"muteBtn"} onClick={event => { window.toggleMute() }} title={"Toggle sound"}>
      {"🔊"}
    </button>
  );
}

function ConnectionStatus() {
  return (
    <div id={"connectionStatus"} className={"connection-status connecting"}>
      {"\n        "}
      <div className={"pulse-dot"} />
      {"\n        "}
      <span>
        {"Connecting..."}
      </span>
      {"\n    "}
    </div>
  );
}

function LoadingScreen() {
  return (
    <div id={"loadingScreen"} className={"screen active"}>
      {"\n            "}
      <div className={"loading-screen"}>
        {"\n                "}
        <div className={"loading-icon"}>
          {"🃏"}
        </div>
        {"\n                "}
        <div className={"loading-text"}>
          {"Loading..."}
        </div>
        {"\n                "}
        <div className={"loading-subtext"}>
          {"Shuffling the deck"}
        </div>
        {"\n            "}
      </div>
      {"\n        "}
    </div>
  );
}

function JoinScreen() {
  return (
    <div id={"joinScreen"} className={"screen"}>
      {"\n            "}
      <h1>
        {"👑 Who's The Worst?"}
      </h1>
      {"\n            "}
      <p className={"subtitle"}>
        {"The party game of savage voting \n                "}
        <span className={"rule-icon"} onClick={event => { window.playSound('click'); window.showRules() }}>
          {"ℹ️"}
        </span>
        {"\n            "}
      </p>
      {"\n            \n            "}
      <div className={"card"}>
        {"\n                "}
        <input type={"text"} id={"usernameInput"} placeholder={"Your name"} maxLength={"15"} autoComplete={"off"} />
        {"\n                "}
        <input type={"text"} id={"roomCodeInput"} placeholder={"Room code (e.g., ABC123)"} maxLength={"6"} ref={el => { if (el) el.style.cssText = "text-transform: uppercase;"; }} />
        {"\n                "}
        <button className={"btn-primary"} onClick={event => { window.playSound('click'); window.joinGame() }} id={"joinBtn"}>
          {"\n                    Join Game\n                "}
        </button>
        {"\n                "}
        <button className={"btn-secondary"} onClick={event => { window.playSound('click'); window.createRoom() }}>
          {"\n                    Create New Room\n                "}
        </button>
        {"\n                "}
        <div id={"joinError"} className={"error"} />
        {"\n            "}
      </div>
      {"\n\n            "}
      <div className={"instructions"}>
        {"\n                "}
        <h3>
          {"How to Play"}
        </h3>
        {"\n                "}
        <ol>
          {"\n                    "}
          <li>
            {"Enter your name and join a room"}
          </li>
          {"\n                    "}
          <li>
            {"Wait for 3+ players to join"}
          </li>
          {"\n                    "}
          <li>
            {"Read the question and vote for who fits best"}
          </li>
          {"\n                    "}
          <li>
            {"Guess the "}
            <span className={"highlight"}>
              {"majority vote"}
            </span>
            {" to earn points"}
          </li>
          {"\n                    "}
          <li>
            {"Use "}
            <span className={"highlight"}>
              {"Double Play"}
            </span>
            {" once for 2x points!"}
          </li>
          {"\n                    "}
          <li>
            {"First to "}
            <span className={"highlight"}>
              {"7, 10 or 15 points"}
            </span>
            {" wins (depending on the host)."}
          </li>
          {"\n                "}
        </ol>
        {"\n            "}
      </div>
      {"\n            \n            "}
      <div className={"admin-login"}>
        {"\n                "}
        <button className={"btn-admin"} onClick={event => { window.playSound('click'); window.showAdminLogin() }}>
          {"\n                    🔐 Admin Access\n                "}
        </button>
        {"\n            "}
      </div>
      {"\n        "}
    </div>
  );
}

function AdminLoginScreen() {
  return (
    <div id={"adminLoginScreen"} className={"screen"}>
      {"\n            "}
      <h1>
        {"🔐 Admin Login"}
      </h1>
      {"\n            "}
      <p className={"subtitle"}>
        {"Enter admin password to manage questions"}
      </p>
      {"\n            \n            "}
      <div className={"card"}>
        {"\n                "}
        <input type={"password"} id={"adminPassword"} placeholder={"Admin password"} />
        {"\n                "}
        <button className={"btn-admin"} onClick={event => { window.playSound('click'); window.adminLogin() }} id={"adminLoginBtn"}>
          {"\n                    Login\n                "}
        </button>
        {"\n                "}
        <button className={"btn-secondary"} onClick={event => { window.playSound('click'); window.showScreen('joinScreen') }}>
          {"\n                    Back to Game\n                "}
        </button>
        {"\n                "}
        <div id={"adminLoginError"} className={"error"} />
        {"\n            "}
      </div>
      {"\n        "}
    </div>
  );
}

function AdminScreen() {
  return (
    <div id={"adminScreen"} className={"screen"}>
      {"\n            "}
      <h1>
        {"⚙️ Admin Dashboard"}
      </h1>
      {"\n            "}
      <p className={"subtitle"}>
        {"Manage game questions"}
      </p>
      {"\n            \n            "}
      <div className={"tabs"}>
        {"\n                "}
        <button className={"tab active"} onClick={event => { window.playSound('click'); window.switchTab('add') }}>
          {"Add Question"}
        </button>
        {"\n                "}
        <button className={"tab"} onClick={event => { window.playSound('click'); window.switchTab('view') }}>
          {"View All"}
        </button>
        {"\n            "}
      </div>
      {"\n\n            "}
      <div id={"addTab"} className={"tab-content active"}>
        {"\n                "}
        <div className={"card"}>
          {"\n                    "}
          <h3 ref={el => { if (el) el.style.cssText = "margin-bottom: 15px; color: #feca57;"; }}>
            {"Add New Question"}
          </h3>
          {"\n                    "}
          <input type={"text"} id={"newQuestionInput"} placeholder={"Who would...?"} maxLength={"200"} />
          {"\n                    "}
          <select id={"questionCategory"}>
            {"\n                        "}
            <option value={"Savage / Funny Questions"}>
              {"Savage / Funny Questions"}
            </option>
            {"\n                        "}
            <option value={"Embarrassing Ones"}>
              {"Embarrassing Ones"}
            </option>
            {"\n                        "}
            <option value={"Brutal Ones"}>
              {"Brutal Ones"}
            </option>
            {"\n                        "}
            <option value={"Spicy / Risky"}>
              {"Spicy / Risky"}
            </option>
            {"\n                        "}
            <option value={"Random / Fun"}>
              {"Random / Fun"}
            </option>
            {"\n                        "}
            <option value={"Funny / Light"}>
              {"Funny / Light"}
            </option>
            {"\n                        "}
            <option value={"Embarrassing"}>
              {"Embarrassing"}
            </option>
            {"\n                        "}
            <option value={"Brutal"}>
              {"Brutal"}
            </option>
            {"\n                        "}
            <option value={"Spicy"}>
              {"Spicy"}
            </option>
            {"\n                        "}
            <option value={"Random / Wild"}>
              {"Random / Wild"}
            </option>
            {"\n                        "}
            <option value={"Chaos Mode"}>
              {"Chaos Mode"}
            </option>
            {"\n                        "}
            <option value={"Cold Truths"}>
              {"Cold Truths"}
            </option>
            {"\n                        "}
            <option value={"Personal Attacks (Danger Zone)"}>
              {"Personal Attacks (Danger Zone)"}
            </option>
            {"\n                        "}
            <option value={"Bonus Drinking Chaos"}>
              {"Bonus Drinking Chaos"}
            </option>
            {"\n                        "}
            <option value={"FINAL BOSS QUESTIONS"}>
              {"FINAL BOSS QUESTIONS"}
            </option>
            {"\n                        "}
            <option value={"Flirty & Suggestive"}>
              {"Flirty & Suggestive"}
            </option>
            {"\n                        "}
            <option value={"Risky Reputation"}>
              {"Risky Reputation"}
            </option>
            {"\n                        "}
            <option value={"Confidence / Energy"}>
              {"Confidence / Energy"}
            </option>
            {"\n                        "}
            <option value={"Dirty Mind"}>
              {"Dirty Mind"}
            </option>
            {"\n                        "}
            <option value={"Relationship Drama"}>
              {"Relationship Drama"}
            </option>
            {"\n                        "}
            <option value={"Savage + Spicy"}>
              {"Savage + Spicy"}
            </option>
            {"\n                        "}
            <option value={"Very Suggestive / Pushy"}>
              {"Very Suggestive / Pushy"}
            </option>
            {"\n                        "}
            <option value={"Reputation Destroyers"}>
              {"Reputation Destroyers"}
            </option>
            {"\n                        "}
            <option value={"Dirty Mind / Energy"}>
              {"Dirty Mind / Energy"}
            </option>
            {"\n                        "}
            <option value={"Party Chaos Mode"}>
              {"Party Chaos Mode"}
            </option>
            {"\n                        "}
            <option value={"Wild Reputation"}>
              {"Wild Reputation"}
            </option>
            {"\n                        "}
            <option value={"You Know What They Mean"}>
              {"You Know What They Mean"}
            </option>
            {"\n                        "}
            <option value={"Party + Hookup Chaos"}>
              {"Party + Hookup Chaos"}
            </option>
            {"\n                        "}
            <option value={"Savage + Sexual Energy"}>
              {"Savage + Sexual Energy"}
            </option>
            {"\n                        "}
            <option value={"Relationship + Lust Drama"}>
              {"Relationship + Lust Drama"}
            </option>
            {"\n                        "}
            <option value={"FINAL DANGER ROUND"}>
              {"FINAL DANGER ROUND"}
            </option>
            {"\n                        "}
            <option value={"Custom"}>
              {"Custom"}
            </option>
            {"\n                    "}
          </select>
          {"\n                    "}
          <button className={"btn-primary"} onClick={event => { window.playSound('click'); window.addNewQuestion() }}>
            {"Add Question"}
          </button>
          {"\n                    "}
          <div id={"adminError"} className={"error"} />
          {"\n                "}
        </div>
        {"\n            "}
      </div>
      {"\n\n            "}
      <div id={"viewTab"} className={"tab-content"}>
        {"\n                "}
        <div className={"card"}>
          {"\n                    "}
          <h3 ref={el => { if (el) el.style.cssText = "margin-bottom: 15px; color: #feca57;"; }}>
            {"All Questions ("}
            <span id={"questionCount"}>
              {"0"}
            </span>
            {")"}
          </h3>
          {"\n                    "}
          <div id={"questionsList"} ref={el => { if (el) el.style.cssText = "max-height: 400px; overflow-y: auto;"; }}>
            {"\n                        Loading...\n                    "}
          </div>
          {"\n                "}
        </div>
        {"\n            "}
      </div>
      {"\n\n            "}
      <button className={"btn-secondary"} onClick={event => { window.logoutAdmin() }} ref={el => { if (el) el.style.cssText = "margin-top: 10px;"; }}>
        {"Logout"}
      </button>
      {"\n        "}
    </div>
  );
}

function LobbyScreen() {
  return (
    <div id={"lobbyScreen"} className={"screen"}>
      {"\n            "}
      <h1>
        {"🎮 Lobby"}
      </h1>
      {"\n            \n            "}
      <div className={"game-code-display"}>
        {"\n                "}
        <div ref={el => { if (el) el.style.cssText = "font-size: 0.9rem; color: #a0a0a0; margin-bottom: 5px;"; }}>
          {"ROOM CODE"}
        </div>
        {"\n                "}
        <div className={"game-code"} id={"displayRoomCode"} onClick={event => { window.playSound('click'); window.copyRoomCode() }}>
          {"---"}
        </div>
        {"\n                "}
        <div ref={el => { if (el) el.style.cssText = "font-size: 0.8rem; color: #a0a0a0; margin-top: 5px;"; }}>
          {"Tap to copy"}
        </div>
        {"\n            "}
      </div>
      {"\n\n            "}
      <div className={"card"}>
        {"\n                "}
        <div ref={el => { if (el) el.style.cssText = "display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;"; }}>
          {"\n                    "}
          <h3 ref={el => { if (el) el.style.cssText = "color: #feca57;"; }}>
            {"Players ("}
            <span id={"playerCount"}>
              {"0"}
            </span>
            {")"}
          </h3>
          {"\n                    "}
          <span id={"playerRole"} ref={el => { if (el) el.style.cssText = "font-size: 0.8rem; color: #a0a0a0;"; }} />
          {"\n                "}
        </div>
        {"\n                \n                "}
        <div className={"players-grid"} id={"lobbyPlayers"}>
          {"\n                    "}
          <div className={"empty-state"} ref={el => { if (el) el.style.cssText = "grid-column: 1/-1; padding: 20px;"; }}>
            {"\n                        "}
            <div className={"empty-state-icon"}>
              {"👥"}
            </div>
            {"\n                        "}
            <p>
              {"Waiting for players..."}
            </p>
            {"\n                    "}
          </div>
          {"\n                "}
        </div>
        {"\n\n                "}
        <div id={"hostControls"} ref={el => { if (el) el.style.cssText = "display: none; margin-top: 20px;"; }}>
          {"\n                    "}
          <div className={"status-bar"} id={"startStatus"}>
            {"\n                        Need at least 3 players to start\n                    "}
          </div>
          {"\n                    "}
          {"\n                    "}
          <div id={"pointsSettingBox"} ref={el => { if (el) el.style.cssText = "background: rgba(255,255,255,0.05); border-radius: 12px; padding: 14px; margin-bottom: 12px; border: 1px solid rgba(255,255,255,0.1);"; }}>
            {"\n                        "}
            <div ref={el => { if (el) el.style.cssText = "color: #feca57; font-size: 0.85rem; font-weight: bold; margin-bottom: 10px;"; }}>
              {"🏆 Points to Win:"}
            </div>
            {"\n                        "}
            <div ref={el => { if (el) el.style.cssText = "display: flex; gap: 8px;"; }}>
              {"\n                            "}
              <div onClick={event => { window.setPointsToWin(7) }} id={"points7"} ref={el => { if (el) el.style.cssText = "flex:1; padding:10px 6px; border-radius:10px; border:2px solid #feca57; background:rgba(254,202,87,0.12); cursor:pointer; text-align:center;"; }}>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:1.4rem; font-weight:bold; color:#feca57;"; }}>
                  {"7"}
                </div>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:0.65rem; color:#a0a0a0; margin-top:2px;"; }}>
                  {"Default"}
                </div>
                {"\n                            "}
              </div>
              {"\n                            "}
              <div onClick={event => { window.setPointsToWin(10) }} id={"points10"} ref={el => { if (el) el.style.cssText = "flex:1; padding:10px 6px; border-radius:10px; border:2px solid rgba(255,255,255,0.15); background:rgba(255,255,255,0.05); cursor:pointer; text-align:center;"; }}>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:1.4rem; font-weight:bold; color:#fff;"; }}>
                  {"10"}
                </div>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:0.65rem; color:#a0a0a0; margin-top:2px;"; }}>
                  {"Extended"}
                </div>
                {"\n                            "}
              </div>
              {"\n                            "}
              <div onClick={event => { window.setPointsToWin(15) }} id={"points15"} ref={el => { if (el) el.style.cssText = "flex:1; padding:10px 6px; border-radius:10px; border:2px solid rgba(255,255,255,0.15); background:rgba(255,255,255,0.05); cursor:pointer; text-align:center;"; }}>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:1.4rem; font-weight:bold; color:#fff;"; }}>
                  {"15"}
                </div>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:0.65rem; color:#a0a0a0; margin-top:2px;"; }}>
                  {"Marathon"}
                </div>
                {"\n                            "}
              </div>
              {"\n                        "}
            </div>
            {"\n                    "}
          </div>
          {"\n                    "}
          {"\n                    "}
          <div id={"penaltySettingBox"} ref={el => { if (el) el.style.cssText = "background: rgba(255,255,255,0.05); border-radius: 12px; padding: 14px; margin-bottom: 12px; border: 1px solid rgba(255,255,255,0.1);"; }}>
            {"\n                        "}
            <div ref={el => { if (el) el.style.cssText = "color: #feca57; font-size: 0.85rem; font-weight: bold; margin-bottom: 10px;"; }}>
              {"🚀 Double Play Penalty (Wrong guess):"}
            </div>
            {"\n                        "}
            <div ref={el => { if (el) el.style.cssText = "display: flex; gap: 8px;"; }}>
              {"\n                            "}
              <div onClick={event => { window.setPenalty('lose_card') }} id={"penaltyLoseCard"} className={"penalty-option selected"} ref={el => { if (el) el.style.cssText = "flex:1; padding:10px 6px; border-radius:10px; border:2px solid #ff6b6b; background:rgba(255,107,107,0.12); cursor:pointer; text-align:center;"; }}>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:1.2rem;"; }}>
                  {"🃏"}
                </div>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:0.75rem; font-weight:bold; margin-top:4px;"; }}>
                  {"Lose Card"}
                </div>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:0.65rem; color:#a0a0a0;"; }}>
                  {"No penalty pts"}
                </div>
                {"\n                            "}
              </div>
              {"\n                            "}
              <div onClick={event => { window.setPenalty('minus_two') }} id={"penaltyMinusTwo"} className={"penalty-option"} ref={el => { if (el) el.style.cssText = "flex:1; padding:10px 6px; border-radius:10px; border:2px solid rgba(255,255,255,0.15); background:rgba(255,255,255,0.05); cursor:pointer; text-align:center;"; }}>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:1.2rem;"; }}>
                  {"💀"}
                </div>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:0.75rem; font-weight:bold; margin-top:4px;"; }}>
                  {"-2 Points"}
                </div>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:0.65rem; color:#a0a0a0;"; }}>
                  {"Harsh mode"}
                </div>
                {"\n                            "}
              </div>
              {"\n                            "}
              <div onClick={event => { window.setPenalty('reusable') }} id={"penaltyReusable"} className={"penalty-option"} ref={el => { if (el) el.style.cssText = "flex:1; padding:10px 6px; border-radius:10px; border:2px solid rgba(255,255,255,0.15); background:rgba(255,255,255,0.05); cursor:pointer; text-align:center;"; }}>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:1.2rem;"; }}>
                  {"♻️"}
                </div>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:0.75rem; font-weight:bold; margin-top:4px;"; }}>
                  {"Reusable"}
                </div>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:0.65rem; color:#a0a0a0;"; }}>
                  {"Lost if wrong"}
                </div>
                {"\n                            "}
              </div>
              {"\n                            "}
              <div onClick={event => { window.setPenalty('reusable_minus_two') }} id={"penaltyReusableMinusTwo"} className={"penalty-option"} ref={el => { if (el) el.style.cssText = "flex:1; padding:10px 6px; border-radius:10px; border:2px solid rgba(255,255,255,0.15); background:rgba(255,255,255,0.05); cursor:pointer; text-align:center;"; }}>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:1.2rem;"; }}>
                  {"🔁"}
                </div>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:0.75rem; font-weight:bold; margin-top:4px;"; }}>
                  {"Stays & -2"}
                </div>
                {"\n                                "}
                <div ref={el => { if (el) el.style.cssText = "font-size:0.65rem; color:#a0a0a0;"; }}>
                  {"-2 pts, kept"}
                </div>
                {"\n                            "}
              </div>
              {"\n                        "}
            </div>
            {"\n                    "}
          </div>
          {"\n                    "}
          <button className={"btn-primary"} onClick={event => { window.playSound('click'); window.startGame() }} id={"startBtn"} disabled={true}>
            {"\n                        Start Game\n                    "}
          </button>
          {"\n                "}
        </div>
        {"\n                \n                "}
        <div id={"waitingMessage"} ref={el => { if (el) el.style.cssText = "text-align: center; padding: 20px; color: #a0a0a0;"; }}>
          {"\n                    Waiting for host to start...\n                "}
        </div>
        {"\n            "}
      </div>
      {"\n\n            "}
      <button className={"btn-secondary"} onClick={event => { window.playSound('click'); window.leaveRoom() }} ref={el => { if (el) el.style.cssText = "margin-top: 15px;"; }}>
        {"🚪 Leave Room"}
      </button>
      {"\n        "}
    </div>
  );
}

function GameScreen() {
  return (
    <div id={"gameScreen"} className={"screen"}>
      {"\n            "}
      <div className={"round-indicator"} id={"roundIndicator"}>
        {"\n            "}
        <div ref={el => { if (el) el.style.cssText = "display: flex; align-items: center; justify-content: center; gap: 8px;"; }}>
          {"\n                "}
          <span ref={el => { if (el) el.style.cssText = "font-size: 1.1rem;"; }}>
            {"🎮"}
          </span>
          {"\n                "}
          <span>
            {"Round "}
            <span id={"roundNum"}>
              {"1"}
            </span>
          </span>
          {"\n                "}
          <span ref={el => { if (el) el.style.cssText = "font-size: 1.1rem;"; }}>
            {"👑"}
          </span>
          {"\n            "}
        </div>
        {"\n            "}
        <div className={"round-progress-container"}>
          {"\n                "}
          <div className={"round-progress-fill"} id={"roundProgress"} ref={el => { if (el) el.style.cssText = "width: 14%;"; }} />
          {"\n            "}
        </div>
        {"\n        "}
      </div>
      {"\n            "}
      <div className={"scoreboard"} id={"scoreboard"} />
      {"\n\n            "}
      {"\n            "}
      <div id={"readerView"} ref={el => { if (el) el.style.cssText = "display: none;"; }}>
        {"\n                "}
        <div className={"status-bar active"} id={"instigatorStatusBar"}>
          {"\n                    🎯 You are the Instigator\n                "}
        </div>
        {"\n                \n                "}
        <div className={"question-card"} id={"readerQuestionCard"}>
          {"\n                    Draw 3 cards to begin your round\n                "}
        </div>
        {"\n\n                "}
        <div className={"action-buttons"}>
          {"\n                    "}
          <button className={"btn-primary"} onClick={event => { window.playSound('click'); window.drawCard() }} id={"drawCardBtn"}>
            {"🃏 Draw Cards"}
          </button>
          {"\n                    "}
          <button className={"btn-success hidden"} onClick={event => { window.playSound('click'); window.revealVotes() }} id={"revealBtn"}>
            {"🎉 Reveal Votes"}
          </button>
          {"\n                    "}
          <button className={"btn-primary hidden"} onClick={event => { window.playSound('click'); window.nextRound() }} id={"nextRoundBtn"}>
            {"Next Round"}
          </button>
          {"\n                "}
        </div>
        {"\n\n                "}
        <div className={"card"} ref={el => { if (el) el.style.cssText = "margin-top: 20px;"; }}>
          {"\n                    "}
          <h4 ref={el => { if (el) el.style.cssText = "margin-bottom: 15px; color: #feca57;"; }}>
            {"Voting Status"}
          </h4>
          {"\n                    "}
          <div id={"votingStatus"} className={"players-grid"} ref={el => { if (el) el.style.cssText = "grid-template-columns: repeat(4, 1fr);"; }} />
          {"\n                "}
        </div>
        {"\n            "}
      </div>
      {"\n\n            "}
      {"\n            "}
      <div id={"voterView"}>
        {"\n                "}
        <div className={"status-bar"} id={"voterStatus"}>
          {"\n                    Waiting for question...\n                "}
        </div>
        {"\n\n                "}
        {"\n                "}
        <div id={"instigatorBanner"} ref={el => { if (el) el.style.cssText = "\n                    display: flex; align-items: center; gap: 12px;\n                    background: linear-gradient(135deg, rgba(255,107,107,0.15) 0%, rgba(107,47,160,0.1) 100%);\n                    border: 1px solid rgba(255,107,107,0.35);\n                    border-radius: 16px; padding: 12px 16px; margin-bottom: 16px;\n                    animation: bannerSlideDown 0.35s ease both;\n                "; }}>
          {"\n                    "}
          <div id={"instigatorBannerAvatar"} ref={el => { if (el) el.style.cssText = "\n                        width: 42px; height: 42px; border-radius: 50%;\n                        display: flex; align-items: center; justify-content: center;\n                        font-size: 1.2rem; font-weight: bold; color: #fff; flex-shrink: 0;\n                        border: 2px solid rgba(255,107,107,0.6);\n                        box-shadow: 0 0 14px rgba(255,107,107,0.4);\n                    "; }}>
            {"?"}
          </div>
          {"\n                    "}
          <div ref={el => { if (el) el.style.cssText = "flex: 1; min-width: 0;"; }}>
            {"\n                        "}
            <div ref={el => { if (el) el.style.cssText = "font-size: 0.65rem; color: rgba(255,107,107,0.8); text-transform: uppercase; letter-spacing: 1px; font-weight: 700; margin-bottom: 2px;"; }}>
              {"🎯 This Round's Instigator"}
            </div>
            {"\n                        "}
            <div id={"instigatorBannerName"} ref={el => { if (el) el.style.cssText = "font-size: 1rem; font-weight: 800; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"; }}>
              {"—"}
            </div>
            {"\n                    "}
          </div>
          {"\n                    "}
          <div ref={el => { if (el) el.style.cssText = "font-size: 1.6rem;"; }}>
            {"🔥"}
          </div>
          {"\n                "}
        </div>
        {"\n\n                "}
        <div className={"question-card waiting"} id={"voterQuestionCard"}>
          {"\n                    The reader is drawing a card...\n                "}
        </div>
        {"\n\n                "}
        <div className={"double-down-section"} id={"doubleDownSection"} ref={el => { if (el) el.style.cssText = "display: none;"; }}>
          {"\n                    "}
          <div className={"poker-card-wrap"} onClick={event => { window.toggleDoubleDown() }} id={"pokerCardWrap"}>
            {"\n                        "}
            <div className={"poker-card"} id={"pokerCard"}>
              {"\n                            "}
              <div className={"poker-card-face"}>
                {"\n                                "}
                <div className={"card-corner tl"}>
                  {"2x"}
                  <br />
                  {"♠"}
                </div>
                {"\n                                "}
                <div className={"card-center-suit"}>
                  {"🃏"}
                </div>
                {"\n                                "}
                <div className={"card-label-text"}>
                  {"Double"}
                  <br />
                  {"Play"}
                </div>
                {"\n                                "}
                <div className={"card-corner br"}>
                  {"2x"}
                  <br />
                  {"♠"}
                </div>
                {"\n                            "}
              </div>
              {"\n                        "}
            </div>
            {"\n                        "}
            <div className={"dd-label"} id={"ddLabel"}>
              {"Tap to activate 2× points"}
            </div>
            {"\n                    "}
          </div>
          {"\n                "}
        </div>
        {"\n\n                "}
        <div id={"votingSection"} ref={el => { if (el) el.style.cssText = "display: none;"; }}>
          {"\n                    "}
          <h4 ref={el => { if (el) el.style.cssText = "margin-bottom: 10px; text-align: center; color: #feca57;"; }}>
            {"Who did the Instigator pick?"}
          </h4>
          {"\n                    "}
          <p ref={el => { if (el) el.style.cssText = "text-align:center; font-size:0.82rem; color:#a0a0a0; margin-bottom: 12px;"; }}>
            {"Tap to select, then confirm your vote"}
          </p>
          {"\n                    "}
          <div className={"vote-grid"} id={"voteOptions"} />
          {"\n                    "}
          <button id={"voteConfirmBtn"} onClick={event => { window.playSound('click'); window.submitVote(null) }} className={"btn-success"} ref={el => { if (el) el.style.cssText = "display:none; margin-top:18px; font-size:1.05rem; letter-spacing:0.5px;"; }}>
            {"✓ Confirm Vote"}
          </button>
          {"\n                "}
        </div>
        {"\n\n                "}
        <div id={"waitingSection"} ref={el => { if (el) el.style.cssText = "display: none; text-align: center; padding: 40px;"; }}>
          {"\n                    "}
          <div className={"loading"} />
          {"\n                    "}
          <p ref={el => { if (el) el.style.cssText = "margin-top: 15px; color: #a0a0a0;"; }}>
            {"Waiting for other players..."}
          </p>
          {"\n                "}
        </div>
        {"\n            "}
      </div>
      {"\n\n            "}
      {"\n            "}
      <div id={"resultsView"} ref={el => { if (el) el.style.cssText = "display: none;"; }}>
        {"\n                "}
        <div className={"status-bar active"}>
          {"\n                    🎉 Round Results\n                "}
        </div>
        {"\n                \n                "}
        <div className={"question-card"} id={"resultQuestion"} ref={el => { if (el) el.style.cssText = "font-size: 1.1rem; min-height: auto; padding: 20px;"; }} />
        {"\n\n                "}
        <div className={"card"} ref={el => { if (el) el.style.cssText = "text-align: center; margin-bottom: 15px;"; }}>
          {"\n                    "}
          <h4 ref={el => { if (el) el.style.cssText = "color: #a0a0a0; margin-bottom: 6px; font-size: 0.85rem; text-transform: uppercase;"; }}>
            {"🎯 Instigator picked:"}
          </h4>
          {"\n                    "}
          <div id={"instigatorPickDisplay"} ref={el => { if (el) el.style.cssText = "font-size: 1.6rem; font-weight: bold; color: #ff6b6b; margin-bottom: 8px;"; }} />
          {"\n                    "}
          <div ref={el => { if (el) el.style.cssText = "font-size: 0.8rem; color: #a0a0a0;"; }}>
            {"Correct guesses earn points • Instigator earns no points"}
          </div>
          {"\n                "}
        </div>
        {"\n\n                "}
        <div className={"results-container"} id={"resultsList"} />
        {"\n\n                "}
        <div className={"card"} ref={el => { if (el) el.style.cssText = "text-align: center; margin-bottom: 15px; display: none;"; }} id={"majorityFallbackCard"}>
          {"\n                    "}
          <h4 ref={el => { if (el) el.style.cssText = "color: #feca57; margin-bottom: 10px; font-size: 0.85rem;"; }}>
            {"Nobody matched — majority vote wins:"}
          </h4>
          {"\n                    "}
          <div id={"majorityTarget"} ref={el => { if (el) el.style.cssText = "font-size: 1.4rem; font-weight: bold; color: #2ecc71;"; }} />
          {"\n                "}
        </div>
        {"\n\n                "}
        <button className={"btn-primary hidden"} onClick={event => { window.playSound('click'); window.acknowledgeResults() }} id={"continueBtn"}>
          {"\n                    Continue\n                "}
        </button>
        {"\n            "}
      </div>
      {"\n        \n            "}
      <button className={"btn-secondary"} onClick={event => { window.confirmLeaveRoom() }} ref={el => { if (el) el.style.cssText = "margin-top: 20px; opacity: 0.8;"; }}>
        {"\n                🚪 Leave Room\n            "}
      </button>
      {"\n\n        "}
    </div>
  );
}

function WinnerScreen() {
  return (
    <div id={"winnerScreen"} className={"screen"}>
      {"\n            "}
      <div className={"winner-display"}>
        {"\n                "}
        <div className={"winner-crown"}>
          {"👑"}
        </div>
        {"\n                "}
        <div className={"winner-name"} id={"winnerName"}>
          {"Name"}
        </div>
        {"\n                "}
        <div className={"winner-text"}>
          {"is officially the worst! 🎉"}
        </div>
        {"\n                \n                "}
        <div className={"final-standings"} id={"finalStandings"} />
        {"\n                \n                "}
        <button className={"btn-primary"} onClick={event => { window.playSound('click'); window.playAgain() }}>
          {"Play Again"}
        </button>
        {"\n                "}
        <button className={"btn-secondary"} onClick={event => { window.playSound('click'); window.leaveRoom() }}>
          {"Leave Room"}
        </button>
        {"\n            "}
      </div>
      {"\n        "}
    </div>
  );
}

function GameScreens() {
  return <div className="container">
      <LoadingScreen />
      <JoinScreen />
      <AdminLoginScreen />
      <AdminScreen />
      <LobbyScreen />
      <GameScreen />
      <WinnerScreen />
  </div>;
}

function RulesModal() {
  return (
    <div id={"rulesModal"} className={"rules-modal"} onClick={event => { window.playSound('click'); window.hideRules(event) }}>
      {"\n        "}
      <div className={"rules-content"} onClick={event => { event.stopPropagation() }}>
        {"\n            "}
        <h3>
          {"📋 How to Play"}
        </h3>
        {"\n            "}
        <ol>
          {"\n                "}
          <li>
            <strong>
              {"The Instigator"}
            </strong>
            {" silently chooses one player and places their vote."}
          </li>
          {"\n                "}
          <li>
            {"The Instigator "}
            <strong>
              {"cannot vote for themselves"}
            </strong>
            {"."}
          </li>
          {"\n                "}
          <li>
            {"Other players vote by guessing who they believe the Instigator chose, not who they'd personally pick."}
          </li>
          {"\n                "}
          <li>
            {"Once everyone has voted, the Instigator reveals all votes."}
          </li>
          {"\n                "}
          <li>
            {"Players matching the Instigator's vote get "}
            <strong>
              {"1 point"}
            </strong>
            {"."}
          </li>
          {"\n                "}
          <li>
            {"If nobody guesses correctly, the "}
            <strong>
              {"majority vote"}
            </strong>
            {" gets 1 point."}
          </li>
          {"\n                "}
          <li>
            <strong>
              {"Double Play:"}
            </strong>
            {" Use once per game (or every round if host allows). Correct = 2 points, Wrong = lose card (or -2 pts in harsh mode)."}
          </li>
          {"\n                "}
          <li>
            {"Next round: New Instigator goes round-robin."}
          </li>
          {"\n            "}
        </ol>
        {"\n            "}
        <button className={"btn-secondary close-rules"} onClick={event => { window.playSound('click'); window.hideRules() }}>
          {"Got it"}
        </button>
        {"\n        "}
      </div>
      {"\n    "}
    </div>
  );
}

function LeaveModal() {
  return (
    <div id={"leaveModal"} className={"rules-modal"} onClick={event => { window.hideLeaveModal(event) }}>
      {"\n        "}
      <div className={"rules-content"} onClick={event => { event.stopPropagation() }} ref={el => { if (el) el.style.cssText = "text-align: center; max-width: 340px;"; }}>
        {"\n            "}
        <div ref={el => { if (el) el.style.cssText = "font-size: 2.5rem; margin-bottom: 12px;"; }}>
          {"🚪"}
        </div>
        {"\n            "}
        <h3 ref={el => { if (el) el.style.cssText = "margin-bottom: 10px;"; }}>
          {"Leave the game?"}
        </h3>
        {"\n            "}
        <p ref={el => { if (el) el.style.cssText = "color: #a0a0a0; font-size: 0.9rem; margin-bottom: 22px; line-height: 1.5;"; }} id={"leaveModalMsg"}>
          {"Are you sure you want to leave?"}
        </p>
        {"\n            "}
        <div ref={el => { if (el) el.style.cssText = "display: flex; gap: 10px;"; }}>
          {"\n                "}
          <button className={"btn-secondary"} onClick={event => { window.hideLeaveModal() }} ref={el => { if (el) el.style.cssText = "flex: 1; margin: 0;"; }}>
            {"Cancel"}
          </button>
          {"\n                "}
          <button className={"btn-danger"} onClick={event => { window.hideLeaveModal(); window.leaveRoom(); }} ref={el => { if (el) el.style.cssText = "flex: 1; margin: 0;"; }}>
            {"Leave"}
          </button>
          {"\n            "}
        </div>
        {"\n        "}
      </div>
      {"\n    "}
    </div>
  );
}

function Toast() {
  return (
    <div id={"toast"} className={"toast"} />
  );
}

function ShopModal() {
  return (
    <div id={"shopModal"}>
      {"\n    "}
      <div className={"shop-panel"} onClick={event => { event.stopPropagation() }}>
        {"\n        "}
        <div className={"shop-header"}>
          {"\n            "}
          <div className={"shop-title"}>
            {"🛒 Ability Shop"}
          </div>
          {"\n            "}
          <div className={"shop-ap-display"}>
            {"⚡ "}
            <span id={"shopApDisplay"}>
              {"0"}
            </span>
            {" AP"}
          </div>
          {"\n        "}
        </div>
        {"\n        "}
        <div id={"underdogNotice"} className={"underdog-badge"} ref={el => { if (el) el.style.cssText = "display:none;"; }}>
          {"\n            🛡️ You're the underdog — 50% discount active!\n        "}
        </div>
        {"\n        "}
        <div className={"shop-grid"} id={"shopGrid"} />
        {"\n        "}
        <button onClick={event => { window.closeShop() }} className={"btn-secondary"} ref={el => { if (el) el.style.cssText = "margin-top:4px;"; }}>
          {"Close"}
        </button>
        {"\n    "}
      </div>
      {"\n"}
    </div>
  );
}

function LootBoxModal() {
  return (
    <div id={"lootBoxModal"}>
      {"\n    "}
      <div className={"lootbox-panel"}>
        {"\n        "}
        <div className={"lootbox-box"} id={"lootBoxIcon"} onClick={event => { window.playSound('openBox'); window.openLootBox() }}>
          {"📦"}
        </div>
        {"\n        "}
        <div className={"lootbox-title"}>
          {"Mystery Box!"}
        </div>
        {"\n        "}
        <div className={"lootbox-sub"} id={"lootBoxSub"}>
          {"Tap to open your reward"}
        </div>
        {"\n        "}
        <div className={"lootbox-reveal"} id={"lootBoxReveal"}>
          {"\n            "}
          <div className={"lootbox-ability-card"}>
            {"\n                "}
            <span className={"lootbox-ability-icon"} id={"lootBoxAbilityIcon"}>
              {"✨"}
            </span>
            {"\n                "}
            <div className={"lootbox-ability-name"} id={"lootBoxAbilityName"} />
            {"\n                "}
            <div className={"lootbox-ability-desc"} id={"lootBoxAbilityDesc"} />
            {"\n            "}
          </div>
          {"\n            "}
          <button onClick={event => { window.closeLootBox() }} className={"btn-primary"} ref={el => { if (el) el.style.cssText = "margin-top:16px;"; }}>
            {"Claim It!"}
          </button>
          {"\n        "}
        </div>
        {"\n    "}
      </div>
      {"\n"}
    </div>
  );
}

function AbilityInfoModal() {
  return (
    <div id={"abilityInfoModal"} onClick={event => { window.closeAbilityInfo() }}>
      {"\n    "}
      <div className={"info-panel"} onClick={event => { event.stopPropagation() }}>
        {"\n        "}
        <div className={"info-title"}>
          {"ℹ️ Ability Guide"}
        </div>
        {"\n        "}
        <div className={"info-subtitle"}>
          {"Tap any ability in your tray to activate it. Only one active ability per round (Dice Roll is instant)."}
        </div>
        {"\n        "}
        <div className={"info-list"} id={"abilityInfoList"} />
        {"\n        "}
        <button onClick={event => { window.closeAbilityInfo() }} className={"btn-secondary"} ref={el => { if (el) el.style.cssText = "margin-top:4px;"; }}>
          {"Close"}
        </button>
        {"\n    "}
      </div>
      {"\n"}
    </div>
  );
}

function StreakBanner() {
  return (
    <div id={"streakBanner"} className={"streak-banner"} />
  );
}

function CardPeekOverlay() {
  return (
    <div id={"cardPeekOverlay"} onClick={event => { window.playSound('click'); window.closeCardPeekSheet() }} />
  );
}

function CardPeekSheet() {
  return (
    <div id={"cardPeekSheet"}>
      {"\n    "}
      <div className={"sheet-handle"} />
      {"\n    "}
      <div className={"sheet-category"} id={"sheetCategory"} />
      {"\n    "}
      <div className={"sheet-question"} id={"sheetQuestion"} />
      {"\n    "}
      <button className={"sheet-pick-btn"} id={"sheetPickBtn"} onClick={event => { window.playSound('click'); window.pickSheetCard() }}>
        {"✓ Pick This Card"}
      </button>
      {"\n    "}
      <button className={"sheet-close-btn"} onClick={event => { window.playSound('click'); window.closeCardPeekSheet() }}>
        {"← Back to cards"}
      </button>
      {"\n"}
    </div>
  );
}

export default function Game() {
  return <>
      <ConfettiCanvas />
      <MuteBtn />
      <ConnectionStatus />
      <GameScreens />
      <RulesModal />
      <LeaveModal />
      <Toast />
      <ShopModal />
      <LootBoxModal />
      <AbilityInfoModal />
      <StreakBanner />
      <CardPeekOverlay />
      <CardPeekSheet />
  </>;
}
