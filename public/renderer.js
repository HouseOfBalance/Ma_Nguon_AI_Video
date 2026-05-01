/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║  ULTIMATE AI VIDEO RENDERER — Auto Content Studio Engine                 ║
 * ║  Handles: Subtitles, Glitch/Glow FX, Advanced Animations, Particles      ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

class VideoRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = canvas.width;
    this.H = canvas.height;

    // State
    this.scenes = [];
    this.currentSceneIdx = -1;
    this.animFrame = null;
    this.sceneStartTime = 0;
    this.globalTime = 0;
    this.phase = 'idle'; // idle | entering | displaying | exiting
    this.phaseTime = 0;

    // Advanced FX State
    this.glitchAmount = 0;
    this.glowIntensity = 0;

    // Particle system
    this.particles = [];
    this.initParticles();

    // Callbacks
    this.onSceneComplete = null;
    this.onSceneTitleShown = null;

    this.drawIdleScreen();
  }

  // ── Background Themes ─────────────────────────────────────────────────────
  THEMES = {
    tech: [
      { pos: 0,   color: '#0a0e1a' },
      { pos: 0.5, color: '#0f1a2e' },
      { pos: 1,   color: '#071320' },
    ],
    space: [
      { pos: 0,   color: '#05050f' },
      { pos: 0.5, color: '#0c0820' },
      { pos: 1,   color: '#07051a' },
    ],
    abstract: [
      { pos: 0,   color: '#10051f' },
      { pos: 0.5, color: '#1a0a2e' },
      { pos: 1,   color: '#0f0518' },
    ],
    nature: [
      { pos: 0,   color: '#050f0a' },
      { pos: 0.5, color: '#081a12' },
      { pos: 1,   color: '#040e08' },
    ],
    corporate: [
      { pos: 0,   color: '#0a0a14' },
      { pos: 0.5, color: '#12121e' },
      { pos: 1,   color: '#0a0a14' },
    ],
    minimal: [
      { pos: 0,   color: '#111115' },
      { pos: 0.5, color: '#18181e' },
      { pos: 1,   color: '#111115' },
    ],
  };

  // ── Particle System ───────────────────────────────────────────────────────
  initParticles() {
    this.particles = [];
    for (let i = 0; i < 80; i++) {
      this.particles.push({
        x: Math.random() * this.W,
        y: Math.random() * this.H,
        r: Math.random() * 1.8 + 0.3,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        alpha: Math.random() * 0.4 + 0.05,
        pulse: Math.random() * Math.PI * 2,
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt * 60;
      p.y += p.vy * dt * 60;
      p.pulse += dt * 1.5;
      if (p.x < 0) p.x = this.W;
      if (p.x > this.W) p.x = 0;
      if (p.y < 0) p.y = this.H;
      if (p.y > this.H) p.y = 0;
    }
  }

  drawParticles(accentColor) {
    const ctx = this.ctx;
    ctx.save();
    for (const p of this.particles) {
      const alpha = p.alpha * (0.7 + 0.3 * Math.sin(p.pulse));
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = accentColor;
      ctx.fill();
    }
    ctx.restore();
  }

  // ── Background ────────────────────────────────────────────────────────────
  drawBackground(theme, accentColor, t) {
    const ctx = this.ctx;
    const stops = this.THEMES[theme] || this.THEMES.minimal;

    const cx = this.W * 0.5 + Math.sin(t * 0.3) * 80;
    const cy = this.H * 0.5 + Math.cos(t * 0.2) * 40;

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, this.H * 0.9);
    for (const s of stops) {
      grad.addColorStop(s.pos, s.color);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.W, this.H);

    const bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, 420);
    bloom.addColorStop(0, accentColor + '18');
    bloom.addColorStop(1, 'transparent');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, this.W, this.H);

    // Subtle grid
    ctx.save();
    ctx.globalAlpha = 0.03;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1;
    const gridSpacing = 80;
    for (let x = 0; x < this.W; x += gridSpacing) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.H); ctx.stroke();
    }
    for (let y = 0; y < this.H; y += gridSpacing) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.W, y); ctx.stroke();
    }
    ctx.restore();
  }

  // ── Advanced Visual FX ────────────────────────────────────────────────────
  hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)] : [255, 255, 255];
  }

  drawGlitchEffect(intensity) {
    if (intensity <= 0) return;
    const ctx = this.ctx;
    const glitchAmount = intensity * 25;
    const numGlitches = Math.floor(intensity * 8);

    ctx.save();
    for (let i = 0; i < numGlitches; i++) {
      const y = Math.random() * this.H;
      const height = Math.random() * 40 + 10;
      const offsetX = (Math.random() - 0.5) * glitchAmount;
      ctx.fillStyle = `rgba(0, 255, 255, ${Math.random() * 0.2})`;
      ctx.fillRect(offsetX, y, this.W, height);
      ctx.fillStyle = `rgba(255, 0, 255, ${Math.random() * 0.2})`;
      ctx.fillRect(-offsetX, y + 5, this.W, height);
    }
    ctx.restore();
  }

  drawGlowEffect(color, intensity) {
    if (intensity <= 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = `rgba(${this.hexToRgb(color).join(',')}, ${intensity * 0.15})`;
    ctx.fillRect(0, 0, this.W, this.H);

    const grad = ctx.createRadialGradient(this.W / 2, this.H / 2, 50, this.W / 2, this.H / 2, this.H);
    grad.addColorStop(0, `rgba(${this.hexToRgb(color).join(',')}, ${intensity * 0.2})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.restore();
  }

  // ── Text Rendering ────────────────────────────────────────────────────────
  drawTitle(text, animStyle, progress, accentColor) {
    const ctx = this.ctx;
    const centerX = this.W / 2;
    const centerY = this.H / 2;

    let x = centerX, y = centerY - 20;
    let alpha = 1, scale = 1, rotation = 0, blur = 0;
    let charProgress = 1;

    const ease = this.easeOutQuart(Math.min(progress * 1.5, 1));

    switch (animStyle) {
      case 'slide-up':
        y = centerY - 20 + (1 - ease) * 80;
        alpha = ease;
        break;
      case 'slide-left':
        x = centerX + (1 - ease) * 120;
        alpha = ease;
        break;
      case 'zoom-in':
        scale = 0.4 + ease * 0.6;
        alpha = ease;
        break;
      case 'bounce-in':
        scale = 1 + Math.sin(ease * Math.PI) * 0.2;
        alpha = ease;
        break;
      case 'spin':
        rotation = (1 - ease) * Math.PI;
        alpha = ease;
        scale = ease;
        break;
      case 'fade-in':
        alpha = ease;
        blur = (1 - ease) * 8;
        break;
      case 'typewriter':
        charProgress = Math.min(progress * 3, 1);
        alpha = 1;
        break;
      default:
        alpha = ease;
        y = centerY - 20 + (1 - ease) * 60;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(rotation);
    if (blur > 0) ctx.filter = `blur(${blur}px)`;

    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 30;

    let displayText = text;
    if (animStyle === 'typewriter' && charProgress < 1) {
      displayText = text.slice(0, Math.floor(charProgress * text.length));
    }

    const fontSize = this.calcFontSize(text, 96, this.W - 160);
    ctx.font = `800 ${fontSize}px 'Space Grotesk', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    const textGrad = ctx.createLinearGradient(-200, -fontSize/2, 200, fontSize/2);
    textGrad.addColorStop(0, '#ffffff');
    textGrad.addColorStop(0.5, '#f0f0f5');
    textGrad.addColorStop(1, accentColor + 'cc');
    ctx.fillStyle = textGrad;
    ctx.fillText(displayText, 0, 0);

    if (animStyle === 'typewriter' && charProgress < 1) {
      const tw = ctx.measureText(displayText).width;
      ctx.fillStyle = accentColor;
      ctx.fillRect(tw/2 + 6, -fontSize/2, 4, fontSize);
    }

    ctx.restore();
  }

  calcFontSize(text, maxSize, maxWidth) {
    let size = maxSize;
    const ctx = this.ctx;
    while (size > 32) {
      ctx.font = `800 ${size}px 'Space Grotesk', system-ui, sans-serif`;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 4;
    }
    return size;
  }

  drawSubtitles(subtitles, currentTime, accentColor) {
    const ctx = this.ctx;
    const currentSub = subtitles.find(s => currentTime >= s.startTime && currentTime <= s.endTime);
    if (!currentSub) return;

    ctx.save();
    const fontSize = 28;
    ctx.font = `bold ${fontSize}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    
    const text = currentSub.text;
    const metrics = ctx.measureText(text);
    const padding = 16;
    const bgW = metrics.width + padding * 4;
    const bgH = fontSize + padding * 2;
    
    // Background capsule with opacity
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.beginPath();
    const bx = this.W/2 - bgW/2;
    const by = this.H - 120 - bgH;
    ctx.roundRect(bx, by, bgW, bgH, 16);
    ctx.fill();
    
    // Accent Glow
    ctx.strokeStyle = accentColor + '66';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Text Content
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 10;
    ctx.fillText(text, this.W/2, this.H - 120 - padding);
    
    ctx.restore();
  }

  drawVideoTitle(title, alpha) {
    if (!title) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha * 0.7;
    ctx.font = '500 16px Inter, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title, 40, 36);
    ctx.restore();
  }

  // ── Utilities ─────────────────────────────────────────────────────────────
  easeOutQuart(t) { return 1 - Math.pow(1 - t, 4); }
  easeInQuad(t) { return t * t; }

  // ── Idle Screen ───────────────────────────────────────────────────────────
  drawIdleScreen() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);
    const grad = ctx.createRadialGradient(this.W/2, this.H/2, 0, this.W/2, this.H/2, this.H * 0.8);
    grad.addColorStop(0, '#15161c');
    grad.addColorStop(1, '#0a0a0e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.W, this.H);

    ctx.font = '700 28px Space Grotesk, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillText('Auto Content Studio - Ready to Render', this.W/2, this.H/2);
  }

  // ── Main Render Loop ──────────────────────────────────────────────────────
  setScenes(scenes) {
    this.scenes = scenes;
    this.currentSceneIdx = -1;
    this.globalTime = 0;
  }

  renderScene(idx) {
    const scene = this.scenes[idx];
    if (!scene) return;

    this.currentSceneIdx = idx;
    this.sceneStartTime = performance.now();
    this.phase = 'entering';
    this.phaseTime = 0;
    this.glitchAmount = 0.5; // Trigger burst effect on start
    this.glowIntensity = 0.8;

    if (this.animFrame) cancelAnimationFrame(this.animFrame);
    this._renderLoop(scene, performance.now());
  }

  _renderLoop(scene, lastTime) {
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    this.globalTime += dt;
    this.phaseTime += dt;

    this.updateParticles(dt);
    this._drawScene(scene, dt, now);

    this.animFrame = requestAnimationFrame(() => this._renderLoop(scene, now));
  }

  _drawScene(scene, dt, now) {
    const ctx = this.ctx;
    const theme = scene.backgroundTheme || 'tech';
    const accent = scene.accentColor || '#747689';
    const animStyle = scene.animationStyle || 'slide-up';
    
    const ENTER_DURATION = 0.8;
    let enterProgress = 1;
    let exitProgress = 0;
    let overlayAlpha = 0;

    if (this.phase === 'entering') {
      enterProgress = Math.min(this.phaseTime / ENTER_DURATION, 1);
      overlayAlpha = 1 - enterProgress;
      if (enterProgress >= 1) {
        this.phase = 'displaying';
        this.phaseTime = 0;
        if (this.onSceneTitleShown) this.onSceneTitleShown(this.currentSceneIdx);
      }
    } else if (this.phase === 'exiting') {
      const EXIT_DURATION = 0.5;
      exitProgress = Math.min(this.phaseTime / EXIT_DURATION, 1);
      overlayAlpha = this.easeInQuad(exitProgress);
      if (exitProgress >= 1) {
        this.phase = 'done';
        if (this.onSceneComplete) this.onSceneComplete(this.currentSceneIdx);
        return;
      }
    } else if (this.phase === 'displaying') {
      // Maintain ambient effects during speech
      if (scene.visualEffects?.includes('glitch') && Math.random() < 0.02) {
        this.glitchAmount = 0.2; // Random small glitches
      }
      if (scene.visualEffects?.includes('glow')) {
        this.glowIntensity = 0.2 + Math.sin(this.globalTime * 2) * 0.1; // Pulsing glow
      }
    }

    // Decay effects over time
    this.glitchAmount = Math.max(0, this.glitchAmount - dt * 2);
    this.glowIntensity = Math.max(0, this.glowIntensity - dt * 1.5);

    // ─── 1. DRAW BACKGROUND & IMAGE LAYER ──────────────────────────
    this.drawBackground(theme, accent, this.globalTime);
    
    // Vẽ ảnh AI nếu có
    if (scene.imageObj) {
      ctx.save();
      // Hiệu ứng Slow Zoom (Cinematic Pan)
      const zoom = 1 + (this.phaseTime * 0.015); // Zoom vào 1.5% mỗi giây
      ctx.translate(this.W / 2, this.H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-this.W / 2, -this.H / 2);

      // Tính toán tỉ lệ để ảnh cover toàn bộ canvas
      const imgAspect = scene.imageObj.width / scene.imageObj.height;
      const canvasAspect = this.W / this.H;
      let drawW = this.W, drawH = this.H, dx = 0, dy = 0;
      
      if (imgAspect > canvasAspect) {
        drawH = this.H; 
        drawW = scene.imageObj.width * (this.H / scene.imageObj.height);
        dx = (this.W - drawW) / 2;
      } else {
        drawW = this.W; 
        drawH = scene.imageObj.height * (this.W / scene.imageObj.width);
        dy = (this.H - drawH) / 2;
      }
      
      // Ảnh sẽ hiển thị rõ từ từ (Fade-in) ở đầu cảnh
      ctx.globalAlpha = Math.min(this.phaseTime / 1.5, 0.85); 
      ctx.drawImage(scene.imageObj, dx, dy, drawW, drawH);
      ctx.restore();

      // Phủ một lớp màu đen mờ lên trên ảnh để Text và Subtitle không bị chìm
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(0, 0, this.W, this.H);
    }

    // ─── 2. DRAW PARTICLES & FX LAYER ─────────────────────────────
    this.drawParticles(accent);
    
    // Draw Visual FX Layer
    if (scene.visualEffects?.includes('glitch')) this.drawGlitchEffect(this.glitchAmount);
    if (scene.visualEffects?.includes('glow')) this.drawGlowEffect(accent, this.glowIntensity);

    // Draw UI & Typography
    this.drawTitle(scene.sceneTitle, animStyle, enterProgress * (1 - exitProgress), accent);
    this.drawVideoTitle(this.scenes[0]?.videoTitle || '', Math.min(enterProgress * 2, 1));
    
    // Draw Dynamic Subtitles
    if (scene.subtitles && scene.subtitles.length > 0) {
      this.drawSubtitles(scene.subtitles, this.phaseTime, accent);
    }

    // Transition Overlay
    if (overlayAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = overlayAlpha;
      ctx.fillStyle = '#05060e';
      ctx.fillRect(0, 0, this.W, this.H);
      ctx.restore();
    }
  }

  exitScene() {
    if (this.phase === 'displaying' || this.phase === 'entering') {
      this.phase = 'exiting';
      this.phaseTime = 0;
    }
  }

  stop() {
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = null;
    }
    this.phase = 'idle';
  }

  drawCompletionFrame() {
    this.stop();
  }
}

// Export
window.VideoRenderer = VideoRenderer;
