/**
 * SPIN THE FATE — Main Application Controller & State Machine
 * Handles state transitions, screen navigation, modal management, DOM events, UI updates, and the turn flow pipeline.
 */

const GameState = {
  HOME: "HOME",
  PLAYER_SETUP: "PLAYER_SETUP",
  PLAYER_REVEAL: "PLAYER_REVEAL",
  WHEEL_READY: "WHEEL_READY",
  SPINNING: "SPINNING",
  CATEGORY_MEDIA: "CATEGORY_MEDIA",
  CONTENT: "CONTENT",
  PLAYER_SELECTION: "PLAYER_SELECTION",
  RESULT: "RESULT",
  WINNER: "WINNER"
};

class AppController {
  constructor() {
    this.currentState = GameState.HOME;
    this.currentScreen = "home";
    this.wheel = null;
    this.confettiActive = false;
    this.mediaTimer = null;
    this.resultTimer = null;
    this.revealTimer = null;
    this.selectedTargetPlayerId = null;
    this.currentCategoryData = null;
  }

  async init() {
    try {
      await Game.waitForData();
    } catch (error) {
      const startButton = document.getElementById("btn-start-fate");
      if (startButton) startButton.disabled = true;
      const launchHint = window.location.protocol === "file:"
        ? "Browsers block JSON loading when index.html is opened directly. Open this folder with VS Code Live Server, then visit its http://localhost URL."
        : "Please verify that all JSON files exist beside index.html and reload the game.";
      alert(`Unable to load game content.\n\n${launchHint}\n\n${error.message}`);
      return;
    }

    // 1. Initialize Wheel
    this.wheel = new FateWheel("fateWheelCanvas");
    Game.setWheel(this.wheel);

    // 2. Render static instruction cards
    renderHowToPlay();
    renderScoringRules();

    // 3. Setup event listeners
    this.bindEvents();

    // 4. Update initial UI states
    Sound.updateMuteUI();
    this.renderPlayerSetupList();
    this.updateGlobalHeader();

    // 5. Navigate to Home
    this.setState(GameState.HOME);
  }

  setState(newState) {
    this.currentState = newState;

    // Clear obsolete timers when changing major states
    if (newState === GameState.HOME || newState === GameState.PLAYER_SETUP || newState === GameState.PLAYER_REVEAL || newState === GameState.WHEEL_READY) {
      clearTimeout(this.mediaTimer);
      clearTimeout(this.resultTimer);
      clearTimeout(this.revealTimer);
      document.getElementById("category-media-overlay")?.classList.remove("active");
      document.getElementById("result-feedback-overlay")?.classList.remove("active");
      Sound.stopWinnerMedia();
    }

    // Map state to screen
    switch (newState) {
      case GameState.HOME:
        this.showScreen("home");
        break;
      case GameState.PLAYER_SETUP:
        this.renderPlayerSetupList();
        this.showScreen("players");
        break;
      case GameState.PLAYER_REVEAL:
        this.showScreen("reveal");
        break;
      case GameState.WHEEL_READY:
      case GameState.SPINNING:
        this.showScreen("wheel");
        break;
      case GameState.CONTENT:
      case GameState.PLAYER_SELECTION:
        this.showScreen("gameplay");
        break;
      case GameState.WINNER:
        this.showScreen("winner");
        break;
    }
  }

