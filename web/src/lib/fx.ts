export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  decay: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

export interface FloatingLabel {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  alpha: number;
}

export function prepareCanvas(
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number
): CanvasRenderingContext2D | null {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const targetW = Math.round(cssWidth * dpr);
  const targetH = Math.round(cssHeight * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/** Maximalist celebratory confetti overlay burst (non-blocking, auto-cleans). */
export function launchConfetti(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '9999';
  document.body.appendChild(canvas);

  const w = window.innerWidth;
  const h = window.innerHeight;
  const colors = ['#00E5FF', '#FF3B9A', '#FFD600', '#18FFB2', '#8A5CFF', '#FFFFFF'];
  const pieces = Array.from({ length: 75 }, () => ({
    x: w * (0.2 + Math.random() * 0.6),
    y: h * 0.35 + (Math.random() - 0.5) * 80,
    vx: (Math.random() - 0.5) * 650,
    vy: -280 - Math.random() * 440,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 14,
    size: 6 + Math.random() * 6,
    color: colors[Math.floor(Math.random() * colors.length)],
    alpha: 1,
  }));

  let last = performance.now();
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const ctx = prepareCanvas(canvas, w, h);
    if (!ctx) {
      canvas.remove();
      return;
    }
    ctx.clearRect(0, 0, w, h);
    let alive = false;

    for (const p of pieces) {
      p.vy += 980 * dt;
      p.vx *= 0.99;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      p.alpha -= dt * 0.62;
      if (p.alpha > 0.02 && p.y < h + 40) {
        alive = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        ctx.restore();
      }
    }

    if (alive) {
      requestAnimationFrame(tick);
    } else {
      canvas.remove();
    }
  };
  requestAnimationFrame(tick);
}

export class FxLayer {
  public particles: Particle[] = [];
  public rings: ShockwaveRing[] = [];
  public labels: FloatingLabel[] = [];

  public burst(x: number, y: number, color: string, count = 16, speed = 220): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.4 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: 2 + Math.random() * 2.5,
        color,
        alpha: 1,
        decay: 1.8 + Math.random() * 1.1,
      });
    }
  }

  public ring(x: number, y: number, color: string, maxRadius = 64): void {
    this.rings.push({
      x,
      y,
      radius: 8,
      maxRadius,
      color,
      alpha: 0.9,
    });
  }

  public popLabel(x: number, y: number, text: string, color: string): void {
    this.labels.push({
      x,
      y,
      vy: -42,
      text,
      color,
      alpha: 1,
    });
  }

  public isEmpty(): boolean {
    return this.particles.length === 0 && this.rings.length === 0 && this.labels.length === 0;
  }

  public stepAndDraw(ctx: CanvasRenderingContext2D, dtSec: number): void {
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dtSec * 12);
      r.alpha -= dtSec * 2.4;
      if (r.alpha <= 0.02) {
        this.rings.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = r.alpha;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.alpha -= p.decay * dtSec;
      if (p.alpha <= 0.02) {
        this.particles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (let i = this.labels.length - 1; i >= 0; i--) {
      const lbl = this.labels[i];
      lbl.y += lbl.vy * dtSec;
      lbl.alpha -= dtSec * 1.65;
      if (lbl.alpha <= 0.02) {
        this.labels.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = lbl.alpha;
      ctx.fillStyle = lbl.color;
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(lbl.text, lbl.x, lbl.y);
      ctx.restore();
    }
  }
}
