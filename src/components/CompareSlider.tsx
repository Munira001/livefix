import React, { useRef, useState } from 'react';
import type { ViewportMode } from '../types';

interface CompareSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeScore: number;
  afterScore: number;
  url: string;
  viewport: ViewportMode;
}

export const CompareSlider: React.FC<CompareSliderProps> = ({
  beforeUrl,
  afterUrl,
  beforeScore,
  afterScore,
  url,
  viewport,
}) => {
  const [mode, setMode] = useState<'slider' | 'split'>('slider');
  const [position, setPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const isMobile = viewport === 'mobile';

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(4, Math.min(96, pct)));
  };

  return (
    <div className="border border-[#e5e5e5] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e5e5] px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#8f8f8f]">
            {isMobile ? 'MOBILE 390×844' : 'DESKTOP 1280×800'}
          </span>
          <span className="text-[#e5e5e5]">/</span>
          <span className="font-mono-tech max-w-[240px] truncate text-xs text-[#0a0a0a] sm:max-w-[440px]">
            {url}
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <button
            type="button"
            onClick={() => setMode('slider')}
            className={`font-mono-tech text-[11px] uppercase tracking-[0.12em] transition ${
              mode === 'slider' ? 'text-[#0a0a0a] underline underline-offset-4' : 'text-[#8f8f8f] hover:text-[#0a0a0a]'
            }`}
          >
            Slider
          </button>
          <button
            type="button"
            onClick={() => setMode('split')}
            className={`font-mono-tech text-[11px] uppercase tracking-[0.12em] transition ${
              mode === 'split' ? 'text-[#0a0a0a] underline underline-offset-4' : 'text-[#8f8f8f] hover:text-[#0a0a0a]'
            }`}
          >
            Side-by-Side
          </button>
        </div>
      </div>

      {mode === 'slider' ? (
        <div className="flex justify-center bg-[#fafafa] p-4 sm:p-6">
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
            className={`relative cursor-ew-resize select-none overflow-hidden border border-[#e5e5e5] bg-white ${
              isMobile ? 'aspect-[390/760] w-full max-w-[360px]' : 'aspect-[16/10] w-full'
            }`}
          >
            <img
              src={afterUrl}
              alt="After LiveFix patch"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover object-top"
            />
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

            <div className="font-mono-tech pointer-events-none absolute left-3 top-3 border border-[#e5e5e5] bg-white/95 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-[#0a0a0a]">
              Before · {beforeScore}
            </div>
            <div className="font-mono-tech pointer-events-none absolute right-3 top-3 bg-[#d4f22e] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[#0a0a0a]">
              After · {afterScore}
            </div>

            <div
              className="pointer-events-none absolute inset-y-0 w-px bg-[#0a0a0a]"
              style={{ left: `${position}%` }}
            >
              <div className="font-mono-tech absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-[#0a0a0a] bg-[#d4f22e] text-[11px] text-[#0a0a0a]">
                ⇄
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 divide-y divide-[#e5e5e5] bg-[#fafafa] md:grid-cols-2 md:divide-x md:divide-y-0">
          <div className="flex flex-col items-center p-5">
            <div className="font-mono-tech mb-2.5 flex w-full items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#666666]">
              <span>Before</span>
              <span className="text-[#0a0a0a]">{beforeScore}/100</span>
            </div>
            <img
              src={beforeUrl}
              alt="Before LiveFix patch"
              className={`border border-[#e5e5e5] object-cover object-top ${
                isMobile ? 'aspect-[390/760] w-full max-w-[300px]' : 'aspect-[16/10] w-full'
              }`}
            />
          </div>
          <div className="flex flex-col items-center p-5">
            <div className="font-mono-tech mb-2.5 flex w-full items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#0a0a0a]">
              <span>After LiveFix</span>
              <span className="bg-[#d4f22e] px-1.5 py-0.5 text-[#0a0a0a]">{afterScore}/100</span>
            </div>
            <img
              src={afterUrl}
              alt="After LiveFix patch"
              className={`border border-[#0a0a0a] object-cover object-top ${
                isMobile ? 'aspect-[390/760] w-full max-w-[300px]' : 'aspect-[16/10] w-full'
              }`}
            />
          </div>
        </div>
      )}
    </div>
  );
};
