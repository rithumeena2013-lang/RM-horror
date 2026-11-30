import React, { useRef, useState } from 'react';
import { Backpack, Crosshair, EyeOff, Flashlight, Hand, Zap } from 'lucide-react';

interface MobileControlsProps {
  visible: boolean;
  flashlightOn: boolean;
  isCrouching: boolean;
  isRunning: boolean;
  isHiding: boolean;
  gunAssembled: boolean;
  interactPrompt: string | null;
  onJoystick: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onToggleRun: (running: boolean) => void;
  onToggleCrouch: () => void;
  onToggleFlashlight: () => void;
  onInteract: () => void;
  onShoot: () => void;
  onOpenInventory: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  visible,
  flashlightOn,
  isCrouching,
  isRunning,
  isHiding,
  gunAssembled,
  interactPrompt,
  onJoystick,
  onLookDelta,
  onToggleRun,
  onToggleCrouch,
  onToggleFlashlight,
  onInteract,
  onShoot,
  onOpenInventory,
}) => {
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number } | null>(null);
  const lookPointerId = useRef<number | null>(null);

  if (!visible) return null;

  const maxRadius = 42;

  const safeCapture = (el: HTMLElement, pointerId: number) => {
    try {
      if (!el.hasPointerCapture?.(pointerId)) {
        el.setPointerCapture(pointerId);
      }
    } catch {
      // Synthetic or ended pointers cannot be captured; fall back cleanly without crashing
    }
  };

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    joyPointerId.current = e.pointerId;
    safeCapture(e.currentTarget, e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    if (!joyOrigin.current) return;
    let dx = cx - joyOrigin.current.x;
    let dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobPos({ x: dx, y: dy });
    onJoystick(dx / maxRadius, dy / maxRadius);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyOrigin.current && joyPointerId.current === e.pointerId) {
      updateJoy(e.clientX, e.clientY);
    }
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null && joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    joyOrigin.current = null;
    setKnobPos({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  const handleRunStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    safeCapture(e.currentTarget, e.pointerId);
    onToggleRun(true);
  };

  const handleRunEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onToggleRun(false);
  };

  const handleLookStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current === e.pointerId) return;
    lookPointerId.current = e.pointerId;
    safeCapture(e.currentTarget, e.pointerId);
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!lookLast.current || lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx * 1.45, dy * 1.45);
  };

  const handleLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null && lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
    lookLast.current = null;
  };

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="pointer-events-none fixed inset-0 z-20 flex items-end justify-between p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-6"
    >
      {/* Full-viewport touch camera rotation surface (controls sit above at z-20) */}
      <div
        onPointerDown={handleLookStart}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
        className="pointer-events-auto fixed inset-0 z-10 touch-none"
        aria-label="Touch Camera Rotation"
      />

      {/* Left Virtual Analog Joystick */}
      <div
        onPointerDown={handleJoyStart}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        className="pointer-events-auto relative z-20 flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/25 bg-[#080a0e]/75 sm:h-28 sm:w-28"
        aria-label="Movement Joystick"
      >
        <div
          className="h-11 w-11 rounded-full border border-[#e7e2d8]/45 bg-[#e7e2d8]/25 will-change-transform sm:h-12 sm:w-12"
          style={{ transform: `translate3d(${knobPos.x}px, ${knobPos.y}px, 0)` }}
        />
      </div>

      {/* Right Action Cluster (>= 44px touch targets) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto relative z-20 flex flex-col items-end gap-2"
      >
        {gunAssembled && !isHiding && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onShoot();
            }}
            className="flex min-h-[48px] touch-none items-center gap-2 rounded-lg border border-sky-400/75 bg-red-900/90 px-4 py-2.5 text-xs font-bold tracking-wider text-white shadow-[0_0_20px_rgba(56,189,248,0.35)] whitespace-nowrap active:scale-95"
          >
            <Crosshair className="h-4 w-4 text-sky-300" />
            SHOOT ∞
          </button>
        )}

        {interactPrompt && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            className="flex min-h-[44px] touch-none items-center gap-2 rounded-lg border border-amber-500/60 bg-amber-950/90 px-3.5 py-2 text-xs font-semibold text-amber-100 whitespace-nowrap"
          >
            <Hand className="h-4 w-4 text-amber-400" />
            {interactPrompt}
          </button>
        )}

        <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
          <button
            type="button"
            onPointerDown={handleRunStart}
            onPointerUp={handleRunEnd}
            onPointerCancel={handleRunEnd}
            onPointerLeave={handleRunEnd}
            className={`flex min-h-[44px] min-w-[72px] touch-none items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap sm:min-w-[78px] sm:px-3 ${
              isRunning
                ? 'border-red-500 bg-red-950/90 text-red-100'
                : 'border-white/15 bg-[#080a0e]/85 text-[#e7e2d8]'
            }`}
          >
            <Zap className="h-4 w-4" />
            Run
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCrouch();
            }}
            className={`flex min-h-[44px] min-w-[72px] touch-none items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap sm:min-w-[78px] sm:px-3 ${
              isCrouching
                ? 'border-amber-500 bg-amber-950/90 text-amber-100'
                : 'border-white/15 bg-[#080a0e]/85 text-[#e7e2d8]'
            }`}
          >
            <EyeOff className="h-4 w-4" />
            {isHiding ? 'Hiding' : 'Crouch'}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFlashlight();
            }}
            className={`flex min-h-[44px] min-w-[72px] touch-none items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap sm:min-w-[78px] sm:px-3 ${
              flashlightOn
                ? 'border-amber-400/70 bg-amber-950/80 text-amber-100'
                : 'border-white/15 bg-[#080a0e]/85 text-[#e7e2d8]'
            }`}
          >
            <Flashlight className="h-4 w-4" />
            Light
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenInventory();
            }}
            className="flex min-h-[44px] min-w-[72px] touch-none items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#080a0e]/85 px-2.5 text-xs font-medium text-[#e7e2d8] whitespace-nowrap sm:min-w-[78px] sm:px-3"
          >
            <Backpack className="h-4 w-4" />
            Items
          </button>
        </div>
      </div>
    </div>
  );
};
