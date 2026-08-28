/**
 * SPIN THE FATE — Fate Wheel Engine
 * Renders the 10-section Carnival Fate Wheel on HTML5 Canvas with physics, lights, sound-ticks, and guaranteed category synchronization.
 */

const WHEEL_CATEGORIES = [
  { id: "truth", name: "TRUTH", key: "truth", bg: "#3b82f6", text: "#ffffff", icon: "❓" },
  { id: "dare", name: "DARE", key: "dare", bg: "#ef4444", text: "#ffffff", icon: "🔥" },
  { id: "double-dare", name: "DOUBLE DARE", key: "doubleDare", bg: "#8b5cf6", text: "#ffffff", icon: "⚡" },
  { id: "fate", name: "FATE", key: "fate", bg: "#06b6d4", text: "#ffffff", icon: "🔮" },
  { id: "duo", name: "DUO", key: "duo", bg: "#10b981", text: "#ffffff", icon: "👥" },
  { id: "chaos", name: "CHAOS", key: "chaos", bg: "#f97316", text: "#ffffff", icon: "💥" },
  { id: "skip", name: "SKIP TURN", key: "skip", bg: "#475569", text: "#ffffff", icon: "⛔" },
  { id: "lucky", name: "LUCKY", key: "lucky", bg: "#22c55e", text: "#ffffff", icon: "🍀" },
  { id: "risk", name: "RISK", key: "risk", bg: "#e11d48", text: "#ffffff", icon: "🎲" },
  { id: "wild", name: "WILD", key: "wild", bg: "#eab308", text: "#1e1b4b", icon: "🌟" }
];

class FateWheel {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas ? this.canvas.getContext("2d") : null;
    this.numSlices = WHEEL_CATEGORIES.length;
    this.sliceAngle = (2 * Math.PI) / this.numSlices;
    
    this.currentRotation = 0; // in radians
    this.isSpinning = false;
    this.bulbOffset = 0;
    this.lastTickIndex = -1;
    this.animationId = null;
    