  showScreen(screenId) {
    this.currentScreen = screenId;
    const screens = document.querySelectorAll(".game-screen");
    screens.forEach(s => s.classList.remove("active"));

    const target = document.getElementById(`screen-${screenId}`);
    if (target) {
      target.classList.add("active");
    }

    this.updateGlobalHeader();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      if (modalId === "modal-scoreboard") {
        this.renderScoreboardModal();
      }
      modal.classList.add("active");
    }
  }

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove("active");
    }
  }

  closeAllModals() {
    document.querySelectorAll(".modal-overlay").forEach(m => m.classList.remove("active"));
  }

  updateGlobalHeader() {
    const headerRound = document.getElementById("header-round-badge");
    const headerPlayer = document.getElementById("header-player-chip");

    if (headerRound) {
      headerRound.textContent = `ROUND ${Players.currentRound}`;
    }

    if (headerPlayer) {
      if (Players.currentPlayer && this.currentScreen !== "home" && this.currentScreen !== "players") {
        headerPlayer.style.display = "inline-flex";
        headerPlayer.innerHTML = `
          <span class="player-icon" style="background:${Players.currentPlayer.color}">${Players.currentPlayer.icon}</span>
          <span class="player-name">${Players.currentPlayer.name}</span>
          <span class="player-score-pill">⭐ ${Players.currentPlayer.score}</span>
        `;
      } else {
        headerPlayer.style.display = "none";
      }
    }

    Sound.updateMuteUI();
  }

  bindEvents() {
    // Global Audio Controls
    document.querySelectorAll(".global-mute-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        Sound.toggleMute();
      });
    });

    // Volume Slider
    document.querySelectorAll(".volume-slider").forEach(slider => {
      slider.addEventListener("input", (e) => {
        Sound.setVolume(parseFloat(e.target.value) / 100);
      });
    });

    // Sound toggle checkbox in settings
    document.querySelectorAll(".settings-sound-toggle").forEach(toggle => {
      toggle.addEventListener("change", (e) => {
        Sound.setMuted(!e.target.checked);
      });
    });

    // Navigation Buttons
    document.getElementById("btn-home-start")?.addEventListener("click", () => {
      this.setState(GameState.PLAYER_SETUP);
    });

    document.getElementById("btn-home-how")?.addEventListener("click", () => {
      this.openModal("modal-how-to-play");
    });

    document.getElementById("btn-home-rules")?.addEventListener("click", () => {
      this.openModal("modal-scoring");
    });

    document.getElementById("btn-home-settings")?.addEventListener("click", () => {
      this.openModal("modal-settings");
    });

    document.getElementById("btn-header-scoreboard")?.addEventListener("click", () => {
      this.openModal("modal-scoreboard");
    });

    document.getElementById("btn-header-rules")?.addEventListener("click", () => {
      this.openModal("modal-scoring");
    });

    document.getElementById("btn-header-settings")?.addEventListener("click", () => {
      this.openModal("modal-settings");
    });

    // Modal Close Buttons
    document.querySelectorAll(".modal-close-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        this.closeAllModals();
      });
    });

    // Close modal on background click
    document.querySelectorAll(".modal-overlay").forEach(overlay => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) {
          this.closeAllModals();
        }
      });
    });

    // Player Setup Screen
    document.getElementById("btn-add-player")?.addEventListener("click", () => {
      this.handleAddPlayer();
    });

    document.getElementById("player-name-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        this.handleAddPlayer();
      }
    });

    document.getElementById("btn-start-fate")?.addEventListener("click", () => {
      this.handleStartFate();
    });

    // Wheel Screen Controls
    document.getElementById("btn-spin-wheel")?.addEventListener("click", () => {
      this.handleSpin();
    });

    document.getElementById("btn-use-fate-token")?.addEventListener("click", () => {
      this.handleUseToken();
    });

    // Reveal Screen Continue
    document.getElementById("btn-reveal-continue")?.addEventListener("click", () => {
      clearTimeout(this.revealTimer);
      this.showWheelScreen();
    });

    // Winner Screen
    document.getElementById("btn-winner-play-again")?.addEventListener("click", () => {
      this.handlePlayAgain();
    });

    document.getElementById("btn-winner-home")?.addEventListener("click", () => {
      this.confettiActive = false;
      Sound.stopAll();
      this.setState(GameState.HOME);
    });

    // Settings actions
    document.getElementById("btn-reset-game")?.addEventListener("click", () => {
      if (confirm("Reset current game scores and start a fresh round?")) {
        Players.resetGameScores();
        this.closeAllModals();
        this.setState(GameState.HOME);
      }
    });

    document.getElementById("btn-reset-players")?.addEventListener("click", () => {
      if (confirm("Reset player list to default players?")) {
        Players.resetToDefault();
        this.renderPlayerSetupList();
        this.closeAllModals();
        this.setState(GameState.HOME);
      }
    });

    // Keyboard Shortcuts
    window.addEventListener("keydown", (e) => {
      if (e.code === "Space" && this.currentState === GameState.WHEEL_READY && !this.wheel.isSpinning) {
        e.preventDefault();
        this.handleSpin();
      } else if (e.key === "Escape") {
        this.closeAllModals();
      }
    });
  }

  // --- Player Setup Management ---
  renderPlayerSetupList() {
    const list = document.getElementById("player-setup-list");
    if (!list) return;

    const players = Players.getPlayers();
    list.innerHTML = players.map((p, idx) => `
      <div class="player-setup-card" style="border-left: 5px solid ${p.color}">
        <div class="player-avatar-badge" style="background:${p.color}">${p.icon}</div>
        <div class="player-info">
          <input type="text" class="player-rename-input" value="${p.name}" data-id="${p.id}" maxlength="16" aria-label="Player Name" />
          <span class="player-order-label">Player ${idx + 1}</span>
        </div>
        <button class="player-remove-btn" data-id="${p.id}" title="Remove player" ${players.length <= 2 ? "disabled" : ""}>
          ✕
        </button>
      </div>
    `).join("");

    // Bind rename & remove handlers
    list.querySelectorAll(".player-rename-input").forEach(input => {
      input.addEventListener("change", (e) => {
        const id = e.target.dataset.id;
        Players.renamePlayer(id, e.target.value);
        this.updateGlobalHeader();
      });
    });

    list.querySelectorAll(".player-remove-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const id = e.currentTarget.dataset.id;
        Players.removePlayer(id);
        this.renderPlayerSetupList();
        this.updateGlobalHeader();
      });
    });

    const countElem = document.getElementById("player-count-display");
    if (countElem) {
      countElem.textContent = `${players.length} / 12 Players`;
    }
  }

  handleAddPlayer() {
    const input = document.getElementById("player-name-input");
    const name = input ? input.value.trim() : "";
    if (Players.players.length >= 12) {
      alert("Maximum 12 players allowed.");
      return;
    }
    Players.addPlayer(name || `Player ${Players.players.length + 1}`);
    if (input) input.value = "";
    this.renderPlayerSetupList();
    this.updateGlobalHeader();
  }

  // --- Start Game Flow ---
  handleStartFate() {
    if (!Game.dataReady) {
      alert("Game content is still loading. Please try again shortly.");
      return;
    }
    if (Players.players.length < 2) {
      alert("Please add at least 2 players to start!");
      return;
    }
    const chosenPlayer = Game.startNewGame();
    this.showRevealScreen(chosenPlayer);
  }

  // --- Dramatic First / Next Player Reveal Screen ---
  showRevealScreen(player) {
    this.setState(GameState.PLAYER_REVEAL);

    const nameElem = document.getElementById("reveal-player-name");
    const avatarElem = document.getElementById("reveal-player-avatar");

    if (nameElem) nameElem.textContent = player.name;
    if (avatarElem) {
      avatarElem.innerHTML = player.icon;
      avatarElem.style.background = player.color;
    }

    Sound.playSynthesizedSound("nice");

    // Auto-advance after 3.2s or allow instant click
    clearTimeout(this.revealTimer);
    this.revealTimer = setTimeout(() => {
      if (this.currentState === GameState.PLAYER_REVEAL) {
        this.showWheelScreen();
      }
    }, 3200);
  }

  // --- Wheel Screen ---
  showWheelScreen() {
    this.setState(GameState.WHEEL_READY);
    this.updateWheelPlayerBadge();
    setTimeout(() => {
      this.wheel.setupCanvas();
      this.wheel.draw();
    }, 50);
  }

  updateWheelPlayerBadge() {
    const p = Players.currentPlayer;
    if (!p) return;

    const banner = document.getElementById("wheel-player-banner");
    if (banner) {
      banner.innerHTML = `
        <div class="active-badge" style="background:${p.color}">
          <span class="active-icon">${p.icon}</span>
          <span class="active-text">CURRENT TURN: <strong>${p.name}</strong></span>
          <span class="active-score">⭐ ${p.score} pts</span>
          <span class="active-tokens">🔮 ${p.tokens} tokens</span>
        </div>
      `;
    }

    const tokenBtn = document.getElementById("btn-use-fate-token");
    if (tokenBtn) {
      tokenBtn.disabled = p.tokens <= 0 || this.wheel.isSpinning;
      tokenBtn.innerHTML = `🔮 USE FATE TOKEN (${p.tokens})`;
    }

    const spinBtn = document.getElementById("btn-spin-wheel");
    if (spinBtn) {
      spinBtn.disabled = false;
    }
  }

  handleUseToken() {
    const p = Players.currentPlayer;
    if (!p || p.tokens <= 0 || this.wheel.isSpinning || this.currentState !== GameState.WHEEL_READY) return;

    if (confirm(`Spend 1 Fate Token to grant ${p.name} a Protective Shield against point penalties this turn?`)) {
      Players.useToken(p.id);
      Players.setShield(p.id, true);
      Sound.playSynthesizedSound("lucky");
      this.updateWheelPlayerBadge();
      alert(`🛡️ Protective Shield activated for ${p.name}! Any point penalty on this turn will be blocked!`);
    }
  }

  // --- Wheel Spin Sequence ---
  handleSpin() {
    if (this.wheel.isSpinning || this.currentState !== GameState.WHEEL_READY) return;
    this.setState(GameState.SPINNING);

    const spinBtn = document.getElementById("btn-spin-wheel");
    const tokenBtn = document.getElementById("btn-use-fate-token");
    if (spinBtn) spinBtn.disabled = true;
    if (tokenBtn) tokenBtn.disabled = true;

    Game.handleWheelSpin((selectedCategory) => {
      // Sequence: Wheel stops -> Determine category -> Show category image & audio -> Wait -> Show challenge card
      this.handleCategoryMediaSplash(selectedCategory);
    });
  }

  // --- Category Media Splash (Images & Audio Presentation) ---
  handleCategoryMediaSplash(categoryObj) {
    this.setState(GameState.CATEGORY_MEDIA);

    const mediaOverlay = document.getElementById("category-media-overlay");
    const catImage = document.getElementById("category-media-img");
    const catTitle = document.getElementById("category-media-title");
    const catSub = document.getElementById("category-media-subtitle");

    const categoryKey = categoryObj.id; // e.g. 'lucky', 'dare', 'truth'
    const mediaItem = MEDIA[categoryObj.key] || MEDIA.fate;

    if (catTitle) {
      catTitle.textContent = `YOU GOT ${categoryObj.name}!`;
      catTitle.style.color = categoryObj.bg;
    }

    if (catSub) {
      catSub.textContent = "Fate is preparing your challenge...";
    }

    if (catImage) {
      catImage.src = mediaItem.image;
      catImage.alt = categoryObj.name;
    }

    if (mediaOverlay) {
      mediaOverlay.classList.add("active");
    }

    // Play Category Audio
    Sound.playCategoryAudio(categoryKey);

    // Guaranteed transition: Keep presentation visible for 2.6 seconds, then automatically continue to task
    clearTimeout(this.mediaTimer);
    this.mediaTimer = setTimeout(() => {
      if (mediaOverlay) {
        mediaOverlay.classList.remove("active");
      }
      this.showGameplayCard(categoryObj);
    }, 2600);
  }

  // --- Category Gameplay Card ---
  showGameplayCard(categoryObj) {
    this.setState(GameState.CONTENT);
    const data = Game.prepareCategoryData(categoryObj);
    this.currentCategoryData = data;
    const interp = data.interpretation;
    const catKey = categoryObj.id;

    const badge = document.getElementById("gameplay-cat-badge");
    const title = document.getElementById("gameplay-task-title");
    const rolesContainer = document.getElementById("gameplay-roles-container");
    const textElem = document.getElementById("gameplay-challenge-text");
    const stakesElem = document.getElementById("gameplay-stakes-box");
    const targetBox = document.getElementById("gameplay-target-box");
    const buttonsContainer = document.getElementById("gameplay-buttons-box");

    if (badge) {
      badge.textContent = `${categoryObj.icon} ${categoryObj.name}`;
      badge.style.background = categoryObj.bg;
      badge.style.color = categoryObj.text;
    }

    // Setup Role Banner
    if (rolesContainer) {
      if (catKey === "dare" || catKey === "double-dare" || interp.requiresDareMaster) {
        rolesContainer.innerHTML = `
          <div class="role-chip player-chip-active">
            <span class="role-tag">PERFORMER</span>
            <span class="role-val">${data.player.name}</span>
          </div>
          <div class="role-chip player-chip-judge">
            <span class="role-tag">DARE MASTER</span>
            <span class="role-val">${data.dareMaster ? data.dareMaster.name : "Judge"}</span>
          </div>
        `;
        if (title) title.textContent = `${data.dareMaster ? data.dareMaster.name : "Judge"}'S DARE FOR ${data.player.name}`;
      } else if (catKey === "duo" || interp.requiresDuoPartner) {
        rolesContainer.innerHTML = `
          <div class="role-chip player-chip-active">
            <span class="role-tag">PLAYER 1</span>
            <span class="role-val">${data.player.name}</span>
          </div>
          <div class="role-chip player-chip-partner">
            <span class="role-tag">DUO PARTNER</span>
            <span class="role-val">${data.partner ? data.partner.name : "Partner"}</span>
          </div>
        `;
        if (title) title.textContent = `DUO CHALLENGE: ${data.player.name} & ${data.partner ? data.partner.name : "Partner"}`;
      } else {
        rolesContainer.innerHTML = `
          <div class="role-chip player-chip-active">
            <span class="role-tag">ACTIVE PLAYER</span>
            <span class="role-val">${data.player.name}</span>
          </div>
        `;
        if (title) title.textContent = `${categoryObj.name} TIME!`;
      }
    }

    // Challenge Statement
    if (textElem) {
      textElem.textContent = data.challengeText;
    }

    // Stakes Preview
    if (stakesElem) {
      if (interp.type === "CHALLENGE_WITH_STAKES") {
        stakesElem.innerHTML = `
          <div class="stakes-item stakes-nice"><strong>SUCCESS (NICE):</strong> +${interp.reward} Point${interp.reward > 1 ? "s" : ""}</div>
          <div class="stakes-item stakes-far"><strong>FAILURE (FAR):</strong> ${interp.penalty > 0 ? `-${interp.penalty}` : "0"} Points</div>
        `;
      } else if (interp.type === "SKIP_TURN") {
        stakesElem.innerHTML = `
          <div class="stakes-item stakes-far"><strong>PENALTY:</strong> ${interp.penalty > 0 ? `-${interp.penalty} Point` : "0 Points"}</div>
        `;
      } else if (interp.type === "SELF_GAIN_POINTS") {
        stakesElem.innerHTML = `
          <div class="stakes-item stakes-nice"><strong>REWARD:</strong> +${interp.points} Point${interp.points > 1 ? "s" : ""}</div>
        `;
      } else if (interp.type === "SELF_LOSE_POINTS") {
        stakesElem.innerHTML = `
          <div class="stakes-item stakes-far"><strong>DEDUCTION:</strong> -${interp.points} Point${interp.points > 1 ? "s" : ""}</div>
        `;
      } else if (interp.type === "NON_SCORING_EVENT") {
        stakesElem.innerHTML = `
          <div class="stakes-item stakes-nice"><strong>FATE EVENT:</strong> Rule / Activity (0 Points)</div>
        `;
      } else {
        stakesElem.innerHTML = `
          <div class="stakes-item stakes-nice"><strong>FATE EFFECT:</strong> Instant Resolution</div>
        `;
      }
    }

    // Handle Targeted Player Selection vs Direct Actions
    const isTargetType = interp.type && interp.type.startsWith("TARGET_");

    if (isTargetType) {
      this.setState(GameState.PLAYER_SELECTION);
      if (targetBox) {
        targetBox.style.display = "block";
        const otherPlayers = Players.getOtherPlayers(data.player.id);
        this.selectedTargetPlayerId = otherPlayers.length > 0 ? otherPlayers[0].id : null;

        targetBox.innerHTML = `
          <div class="target-selection-title">🎯 ${interp.targetPrompt || "SELECT TARGET PLAYER:"}</div>
          <div class="target-players-grid">
            ${otherPlayers.map(op => `
              <button class="target-player-btn ${op.id === this.selectedTargetPlayerId ? 'selected' : ''}" data-target-id="${op.id}">
                <div class="target-player-avatar" style="background:${op.color}">${op.icon}</div>
                <div class="target-player-name">${op.name}</div>
                <div class="target-player-score">⭐ ${op.score} pts</div>
              </button>
            `).join("")}
          </div>
        `;

        // Bind target selection clicks
        targetBox.querySelectorAll(".target-player-btn").forEach(btn => {
          btn.addEventListener("click", (e) => {
            targetBox.querySelectorAll(".target-player-btn").forEach(b => b.classList.remove("selected"));
            btn.classList.add("selected");
            this.selectedTargetPlayerId = btn.dataset.targetId;
            const targetP = Players.getPlayerById(this.selectedTargetPlayerId);
            const confirmBtnText = document.getElementById("confirm-target-btn-text");
            if (confirmBtnText && targetP) {
              confirmBtnText.textContent = `⚡ CONFIRM TARGET: ${targetP.name.toUpperCase()}`;
            }
          });
        });
      }

      if (buttonsContainer) {
        const firstTarget = Players.getPlayerById(this.selectedTargetPlayerId);
        buttonsContainer.innerHTML = `
          <button id="btn-gameplay-confirm-target" class="btn btn-gold btn-xl btn-block pulse-btn">
            <span id="confirm-target-btn-text">⚡ CONFIRM TARGET: ${firstTarget ? firstTarget.name.toUpperCase() : "PLAYER"}</span>
          </button>
        `;
        document.getElementById("btn-gameplay-confirm-target")?.addEventListener("click", () => {
          this.handleConfirmTarget();
        });
      }
    } else {
      if (targetBox) {
        targetBox.style.display = "none";
        targetBox.innerHTML = "";
      }

      if (buttonsContainer) {
        if (interp.type === "SKIP_TURN") {
          buttonsContainer.innerHTML = `
            <button id="btn-gameplay-skip" class="btn btn-danger btn-lg btn-block">
              <span>⛔ ACCEPT SKIP (${interp.penalty > 0 ? `-${interp.penalty} POINT` : "0 POINTS"})</span>
            </button>
          `;
          document.getElementById("btn-gameplay-skip")?.addEventListener("click", () => this.handleDirectEffect());
        } else if (interp.type === "CHALLENGE_WITH_STAKES") {
          buttonsContainer.innerHTML = `
            <button id="btn-gameplay-nice" class="btn btn-nice btn-lg">
              <span>👍 NICE (+${data.stakes.reward})</span>
            </button>
            <button id="btn-gameplay-far" class="btn btn-far btn-lg">
              <span>👎 FAR (${data.stakes.penalty > 0 ? `-${data.stakes.penalty}` : "0"})</span>
            </button>
          `;
          document.getElementById("btn-gameplay-nice")?.addEventListener("click", () => this.handleNice());
          document.getElementById("btn-gameplay-far")?.addEventListener("click", () => this.handleFar());
        } else if (interp.type === "NON_SCORING_EVENT") {
          buttonsContainer.innerHTML = `
            <button id="btn-gameplay-claim" class="btn btn-gold btn-lg btn-block pulse-btn">
              <span>✨ CONTINUE TURN</span>
            </button>
          `;
          document.getElementById("btn-gameplay-claim")?.addEventListener("click", () => this.handleDirectEffect());
        } else {
          // Direct claim for boons/penalties/all-players
          buttonsContainer.innerHTML = `
            <button id="btn-gameplay-claim" class="btn btn-gold btn-lg btn-block pulse-btn">
              <span>✨ APPLY FATE'S EFFECT</span>
            </button>
          `;
          document.getElementById("btn-gameplay-claim")?.addEventListener("click", () => this.handleDirectEffect());
        }
      }
    }
  }

  // --- NICE / FAR / CLAIM / TARGET Handlers ---
  handleNice() {
    if (Game.isResolvingTurn) return;
    const outcome = Game.resolveNice();
    if (!outcome) return;
    this.updateGlobalHeader();
    this.showResultSplash(true, `+${outcome.points} Points!`, "NICE! Challenge Completed!", outcome.winner);
  }

  handleFar() {
    if (Game.isResolvingTurn) return;
    const outcome = Game.resolveFar();
    if (!outcome) return;
    this.updateGlobalHeader();
    const text = outcome.shielded ? "Shield Protected! 0 Points Lost" : `${outcome.points} Points`;
    this.showResultSplash(false, text, outcome.shielded ? "SHIELDED!" : "FAR! Missed the Mark!", outcome.winner);
  }

  handleDirectEffect() {
    if (Game.isResolvingTurn) return;
    const outcome = Game.resolveDirectEffect();
    if (!outcome) return;
    this.updateGlobalHeader();
    this.showResultSplash(outcome.success, outcome.pointsDisplay, outcome.message, outcome.winner);
  }

  handleConfirmTarget() {
    if (Game.isResolvingTurn || !this.selectedTargetPlayerId) return;
    const outcome = Game.resolveTargetEffect(this.selectedTargetPlayerId);
    if (!outcome) return;
    this.updateGlobalHeader();
    this.showResultSplash(outcome.success, outcome.pointsDisplay, outcome.message, outcome.winner);
  }

  // --- Result Feedback Modal & Single Authoritative Advance ---
  showResultSplash(isSuccess, pointsText, message, winner) {
    this.setState(GameState.RESULT);

    const overlay = document.getElementById("result-feedback-overlay");
    const icon = document.getElementById("result-feedback-icon");
    const title = document.getElementById("result-feedback-title");
    const points = document.getElementById("result-feedback-points");

    if (icon) icon.textContent = isSuccess ? "🎉" : "🌧️";
    if (title) title.textContent = message;
    if (points) {
      points.textContent = pointsText;
      points.className = isSuccess ? "feedback-points points-gain" : "feedback-points points-loss";
    }

    if (overlay) overlay.classList.add("active");

    clearTimeout(this.resultTimer);
    this.resultTimer = setTimeout(() => {
      if (overlay) overlay.classList.remove("active");

      // Check win condition
      if (winner) {
        this.triggerWinnerCelebration(winner);
      } else {
        // Single authoritative turn advance
        this.finishTurn();
      }
    }, 2400);
  }

  finishTurn() {
    const nextInfo = Game.advanceToNextTurn();
    this.updateGlobalHeader();
    this.showRevealScreen(nextInfo.player);
  }

  // --- Grand Winner Sequence ---
  triggerWinnerCelebration(winner) {
    this.setState(GameState.WINNER);
    Sound.stopWinnerMedia();
    
    // Choose random winner video (1, 2, or 3)
    const randomIndex = Math.floor(Math.random() * MEDIA.winners.length);
    const winnerMedia = MEDIA.winners[randomIndex];

    const winnerNameElem = document.getElementById("winner-display-name");
    const winnerScoreElem = document.getElementById("winner-display-score");
    const winnerVideo = document.getElementById("winner-video-player");
    const videoContainer = document.getElementById("winner-video-container");

    if (winnerNameElem) winnerNameElem.textContent = winner.name;
    if (winnerScoreElem) winnerScoreElem.textContent = `${winner.score} POINTS`;

    // Play Winner Audio
    Sound.playWinnerAudio(randomIndex);

    if (winnerVideo && videoContainer) {
      winnerVideo.pause();
      winnerVideo.currentTime = 0;
      winnerVideo.loop = false;
      winnerVideo.src = winnerMedia.video;
      winnerVideo.muted = Sound.isMuted;
      videoContainer.style.display = "block";

      winnerVideo.play().catch(() => {
        // If video fails or is missing, gracefully hide video container
        videoContainer.style.display = "none";
      });
    }

    this.showScreen("winner");
    this.startConfetti();
  }

  startConfetti() {
    const canvas = document.getElementById("confettiCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const confettiPieces = [];
    const colors = ["#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#ffd700"];

    for (let i = 0; i < 150; i++) {
      confettiPieces.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        r: 6 + Math.random() * 8,
        d: Math.random() * 50,
        color: colors[Math.floor(Math.random() * colors.length)],
        tilt: Math.random() * 10 - 10,
        tiltAngleInc: Math.random() * 0.08 + 0.05,
        tiltAngle: 0
      });
    }

    this.confettiActive = true;
    const draw = () => {
      if (!this.confettiActive || this.currentState !== GameState.WINNER) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      confettiPieces.forEach(p => {
        p.tiltAngle += p.tiltAngleInc;
        p.y += (Math.cos(p.d) + 3 + p.r / 2) * 0.8;
        p.tilt = Math.sin(p.tiltAngle) * 15;

        if (p.y > canvas.height) {
          p.x = Math.random() * canvas.width;
          p.y = -20;
        }

        ctx.beginPath();
        ctx.lineWidth = p.r;
        ctx.strokeStyle = p.color;
        ctx.moveTo(p.x + p.tilt + p.r / 4, p.y);
        ctx.lineTo(p.x + p.tilt, p.y + p.tilt + p.r / 4);
        ctx.stroke();
      });

      requestAnimationFrame(draw);
    };

    draw();
  }

  handlePlayAgain() {
    this.confettiActive = false;
    Sound.stopWinnerMedia();
    Players.resetGameScores();
    const firstPlayer = Game.startNewGame();
    this.updateGlobalHeader();
    this.showRevealScreen(firstPlayer);
  }

  // --- Scoreboard Modal Rendering ---
  renderScoreboardModal() {
    const container = document.getElementById("modal-scoreboard-table");
    if (!container) return;

    const players = [...Players.getPlayers()].sort((a, b) => b.score - a.score);
    container.innerHTML = `
      <div class="scoreboard-round-banner">
        🎪 CURRENT ROUND: <strong>${Players.currentRound}</strong>
      </div>
      <table class="scoreboard-table">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Player</th>
            <th>Score</th>
            <th>Fate Tokens</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${players.map((p, idx) => {
            const isCurrent = Players.currentPlayer && Players.currentPlayer.id === p.id;
            return `
              <tr class="${isCurrent ? 'row-current-player' : ''}">
                <td>${idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`}</td>
                <td>
                  <span class="player-pill-small" style="background:${p.color}">
                    ${p.icon} ${p.name}
                  </span>
                </td>
                <td class="score-cell">${p.score} pts</td>
                <td>🔮 ${p.tokens}</td>
                <td>${isCurrent ? '<span class="badge-active">ACTIVE TURN</span>' : (p.shield ? '🛡️ Shielded' : 'Waiting')}</td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    `;
  }
}

// Instantiate and initialize on DOM Ready
const App = new AppController();
window.addEventListener("DOMContentLoaded", () => {
  App.init();
});
