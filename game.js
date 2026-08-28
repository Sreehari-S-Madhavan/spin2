/**
 * SPIN THE FATE — Core Game Engine & Dynamic Statement Interpreter
 * Manages shuffled deck pools, dataset loading, turns, rounds, scoring, and win detection.
 */

class GameEngine {
  constructor() {
    this.datasets = {
      truth: [],
      dare: [],
      "double-dare": [],
      fate: [],
      duo: [],
      chaos: [],
      skip: [],
      lucky: [],
      risk: [],
      wild: []
    };

    this.shuffledDecks = {
      truth: [],
      dare: [],
      "double-dare": [],
      fate: [],
      duo: [],
      chaos: [],
      skip: [],
      lucky: [],
      risk: [],
      wild: []
    };

    this.currentCategory = null;
    this.currentChallenge = "";
    this.currentInterpretation = null;
    this.currentStakes = { reward: 1, penalty: 0 };
    this.isResolvingTurn = false;
    this.wheelInstance = null;
    this.dataError = null;
    this.dataReady = false;
    this.dataLoadPromise = this.loadAllDatasets();
  }

  initFallbackDatasets() {
  }

  async loadAllDatasets() {
    const files = [
      { key: "truth", file: "./truth.json" },
      { key: "dare", file: "./dare.json" },
      { key: "double-dare", file: "./double-dare.json" },
      { key: "fate", file: "./fate.json" },
      { key: "duo", file: "./duo.json" },
      { key: "chaos", file: "./chaos.json" },
      { key: "skip", file: "./skip.json" },
      { key: "lucky", file: "./lucky.json" },
      { key: "risk", file: "./risk.json" },
      { key: "wild", file: "./wild.json" }
    ];

    try {
      const loaded = await Promise.all(files.map(async item => {
        const response = await fetch(item.file);
        if (!response.ok) {
          throw new Error(`${item.file} returned HTTP ${response.status}`);
        }
        const data = await response.json();
        if (!Array.isArray(data) || data.length === 0 || data.some(entry => typeof entry !== "string" || !entry.trim())) {
          throw new Error(`${item.file} must contain a non-empty array of text entries`);
        }
        return { key: item.key, data };
      }));

      loaded.forEach(({ key, data }) => {
        this.datasets[key] = data;
        this.shuffleDeck(key);
        console.info(`${key} dataset: ${data.length}`);
      });
      this.dataReady = true;
    } catch (error) {
      this.dataError = error;
      throw error;
    }
  }

  async waitForData() {
    await this.dataLoadPromise;
  }

  /**
   * Fisher-Yates Shuffled Deck System
   * Maintains separate shuffled pools for every category to guarantee variety and prevent repetition.
   */
  shuffleDeck(categoryKey) {
    const source = this.datasets[categoryKey] || [];
    const deck = [...source];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this.shuffledDecks[categoryKey] = deck;
  }

  drawNextEntry(categoryKey) {
    if (!this.dataReady || !this.datasets[categoryKey]) {
      throw new Error(`Unable to load ${categoryKey} content.`);
    }
    if (!this.shuffledDecks[categoryKey] || this.shuffledDecks[categoryKey].length === 0) {
      this.shuffleDeck(categoryKey);
    }
    const deck = this.shuffledDecks[categoryKey];
    if (!deck || deck.length === 0) {
      throw new Error(`Unable to load ${categoryKey} content.`);
    }
    return deck.pop();
  }

  setWheel(wheel) {
    this.wheelInstance = wheel;
  }

  startNewGame() {
    Players.resetGameScores();
    // Freshly reshuffle all 10 category decks for a completely new randomized game
    Object.keys(this.datasets).forEach(k => this.shuffleDeck(k));
    this.isResolvingTurn = false;
    const firstPlayer = Players.selectRandomFirstPlayer();
    return firstPlayer;
  }

  getRandomCategoryIndex() {
    return Math.floor(Math.random() * WHEEL_CATEGORIES.length);
  }

  handleWheelSpin(onSpinFinished) {
    if (!this.wheelInstance) return;
    
    const catIndex = this.getRandomCategoryIndex();
    const categoryObj = WHEEL_CATEGORIES[catIndex];
    this.currentCategory = categoryObj;

    this.wheelInstance.spinToCategory(catIndex, (selectedCat) => {
      if (typeof onSpinFinished === "function") {
        onSpinFinished(selectedCat);
      }
    });
  }

