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

/** High-DPI canvas scaler so strokes & text stay razor sharp on Retina displays. */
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
    // Shockwave rings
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

    // Particles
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

    // Floating labels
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