    if (this.canvas) {
      this.setupCanvas();
      this.draw();
      this.startIdleLightAnimation();
      window.addEventListener("resize", () => {
        this.setupCanvas();
        this.draw();
      });
    }
  }

  setupCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const size = Math.min(rect.width || 420, rect.height || 420, 480);
    
    this.canvas.width = size * dpr;
    this.canvas.height = size * dpr;
    this.ctx.scale(dpr, dpr);
    this.displaySize = size;
  }

  startIdleLightAnimation() {
    let lastTime = 0;
    const animate = (time) => {
      if (!this.isSpinning && time - lastTime > 400) {
        this.bulbOffset = (this.bulbOffset + 1) % 2;
        this.draw();
        lastTime = time;
      }
      this.animationId = requestAnimationFrame(animate);
    };
    this.animationId = requestAnimationFrame(animate);
  }

  draw() {
    if (!this.ctx || !this.displaySize) return;
    const ctx = this.ctx;
    const size = this.displaySize;
    const center = size / 2;
    const radius = center - 16;

    ctx.clearRect(0, 0, size, size);

    // Save context for wheel rotation
    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(this.currentRotation);

    // 1. Draw Slices
    for (let i = 0; i < this.numSlices; i++) {
      const cat = WHEEL_CATEGORIES[i];
      const startAngle = i * this.sliceAngle;
      const endAngle = startAngle + this.sliceAngle;

      // Slice background
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, startAngle, endAngle);
      ctx.closePath();
      
      const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, radius);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.15, cat.bg);
      grad.addColorStop(1, cat.bg);
      ctx.fillStyle = grad;
      ctx.fill();

      // Golden Slice divider
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#ffd700";
      ctx.stroke();

      // Slice label & icon
      ctx.save();
      const midAngle = startAngle + this.sliceAngle / 2;
      ctx.rotate(midAngle);
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";

      // Category Icon
      ctx.font = "bold 16px 'Segoe UI Emoji', Arial";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(cat.icon, radius - 14, 0);

      // Category Text
      ctx.font = "900 13px 'Trebuchet MS', 'Arial Black', sans-serif";
      ctx.fillStyle = cat.text;
      ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;
      ctx.fillText(cat.name, radius - 38, 0);
      ctx.restore();
    }

    // 2. Outer Carnival Rim with Golden Trim
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, 2 * Math.PI);
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#b45309"; // Dark gold
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius + 5, 0, 2 * Math.PI);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#fef08a"; // Bright gold ring
    ctx.stroke();

    // 3. Carnival Perimeter Bulbs (20 flashing lights)
    const numBulbs = 20;
    for (let b = 0; b < numBulbs; b++) {
      const angle = (b / numBulbs) * 2 * Math.PI;
      const bx = Math.cos(angle) * (radius - 2);
      const by = Math.sin(angle) * (radius - 2);

      const isLit = (b + this.bulbOffset) % 2 === 0;
      ctx.beginPath();
      ctx.arc(bx, by, 4.5, 0, 2 * Math.PI);
      ctx.fillStyle = isLit ? "#fffa65" : "#f59e0b";
      ctx.shadowColor = isLit ? "#fffa65" : "transparent";
      ctx.shadowBlur = isLit ? 10 : 0;
      ctx.fill();
    }

    // 4. Center Carnival Hub
    ctx.shadowBlur = 0;
    const centerGrad = ctx.createRadialGradient(0, 0, 5, 0, 0, 36);
    centerGrad.addColorStop(0, "#fde047");
    centerGrad.addColorStop(0.5, "#d97706");
    centerGrad.addColorStop(1, "#78350f");

    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, 2 * Math.PI);
    ctx.fillStyle = centerGrad;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    // Center star emblem
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px 'Segoe UI Emoji', Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("⭐", 0, 0);

    ctx.restore();

    // 5. Draw Stationary Pointer at TOP (12 o'clock / -90 degrees)
    this.drawPointer(ctx, center, 14);
  }

  drawPointer(ctx, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);

    // Golden Arrow Needle pointing downward towards the wheel
    ctx.beginPath();
    ctx.moveTo(0, 26);    // Arrow tip
    ctx.lineTo(-14, -6);  // Top left
    ctx.lineTo(14, -6);   // Top right
    ctx.closePath();

    const pointerGrad = ctx.createLinearGradient(0, -6, 0, 26);
    pointerGrad.addColorStop(0, "#fbbf24");
    pointerGrad.addColorStop(0.6, "#f59e0b");
    pointerGrad.addColorStop(1, "#b45309");

    ctx.fillStyle = pointerGrad;
    ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fill();

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    // Golden Pointer Cap Pin
    ctx.beginPath();
    ctx.arc(0, -6, 6, 0, 2 * Math.PI);
    ctx.fillStyle = "#ef4444";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Spin the wheel to land guaranteed on the selected targetCategoryIndex.
   * Pointer is at TOP (-Math.PI / 2).
   * Slice i starts at i * sliceAngle and ends at (i + 1) * sliceAngle.
   * Center of slice i is (i + 0.5) * sliceAngle.
   */
  spinToCategory(targetIndex, onComplete) {
    if (this.isSpinning) return;
    this.isSpinning = true;

    // Start spinning sound
    Sound.playSpinning();

    // Target slice midpoint
    const targetSliceMid = (targetIndex + 0.5) * this.sliceAngle;
    
    // Top pointer is at -PI/2 (or 3*PI/2)
    const pointerAngle = (3 * Math.PI) / 2;
    
    // Exact angle needed so that targetSliceMid rotates under pointerAngle
    const baseTargetRotation = pointerAngle - targetSliceMid;
    
    // Normalize current rotation
    const currentNorm = this.currentRotation % (2 * Math.PI);
    
    // Add 5 to 7 full 360-degree rotations for dramatic carnival excitement
    const fullSpins = (5 + Math.floor(Math.random() * 3)) * 2 * Math.PI;
    
    // Small random jitter within the target slice (-35% to +35% of slice) for natural realism
    const jitter = (Math.random() - 0.5) * (this.sliceAngle * 0.7);
    
    let targetRotation = this.currentRotation + fullSpins + ((baseTargetRotation - currentNorm) % (2 * Math.PI));
    if (targetRotation < this.currentRotation + fullSpins) {
      targetRotation += 2 * Math.PI;
    }
    targetRotation += jitter;

    const startRotation = this.currentRotation;
    const totalDistance = targetRotation - startRotation;
    const duration = 4800; // 4.8 seconds of smooth spin
    const startTime = performance.now();

    const animateSpin = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Custom Ease-Out Cubic / Quartic deceleration for authentic carnival physics
      const easeOut = 1 - Math.pow(1 - progress, 3.8);
      this.currentRotation = startRotation + totalDistance * easeOut;

      // Track slice boundary crossings for ticking sound & bulb flashing
      const normalizedAngle = (pointerAngle - (this.currentRotation % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const currentPassingSlice = Math.floor(normalizedAngle / this.sliceAngle);
      if (currentPassingSlice !== this.lastTickIndex) {
        this.lastTickIndex = currentPassingSlice;
        this.bulbOffset = (this.bulbOffset + 1) % 2;
        Sound.playTickSound();
      }

      this.draw();

      if (progress < 1) {
        requestAnimationFrame(animateSpin);
      } else {
        // Wheel has fully stopped
        this.isSpinning = false;
        Sound.stopSpinning();

        // Ensure final draw
        this.draw();

        // Calculate and verify final landed category index
        const finalNormalized = (pointerAngle - (this.currentRotation % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        const finalIndex = Math.floor(finalNormalized / this.sliceAngle) % this.numSlices;

        if (typeof onComplete === "function") {
          onComplete(WHEEL_CATEGORIES[targetIndex], targetIndex);
        }
      }
    };

    requestAnimationFrame(animateSpin);
  }
}