  // Convert text numbers to integer
  parseNumber(str) {
    if (!str) return 1;
    const s = str.toLowerCase().trim();
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    const map = {
      zero: 0, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5,
      six: 6, seven: 7, eight: 8, nine: 9, ten: 10, double: 2, triple: 3, quadruple: 4
    };
    return map[s] !== undefined ? map[s] : 1;
  }

  /**
   * Lightweight rule-based statement interpreter.
   * Extracts scoring rules, targeted player requirements, tokens, shields, swaps, and group effects.
   */
  interpretStatement(statement, categoryKey) {
    const text = (statement || "").trim();
    const lower = text.toLowerCase();

    // 1. RISK / CHALLENGE with explicit Reward & Penalty
    // e.g. "Complete a difficult dare for three points. Fail and lose two points."
    const riskMatch = lower.match(/for\s+(one|two|three|four|five|\d+)\s+points?[\s\S]*?(?:fail|refuse|get it wrong|break character|slowest)[\s\S]*?(?:lose|deduct)\s+(one|two|three|four|five|\d+)\s+points?/i);
    if (riskMatch) {
      const reward = this.parseNumber(riskMatch[1]);
      const penalty = this.parseNumber(riskMatch[2]);
      return {
        type: "CHALLENGE_WITH_STAKES",
        reward,
        penalty,
        text
      };
    }

    // 2. RANDOM TARGET PLAYER (Random player gains / loses)
    // "Random player gains 2 points." / "Random player loses 2 points."
    if (/random\s+player\s+(?:gains?|receives?|gets?|earns?)\s+(one|two|three|four|five|\d+)\s+points?/i.test(lower)) {
      const pts = this.parseNumber(lower.match(/random\s+player\s+(?:gains?|receives?|gets?|earns?)\s+(one|two|three|four|five|\d+)/i)[1]);
      return {
        type: "RANDOM_PLAYER_GAINS_POINTS",
        points: pts,
        text
      };
    }
    if (/random\s+player\s+(?:loses?|deducts?)\s+(one|two|three|four|five|\d+)\s+points?/i.test(lower)) {
      const pts = this.parseNumber(lower.match(/random\s+player\s+(?:loses?|deducts?)\s+(one|two|three|four|five|\d+)/i)[1]);
      return {
        type: "RANDOM_PLAYER_LOSES_POINTS",
        points: pts,
        text
      };
    }

    // 3. TARGETED DEDUCTIONS (Choose another player to lose X points / Deduct X points from another player)
    if (/(?:choose|force|pick|select|tell)(?:[\s\w]+)?(?:the\s+player|another\s+player|a\s+player|other\s+player)(?:[\s\w]+)?(?:to\s+lose|lose|deduct)\s+(one|two|three|four|five|\d+)\s+points?/i.test(lower) ||
        /(?:lose|deduct)\s+(one|two|three|four|five|\d+)\s+points?[\s\w]*(?:from\s+(?:another|a|the|other)\s+player)/i.test(lower) ||
        /force\s+(?:the\s+player|someone)[\s\w]*(?:to\s+lose|lose)\s+(one|two|three|four|five|\d+)\s+points?/i.test(lower)) {
      const numMatch = lower.match(/(?:lose|deduct)\s+(one|two|three|four|five|\d+)\s+points?/i);
      const pts = numMatch ? this.parseNumber(numMatch[1]) : 2;
      return {
        type: "TARGET_LOSE_POINTS",
        points: pts,
        targetPrompt: `CHOOSE A PLAYER TO LOSE ${pts} POINT${pts > 1 ? "S" : ""}`,
        text
      };
    }

    // 4. TARGETED GIFTS / ADDITIONS (Choose another player to gain X points / Give X points to another player)
    if (/(?:choose|pick|select|give|hand|gift)(?:[\s\w]+)?(?:the\s+player|another\s+player|a\s+player|other\s+player)(?:[\s\w]+)?(?:to\s+gain|to\s+receive|gain|receive|get|earn)\s+(one|two|three|four|five|\d+)\s+points?/i.test(lower) ||
        /(?:give|hand)\s+(?:another\s+player|a\s+player|the\s+player)\s+(one|two|three|four|five|\d+)\s+points?/i.test(lower) ||
        /(?:give|hand)\s+(one|two|three|four|five|\d+)\s+points?[\s\w]*(?:to\s+(?:another|a|the|other)\s+player|to\s+a\s+player)/i.test(lower) ||
        /choose\s+a\s+player\s+to\s+instantly\s+gain\s+(one|two|three|four|five|\d+)\s+points?/i.test(lower)) {
      const numMatch = lower.match(/(?:gain|receive|get|earn|give|hand)\s+(one|two|three|four|five|\d+)\s+points?/i) || lower.match(/(one|two|three|four|five|\d+)\s+points?/i);
      const pts = numMatch ? this.parseNumber(numMatch[1]) : 2;
      return {
        type: "TARGET_GAIN_POINTS",
        points: pts,
        targetPrompt: `CHOOSE A PLAYER TO RECEIVE ${pts} POINT${pts > 1 ? "S" : ""}`,
        text
      };
    }

    // 5. POINT STEALING
    // "Steal one point from the player currently in the lead" / "Steal two points from the player who currently has the most points" / "Steal 2 points from any player"
    if (/steal\s+(one|two|three|four|five|\d+)\s+points?/i.test(lower)) {
      const numMatch = lower.match(/steal\s+(one|two|three|four|five|\d+)\s+points?/i);
      const pts = numMatch ? this.parseNumber(numMatch[1]) : 1;
      const isLead = /lead|most points/i.test(lower);
      return {
        type: "TARGET_STEAL_POINTS",
        points: pts,
        isLeadTarget: isLead,
        targetPrompt: isLead ? `STEAL ${pts} POINT${pts > 1 ? "S" : ""} FROM THE LEADER` : `CHOOSE A PLAYER TO STEAL ${pts} POINT${pts > 1 ? "S" : ""} FROM`,
        text
      };
    }

    // 6. TOKEN STEALING / GIVING
    if (/steal\s+(?:one|two|\d+|a)?\s*(?:fate\s+)?token/i.test(lower)) {
      return {
        type: "TARGET_STEAL_TOKEN",
        tokens: 1,
        targetPrompt: "CHOOSE A PLAYER TO STEAL 1 FATE TOKEN FROM",
        text
      };
    }
    if (/(?:choose|give|grant)\s+(?:a|another)\s+player[\s\w]*(?:gain|receive|get)\s*(?:one|two|\d+|a)?\s*(?:fate\s+)?token/i.test(lower)) {
      return {
        type: "TARGET_GIVE_TOKEN",
        tokens: 1,
        targetPrompt: "CHOOSE A PLAYER TO RECEIVE 1 FATE TOKEN",
        text
      };
    }

    // 7. SCORE SWAP
    if (/swap\s+(?:your\s+)?(?:current\s+)?score|trade\s+your\s+score|exchange\s+your\s+entire/i.test(lower)) {
      const isLowest = /lowest|fewest/i.test(lower);
      return {
        type: "TARGET_SWAP_SCORE",
        isLowestTarget: isLowest,
        targetPrompt: isLowest ? "SWAP SCORE WITH LOWEST SCORER" : "CHOOSE A PLAYER TO SWAP SCORES WITH",
        text
      };
    }

    // 8. ALL OTHER PLAYERS LOSE POINTS / EVERYONE EXCEPT YOU
    if (/(?:all\s+other\s+players|everyone\s+except\s+you|everyone\s+loses[\s\w]+except\s+you)\s+loses?\s+(one|two|three|four|five|\d+)\s+points?/i.test(lower) ||
        /every\s+player\s+loses\s+(one|two|three|four|five|\d+)\s+points?[\s\w]+you\s+gain\s+(one|two|three|four|five|\d+)/i.test(lower)) {
      const lossMatch = lower.match(/loses?\s+(one|two|three|four|five|\d+)\s+points?/i);
      const gainMatch = lower.match(/you\s+gain\s+(one|two|three|four|five|\d+)\s+points?/i);
      const lossPts = lossMatch ? this.parseNumber(lossMatch[1]) : 1;
      const gainPts = gainMatch ? this.parseNumber(gainMatch[1]) : 0;
      return {
        type: "ALL_OTHERS_LOSE_POINTS",
        lossPoints: lossPts,
        selfGainPoints: gainPts,
        text
      };
    }

    // 9. ALL PLAYERS LOSE / GAIN POINTS (GROUP EVENT)
    if (/(?:everyone|all\s+players)\s+gains?\s+(one|two|three|four|five|\d+)\s+points?/i.test(lower)) {
      const pts = this.parseNumber(lower.match(/gains?\s+(one|two|three|four|five|\d+)/i)[1]);
      return {
        type: "ALL_PLAYERS_GAIN_POINTS",
        points: pts,
        text
      };
    }

    // 10. SHIELD / PROTECTION
    if (/shielded|protected|immunity|avoid\s+the\s+penalty/i.test(lower)) {
      return {
        type: "SELF_SHIELD",
        active: true,
        text
      };
    }

    // 11. TOKEN GAINS
    if (/gain\s+(one|two|three|four|five|\d+)\s+(?:fate\s+)?tokens?/i.test(lower)) {
      const match = lower.match(/gain\s+(one|two|three|four|five|\d+)\s+(?:fate\s+)?tokens?/i);
      const tokens = this.parseNumber(match[1]);
      return {
        type: "SELF_GAIN_TOKENS",
        tokens,
        text
      };
    }

    // 12. PERSONAL POINT GAINS ("Gain 2 points." / "Gain 3 points.")
    if (/(?:gain|receive|earn|get|draw)\s+(one|two|three|four|five|\d+)\s+points?/i.test(lower)) {
      const match = lower.match(/(?:gain|receive|earn|get|draw)\s+(one|two|three|four|five|\d+)\s+points?/i);
      const pts = this.parseNumber(match[1]);
      const tokenMatch = lower.match(/(?:and|gain)\s+(one|two|\d+)\s+(?:bonus\s+)?(?:fate\s+)?tokens?/i);
      const bonusTokens = tokenMatch ? this.parseNumber(tokenMatch[1]) : 0;
      return {
        type: "SELF_GAIN_POINTS",
        points: pts,
        tokens: bonusTokens,
        text
      };
    }

    // 13. SKIP TURN CATEGORY
    if (categoryKey === "skip" || /^skip\s+(?:this\s+turn|your\s+turn|the\s+challenge)/i.test(lower)) {
      const lossMatch = lower.match(/(?:lose|deduct)\s+(one|two|three|four|five|\d+)\s+points?/i);
      const gainMatch = lower.match(/(?:gain|receive|get)\s+(one|two|three|four|five|\d+)\s+points?/i);
      if (lossMatch) {
        return {
          type: "SKIP_TURN",
          penalty: this.parseNumber(lossMatch[1]),
          text
        };
      }
      if (gainMatch) {
        return {
          type: "SELF_GAIN_POINTS",
          points: this.parseNumber(gainMatch[1]),
          text
        };
      }
      return {
        type: "SKIP_TURN",
        penalty: 0,
        text
      };
    }

    // 14. PERSONAL POINT LOSSES ("Lose 2 points.")
    if (/(?:lose|deduct|forfeit)\s+(one|two|three|four|five|\d+)\s+points?/i.test(lower)) {
      const match = lower.match(/(?:lose|deduct|forfeit)\s+(one|two|three|four|five|\d+)\s+points?/i);
      const pts = this.parseNumber(match[1]);
      return {
        type: "SELF_LOSE_POINTS",
        points: pts,
        text
      };
    }

    // 15. DEFAULT CATEGORY CHALLENGES
    if (categoryKey === "truth") {
      return {
        type: "CHALLENGE_WITH_STAKES",
        reward: 1,
        penalty: 0,
        text
      };
    }

    if (categoryKey === "dare") {
      return {
        type: "CHALLENGE_WITH_STAKES",
        reward: 1,
        penalty: 0,
        requiresDareMaster: true,
        text
      };
    }

    if (categoryKey === "double-dare") {
      return {
        type: "CHALLENGE_WITH_STAKES",
        reward: 2,
        penalty: 0,
        requiresDareMaster: true,
        text
      };
    }

    if (categoryKey === "duo") {
      return {
        type: "CHALLENGE_WITH_STAKES",
        reward: 1,
        penalty: 0,
        requiresDuoPartner: true,
        text
      };
    }

    if (categoryKey === "risk") {
      return {
        type: "CHALLENGE_WITH_STAKES",
        reward: 3,
        penalty: 2,
        text
      };
    }

    // Non-scoring statement fallback for Fate / Lucky / Chaos / Wild
    // The JSON statement is the rule: do NOT guess, do NOT add or deduct points unless explicitly stated.
    return {
      type: "NON_SCORING_EVENT",
      points: 0,
      reward: 0,
      penalty: 0,
      text
    };
  }

