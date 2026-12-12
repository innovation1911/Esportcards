import React, { useEffect, useRef } from 'react';

interface ParticleBurstProps {
  triggerKey: number;
  color: string;
  intensity: 'low' | 'medium' | 'high' | 'mythic';
  rainbow?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  shape: 'circle' | 'spark' | 'diamond';
  rot: number;
  vRot: number;
}

const RAINBOW_COLORS = ['#fef08a', '#f5c84c', '#fb7185', '#f472b6', '#38bdf8', '#2dd4bf', '#ffffff'];

export const ParticleBurst: React.FC<ParticleBurstProps> = ({
  triggerKey,
  color,
  intensity,
  rainbow = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (triggerKey <= 0) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, rect.width || 600);
    const h = Math.max(300, rect.height || 520);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    const cx = w / 2;
    const cy = h / 2;

    const count =
      intensity === 'mythic' ? 110 : intensity === 'high' ? 76 : intensity === 'medium' ? 42 : 22;

    const palette = rainbow
      ? RAINBOW_COLORS
      : [color, '#fef08a', '#ffffff', color];

    const particles: Particle[] = [];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speedBase =
        intensity === 'mythic' ? 3.5 : intensity === 'high' ? 2.8 : 2.0;
      const speed = speedBase + Math.random() * (intensity === 'mythic' ? 9.5 : 6.5);
      const shapeRoll = Math.random();
      particles.push({
        x: cx + (Math.random() - 0.5) * 26,
        y: cy + (Math.random() - 0.5) * 26,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.8,
        size: 2.2 + Math.random() * (intensity === 'mythic' ? 5.2 : 3.8),
        alpha: 1,
        decay: 0.011 + Math.random() * 0.014,
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: shapeRoll < 0.45 ? 'spark' : shapeRoll < 0.78 ? 'diamond' : 'circle',
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
      });
    }

    let ringRadius = 18;
    let ringAlpha = intensity === 'mythic' ? 0.92 : intensity === 'high' ? 0.72 : 0.45;
    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(40, Math.max(8, now - lastTime)) / 16.6667;
      lastTime = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      // Expanding metallic shockwave ring
      if (ringAlpha > 0.01) {
        ringRadius += (intensity === 'mythic' ? 11.5 : 8.5) * dt;
        ringAlpha *= Math.pow(0.91, dt);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
        ctx.strokeStyle = rainbow ? '#fef08a' : color;
        ctx.globalAlpha = ringAlpha;
        ctx.lineWidth = intensity === 'mythic' ? 3.5 : 2.2;
        ctx.stroke();
        ctx.restore();
      }

      let alive = 0;
      for (const p of particles) {
        if (p.alpha <= 0.01) continue;
        alive += 1;
        p.vx *= Math.pow(0.96, dt);
        p.vy = p.vy * Math.pow(0.96, dt) + 0.09 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
        p.alpha = Math.max(0, p.alpha - p.decay * dt);

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);

        if (p.shape === 'diamond') {
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.3);
          ctx.lineTo(s * 0.75, 0);
          ctx.lineTo(0, s * 1.3);
          ctx.lineTo(-s * 0.75, 0);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'spark') {
          ctx.fillRect(-p.size * 1.4, -p.size * 0.35, p.size * 2.8, p.size * 0.7);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (alive > 0 || ringAlpha > 0.01) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [triggerKey, color, intensity, rainbow]);

  return <canvas ref={canvasRef} className="particle-burst-canvas" aria-hidden="true" />;
};
