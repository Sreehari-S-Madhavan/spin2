/**
 * SPIN THE FATE — Centralized Audio & Media System
 * Controls all media configurations, audio playback, procedural Web Audio fallback, and global mute state.
 */

const MEDIA = {
  truth: {
    image: "./images/truth.png",
    audio: "./images/truth.mp3"
  },
  dare: {
    image: "./images/dare.png",
    audio: "./images/dare.mp3"
  },
  doubleDare: {
    image: "./images/double-dare.png",
    audio: "./images/double-dare.mp3"
  },
  fate: {
    image: "./images/fate.png",
    audio: "./images/fate.mp3"
  },
  duo: {
    image: "./images/duo.png",
    audio: "./images/duo.mp3"
  },
  chaos: {
    image: "./images/chaos.png",
    audio: "./images/chaos.mp3"
  },
  skip: {
    image: "./images/skip.png",
    audio: "./images/skip.mp3"
  },
  lucky: {
    image: "./images/lucky.png",
    audio: "./images/lucky.mp3"
  },
  risk: {
    image: "./images/risk.png",
    audio: "./images/risk.mp3"
  },
  wild: {
    image: "./images/wild.png",
    audio: "./images/wild.mp3"
  },
  spinning: "./images/spinning.mp3",
  nice: "./images/nice.mp3",
  far: "./images/far.mp3",
  winners: [
    { video: "./images/winner1.mp4", audio: "./images/winner1.mp3" },
    { video: "./images/winner2.mp4", audio: "./images/winner2.mp3" },
    { video: "./images/winner3.mp4", audio: "./images/winner3.mp3" }
  ]
};

class SoundManager {
  constructor() {
    // Load persisted mute preference or default to false (Audio On)
    const storedMute = localStorage.getItem("spin_the_fate_muted");
    this.isMuted = storedMute !== null ? JSON.parse(storedMute) : false;
    
    // Volume level (0.0 to 1.0)
    const storedVolume = localStorage.getItem("spin_the_fate_volume");
    this.volume = storedVolume !== null ? parseFloat(storedVolume) : 0.8;

    this.currentAudio = null;
    this.spinningAudio = null;
    this.audioContext = null;
    
    this.initAudioContext();
  }