  prepareCategoryData(categoryObj) {
    const p = Players.currentPlayer;
    const catKey = categoryObj.id; // 'truth', 'dare', 'double-dare', etc.
    
    // Draw next random statement from the category's shuffled deck
    this.currentChallenge = this.drawNextEntry(catKey);
    this.currentInterpretation = this.interpretStatement(this.currentChallenge, catKey);

    // Setup Dare Master or Duo Partner if required
    if (catKey === "dare" || catKey === "double-dare" || this.currentInterpretation.requiresDareMaster) {
      Players.selectDareMaster(p.id);
    }
    if (catKey === "duo" || this.currentInterpretation.requiresDuoPartner) {
      Players.selectDuoPartner(p.id);
    }

    // Determine stakes
    if (this.currentInterpretation.type === "CHALLENGE_WITH_STAKES") {
      this.currentStakes = {
        reward: this.currentInterpretation.reward,
        penalty: this.currentInterpretation.penalty
      };
    } else if (this.currentInterpretation.type === "SKIP_TURN") {
      this.currentStakes = {
        reward: 0,
        penalty: this.currentInterpretation.penalty
      };
    } else if (this.currentInterpretation.type === "SELF_GAIN_POINTS") {
      this.currentStakes = {
        reward: this.currentInterpretation.points,
        penalty: 0
      };
    } else if (this.currentInterpretation.type === "SELF_LOSE_POINTS") {
      this.currentStakes = {
        reward: 0,
        penalty: this.currentInterpretation.points
      };
    } else {
      this.currentStakes = { reward: 0, penalty: 0 };
    }

    return {
      category: categoryObj,
      player: p,
      dareMaster: Players.currentDareMaster,
      partner: Players.currentPartner,
      challengeText: this.currentChallenge,
      interpretation: this.currentInterpretation,
      stakes: this.currentStakes
    };
  }

