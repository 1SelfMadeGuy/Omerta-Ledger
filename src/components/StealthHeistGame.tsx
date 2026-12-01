import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  DoorOpen,
  Hammer,
  KeyRound,
  Radio,
  ShieldAlert,
} from 'lucide-react';
import type {CharacterEntity, HeistContract, HeistOutcome} from '../types/game';
import {playCoinChime, playStampSound, playStealthAlarm} from '../utils/audio';

interface StealthHeistGameProps {
  contract: HeistContract;
  operative: CharacterEntity;
  onFinish: (outcome: HeistOutcome) => void;
}

interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface GuardEntity {
  x: number;
  y: number;
  angle: number;
  speed: number;
  waypoints: {x: number; y: number}[];
  wpIndex: number;
  investigatePos: {x: number; y: number} | null;
  investigateTimer: number;
}

interface ObjectiveNode {
  id: string;
  label: string;
  x: number;
  y: number;
  progress: number; // 0..100
  completed: boolean;
  lootValue: number;
}

const ARENA_W = 640;
const ARENA_H = 420;

function buildBlueprint(difficulty: 1 | 2 | 3): {
  walls: WallRect[];
  guards: GuardEntity[];
  objectives: ObjectiveNode[];
  start: {x: number; y: number};
  exit: {x: number; y: number; r: number};
} {
  const walls: WallRect[] = [
    // Outer perimeter
    {x: 0, y: 0, w: ARENA_W, h: 16},
    {x: 0, y: ARENA_H - 16, w: ARENA_W, h: 16},
    {x: 0, y: 0, w: 16, h: ARENA_H},
    {x: ARENA_W - 16, y: 0, w: 16, h: ARENA_H},
    // Interior office walls & vaults
    {x: 140, y: 16, w: 18, h: 150},
    {x: 140, y: 245, w: 18, h: 159},
    {x: 295, y: 95, w: 18, h: 215},
    {x: 313, y: 95, w: 135, h: 18},
    {x: 455, y: 210, w: 169, h: 18},
    {x: 455, y: 210, w: 18, h: 110},
  ];

  const guards: GuardEntity[] = [
    {
      x: 220,
      y: 75,
      angle: Math.PI / 2,
      speed: 74 + difficulty * 10,
      waypoints: [
        {x: 220, y: 75},
        {x: 220, y: 345},
      ],
      wpIndex: 1,
      investigatePos: null,
      investigateTimer: 0,
    },
    {
      x: 380,
      y: 165,
      angle: 0,
      speed: 70 + difficulty * 12,
      waypoints: [
        {x: 365, y: 165},
        {x: 565, y: 165},
        {x: 565, y: 65},
        {x: 365, y: 65},
      ],
      wpIndex: 1,
      investigatePos: null,
      investigateTimer: 0,
    },
  ];

  if (difficulty >= 2) {
    guards.push({
      x: 545,
      y: 350,
      angle: Math.PI,
      speed: 78 + difficulty * 10,
      waypoints: [
        {x: 565, y: 355},
        {x: 365, y: 355},
      ],
      wpIndex: 1,
      investigatePos: null,
      investigateTimer: 0,
    });
  }

  const objectives: ObjectiveNode[] = [
    {
      id: 'obj_1',
      label: 'Primary Ledger Safe',
      x: 565,
      y: 65,
      progress: 0,
      completed: false,
      lootValue: 2200,
    },
    {
      id: 'obj_2',
      label: 'Wiretap Junction',
      x: 225,
      y: 355,
      progress: 0,
      completed: false,
      lootValue: 1800,
    },
  ];

  if (difficulty >= 2) {
    objectives.push({
      id: 'obj_3',
      label: 'Reserve Bullion Box',
      x: 555,
      y: 285,
      progress: 0,
      completed: false,
      lootValue: 2600,
    });
  }

  return {
    walls,
    guards,
    objectives,
    start: {x: 68, y: 210},
    exit: {x: 68, y: 210, r: 28},
  };
}