  initAudioContext() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.audioContext = new AudioCtx();
      }
    } catch (e) {
      console.warn("Web Audio Context not supported:", e);
    }
  }

  ensureAudioContext() {
    if (this.audioContext && this.audioContext.state === "suspended") {
      this.audioContext.resume().catch(() => {});
    }
  }

  setMuted(mute) {
    this.isMuted = !!mute;
    localStorage.setItem("spin_the_fate_muted", JSON.stringify(this.isMuted));
    
    if (this.isMuted) {
      this.stopAll();
    }
    
    this.updateMuteUI();
  }

  toggleMute() {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    localStorage.setItem("spin_the_fate_volume", this.volume.toString());
    if (this.currentAudio) {
      this.currentAudio.volume = this.volume;
    }
    if (this.spinningAudio) {
      this.spinningAudio.volume = this.volume;
    }
  }

  updateMuteUI() {
    const buttons = document.querySelectorAll(".global-mute-btn");
    buttons.forEach((btn) => {
      if (this.isMuted) {
        btn.classList.add("muted");
        btn.innerHTML = `<span class="icon">🔇</span> <span class="label">AUDIO MUTED</span>`;
        btn.setAttribute("aria-label", "Audio Muted. Click to unmute.");
        btn.title = "Audio Muted — Click to unmute";
      } else {
        btn.classList.remove("muted");
        btn.innerHTML = `<span class="icon">🔊</span> <span class="label">AUDIO ON</span>`;
        btn.setAttribute("aria-label", "Audio On. Click to mute.");
        btn.title = "Audio On — Click to mute";
      }
    });

    const volSliders = document.querySelectorAll(".volume-slider");
    volSliders.forEach(slider => {
      slider.value = Math.round(this.volume * 100);
    });

    const soundToggles = document.querySelectorAll(".settings-sound-toggle");
    soundToggles.forEach(toggle => {
      toggle.checked = !this.isMuted;
    });
  }

  stopAll() {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch (e) {}
      this.currentAudio = null;
    }
    if (this.spinningAudio) {
      try {
        this.spinningAudio.pause();
        this.spinningAudio.currentTime = 0;
      } catch (e) {}
      this.spinningAudio = null;
    }
  }

  stopWinnerMedia() {
    this.stopAll();
    const video = document.getElementById("winner-video-player");
    if (video) {
      try {
        video.pause();
        video.currentTime = 0;
        video.src = "";
      } catch (e) {}
    }
    const container = document.getElementById("winner-video-container");
    if (container) {
      container.style.display = "none";
    }
  }

  // Play audio file with procedural Web Audio fallback if MP3 is missing/fails
  playAudioFile(src, fallbackType = "generic") {
    if (this.isMuted) return Promise.resolve();
    this.ensureAudioContext();

    this.stopAll();

    return new Promise((resolve) => {
      const audio = new Audio(src);
      audio.volume = this.volume;
      this.currentAudio = audio;

      let resolved = false;
      const onDone = () => {
        if (!resolved) {
          resolved = true;
          if (this.currentAudio === audio) {
            this.currentAudio = null;
          }
          resolve();
        }
      };

      audio.onended = onDone;

      audio.onerror = () => {
        // Fallback to rich synthesized sound effect so game never crashes and sounds fantastic!
        this.playSynthesizedSound(fallbackType);
        setTimeout(onDone, 1200);
      };

      audio.play().catch(() => {
        this.playSynthesizedSound(fallbackType);
        setTimeout(onDone, 1200);
      });
    });
  }

  // Wheel spinning loop sound
  playSpinning() {
    if (this.isMuted) return;
    this.ensureAudioContext();

    this.stopSpinning();

    try {
      const audio = new Audio(MEDIA.spinning);
      audio.volume = this.volume * 0.75;
      audio.loop = true;
      this.spinningAudio = audio;
      
      audio.play().catch(() => {
        // Synthesized spinning tick fallback handled in wheel.js on slice transitions
      });
    } catch (e) {}
  }

  stopSpinning() {
    if (this.spinningAudio) {
      try {
        this.spinningAudio.pause();
        this.spinningAudio.currentTime = 0;
      } catch (e) {}
      this.spinningAudio = null;
    }
  }

  playTickSound() {
    if (this.isMuted || !this.audioContext) return;
    try {
      const ctx = this.audioContext;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = "triangle";
      osc.frequency.setValueAtTime(400 + Math.random() * 80, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.04);
      
      gain.gain.setValueAtTime(this.volume * 0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start();
      osc.stop(ctx.currentTime + 0.04);
    } catch (e) {}
  }

  playNice() {
    return this.playAudioFile(MEDIA.nice, "nice");
  }

  playFar() {
    return this.playAudioFile(MEDIA.far, "far");
  }

  playCategoryAudio(categoryKey) {
    const map = {
      truth: MEDIA.truth.audio,
      dare: MEDIA.dare.audio,
      doubleDare: MEDIA.doubleDare.audio,
      "double-dare": MEDIA.doubleDare.audio,
      fate: MEDIA.fate.audio,
      duo: MEDIA.duo.audio,
      chaos: MEDIA.chaos.audio,
      skip: MEDIA.skip.audio,
      lucky: MEDIA.lucky.audio,
      risk: MEDIA.risk.audio,
      wild: MEDIA.wild.audio
    };
    const src = map[categoryKey] || MEDIA.fate.audio;
    return this.playAudioFile(src, categoryKey);
  }

  playWinnerAudio(index = 0) {
    const winnerObj = MEDIA.winners[index] || MEDIA.winners[0];
    return this.playAudioFile(winnerObj.audio, "winner");
  }

  // Web Audio Synthesizer for high-energy carnival sound effects
  playSynthesizedSound(type) {
    if (this.isMuted || !this.audioContext) return;
    try {
      const ctx = this.audioContext;
      const now = ctx.currentTime;

      if (type === "nice" || type === "lucky") {
        // Triumphant Carnival Fanfare (Arpeggio: C5 -> E5 -> G5 -> C6)
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, now + i * 0.08);
          gain.gain.setValueAtTime(0, now + i * 0.08);
          gain.gain.linearRampToValueAtTime(this.volume * 0.3, now + i * 0.08 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.08);
          osc.stop(now + i * 0.08 + 0.36);
        });
      } else if (type === "far" || type === "skip") {
        // Comic Boing / Slide Down
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(70, now + 0.45);
        gain.gain.setValueAtTime(this.volume * 0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.46);
      } else if (type === "chaos" || type === "risk") {
        // Dramatic Tension Siren / Horn
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.linearRampToValueAtTime(640, now + 0.2);
        osc.frequency.linearRampToValueAtTime(420, now + 0.4);
        gain.gain.setValueAtTime(this.volume * 0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.51);
      } else if (type === "winner") {
        // Grand Victory Fanfare
        const chords = [523.25, 659.25, 783.99, 1046.50, 1318.51];
        chords.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + idx * 0.09);
          gain.gain.setValueAtTime(0, now + idx * 0.09);
          gain.gain.linearRampToValueAtTime(this.volume * 0.35, now + idx * 0.09 + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.8);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.09);
          osc.stop(now + idx * 0.09 + 0.82);
        });
      } else {
        // Mysterious Bell / Chime (Fate / Truth / Dare)
        const freqs = [440, 554.37, 659.25];
        freqs.forEach((f, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(f, now + i * 0.06);
          gain.gain.setValueAtTime(this.volume * 0.25, now + i * 0.06);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.5);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.06);
          osc.stop(now + i * 0.06 + 0.52);
        });
      }
    } catch (e) {}
  }
}

// Global Sound Instance
const Sound = new SoundManager();
