/**
 * SPIN THE FATE — Player Management System
 * Handles players, scoreboards, fate tokens, fair turn randomization, Dare Master selection, and Duo pairings.
 */

const AVATAR_PALETTE = [
  { color: "#ef4444", icon: "🎪", name: "Ringmaster" },
  { color: "#3b82f6", icon: "🎩", name: "Magician" },
  { color: "#10b981", icon: "🤹", name: "Juggler" },
  { color: "#f59e0b", icon: "🦁", name: "Liontamer" },
  { color: "#8b5cf6", icon: "🔮", name: "Oracle" },
  { color: "#ec4899", icon: "🎭", name: "Acrobat" },
  { color: "#06b6d4", icon: "🎠", name: "Carousel" },
  { color: "#84cc16", icon: "🃏", name: "Jester" },
  { color: "#f97316", icon: "🔥", name: "Firebreather" },
  { color: "#6366f1", icon: "⭐", name: "Star" },
  { color: "#14b8a6", icon: "🦄", name: "Mystic" },
  { color: "#d946ef", icon: "🎈", name: "Showstopper" }
];

class PlayerManager {
  constructor() {
    this.players = [];
    this.currentPlayer = null;
    this.currentDareMaster = null;
    this.currentPartner = null;
    this.playedThisRound = new Set();
    this.currentRound = 1;
    this.load();
  }

