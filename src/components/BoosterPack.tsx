import React, { useEffect, useRef, useState } from 'react';
import { Crown, Shield, Sparkles, Trophy } from 'lucide-react';
import { RARITY_ORDER } from '../game/constants';
import { sound } from '../game/sound';
import type { PackVisualSpec, Rarity } from '../types';
import { CountryFlag } from './CountryFlag';

export interface BoosterPackProps {
  spec: PackVisualSpec;
  count: number;
  disabled?: boolean;
  hideInstruction?: boolean;
  onPrepareOpen?: () => Promise<Rarity | null>;
  onOpen: () => void;
}

interface TearVfxTheme {
  tierClass: string;
  color: string;
  glow: string;
  sparks: string[];
  burstMs: number;
  burstSparks: number;
  isRainbow: boolean;
  isHighTier: boolean;
}

function getTearVfxTheme(rarity: Rarity | null): TearVfxTheme {
  if (!rarity) {
    return {
      tierClass: 'tear-n',
      color: '#e2e8f0',
      glow: 'rgba(226, 232, 240, 0.72)',
      sparks: ['#ffffff', '#e2e8f0', '#cbd5e1'],
      burstMs: 220,
      burstSparks: 24,
      isRainbow: false,
      isHighTier: false,
    };
  }
  const ord = RARITY_ORDER[rarity];
  if (ord >= RARITY_ORDER.UR) {
    return {
      tierClass: 'tear-rainbow',
      color: '#f472b6',
      glow: 'rgba(244, 114, 182, 0.96)',
      sparks: ['#ffffff', '#ff5e7e', '#fde047', '#34d399', '#38bdf8', '#c084fc', '#f472b6'],
      burstMs: 560,
      burstSparks: 78,
      isRainbow: true,
      isHighTier: true,
    };
  }
  if (rarity === 'SSR') {
    return {
      tierClass: 'tear-ssr',
      color: '#fde047',
      glow: 'rgba(250, 204, 21, 0.96)',
      sparks: ['#ffffff', '#fffbeb', '#fef08a', '#f5c84c', '#f59e0b'],
      burstMs: 440,
      burstSparks: 60,
      isRainbow: false,
      isHighTier: true,
    };
  }
  if (rarity === 'SR') {
    return {
      tierClass: 'tear-sr',
      color: '#c084fc',
      glow: 'rgba(192, 132, 252, 0.95)',
      sparks: ['#ffffff', '#f3e8ff', '#d8b4fe', '#c084fc', '#9333ea'],
      burstMs: 360,
      burstSparks: 46,
      isRainbow: false,
      isHighTier: false,
    };
  }
  if (rarity === 'R') {
    return {
      tierClass: 'tear-r',
      color: '#38bdf8',
      glow: 'rgba(56, 189, 248, 0.9)',
      sparks: ['#ffffff', '#bae6fd', '#38bdf8', '#0ea5e9'],
      burstMs: 280,
      burstSparks: 34,
      isRainbow: false,
      isHighTier: false,
    };
  }
  if (rarity === 'UC') {
    return {
      tierClass: 'tear-uc',
      color: '#34d399',
      glow: 'rgba(52, 211, 153, 0.85)',
      sparks: ['#ffffff', '#a7f3d0', '#34d399', '#10b981'],
      burstMs: 240,
      burstSparks: 28,
      isRainbow: false,
      isHighTier: false,
    };
  }
  return {
    tierClass: 'tear-n',
    color: '#cbd5e1',
    glow: 'rgba(203, 213, 225, 0.78)',
    sparks: ['#ffffff', '#f1f5f9', '#cbd5e1', '#94a3b8'],
    burstMs: 210,
    burstSparks: 22,
    isRainbow: false,
    isHighTier: false,
  };
}

type PackStage = 'idle' | 'tearing' | 'burst';
type TearDirection = 1 | -1;

interface TearSpark {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  color: string;
}

const TILT_STIFFNESS = 170;
const TILT_DAMPING = 18;
const MAX_RX = 13;
const MAX_RY = 15;
const SNAPBACK_STIFFNESS = 240;
const SNAPBACK_DAMPING = 22;
const TEAR_TICK_STEP = 0.12;
const TEAR_COMPLETE_THRESHOLD = 0.52;
const AUTO_TEAR_DURATION_MS = 210;
const SPARK_PAD_X = 24;
const SPARK_PAD_TOP = 24;
const SPARK_PAD_BOTTOM = 28;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function vibrateSafe(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore
    }
  }
}

