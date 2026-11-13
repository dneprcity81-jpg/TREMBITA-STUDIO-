import React, { useRef, useState, useCallback } from 'react';

interface TouchFaderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (val: number) => void;
  accentColor?: string;
  height?: number; // in pixels
  label?: string;
  unit?: string;
}

export const TouchFader: React.FC<TouchFaderProps> = ({
  value,
  min,
  max,
  step = 0.01,
  onChange,
  accentColor = '#38bdf8',
  height = 96,
  label,
  unit = '',
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const calculateValueFromPointer = useCallback(
    (clientY: number) => {
      if (!trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      const relativeY = Math.max(0, Math.min(rect.bottom - clientY, rect.height));
      const percentage = relativeY / rect.height;
      const rawVal = min + percentage * (max - min);

      // Quantize to step
      const stepsCount = Math.round((rawVal - min) / step);
      const steppedVal = Math.max(min, Math.min(max, min + stepsCount * step));
      onChange(Number(steppedVal.toFixed(2)));
    },
    [min, max, step, onChange]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    calculateValueFromPointer(e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      calculateValueFromPointer(e.clientY);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  // 0% at bottom, 100% at top
  const fillPercent = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));

  return (
    <div className="flex flex-col items-center select-none touch-none py-1">
      {label && <span className="text-[10px] text-slate-400 font-mono mb-1">{label}</span>}

      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ height: `${height}px` }}
        className="w-8 flex items-center justify-center cursor-pointer relative py-1 touch-none"
      >
        {/* Track groove */}
        <div className="w-1.5 h-full bg-slate-800 rounded-full relative overflow-hidden">
          {/* Active fill from bottom up */}
          <div
            className="absolute bottom-0 left-0 right-0 rounded-full transition-all duration-75"
            style={{
              height: `${fillPercent}%`,
              backgroundColor: accentColor,
            }}
          />
        </div>

        {/* Fader Knob thumb with large touch target */}
        <div
          className={`absolute w-7 h-4 rounded-md shadow-lg border transition-transform duration-75 flex items-center justify-center pointer-events-none ${
            isDragging
              ? 'scale-110 bg-white border-cyan-400 shadow-cyan-500/50'
              : 'bg-slate-200 border-slate-600'
          }`}
          style={{
            bottom: `calc(${fillPercent}% - 8px)`,
          }}
        >
          {/* Center line notch */}
          <div className="w-3 h-0.5 bg-slate-900 rounded-full" />
        </div>
      </div>
    </div>
  );
};