function circleIntersectsRect(cx: number, cy: number, r: number, rect: WallRect): boolean {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

function pointInWalls(x: number, y: number, walls: WallRect[]): boolean {
  for (const w of walls) {
    if (x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h) return true;
  }
  return false;
}

function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  walls: WallRect[],
): boolean {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(4, Math.ceil(dist / 8));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    if (pointInWalls(px, py, walls)) return false;
  }
  return true;
}

export const StealthHeistGame: React.FC<StealthHeistGameProps> = ({
  contract,
  operative,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const dpadRef = useRef<{dx: number; dy: number}>({dx: 0, dy: 0});
  const tapTargetRef = useRef<{x: number; y: number} | null>(null);
  const crackingRef = useRef(false);

  const [hudState, setHudState] = useState({
    suspicion: 0,
    alarmTriggered: false,
    lockdownTimer: 22,
    completedCount: 0,
    totalObjectives: contract.difficulty >= 2 ? 3 : 2,
    lootSecured: 0,
    nearObjectiveLabel: null as string | null,
    atExit: false,
    decoyCooldown: 0,
    loudBreaches: 0,
    finishedOutcome: null as HeistOutcome | null,
  });

  const simRef = useRef<{
    blueprint: ReturnType<typeof buildBlueprint>;
    player: {x: number; y: number; r: number};
    suspicion: number;
    maxSuspicion: number;
    loudBreaches: number;
    alarmTriggered: boolean;
    lockdownTimer: number;
    lootSecured: number;
    decoyCooldown: number;
    ripple: {x: number; y: number; r: number; alpha: number} | null;
    finished: boolean;
  } | null>(null);

  useEffect(() => {
    const bp = buildBlueprint(contract.difficulty);
    simRef.current = {
      blueprint: bp,
      player: {x: bp.start.x, y: bp.start.y, r: 11},
      suspicion: 0,
      maxSuspicion: 0,
      loudBreaches: 0,
      alarmTriggered: false,
      lockdownTimer: 22,
      lootSecured: 0,
      decoyCooldown: 0,
      ripple: null,
      finished: false,
    };

    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;
      if (e.key === ' ' || e.key.toLowerCase() === 'e') {
        crackingRef.current = true;
      }
      if (e.key.toLowerCase() === 'q') {
        triggerDecoy();
      }
      if (e.key.toLowerCase() === 'f') {
        triggerLoudBreach();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
      if (e.key === ' ' || e.key.toLowerCase() === 'e') {
        crackingRef.current = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let lastTime = performance.now();
    let hudTick = 0;

    const finishGame = (success: boolean, aborted: boolean) => {
      const sim = simRef.current;
      if (!sim || sim.finished) return;
      sim.finished = true;
      const completed = sim.blueprint.objectives.filter((o) => o.completed).length;
      const outcome: HeistOutcome = {
        contractId: contract.id,
        operativeId: operative.id,
        success,
        aborted,
        lootSecured: sim.lootSecured,
        objectivesCompleted: completed,
        totalObjectives: sim.blueprint.objectives.length,
        alarmTriggered: sim.alarmTriggered,
        loudBreaches: sim.loudBreaches,
        maxSuspicion: sim.maxSuspicion,
      };
      if (success) {
        playCoinChime();
      } else {
        playStealthAlarm();
      }
      setHudState((prev) => ({...prev, finishedOutcome: outcome}));
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const sim = simRef.current;
      const canvas = canvasRef.current;
      if (!sim || !canvas) return;
      if (sim.finished) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 1. Player Movement (Keyboard + D-Pad + Tap-to-Steer)
      let vx = dpadRef.current.dx;
      let vy = dpadRef.current.dy;
      if (keysRef.current['w'] || keysRef.current['arrowup']) vy -= 1;
      if (keysRef.current['s'] || keysRef.current['arrowdown']) vy += 1;
      if (keysRef.current['a'] || keysRef.current['arrowleft']) vx -= 1;
      if (keysRef.current['d'] || keysRef.current['arrowright']) vx += 1;

      if (vx === 0 && vy === 0 && tapTargetRef.current) {
        const dx = tapTargetRef.current.x - sim.player.x;
        const dy = tapTargetRef.current.y - sim.player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          vx = dx / dist;
          vy = dy / dist;
        } else {
          tapTargetRef.current = null;
        }
      } else if (vx !== 0 || vy !== 0) {
        tapTargetRef.current = null;
      }

      const len = Math.hypot(vx, vy);
      const playerSpeed = 132 + operative.stats.cunning * 2.2;
      if (len > 0) {
        const nx = (vx / len) * playerSpeed * dt;
        const ny = (vy / len) * playerSpeed * dt;

        const tryX = sim.player.x + nx;
        if (
          !sim.blueprint.walls.some((w) =>
            circleIntersectsRect(tryX, sim.player.y, sim.player.r, w),
          )
        ) {
          sim.player.x = tryX;
        }
        const tryY = sim.player.y + ny;
        if (
          !sim.blueprint.walls.some((w) =>
            circleIntersectsRect(sim.player.x, tryY, sim.player.r, w),
          )
        ) {
          sim.player.y = tryY;
        }
      }

      // 2. Objective Cracking
      let nearObj: ObjectiveNode | null = null;
      const crackRate = 38 + operative.stats.cunning * 2.5;
      for (const obj of sim.blueprint.objectives) {
        const dist = Math.hypot(sim.player.x - obj.x, sim.player.y - obj.y);
        if (dist < 34 && !obj.completed) {
          nearObj = obj;
          if (crackingRef.current) {
            obj.progress = Math.min(100, obj.progress + crackRate * dt);
            if (obj.progress >= 100) {
              obj.completed = true;
              sim.lootSecured += obj.lootValue;
              playCoinChime();
            }
          }
        }
      }

      // 3. Guards Patrol + Raycasted Vision Cones
      let spotted = false;
      const visionRange = 148;
      const halfCone = 0.46; // radians (~52 deg total FOV)

      for (const g of sim.blueprint.guards) {
        const speedMult = sim.alarmTriggered ? 1.35 : 1;
        let targetPt = g.waypoints[g.wpIndex];
        if (g.investigatePos && g.investigateTimer > 0) {
          targetPt = g.investigatePos;
          g.investigateTimer -= dt;
          if (g.investigateTimer <= 0) {
            g.investigatePos = null;
          }
        }

        const dx = targetPt.x - g.x;
        const dy = targetPt.y - g.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 6) {
          if (!g.investigatePos) {
            g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
          }
        } else {
          const desiredAngle = Math.atan2(dy, dx);
          g.angle = desiredAngle;
          g.x += (dx / dist) * g.speed * speedMult * dt;
          g.y += (dy / dist) * g.speed * speedMult * dt;
        }

        // Vision check against player
        const pdx = sim.player.x - g.x;
        const pdy = sim.player.y - g.y;
        const pDist = Math.hypot(pdx, pdy);
        if (pDist < visionRange) {
          let angleDiff = Math.atan2(pdy, pdx) - g.angle;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          if (
            Math.abs(angleDiff) < halfCone &&
            hasLineOfSight(g.x, g.y, sim.player.x, sim.player.y, sim.blueprint.walls)
          ) {
            spotted = true;
            if (sim.alarmTriggered) {
              g.investigatePos = {x: sim.player.x, y: sim.player.y};
              g.investigateTimer = 3.5;
            }
          }
        }
        if (pDist < 18) {
          // Guard caught operative physically
          finishGame(false, false);
          return;
        }
      }

      if (spotted) {
        sim.suspicion = Math.min(100, sim.suspicion + 75 * dt);
        sim.maxSuspicion = Math.max(sim.maxSuspicion, Math.round(sim.suspicion));
        if (sim.suspicion >= 100 && !sim.alarmTriggered) {
          sim.alarmTriggered = true;
          playStealthAlarm();
        }
      } else {
        sim.suspicion = Math.max(0, sim.suspicion - 24 * dt);
      }

      if (sim.alarmTriggered) {
        sim.lockdownTimer = Math.max(0, sim.lockdownTimer - dt);
        if (sim.lockdownTimer <= 0) {
          finishGame(false, false);
          return;
        }
      }

      if (sim.decoyCooldown > 0) {
        sim.decoyCooldown = Math.max(0, sim.decoyCooldown - dt);
      }
      if (sim.ripple) {
        sim.ripple.r += 110 * dt;
        sim.ripple.alpha -= 1.2 * dt;
        if (sim.ripple.alpha <= 0) sim.ripple = null;
      }

      // Check extraction zone
      const completedCount = sim.blueprint.objectives.filter((o) => o.completed).length;
      const distExit = Math.hypot(
        sim.player.x - sim.blueprint.exit.x,
        sim.player.y - sim.blueprint.exit.y,
      );
      const atExit = distExit <= sim.blueprint.exit.r;
      if (atExit && completedCount === sim.blueprint.objectives.length) {
        finishGame(true, false);
        return;
      }

      // 4. Render Blueprint Scene
      ctx.fillStyle = '#FAF5E8';
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);

      // Subtle architectural grid
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < ARENA_W; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, ARENA_H);
        ctx.stroke();
      }
      for (let gy = 0; gy < ARENA_H; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(ARENA_W, gy);
        ctx.stroke();
      }

      // Extraction Zone
      ctx.fillStyle =
        completedCount > 0 ? 'rgba(35, 94, 74, 0.18)' : 'rgba(154, 110, 39, 0.12)';
      ctx.beginPath();
      ctx.arc(sim.blueprint.exit.x, sim.blueprint.exit.y, sim.blueprint.exit.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = completedCount > 0 ? '#235E4A' : '#9A6E27';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#1C1917';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('EXIT', sim.blueprint.exit.x, sim.blueprint.exit.y + 3);

      // Decoy Sound Ripple
      if (sim.ripple) {
        ctx.strokeStyle = `rgba(154, 110, 39, ${sim.ripple.alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sim.ripple.x, sim.ripple.y, sim.ripple.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Guard Vision Cones (raycasted polygon)
      for (const g of sim.blueprint.guards) {
        ctx.fillStyle = sim.alarmTriggered
          ? 'rgba(139, 30, 30, 0.28)'
          : 'rgba(139, 30, 30, 0.16)';
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        const rays = 18;
        for (let r = 0; r <= rays; r++) {
          const rayAngle = g.angle - halfCone + (r / rays) * halfCone * 2;
          let rx = g.x;
          let ry = g.y;
          for (let d = 6; d <= visionRange; d += 8) {
            const tx = g.x + Math.cos(rayAngle) * d;
            const ty = g.y + Math.sin(rayAngle) * d;
            if (pointInWalls(tx, ty, sim.blueprint.walls)) break;
            rx = tx;
            ry = ty;
          }
          ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.fill();
      }

      // Walls
      ctx.fillStyle = '#1C1917';
      for (const w of sim.blueprint.walls) {
        ctx.fillRect(w.x, w.y, w.w, w.h);
      }

      // Objectives
      for (const obj of sim.blueprint.objectives) {
        ctx.fillStyle = obj.completed ? '#235E4A' : '#9A6E27';
        ctx.beginPath();
        ctx.arc(obj.x, obj.y, 10, 0, Math.PI * 2);
        ctx.fill();
        if (!obj.completed && obj.progress > 0) {
          ctx.strokeStyle = '#8B1E1E';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(
            obj.x,
            obj.y,
            15,
            -Math.PI / 2,
            -Math.PI / 2 + (obj.progress / 100) * Math.PI * 2,
          );
          ctx.stroke();
        }
        ctx.fillStyle = '#1C1917';
        ctx.font = '600 9px "DM Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(obj.completed ? 'SECURED' : obj.label, obj.x, obj.y - 16);
      }

      // Guards
      for (const g of sim.blueprint.guards) {
        ctx.fillStyle = '#8B1E1E';
        ctx.beginPath();
        ctx.arc(g.x, g.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FAF5E8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Player Operative
      ctx.fillStyle = '#1C1917';
      ctx.beginPath();
      ctx.arc(sim.player.x, sim.player.y, sim.player.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9A6E27';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      hudTick += dt;
      if (hudTick >= 0.08) {
        hudTick = 0;
        setHudState((prev) => ({
          ...prev,
          suspicion: Math.round(sim.suspicion),
          alarmTriggered: sim.alarmTriggered,
          lockdownTimer: Math.ceil(sim.lockdownTimer),
          completedCount,
          lootSecured: sim.lootSecured,
          nearObjectiveLabel: nearObj ? nearObj.label : null,
          atExit,
          decoyCooldown: Math.ceil(sim.decoyCooldown),
          loudBreaches: sim.loudBreaches,
        }));
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [contract, operative]);

  const triggerDecoy = () => {
    const sim = simRef.current;
    if (!sim || sim.decoyCooldown > 0 || sim.finished) return;
    sim.decoyCooldown = 6;
    sim.ripple = {x: sim.player.x, y: sim.player.y, r: 10, alpha: 1};
    playStampSound();
    for (const g of sim.blueprint.guards) {
      if (Math.hypot(g.x - sim.player.x, g.y - sim.player.y) < 250) {
        g.investigatePos = {x: sim.player.x, y: sim.player.y};
        g.investigateTimer = 4.5;
      }
    }
  };

  const triggerLoudBreach = () => {
    const sim = simRef.current;
    if (!sim || sim.finished) return;
    const nearObj = sim.blueprint.objectives.find(
      (obj) =>
        !obj.completed &&
        Math.hypot(sim.player.x - obj.x, sim.player.y - obj.y) < 34,
    );
    if (!nearObj) return;

    sim.loudBreaches += 1;
    nearObj.progress = Math.min(100, nearObj.progress + 55);
    if (nearObj.progress >= 100) {
      nearObj.completed = true;
      sim.lootSecured += nearObj.lootValue;
      playCoinChime();
    } else {
      playStampSound();
    }

    sim.suspicion = Math.min(100, sim.suspicion + 28);
    sim.maxSuspicion = Math.max(sim.maxSuspicion, Math.round(sim.suspicion));
    if (sim.suspicion >= 100 && !sim.alarmTriggered) {
      sim.alarmTriggered = true;
      playStealthAlarm();
    }

    sim.ripple = {x: nearObj.x, y: nearObj.y, r: 14, alpha: 1};
    for (const g of sim.blueprint.guards) {
      if (Math.hypot(g.x - nearObj.x, g.y - nearObj.y) < 340) {
        g.investigatePos = {x: nearObj.x, y: nearObj.y};
        g.investigateTimer = 5.5;
      }
    }

    const completedCount = sim.blueprint.objectives.filter((o) => o.completed).length;
    setHudState((prev) => ({
      ...prev,
      suspicion: Math.round(sim.suspicion),
      alarmTriggered: sim.alarmTriggered,
      completedCount,
      lootSecured: sim.lootSecured,
      nearObjectiveLabel: nearObj.completed ? null : nearObj.label,
      loudBreaches: sim.loudBreaches,
    }));
  };

  const handleExtractEarly = () => {
    const sim = simRef.current;
    if (!sim || sim.finished) return;
    const completed = sim.blueprint.objectives.filter((o) => o.completed).length;
    const outcome: HeistOutcome = {
      contractId: contract.id,
      operativeId: operative.id,
      success: completed > 0,
      aborted: completed === 0,
      lootSecured: sim.lootSecured,
      objectivesCompleted: completed,
      totalObjectives: sim.blueprint.objectives.length,
      alarmTriggered: sim.alarmTriggered,
      loudBreaches: sim.loudBreaches,
      maxSuspicion: sim.maxSuspicion,
    };
    sim.finished = true;
    onFinish(outcome);
  };

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * ARENA_W;
    const y = ((e.clientY - rect.top) / rect.height) * ARENA_H;
    tapTargetRef.current = {x, y};
  };

  const setDir = (dx: number, dy: number) => {
    dpadRef.current = {dx, dy};
  };

  return (
    <div className="paper-grain min-h-screen flex flex-col justify-between p-3 sm:p-5">
      {/* Top Blueprint HUD */}
      <header className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] px-4 py-2.5">
        <div>
          <div className="font-ledger text-[11px] text-[#8B1E1E]">
            {contract.missionType.toUpperCase()} · {operative.name}
          </div>
          <h2 className="font-display text-base font-bold text-[#1C1917]">
            {contract.title}
          </h2>
        </div>

        <div className="flex items-center gap-4 font-ledger text-xs">
          <div>
            Targets {hudState.completedCount}/{hudState.totalObjectives}
          </div>
          <div className={hudState.alarmTriggered ? 'font-bold text-[#8B1E1E]' : ''}>
            {hudState.alarmTriggered
              ? `LOCKDOWN ${hudState.lockdownTimer}s`
              : `Suspicion ${hudState.suspicion}%`}
          </div>
          <button
            type="button"
            onClick={handleExtractEarly}
            className="min-h-[40px] rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0]"
          >
            {hudState.completedCount > 0 && hudState.atExit ? 'Extract' : 'Abort'}
          </button>
        </div>
      </header>

      {/* Blueprint Canvas */}
      <div className="mx-auto my-3 w-full max-w-4xl">
        <div className="overflow-hidden rounded-xl border-2 border-[#1C1917] bg-[#FAF5E8] shadow-md">
          <canvas
            ref={canvasRef}
            width={ARENA_W}
            height={ARENA_H}
            onPointerDown={handleCanvasPointer}
            className="block w-full h-auto touch-none cursor-crosshair"
          />
        </div>
        <p className="mt-1.5 text-center text-xs text-[#57534E]">
          Tap blueprint or use D-Pad / WASD to move · Hold Crack near gold nodes · Return to EXIT
        </p>
      </div>

      {/* Mobile Ergonomic Controls Footer */}
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-3">
        {/* Virtual Thumb D-Pad */}
        <div className="grid grid-cols-3 gap-1">
          <div />
          <button
            type="button"
            aria-label="Move Up"
            onPointerDown={() => setDir(0, -1)}
            onPointerUp={() => setDir(0, 0)}
            onPointerLeave={() => setDir(0, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] active:bg-[#E6DAC0]"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Move Left"
            onPointerDown={() => setDir(-1, 0)}
            onPointerUp={() => setDir(0, 0)}
            onPointerLeave={() => setDir(0, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] active:bg-[#E6DAC0]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Move Down"
            onPointerDown={() => setDir(0, 1)}
            onPointerUp={() => setDir(0, 0)}
            onPointerLeave={() => setDir(0, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] active:bg-[#E6DAC0]"
          >
            <ArrowDown className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Move Right"
            onPointerDown={() => setDir(1, 0)}
            onPointerUp={() => setDir(0, 0)}
            onPointerLeave={() => setDir(0, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] active:bg-[#E6DAC0]"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>

        {/* Right Thumb Action Buttons */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={hudState.decoyCooldown > 0}
            onClick={triggerDecoy}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-4 py-2 text-xs font-semibold text-[#1C1917] active:bg-[#E6DAC0] disabled:opacity-45"
          >
            <Radio className="h-4 w-4 text-[#9A6E27]" />
            <span>
              {hudState.decoyCooldown > 0
                ? `Decoy (${hudState.decoyCooldown}s)`
                : 'Lure Guard (Q)'}
            </span>
          </button>

          {hudState.nearObjectiveLabel && (
            <button
              type="button"
              onClick={triggerLoudBreach}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#8B1E1E] bg-[#F2EAD7] px-4 py-2 text-xs font-semibold text-[#8B1E1E] active:bg-[#E6DAC0]"
            >
              <Hammer className="h-4 w-4" />
              <span>Force Lock (Loud · +6 Notor.)</span>
            </button>
          )}

          {hudState.atExit && hudState.completedCount > 0 ? (
            <button
              type="button"
              onClick={handleExtractEarly}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#235E4A] px-5 py-2 text-xs font-semibold text-[#FAF5E8]"
            >
              <DoorOpen className="h-4 w-4" />
              <span>Extract Now</span>
            </button>
          ) : (
            <button
              type="button"
              onPointerDown={() => {
                crackingRef.current = true;
              }}
              onPointerUp={() => {
                crackingRef.current = false;
              }}
              onPointerLeave={() => {
                crackingRef.current = false;
              }}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-lg px-5 py-2 text-xs font-semibold text-[#FAF5E8] ${
                hudState.nearObjectiveLabel
                  ? 'bg-[#8B1E1E] active:bg-[#701616]'
                  : 'bg-[#1C1917]/65'
              }`}
            >
              <KeyRound className="h-4 w-4" />
              <span>
                {hudState.nearObjectiveLabel
                  ? `Hold to Crack: ${hudState.nearObjectiveLabel}`
                  : 'Hold Near Safe (Space)'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* End-of-Heist Summary Modal */}
      {hudState.finishedOutcome && (() => {
        const out = hudState.finishedOutcome;
        const notorietyDelta = out.success
          ? 4 +
            (out.alarmTriggered ? 12 : 0) +
            out.loudBreaches * 6 +
            (!out.alarmTriggered && out.maxSuspicion >= 60 ? 4 : 0)
          : out.aborted
            ? out.alarmTriggered
              ? 9
              : 2
            : 18 + out.loudBreaches * 4;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-2xl border border-[#1C1917]/25 bg-[#FAF5E8] p-6 shadow-2xl">
              <div className="flex items-center gap-2 font-ledger text-xs font-semibold">
                {out.success ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-[#235E4A]" />
                    <span className="text-[#235E4A]">EXTRACTION COMPLETE</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="h-4 w-4 text-[#8B1E1E]" />
                    <span className="text-[#8B1E1E]">OPERATION COMPROMISED</span>
                  </>
                )}
              </div>

              <h3 className="mt-2 font-display text-2xl font-bold text-[#1C1917]">
                {out.success
                  ? 'Blueprint Objective Secured'
                  : 'Guards Sealed the Perimeter'}
              </h3>

              <dl className="mt-4 grid grid-cols-3 gap-3 border-y border-[#1C1917]/12 py-3 font-ledger text-xs">
                <div>
                  <dt className="text-[#57534E]">Objectives</dt>
                  <dd className="text-sm font-bold text-[#1C1917]">
                    {out.objectivesCompleted} / {out.totalObjectives}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#57534E]">Vault Loot</dt>
                  <dd className="text-sm font-bold text-[#235E4A]">
                    +${out.lootSecured.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#57534E]">Notoriety</dt>
                  <dd
                    className={`text-sm font-bold ${
                      notorietyDelta >= 12 ? 'text-[#8B1E1E]' : 'text-[#9A6E27]'
                    }`}
                  >
                    +{notorietyDelta}%
                  </dd>
                </div>
              </dl>

              <p className="mt-2 font-ledger text-[11px] text-[#57534E]">
                Alarm: {out.alarmTriggered ? 'Tripped' : 'Silent'} · Loud Breaches:{' '}
                {out.loudBreaches} · Peak Suspicion: {out.maxSuspicion}%
              </p>

              <button
                type="button"
                onClick={() => onFinish(out)}
                className="mt-5 min-h-[48px] w-full rounded-lg bg-[#8B1E1E] px-4 py-2.5 text-sm font-semibold text-[#FAF5E8] hover:bg-[#701616]"
              >
                Return to Syndicate Ledger
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