export const BoosterPack: React.FC<BoosterPackProps> = ({
  spec,
  count,
  disabled = false,
  hideInstruction = false,
  onPrepareOpen,
  onOpen,
}) => {
  const isEmpty = count <= 0;
  const isBlocked = disabled || isEmpty;

  const [stage, setStage] = useState<PackStage>('idle');
  const [isDragging, setIsDragging] = useState(false);
  const [tearDir, setTearDir] = useState<TearDirection>(1);
  const [tearRarity, setTearRarity] = useState<Rarity | null>(null);

  const packRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const sparkCanvasRef = useRef<HTMLCanvasElement>(null);

  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const onPrepareOpenRef = useRef(onPrepareOpen);
  onPrepareOpenRef.current = onPrepareOpen;
  const tearRarityRef = useRef<Rarity | null>(null);
  const preparingRef = useRef(false);
  const pendingPrepareRef = useRef<Promise<Rarity | null> | null>(null);

  const stageRef = useRef<PackStage>('idle');
  const tearRef = useRef(0);
  const tearDirRef = useRef<TearDirection>(1);
  const draggingRef = useRef(false);
  const autoTearingRef = useRef(false);
  const startXRef = useRef(0);
  const maxDragDistRef = useRef(0);
  const dirLockedRef = useRef(false);
  const lastTickStepRef = useRef(0);

  const springRef = useRef({
    rx: 0, vRx: 0, targetRx: 0,
    ry: 0, vRy: 0, targetRy: 0,
    mx: 50, vMx: 0, targetMx: 50,
    my: 50, vMy: 0, targetMy: 50,
    lastTime: 0,
  });

  const springRafRef = useRef(0);
  const tearRafRef = useRef(0);
  const sparkRafRef = useRef(0);
  const burstTimerRef = useRef(0);
  const sparksRef = useRef<TearSpark[]>([]);
  const sparkLastTimeRef = useRef(0);

  const writeTiltVars = (rx: number, ry: number, mx: number, my: number) => {
    const el = packRef.current;
    if (!el) return;
    el.style.setProperty('--pack-rx', `${rx.toFixed(3)}deg`);
    el.style.setProperty('--pack-ry', `${ry.toFixed(3)}deg`);
    el.style.setProperty('--mx', `${mx.toFixed(2)}%`);
    el.style.setProperty('--my', `${my.toFixed(2)}%`);
  };

  const applyTearProgress = (progress: number, dir: TearDirection) => {
    const clamped = Math.max(0, Math.min(1, progress));
    tearRef.current = clamped;
    const el = packRef.current;
    if (el) {
      el.style.setProperty('--tear', clamped.toFixed(4));
      el.style.setProperty('--tear-dir', String(dir));
    }
  };

  const cancelTearRaf = () => {
    if (tearRafRef.current) {
      cancelAnimationFrame(tearRafRef.current);
      tearRafRef.current = 0;
    }
  };

  const ensureSpringLoop = () => {
    if (springRafRef.current) return;
    springRef.current.lastTime = performance.now();

    const stepSpring = (now: number) => {
      const s = springRef.current;
      const rawDt = Math.min(0.032, Math.max(0.001, (now - s.lastTime) / 1000));
      s.lastTime = now;
      const subSteps = rawDt > 0.018 ? 2 : 1;
      const dt = rawDt / subSteps;

      for (let i = 0; i < subSteps; i++) {
        const aRx = TILT_STIFFNESS * (s.targetRx - s.rx) - TILT_DAMPING * s.vRx;
        s.vRx += aRx * dt; s.rx += s.vRx * dt;
        const aRy = TILT_STIFFNESS * (s.targetRy - s.ry) - TILT_DAMPING * s.vRy;
        s.vRy += aRy * dt; s.ry += s.vRy * dt;
        const aMx = TILT_STIFFNESS * (s.targetMx - s.mx) - TILT_DAMPING * s.vMx;
        s.vMx += aMx * dt; s.mx += s.vMx * dt;
        const aMy = TILT_STIFFNESS * (s.targetMy - s.my) - TILT_DAMPING * s.vMy;
        s.vMy += aMy * dt; s.my += s.vMy * dt;
      }

      const settled =
        Math.abs(s.targetRx - s.rx) < 0.015 && Math.abs(s.vRx) < 0.015 &&
        Math.abs(s.targetRy - s.ry) < 0.015 && Math.abs(s.vRy) < 0.015 &&
        Math.abs(s.targetMx - s.mx) < 0.06 && Math.abs(s.vMx) < 0.06 &&
        Math.abs(s.targetMy - s.my) < 0.06 && Math.abs(s.vMy) < 0.06;

      if (settled) {
        s.rx = s.targetRx; s.vRx = 0;
        s.ry = s.targetRy; s.vRy = 0;
        s.mx = s.targetMx; s.vMx = 0;
        s.my = s.targetMy; s.vMy = 0;
        writeTiltVars(s.rx, s.ry, s.mx, s.my);
        springRafRef.current = 0;
        return;
      }
      writeTiltVars(s.rx, s.ry, s.mx, s.my);
      springRafRef.current = requestAnimationFrame(stepSpring);
    };

    springRafRef.current = requestAnimationFrame(stepSpring);
  };

  const resetTiltTargets = () => {
    const s = springRef.current;
    s.targetRx = 0; s.targetRy = 0; s.targetMx = 50; s.targetMy = 50;
    ensureSpringLoop();
  };

  const ensureSparkLoop = () => {
    if (sparkRafRef.current) return;
    sparkLastTimeRef.current = performance.now();

    const tickSparks = (now: number) => {
      const canvas = sparkCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) {
        sparkRafRef.current = 0;
        sparksRef.current.length = 0;
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width || 284));
      const h = Math.max(1, Math.round(rect.height || 76));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const dtMs = Math.min(48, Math.max(1, now - sparkLastTimeRef.current));
      sparkLastTimeRef.current = now;
      const step = dtMs / 16.6667;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      const sparks = sparksRef.current;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.age += dtMs;
        if (sp.age >= sp.life) {
          sparks.splice(i, 1);
          continue;
        }
        sp.px = sp.x; sp.py = sp.y;
        const drag = Math.pow(0.93, step);
        sp.vx *= drag;
        sp.vy = sp.vy * drag + 0.16 * step;
        sp.x += sp.vx * step;
        sp.y += sp.vy * step;

        const t = sp.age / sp.life;
        const alpha = Math.pow(1 - t, 1.45);
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = sp.size * (1 - t * 0.45);
        ctx.lineCap = 'round';
        ctx.globalAlpha = alpha * 0.85;
        ctx.beginPath();
        ctx.moveTo(sp.px, sp.py);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.max(0.7, sp.size * 0.55 * (1 - t * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      if (sparks.length === 0) {
        ctx.clearRect(0, 0, w, h);
        sparkRafRef.current = 0;
        return;
      }
      sparkRafRef.current = requestAnimationFrame(tickSparks);
    };

    sparkRafRef.current = requestAnimationFrame(tickSparks);
  };

  const ensurePrepared = (): Promise<Rarity | null> => {
    if (tearRarityRef.current) return Promise.resolve(tearRarityRef.current);
    if (pendingPrepareRef.current) return pendingPrepareRef.current;
    const fn = onPrepareOpenRef.current;
    if (!fn) return Promise.resolve(null);
    const p = fn()
      .then((r) => {
        if (r) {
          tearRarityRef.current = r;
          setTearRarity(r);
        }
        return r;
      })
      .finally(() => {
        if (pendingPrepareRef.current === p) pendingPrepareRef.current = null;
      });
    pendingPrepareRef.current = p;
    return p;
  };

  const emitTearSparks = (progress: number, dir: TearDirection, amount: number) => {
    if (prefersReducedMotion()) return;
    const canvas = sparkCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 284;
    const h = rect.height || 76;
    const seamWidth = Math.max(40, w - SPARK_PAD_X * 2);
    const tipRatio = dir === 1 ? progress : 1 - progress;
    const originX = SPARK_PAD_X + tipRatio * seamWidth;
    const originY = h - SPARK_PAD_BOTTOM;
    const vfx = getTearVfxTheme(tearRarityRef.current);
    const palette = vfx.sparks;

    const sparks = sparksRef.current;
    for (let i = 0; i < amount; i++) {
      if (sparks.length >= 120) sparks.shift();
      const angle = dir === 1 ? -Math.PI * (0.2 + Math.random() * 0.85) : -Math.PI * (Math.random() * 0.8);
      const speed = 1.8 + Math.random() * 4.4;
      const x = originX + (Math.random() - 0.5) * 6;
      const y = originY + (Math.random() - 0.5) * 4;
      sparks.push({
        x, y, px: x, py: y,
        vx: Math.cos(angle) * speed - dir * (0.4 + Math.random() * 1.1),
        vy: Math.sin(angle) * speed - Math.random() * 1.2,
        size: (vfx.isRainbow ? 1.8 : 1.4) + Math.random() * 2.2,
        age: 0,
        life: 210 + Math.random() * 240,
        color: palette[Math.floor(Math.random() * palette.length)],
      });
    }
    ensureSparkLoop();
  };

  const emitBurstSparks = (vfx: TearVfxTheme) => {
    if (prefersReducedMotion()) return;
    const canvas = sparkCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 284;
    const h = rect.height || 76;
    const seamWidth = Math.max(40, w - SPARK_PAD_X * 2);
    const originY = h - SPARK_PAD_BOTTOM;
    const palette = vfx.sparks;

    const sparks = sparksRef.current;
    for (let i = 0; i < vfx.burstSparks; i++) {
      if (sparks.length >= 160) sparks.shift();
      const x = SPARK_PAD_X + Math.random() * seamWidth;
      const y = originY + (Math.random() - 0.5) * 5;
      const angle = -Math.PI * (0.08 + Math.random() * 0.84);
      const speed = (vfx.isHighTier ? 3.2 : 2.4) + Math.random() * (vfx.isRainbow ? 7.2 : 5.6);
      sparks.push({
        x, y, px: x, py: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (vfx.isHighTier ? 1.8 : 1.2),
        size: (vfx.isHighTier ? 2.2 : 1.8) + Math.random() * 2.6,
        age: 0,
        life: (vfx.isHighTier ? 340 : 250) + Math.random() * 280,
        color: palette[Math.floor(Math.random() * palette.length)],
      });
    }
    ensureSparkLoop();
  };

  const handleTearTicks = (progress: number, dir: TearDirection) => {
    const step = Math.floor(progress / TEAR_TICK_STEP);
    if (step > lastTickStepRef.current) {
      lastTickStepRef.current = step;
      vibrateSafe(8);
      sound.playTearTick(progress);
      emitTearSparks(progress, dir, 7);
    } else if (step < lastTickStepRef.current) {
      lastTickStepRef.current = step;
    }
  };

  const triggerBurst = () => {
    if (stageRef.current === 'burst') return;
    cancelTearRaf();
    autoTearingRef.current = false;
    draggingRef.current = false;
    setIsDragging(false);

    stageRef.current = 'burst';
    setStage('burst');
    applyTearProgress(1, tearDirRef.current);

    const runBurst = (rarity: Rarity | null) => {
      const vfx = getTearVfxTheme(rarity);
      sound.playTear(vfx.isHighTier);
      vibrateSafe(vfx.isHighTier ? [16, 26, 22] : [12, 20]);
      emitBurstSparks(vfx);

      if (!prefersReducedMotion()) {
        const s = springRef.current;
        s.targetRx = 6; s.targetRy = 0; s.targetMx = 50; s.targetMy = 12;
        ensureSpringLoop();
      }

      burstTimerRef.current = window.setTimeout(() => {
        burstTimerRef.current = 0;
        onOpenRef.current();
        stageRef.current = 'idle';
        setStage('idle');
        tearDirRef.current = 1;
        setTearDir(1);
        tearRarityRef.current = null;
        setTearRarity(null);
        lastTickStepRef.current = 0;
        applyTearProgress(0, 1);
        resetTiltTargets();
      }, vfx.burstMs);
    };

    if (tearRarityRef.current) {
      runBurst(tearRarityRef.current);
    } else {
      ensurePrepared().then((r) => runBurst(r));
    }
  };

  const startAutoTear = (fromProgress: number, durationMs: number, dir: TearDirection) => {
    if (stageRef.current === 'burst' || autoTearingRef.current) return;
    cancelTearRaf();
    autoTearingRef.current = true;
    tearDirRef.current = dir;
    setTearDir(dir);
    stageRef.current = 'tearing';
    setStage('tearing');
    lastTickStepRef.current = Math.floor(fromProgress / TEAR_TICK_STEP);

    const startTime = performance.now();
    const safeDuration = Math.max(80, durationMs);
    const reduced = prefersReducedMotion();

    const stepAutoTear = (now: number) => {
      const t = Math.min(1, (now - startTime) / safeDuration);
      const eased = Math.pow(t, 1.85);
      const p = fromProgress + (1 - fromProgress) * eased;
      applyTearProgress(p, dir);
      handleTearTicks(p, dir);

      if (!reduced) {
        const s = springRef.current;
        s.targetRy = dir * p * 7.5;
        s.targetRx = -p * 3.5;
        s.targetMx = dir === 1 ? p * 100 : (1 - p) * 100;
        s.targetMy = 16;
        ensureSpringLoop();
      }

      if (t >= 1) {
        tearRafRef.current = 0;
        triggerBurst();
        return;
      }
      tearRafRef.current = requestAnimationFrame(stepAutoTear);
    };

    tearRafRef.current = requestAnimationFrame(stepAutoTear);
  };

  const startSpringBack = () => {
    cancelTearRaf();
    let current = tearRef.current;
    let velocity = 0;
    let lastTime = performance.now();
    const dir = tearDirRef.current;

    if (current <= 0.002 || prefersReducedMotion()) {
      applyTearProgress(0, 1);
      tearDirRef.current = 1;
      setTearDir(1);
      lastTickStepRef.current = 0;
      stageRef.current = 'idle';
      setStage('idle');
      return;
    }

    const stepBack = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const accel = SNAPBACK_STIFFNESS * (0 - current) - SNAPBACK_DAMPING * velocity;
      velocity += accel * dt;
      current += velocity * dt;

      if (current <= 0.002 && Math.abs(velocity) < 0.08) {
        tearRafRef.current = 0;
        applyTearProgress(0, 1);
        tearDirRef.current = 1;
        setTearDir(1);
        lastTickStepRef.current = 0;
        stageRef.current = 'idle';
        setStage('idle');
        return;
      }
      applyTearProgress(Math.max(0, current), dir);
      if (current < 0) {
        current = 0;
        velocity *= -0.22;
      }
      tearRafRef.current = requestAnimationFrame(stepBack);
    };

    tearRafRef.current = requestAnimationFrame(stepBack);
  };

  useEffect(() => {
    if (stageRef.current === 'burst') return;
    cancelTearRaf();
    draggingRef.current = false;
    autoTearingRef.current = false;
    setIsDragging(false);
    stageRef.current = 'idle';
    setStage('idle');
    tearDirRef.current = 1;
    setTearDir(1);
    tearRarityRef.current = null;
    setTearRarity(null);
    pendingPrepareRef.current = null;
    preparingRef.current = false;
    lastTickStepRef.current = 0;
    applyTearProgress(0, 1);
    resetTiltTargets();
  }, [spec.key]);

  useEffect(() => {
    writeTiltVars(0, 0, 50, 50);
    applyTearProgress(0, 1);
    return () => {
      if (springRafRef.current) cancelAnimationFrame(springRafRef.current);
      if (tearRafRef.current) cancelAnimationFrame(tearRafRef.current);
      if (sparkRafRef.current) cancelAnimationFrame(sparkRafRef.current);
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
      sparksRef.current.length = 0;
    };
  }, []);

  const handlePackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || isBlocked || stageRef.current === 'burst' || draggingRef.current || prefersReducedMotion()) {
      return;
    }
    const el = packRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const s = springRef.current;
    s.targetRx = (0.5 - py) * (MAX_RX * 2);
    s.targetRy = (px - 0.5) * (MAX_RY * 2);
    s.targetMx = px * 100;
    s.targetMy = py * 100;
    ensureSpringLoop();
  };

  const handlePackPointerLeave = () => {
    if (draggingRef.current || stageRef.current === 'burst') return;
    resetTiltTargets();
  };

  const handlePackClick = () => {
    if (isBlocked || stageRef.current !== 'idle' || draggingRef.current || autoTearingRef.current || preparingRef.current) return;
    preparingRef.current = true;
    ensurePrepared()
      .finally(() => {
        preparingRef.current = false;
      })
      .then(() => {
        if (stageRef.current === 'idle' && !draggingRef.current && !autoTearingRef.current) {
          startAutoTear(0, AUTO_TEAR_DURATION_MS, 1);
        }
      });
  };

  const handleStripDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isBlocked || stageRef.current === 'burst' || autoTearingRef.current) return;
    e.stopPropagation();
    cancelTearRaf();
    void ensurePrepared();
    draggingRef.current = true;
    startXRef.current = e.clientX;
    maxDragDistRef.current = 0;
    dirLockedRef.current = false;
    lastTickStepRef.current = Math.floor(tearRef.current / TEAR_TICK_STEP);
    stageRef.current = 'tearing';
    setStage('tearing');
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleStripMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    const dx = e.clientX - startXRef.current;
    maxDragDistRef.current = Math.max(maxDragDistRef.current, Math.abs(dx));

    if (!dirLockedRef.current && Math.abs(dx) >= 5) {
      const nextDir: TearDirection = dx >= 0 ? 1 : -1;
      tearDirRef.current = nextDir;
      dirLockedRef.current = true;
      setTearDir(nextDir);
    }

    const dir = tearDirRef.current;
    const stripWidth = stripRef.current?.getBoundingClientRect().width || 240;
    const signedDx = dir === 1 ? dx : -dx;
    const pct = Math.max(0, Math.min(1, signedDx / (stripWidth * 0.72)));

    applyTearProgress(pct, dir);
    handleTearTicks(pct, dir);

    if (!prefersReducedMotion()) {
      const s = springRef.current;
      s.targetRy = dir * pct * 9;
      s.targetRx = -pct * 4;
      s.targetMx = dir === 1 ? pct * 100 : (1 - pct) * 100;
      s.targetMy = 16;
      ensureSpringLoop();
    }

    if (pct >= 0.96) {
      draggingRef.current = false;
      setIsDragging(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      applyTearProgress(1, dir);
      triggerBurst();
    }
  };

  const handleStripEnd = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    resetTiltTargets();
    if (cancelled) {
      startSpringBack();
      return;
    }
    const p = tearRef.current;
    if (maxDragDistRef.current < 6 && p < 0.05) {
      startAutoTear(0, AUTO_TEAR_DURATION_MS, 1);
    } else if (p > TEAR_COMPLETE_THRESHOLD) {
      startAutoTear(p, Math.max(120, Math.round((1 - p) * 280)), tearDirRef.current);
    } else {
      startSpringBack();
    }
  };

  const intactSealStyle: React.CSSProperties = {
    clipPath:
      tearDir === 1
        ? 'inset(0 0 0 calc(var(--tear, 0) * 100%))'
        : 'inset(0 calc(var(--tear, 0) * 100%) 0 0)',
  };

  const tornSealStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    transformOrigin: tearDir === 1 ? '0% 100%' : '100% 100%',
    clipPath:
      tearDir === 1
        ? 'inset(0 calc((1 - var(--tear, 0)) * 100%) 0 0)'
        : 'inset(0 0 0 calc((1 - var(--tear, 0)) * 100%))',
    transform:
      stage === 'burst'
        ? 'translate3d(calc(var(--tear-dir, 1) * -28px), -64px, 0) rotate(calc(var(--tear-dir, 1) * -26deg)) scale(1.04)'
        : 'translate3d(calc(var(--tear, 0) * var(--tear-dir, 1) * -6px), calc(var(--tear, 0) * -12px), 0) rotate(calc(var(--tear, 0) * var(--tear-dir, 1) * -11deg))',
    opacity: stage === 'burst' ? 0 : undefined,
    transition: stage === 'burst' ? 'transform 150ms cubic-bezier(0.16, 1, 0.3, 1), opacity 130ms ease-out' : undefined,
  };

  const leakStyle: React.CSSProperties = {
    width: 'calc(var(--tear, 0) * 100%)',
    ...(tearDir === -1 ? { left: 'auto', right: 0 } : undefined),
  };

  const sparkCanvasStyle: React.CSSProperties = {
    position: 'absolute',
    left: -SPARK_PAD_X,
    right: -SPARK_PAD_X,
    top: -SPARK_PAD_TOP,
    bottom: -SPARK_PAD_BOTTOM,
    width: `calc(100% + ${SPARK_PAD_X * 2}px)`,
    height: `calc(100% + ${SPARK_PAD_TOP + SPARK_PAD_BOTTOM}px)`,
    pointerEvents: 'none',
    zIndex: 12,
  };

  const tearVfx = getTearVfxTheme(tearRarity);

  const packClassName = [
    'booster-pack',
    spec.packId ? `pack-${spec.packId}` : 'pack-theme',
    spec.isGold ? 'pack-gold' : '',
    `stage-${stage}`,
    stage !== 'idle' ? tearVfx.tierClass : '',
    isDragging ? 'is-dragging' : '',
    stage !== 'idle' ? 'is-tearing' : '',
    stage === 'burst' ? 'is-burst' : '',
    isEmpty ? 'is-empty' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="pack-stage-wrap">
      <div className={`pack-float ${stage === 'idle' && !isBlocked ? 'is-idle' : 'is-paused'}`}>
        <div
          ref={packRef}
          className={packClassName}
          style={
            {
              '--pack-from': spec.accentFrom,
              '--pack-to': spec.accentTo,
              '--pack-foil': spec.foilHighlight,
              '--tear-dir': tearDir,
              '--tear-color': tearVfx.color,
              '--tear-glow': tearVfx.glow,
            } as React.CSSProperties
          }
          onPointerMove={handlePackPointerMove}
          onPointerLeave={handlePackPointerLeave}
          onClick={handlePackClick}
          role="button"
          tabIndex={isBlocked ? -1 : 0}
          aria-disabled={isBlocked}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handlePackClick();
            }
          }}
        >
          {/* 爆开时根据本包最高稀有度释放的专属光环冲击波 */}
          <div className="pack-burst-aura" aria-hidden="true" />

          {/* 顶部物理双层金属铝箔封口 */}
          <div className="pack-seal-assembly">
            <canvas ref={sparkCanvasRef} style={sparkCanvasStyle} aria-hidden="true" />
            <div className="pack-seal-layer" style={intactSealStyle}>
              <div className="pack-crimp-top" />
              <div
                ref={stripRef}
                className="pack-tear-strip"
                onPointerDown={handleStripDown}
                onPointerMove={handleStripMove}
                onPointerUp={(e) => handleStripEnd(e, false)}
                onPointerCancel={(e) => handleStripEnd(e, true)}
              >
                <span className="pack-tear-label">⟷ 滑动撕开</span>
              </div>
            </div>
            <div className="pack-seal-layer is-torn" style={tornSealStyle}>
              <div className="pack-crimp-top" />
              <div className="pack-tear-strip" />
            </div>
            <div className="pack-seam-leak" style={leakStyle} />
          </div>

          {/* 暗黑烫金卡包主体 */}
          <div className="pack-body">
            <div className="pack-foil-sheen" />
            <div className="pack-top-meta">
              <span className="pack-badge-chip">{spec.badge}</span>
              <span className="pack-count-chip">×{count}</span>
            </div>

            <div className="pack-emblem-center">
              <div className="pack-crest-ring">
                {spec.countryCode ? (
                  <CountryFlag code={spec.countryCode} size="lg" title={spec.name} />
                ) : spec.category === 'champion' ? (
                  <Trophy size={32} />
                ) : spec.category === 'club' ? (
                  <Shield size={32} />
                ) : (
                  <Crown size={34} />
                )}
              </div>
              <div className="pack-title-cn">{spec.name}</div>
              <div className="pack-title-en">{spec.enName}</div>
              <p className="pack-subtitle">{spec.subtitle}</p>
            </div>

            <div className="pack-bottom-strip">
              <span>
                <Sparkles size={11} /> {spec.kind === 'theme' ? 'SPECIALTY' : 'HALL OF FAME'}
              </span>
              <span>{spec.cardCount} CARDS</span>
            </div>
          </div>
          <div className="pack-crimp-bottom" />
        </div>
      </div>

      {!hideInstruction && (
        <p className="pack-instruction">
          {isEmpty ? '卡包不足，请切换或前往市场' : '点击或滑动顶部撕开'}
        </p>
      )}
    </div>
  );
};