  // --- NICE Action Resolution ---
  resolveNice() {
    const p = Players.currentPlayer;
    if (!p || this.isResolvingTurn) return null;
    this.isResolvingTurn = true;

    const pointsGained = this.currentStakes.reward;
    Players.addScore(p.id, pointsGained);

    // If duo challenge, partner receives credit as well
    if (this.currentCategory && this.currentCategory.id === "duo" && Players.currentPartner) {
      Players.addScore(Players.currentPartner.id, 1);
    }

    Sound.playNice();

    const winner = Players.getWinner();
    return {
      success: true,
      points: pointsGained,
      player: p,
      winner
    };
  }

  // --- FAR Action Resolution ---
  resolveFar() {
    const p = Players.currentPlayer;
    if (!p || this.isResolvingTurn) return null;
    this.isResolvingTurn = true;

    const penalty = this.currentStakes.penalty;
    const result = penalty > 0 ? Players.deductScore(p.id, penalty) : { score: p.score, shielded: false };

    Sound.playFar();

    const winner = Players.getWinner();
    return {
      success: false,
      points: penalty > 0 ? -penalty : 0,
      shielded: result.shielded,
      player: p,
      winner
    };
  }

  // --- Target Player Action Resolution (Target lose/gain/steal/swap) ---
  resolveTargetEffect(targetPlayerId) {
    const p = Players.currentPlayer;
    if (!p || this.isResolvingTurn || !this.currentInterpretation) return null;
    this.isResolvingTurn = true;

    const interp = this.currentInterpretation;
    const target = Players.getPlayerById(targetPlayerId);
    let resultMessage = "";
    let isSuccess = true;
    let pointsDisplay = "";

    if (interp.type === "TARGET_LOSE_POINTS") {
      const deduction = Players.deductScore(targetPlayerId, interp.points);
      if (deduction.shielded) {
        resultMessage = `${target ? target.name : "Player"} used Shield! 0 points lost!`;
        pointsDisplay = "0 Points";
      } else {
        resultMessage = `${target ? target.name : "Player"} lost ${interp.points} point${interp.points > 1 ? "s" : ""}!`;
        pointsDisplay = `-${interp.points} Points`;
      }
      Sound.playFar();
    } else if (interp.type === "TARGET_GAIN_POINTS") {
      Players.addScore(targetPlayerId, interp.points);
      resultMessage = `${target ? target.name : "Player"} gained ${interp.points} point${interp.points > 1 ? "s" : ""}!`;
      pointsDisplay = `+${interp.points} Points`;
      Sound.playNice();
    } else if (interp.type === "TARGET_STEAL_POINTS") {
      const stolen = Players.stealPoints(p.id, targetPlayerId, interp.points);
      if (stolen.shielded) {
        resultMessage = `${target ? target.name : "Player"} blocked the steal with a Shield!`;
        pointsDisplay = "0 Points Stolen";
      } else {
        resultMessage = `${p.name} stole ${interp.points} point${interp.points > 1 ? "s" : ""} from ${target ? target.name : "Player"}!`;
        pointsDisplay = `+${interp.points} Stolen`;
      }
      Sound.playNice();
    } else if (interp.type === "TARGET_STEAL_TOKEN") {
      if (target && target.tokens > 0) {
        target.tokens--;
        p.tokens++;
        Players.save();
        resultMessage = `${p.name} stole 1 Fate Token from ${target.name}!`;
        pointsDisplay = "🔮 +1 Token";
      } else {
        resultMessage = `${target ? target.name : "Player"} had no tokens to steal!`;
        pointsDisplay = "0 Tokens";
      }
      Sound.playNice();
    } else if (interp.type === "TARGET_GIVE_TOKEN") {
      if (target) {
        target.tokens++;
        Players.save();
        resultMessage = `${target.name} received 1 Fate Token!`;
        pointsDisplay = "🔮 +1 Token";
      }
      Sound.playNice();
    } else if (interp.type === "TARGET_SWAP_SCORE") {
      const swapped = Players.swapScores(p.id, targetPlayerId);
      resultMessage = `Scores Swapped between ${p.name} (${p.score} pts) & ${target ? target.name : "Target"} (${target ? target.score : 0} pts)!`;
      pointsDisplay = "🔄 Scores Swapped";
      Sound.playSynthesizedSound("nice");
    }

    const winner = Players.getWinner();
    return {
      success: isSuccess,
      message: resultMessage,
      pointsDisplay,
      player: p,
      winner
    };
  }

