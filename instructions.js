/**
 * SPIN THE FATE — How to Play and Scoring & Rules Modules
 * Generates clear, card-based instructions and scoring tables for instant clarity.
 */

const HOW_TO_PLAY_CARDS = [
  {
    icon: "🎡",
    title: "1. Setup & Fate's Choice",
    desc: "Add 2 to 12 players. Press <strong>START FATE</strong> to let Destiny randomly crown the first player to take the stage!"
  },
  {
    icon: "🎯",
    title: "2. Spin the Wheel",
    desc: "The active player presses <strong>SPIN</strong>. The Fate Wheel spins and lands on one of 10 exciting carnival categories."
  },
  {
    icon: "🎬",
    title: "3. Category Media Flash",
    desc: "Watch the category splash with exciting visual flair and audio before your task or challenge is revealed automatically."
  },
  {
    icon: "🔥",
    title: "4. Dare Master & Duo Partners",
    desc: "On <strong>DARE</strong> and <strong>DOUBLE DARE</strong>, a second player is chosen as <strong>Dare Master</strong> to judge your act. On <strong>DUO</strong>, both players perform together!"
  },
  {
    icon: "👍",
    title: "5. NICE vs FAR",
    desc: "If completed successfully, click <span class='badge-nice'>NICE</span> to claim points. If refused or failed, click <span class='badge-far'>FAR</span>."
  },
  {
    icon: "🔮",
    title: "6. Fate Tokens & Shields",
    desc: "Spend Fate Tokens during your turn to <strong>Reroll the Wheel</strong> or shield yourself from point penalties!"
  },
  {
    icon: "🏆",
    title: "7. Victory at 10 Points",
    desc: "The first player to reach <strong>10 Points</strong> immediately triggers the grand Carnival Finale with celebration and winner fanfare!"
  }
];

const SCORING_RULES_TABLE = [
  { category: "TRUTH", icon: "❓", nice: "+1 Point", far: "0 Points", notes: "Answer honestly without dodging." },
  { category: "DARE", icon: "🔥", nice: "+1 Point", far: "0 Points", notes: "Dare Master judges performance." },
  { category: "DOUBLE DARE", icon: "⚡", nice: "+2 Points", far: "0 Points", notes: "High intensity challenge." },
  { category: "DUO", icon: "👥", nice: "+1 Point (Both)", far: "0 Points", notes: "Partner and active player team up." },
  { category: "SKIP TURN", icon: "⛔", nice: "N/A", far: "-1 Point", notes: "Avoid the task but forfeit 1 point." },
  { category: "LUCKY", icon: "🍀", nice: "+2 to +3 Points / Token", far: "N/A", notes: "Instant boon from destiny." },
  { category: "RISK", icon: "🎲", nice: "+3 Points", far: "-2 Points", notes: "High stakes gamble for brave players." },
  { category: "FATE", icon: "🔮", nice: "Event Defined", far: "Event Defined", notes: "Points, tokens, swaps, or shields." },
  { category: "CHAOS", icon: "💥", nice: "+1 Point", far: "-1 Point", notes: "Group mini-game or voting event." },
  { category: "WILD", icon: "🌟", nice: "Custom Multiplier", far: "0 Points", notes: "Choose any category or double stakes." }
];

function renderHowToPlay() {
  const container = document.getElementById("how-to-play-content");
  if (!container) return;

  container.innerHTML = `
    <div class="cards-grid">
      ${HOW_TO_PLAY_CARDS.map(card => `
        <div class="info-card">
          <div class="card-icon">${card.icon}</div>
          <div class="card-body">
            <h3>${card.title}</h3>
            <p>${card.desc}</p>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

function renderScoringRules() {
  const container = document.getElementById("scoring-rules-content");
  if (!container) return;

  container.innerHTML = `
    <div class="rules-header-banner">
      <span class="star-icon">⭐</span>
      <strong>FIRST PLAYER TO REACH 10 POINTS WINS THE GAME!</strong>
      <span class="star-icon">⭐</span>
    </div>
    <div class="table-responsive">
      <table class="scoring-table">
        <thead>
          <tr>
            <th>Category</th>
            <th>NICE (Success)</th>
            <th>FAR (Fail / Skip)</th>
            <th>Rule Description</th>
          </tr>
        </thead>
        <tbody>
          ${SCORING_RULES_TABLE.map(row => `
            <tr>
              <td><span class="table-cat-badge">${row.icon} ${row.category}</span></td>
              <td class="col-nice">${row.nice}</td>
              <td class="col-far">${row.far}</td>
              <td>${row.notes}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
    <div class="token-rules-box">
      <h4>🔮 FATE TOKEN MECHANICS</h4>
      <ul>
        <li>Every player starts with <strong>1 Fate Token</strong>.</li>
        <li><strong>Wheel Reroll:</strong> Spend 1 token to spin the Fate Wheel again before starting a task.</li>
        <li><strong>Safety Shield:</strong> Tokens or lucky blessings protect against point deductions.</li>
      </ul>
    </div>
  `;
}
