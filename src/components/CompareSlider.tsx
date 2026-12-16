import React, { useRef, useState } from 'react';
import { Columns2, SlidersHorizontal } from 'lucide-react';

interface CompareSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeScore: number;
  afterScore: number;
  url: string;
}

export const CompareSlider: React.FC<CompareSliderProps> = ({
  beforeUrl,
  afterUrl,
  beforeScore,
  afterScore,
  url,
}) => {
  const [mode, setMode] = useState<'slider' | 'split'>('slider');
  const [position, setPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(4, Math.min(96, pct)));
  };

  return (
    <div className="border border-[#e4e4e7] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e4e7] bg-[#fafafa] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="font-mono-tech text-[11px] font-medium uppercase tracking-[0.14em] text-[#71717a]">
            LIVE BROWSER PROOF
          </span>
          <span className="text-[#d4d4d8]">/</span>
          <span className="font-mono-tech max-w-[260px] truncate text-xs text-[#0a0a0a] sm:max-w-[420px]">
            {url}
          </span>
        </div>

        <div className="inline-flex border border-[#e4e4e7] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setMode('slider')}
            className={`font-mono-tech inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] uppercase tracking-wider transition ${
              mode === 'slider' ? 'bg-[#0a0a0a] text-white' : 'text-[#52525b] hover:text-[#0a0a0a]'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            Slider
          </button>
          <button
            type="button"
            onClick={() => setMode('split')}
            className={`font-mono-tech inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] uppercase tracking-wider transition ${
              mode === 'split' ? 'bg-[#0a0a0a] text-white' : 'text-[#52525b] hover:text-[#0a0a0a]'
            }`}
          >
            <Columns2 className="h-3 w-3" />
            Side-by-Side
          </button>
        </div>
      </div>

      {mode === 'slider' ? (
        <div
          ref={containerRef}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateFromClientX(e.clientX);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          className="relative aspect-[16/10] w-full cursor-ew-resize select-none overflow-hidden bg-[#f4f4f5]"
        >
          {/* After image (base layer) */}
          <img
            src={afterUrl}
            alt="After LiveFix patch"
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover object-top"
          />

          {/* Before image (clipped left side) */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          >
            <img
              src={beforeUrl}
              alt="Before LiveFix patch"
              draggable={false}
              className="h-full w-full object-cover object-top"
            />
          </div>

          {/* Badges */}
          <div className="font-mono-tech pointer-events-none absolute left-3 top-3 border border-[#0a0a0a]/15 bg-white/95 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-[#0a0a0a]">
            Before · {beforeScore}/100
          </div>
          <div className="font-mono-tech pointer-events-none absolute right-3 top-3 border border-[#0a0a0a] bg-[#d4f22e] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#0a0a0a]">
            After Patch · {afterScore}/100
          </div>

          {/* Vertical divider + handle */}
          <div
            className="pointer-events-none absolute inset-y-0 w-[2px] bg-[#0a0a0a]"
            style={{ left: `${position}%` }}
          >
            <div className="font-mono-tech absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-[#0a0a0a] bg-[#d4f22e] text-[11px] font-semibold text-[#0a0a0a] shadow-sm">
              ⇄
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 divide-y divide-[#e4e4e7] md:grid-cols-2 md:divide-x md:divide-y-0">
          <div className="bg-[#fafafa] p-3">
            <div className="font-mono-tech mb-2 flex items-center justify-between text-[11px] uppercase tracking-wider text-[#52525b]">
              <span>Before Scan</span>
              <span className="font-semibold text-[#0a0a0a]">{beforeScore}/100</span>
            </div>
            <img
              src={beforeUrl}
              alt="Before LiveFix patch"
              className="aspect-[16/10] w-full border border-[#e4e4e7] object-cover object-top"
            />
          </div>
          <div className="bg-[#fafafa] p-3">
            <div className="font-mono-tech mb-2 flex items-center justify-between text-[11px] uppercase tracking-wider text-[#0a0a0a]">
              <span>After LiveFix Patch</span>
              <span className="bg-[#d4f22e] px-1.5 py-0.5 font-semibold text-[#0a0a0a]">
                {afterScore}/100
              </span>
            </div>
            <img
              src={afterUrl}
              alt="After LiveFix patch"
              className="aspect-[16/10] w-full border border-[#0a0a0a] object-cover object-top"
            />
          </div>
        </div>
      )}
    </div>
  );
};