  // --- Direct Event Resolution (Self Gain/Loss, Tokens, Shield, All Others, Random Player) ---
  resolveDirectEffect() {
    const p = Players.currentPlayer;
    if (!p || this.isResolvingTurn || !this.currentInterpretation) return null;
    this.isResolvingTurn = true;

    const interp = this.currentInterpretation;
    let resultMessage = "FATE HAS SPOKEN!";
    let isSuccess = true;
    let pointsDisplay = "";

    if (interp.type === "SELF_GAIN_POINTS") {
      Players.addScore(p.id, interp.points);
      if (interp.tokens > 0) {
        Players.addToken(p.id, interp.tokens);
      }
      resultMessage = `${p.name} gained ${interp.points} point${interp.points > 1 ? "s" : ""}!`;
      pointsDisplay = `+${interp.points} Points`;
      Sound.playNice();
    } else if (interp.type === "SELF_LOSE_POINTS") {
      const deduction = Players.deductScore(p.id, interp.points);
      if (deduction.shielded) {
        resultMessage = `${p.name}'s Shield blocked the point loss!`;
        pointsDisplay = "Shielded!";
      } else {
        resultMessage = `${p.name} lost ${interp.points} point${interp.points > 1 ? "s" : ""}!`;
        pointsDisplay = `-${interp.points} Points`;
      }
      Sound.playFar();
      isSuccess = false;
    } else if (interp.type === "RANDOM_PLAYER_GAINS_POINTS") {
      const randomTarget = Players.getRandomOtherPlayer(p.id);
      Players.addScore(randomTarget.id, interp.points);
      resultMessage = `Random Player ${randomTarget.name} gained ${interp.points} point${interp.points > 1 ? "s" : ""}!`;
      pointsDisplay = `+${interp.points} to ${randomTarget.name}`;
      Sound.playNice();
    } else if (interp.type === "RANDOM_PLAYER_LOSES_POINTS") {
      const randomTarget = Players.getRandomOtherPlayer(p.id);
      const deduction = Players.deductScore(randomTarget.id, interp.points);
      if (deduction.shielded) {
        resultMessage = `${randomTarget.name}'s Shield blocked the random penalty!`;
        pointsDisplay = "Shielded!";
      } else {
        resultMessage = `Random Player ${randomTarget.name} lost ${interp.points} point${interp.points > 1 ? "s" : ""}!`;
        pointsDisplay = `-${interp.points} to ${randomTarget.name}`;
      }
      Sound.playFar();
      isSuccess = false;
    } else if (interp.type === "SELF_GAIN_TOKENS") {
      Players.addToken(p.id, interp.tokens);
      resultMessage = `${p.name} gained ${interp.tokens} Fate Token${interp.tokens > 1 ? "s" : ""}!`;
      pointsDisplay = `🔮 +${interp.tokens} Token${interp.tokens > 1 ? "s" : ""}`;
      Sound.playSynthesizedSound("lucky");
    } else if (interp.type === "SELF_SHIELD") {
      Players.setShield(p.id, true);
      resultMessage = `🛡️ ${p.name} is now Shielded from the next penalty!`;
      pointsDisplay = "Shield Activated";
      Sound.playSynthesizedSound("lucky");
    } else if (interp.type === "ALL_OTHERS_LOSE_POINTS") {
      Players.deductAllOthers(p.id, interp.lossPoints);
      if (interp.selfGainPoints > 0) {
        Players.addScore(p.id, interp.selfGainPoints);
      }
      resultMessage = `All other players lost ${interp.lossPoints} point${interp.lossPoints > 1 ? "s" : ""}!`;
      pointsDisplay = interp.selfGainPoints > 0 ? `+${interp.selfGainPoints} for You / -${interp.lossPoints} for Others` : `-${interp.lossPoints} to Others`;
      Sound.playFar();
    } else if (interp.type === "ALL_PLAYERS_GAIN_POINTS") {
      Players.addScoreToAll(interp.points);
      resultMessage = `Everyone gained ${interp.points} point${interp.points > 1 ? "s" : ""}!`;
      pointsDisplay = `+${interp.points} to All`;
      Sound.playNice();
    } else if (interp.type === "SKIP_TURN") {
      if (interp.penalty > 0) {
        const deduction = Players.deductScore(p.id, interp.penalty);
        resultMessage = deduction.shielded ? `${p.name} skipped turn with Shield protection!` : `${p.name} skipped turn and lost ${interp.penalty} point!`;
        pointsDisplay = deduction.shielded ? "Shielded" : `-${interp.penalty} Point`;
      } else {
        resultMessage = `${p.name} escaped the challenge with no penalty!`;
        pointsDisplay = "0 Points Lost";
      }
      Sound.playFar();
      isSuccess = false;
    } else {
      // Non-scoring statement / event: The statement has no point instructions, do not modify scores!
      resultMessage = `${p.name} completed the Fate event!`;
      pointsDisplay = "0 Points";
      Sound.playSynthesizedSound("nice");
    }

    const winner = Players.getWinner();
    return {
      success: isSuccess,
      message: resultMessage,
      pointsDisplay,
      player: p,
      winner
    };
  }

  advanceToNextTurn() {
    this.isResolvingTurn = false;
    this.currentCategory = null;
    this.currentChallenge = "";
    this.currentInterpretation = null;
    const nextPlayer = Players.selectNextPlayer();
    return {
      player: nextPlayer,
      round: Players.currentRound
    };
  }
}

// Global Game Engine Instance
const Game = new GameEngine();