  load() {
    try {
      const saved = localStorage.getItem("spin_the_fate_players");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= 2) {
          this.players = parsed.map((p, idx) => ({
            id: p.id || `p_${Date.now()}_${idx}`,
            name: p.name || `Player ${idx + 1}`,
            score: typeof p.score === "number" ? Math.max(0, p.score) : 0,
            tokens: typeof p.tokens === "number" ? Math.max(0, p.tokens) : 1,
            shield: !!p.shield,
            color: p.color || AVATAR_PALETTE[idx % AVATAR_PALETTE.length].color,
            icon: p.icon || AVATAR_PALETTE[idx % AVATAR_PALETTE.length].icon
          }));
          return;
        }
      }
    } catch (e) {
      console.warn("Could not load saved players:", e);
    }

    // Default 4 carnival players
    this.players = [
      { id: "p1", name: "Sree", score: 0, tokens: 1, shield: false, color: "#ef4444", icon: "🎪" },
      { id: "p2", name: "Arun", score: 0, tokens: 1, shield: false, color: "#3b82f6", icon: "🎩" },
      { id: "p3", name: "Riya", score: 0, tokens: 1, shield: false, color: "#10b981", icon: "🤹" },
      { id: "p4", name: "Maya", score: 0, tokens: 1, shield: false, color: "#f59e0b", icon: "🔮" }
    ];
    this.save();
  }

  save() {
    try {
      localStorage.setItem("spin_the_fate_players", JSON.stringify(this.players));
    } catch (e) {}
  }

  getPlayers() {
    return this.players;
  }

  getPlayerById(id) {
    return this.players.find(p => p.id === id) || null;
  }

  getOtherPlayers(excludePlayerId = null) {
    const currentId = excludePlayerId || (this.currentPlayer ? this.currentPlayer.id : null);
    return this.players.filter(p => p.id !== currentId);
  }

  getRandomOtherPlayer(excludePlayerId = null) {
    const others = this.getOtherPlayers(excludePlayerId);
    if (others.length === 0) return this.currentPlayer;
    return others[Math.floor(Math.random() * others.length)];
  }

  getPlayerInLead(excludePlayerId = null) {
    const candidates = this.getOtherPlayers(excludePlayerId);
    if (candidates.length === 0) return this.currentPlayer;
    return candidates.reduce((prev, current) => (current.score > prev.score ? current : prev), candidates[0]);
  }

  getPlayerWithLowestScore(excludePlayerId = null) {
    const candidates = this.getOtherPlayers(excludePlayerId);
    if (candidates.length === 0) return this.currentPlayer;
    return candidates.reduce((prev, current) => (current.score < prev.score ? current : prev), candidates[0]);
  }

  addPlayer(name = "") {
    if (this.players.length >= 12) {
      return null;
    }
    const idx = this.players.length;
    const palette = AVATAR_PALETTE[idx % AVATAR_PALETTE.length];
    const newPlayer = {
      id: `p_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      name: (name && name.trim()) || `Player ${idx + 1}`,
      score: 0,
      tokens: 1,
      shield: false,
      color: palette.color,
      icon: palette.icon
    };
    this.players.push(newPlayer);
    this.save();
    return newPlayer;
  }

  removePlayer(id) {
    if (this.players.length <= 2) {
      return false; // Minimum 2 players required
    }
    this.players = this.players.filter(p => p.id !== id);
    this.playedThisRound.delete(id);
    this.save();
    return true;
  }

  renamePlayer(id, newName) {
    const p = this.getPlayerById(id);
    if (p && newName && newName.trim()) {
      p.name = newName.trim();
      this.save();
      return true;
    }
    return false;
  }

  updatePlayerAvatar(id, color, icon) {
    const p = this.getPlayerById(id);
    if (p) {
      if (color) p.color = color;
      if (icon) p.icon = icon;
      this.save();
    }
  }

  resetGameScores() {
    this.players.forEach(p => {
      p.score = 0;
      p.tokens = 1;
      p.shield = false;
    });
    this.currentRound = 1;
    this.playedThisRound.clear();
    this.currentPlayer = null;
    this.currentDareMaster = null;
    this.currentPartner = null;
    this.save();
  }

  resetToDefault() {
    localStorage.removeItem("spin_the_fate_players");
    this.load();
    this.resetGameScores();
  }

  selectRandomFirstPlayer() {
    this.playedThisRound.clear();
    this.currentRound = 1;
    const randomIndex = Math.floor(Math.random() * this.players.length);
    this.currentPlayer = this.players[randomIndex];
    this.playedThisRound.add(this.currentPlayer.id);
    return this.currentPlayer;
  }

  selectNextPlayer() {
    // Fair turn distribution: check who hasn't played in the current round
    let available = this.players.filter(p => !this.playedThisRound.has(p.id));

    // If everyone has played, advance round and reset round tracker
    if (available.length === 0) {
      this.currentRound++;
      this.playedThisRound.clear();
      // Exclude the player who just finished so they don't get chosen twice in a row if > 1 player
      if (this.currentPlayer && this.players.length > 1) {
        available = this.players.filter(p => p.id !== this.currentPlayer.id);
      } else {
        available = this.players;
      }
    }

    const randomIndex = Math.floor(Math.random() * available.length);
    this.currentPlayer = available[randomIndex];
    this.playedThisRound.add(this.currentPlayer.id);
    return this.currentPlayer;
  }

  selectDareMaster(excludePlayerId = null) {
    const currentId = excludePlayerId || (this.currentPlayer ? this.currentPlayer.id : null);
    const candidates = this.players.filter(p => p.id !== currentId);
    if (candidates.length === 0) return this.currentPlayer;
    const rand = Math.floor(Math.random() * candidates.length);
    this.currentDareMaster = candidates[rand];
    return this.currentDareMaster;
  }

  selectDuoPartner(excludePlayerId = null) {
    const currentId = excludePlayerId || (this.currentPlayer ? this.currentPlayer.id : null);
    const candidates = this.players.filter(p => p.id !== currentId);
    if (candidates.length === 0) return this.currentPlayer;
    const rand = Math.floor(Math.random() * candidates.length);
    this.currentPartner = candidates[rand];
    return this.currentPartner;
  }

  addScore(playerId, points) {
    const p = this.getPlayerById(playerId);
    if (p) {
      p.score = Math.max(0, p.score + points);
      this.save();
      return p.score;
    }
    return 0;
  }

  deductScore(playerId, points) {
    const p = this.getPlayerById(playerId);
    if (p) {
      // Check if player has an active shield
      if (p.shield) {
        p.shield = false;
        this.save();
        return { score: p.score, shielded: true };
      }
      p.score = Math.max(0, p.score - points);
      this.save();
      return { score: p.score, shielded: false };
    }
    return { score: 0, shielded: false };
  }

  addToken(playerId, amount = 1) {
    const p = this.getPlayerById(playerId);
    if (p) {
      p.tokens = Math.max(0, p.tokens + amount);
      this.save();
      return p.tokens;
    }
    return 0;
  }

  useToken(playerId) {
    const p = this.getPlayerById(playerId);
    if (p && p.tokens > 0) {
      p.tokens--;
      this.save();
      return true;
    }
    return false;
  }

  setShield(playerId, active = true) {
    const p = this.getPlayerById(playerId);
    if (p) {
      p.shield = !!active;
      this.save();
    }
  }

  swapScores(p1Id, p2Id) {
    const p1 = this.getPlayerById(p1Id);
    const p2 = this.getPlayerById(p2Id);
    if (p1 && p2) {
      const temp = p1.score;
      p1.score = p2.score;
      p2.score = temp;
      this.save();
      return { p1, p2 };
    }
    return null;
  }

  stealPoints(stealerId, victimId, amount = 1) {
    const stealer = this.getPlayerById(stealerId);
    const victim = this.getPlayerById(victimId);
    if (stealer && victim) {
      if (victim.shield) {
        victim.shield = false;
        this.save();
        return { stolen: 0, shielded: true };
      }
      const actualDeducted = Math.min(victim.score, amount);
      victim.score = Math.max(0, victim.score - amount);
      stealer.score += amount;
      this.save();
      return { stolen: amount, shielded: false };
    }
    return { stolen: 0, shielded: false };
  }

  transferPoints(fromId, toId, amount = 1) {
    const fromP = this.getPlayerById(fromId);
    const toP = this.getPlayerById(toId);
    if (fromP && toP) {
      fromP.score = Math.max(0, fromP.score - amount);
      toP.score += amount;
      this.save();
      return true;
    }
    return false;
  }

  deductAllOthers(excludeId, amount = 1) {
    const results = [];
    this.players.forEach(p => {
      if (p.id !== excludeId) {
        if (p.shield) {
          p.shield = false;
          results.push({ player: p, shielded: true });
        } else {
          p.score = Math.max(0, p.score - amount);
          results.push({ player: p, shielded: false });
        }
      }
    });
    this.save();
    return results;
  }

  addAllOthers(excludeId, amount = 1) {
    this.players.forEach(p => {
      if (p.id !== excludeId) {
        p.score += amount;
      }
    });
    this.save();
  }

  addScoreToAll(amount = 1) {
    this.players.forEach(p => {
      p.score += amount;
    });
    this.save();
  }

  deductScoreFromAll(amount = 1) {
    this.players.forEach(p => {
      if (p.shield) {
        p.shield = false;
      } else {
        p.score = Math.max(0, p.score - amount);
      }
    });
    this.save();
  }

  getWinner() {
    // Win condition: First to reach 10 or more points
    return this.players.find(p => p.score >= 10) || null;
  }
}

// Global Player Instance
const Players = new PlayerManager();
