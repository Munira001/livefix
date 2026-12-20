import React, { useRef, useState } from 'react';
import { Lock } from 'lucide-react';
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
  let displayHost = url;
  try {
    displayHost = new URL(url).hostname;
  } catch {
    // keep raw url
  }

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(4, Math.min(96, pct)));
  };

  const renderInteractiveCanvas = (aspectClass: string) => (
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
      className={`relative w-full cursor-ew-resize select-none overflow-hidden bg-white ${aspectClass}`}
    >
      {/* After layer */}
      <img
        src={afterUrl}
        alt="After LiveFix patch"
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover object-top"
      />
      {/* Before layer clipped */}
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

      {/* Floating glass badges */}
      <div className="font-mono-tech pointer-events-none absolute left-3 top-3 rounded-full border border-black/10 bg-white/90 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#0a0a0a] shadow-sm backdrop-blur-md">
        Before · {beforeScore}
      </div>
      <div className="font-mono-tech pointer-events-none absolute right-3 top-3 rounded-full border border-black/15 bg-[#d4f22e]/95 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0a0a0a] shadow-sm backdrop-blur-md">
        After · {afterScore}
      </div>

      {/* Precision divider & circular handle */}
      <div
        className="pointer-events-none absolute inset-y-0 w-[2px] bg-[#0a0a0a]/85 shadow-[0_0_12px_rgba(0,0,0,0.25)]"
        style={{ left: `${position}%` }}
      >
        <div className="font-mono-tech absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#d4f22e] text-xs font-semibold text-[#0a0a0a] shadow-[0_6px_20px_rgba(0,0,0,0.22)]">
          ⇄
        </div>
      </div>
    </div>
  );

  return (
    <div className="rounded-2xl border border-[#e5e5e5] bg-[#f5f5f7] p-4 sm:p-8">
      {/* Clean stage header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="font-mono-tech rounded-full bg-white px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[#0a0a0a] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            {isMobile ? 'iPhone 15 Pro · 390×844' : 'MacBook Studio · 1280×800'}
          </span>
          <span className="hidden text-xs text-[#666666] sm:inline">
            Drag slider to compare real Before vs. After renders
          </span>
        </div>

        <div className="inline-flex rounded-full border border-[#e2e2e5] bg-white p-0.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <button
            type="button"
            onClick={() => setMode('slider')}
            className={`font-mono-tech rounded-full px-3.5 py-1 text-[10px] uppercase tracking-[0.12em] transition ${
              mode === 'slider' ? 'bg-[#0a0a0a] text-white' : 'text-[#666666] hover:text-[#0a0a0a]'
            }`}
          >
            Interactive Slider
          </button>
          <button
            type="button"
            onClick={() => setMode('split')}
            className={`font-mono-tech rounded-full px-3.5 py-1 text-[10px] uppercase tracking-[0.12em] transition ${
              mode === 'split' ? 'bg-[#0a0a0a] text-white' : 'text-[#666666] hover:text-[#0a0a0a]'
            }`}
          >
            Side-by-Side
          </button>
        </div>
      </div>

      {/* Mode 1: Interactive Slider inside MacBook or Titanium iPhone frame */}
      {mode === 'slider' ? (
        isMobile ? (
          <div className="flex justify-center py-2">
            {/* Titanium iPhone 15 Pro Bezel */}
            <div className="relative w-full max-w-[340px] rounded-[48px] border-[3px] border-[#3a3a3f] bg-[#111113] p-[11px] shadow-[0_30px_70px_-15px_rgba(0,0,0,0.32)]">
              <div className="overflow-hidden rounded-[38px] bg-white">
                {/* iOS Status Bar + Dynamic Island */}
                <div className="relative flex h-11 items-center justify-between bg-white px-6 text-[11px] font-semibold text-[#0a0a0a]">
                  <span>9:41</span>
                  <div className="h-[22px] w-[88px] rounded-full bg-[#0a0a0a]" />
                  <div className="flex items-center gap-1">
                    <span className="inline-block h-2 w-2 rounded-full bg-[#0a0a0a]" />
                    <span className="inline-block h-2.5 w-4 rounded-[3px] border border-[#0a0a0a] p-[1px]">
                      <span className="block h-full w-full rounded-[1px] bg-[#0a0a0a]" />
                    </span>
                  </div>
                </div>

                {/* Live Before/After Slider */}
                {renderInteractiveCanvas('aspect-[390/700]')}

                {/* iOS Safari Bottom URL Bar + Home Indicator */}
                <div className="border-t border-[#ececef] bg-[#fafafa] px-5 pb-2.5 pt-2">
                  <div className="flex items-center justify-center gap-1.5 rounded-xl bg-[#ededf0] py-1.5 text-[11px] text-[#52525b]">
                    <Lock className="h-2.5 w-2.5" />
                    <span className="truncate font-medium">{displayHost}</span>
                  </div>
                  <div className="mx-auto mt-2.5 h-1 w-28 rounded-full bg-[#0a0a0a]/80" />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-[920px]">
            {/* MacBook Pro Lid Bezel */}
            <div className="rounded-t-[20px] border border-[#2a2a2e] bg-[#141416] p-2.5 pb-3 shadow-[0_28px_70px_-18px_rgba(0,0,0,0.3)] sm:p-3.5">
              {/* Camera dot */}
              <div className="mx-auto mb-2 h-1.5 w-1.5 rounded-full bg-[#2e2e33]" />
              <div className="overflow-hidden rounded-[10px] border border-white/10 bg-white">
                {/* Sleek Browser Chrome */}
                <div className="flex h-9 items-center justify-between border-b border-[#e5e5e7] bg-[#f7f7f8] px-3.5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                  </div>
                  <div className="flex max-w-[340px] flex-1 items-center justify-center gap-1.5 rounded-md border border-[#e4e4e7] bg-white px-3 py-1 text-[11px] text-[#52525b]">
                    <Lock className="h-2.5 w-2.5 shrink-0 text-[#71717a]" />
                    <span className="truncate">{url}</span>
                  </div>
                  <div className="w-12" />
                </div>

                {/* Live Before/After Slider */}
                {renderInteractiveCanvas('aspect-[16/10]')}
              </div>
            </div>
            {/* Machined Aluminum MacBook Base */}
            <div className="relative mx-auto h-3.5 w-[104%] -translate-x-[2%] rounded-b-xl bg-gradient-to-b from-[#d4d4d8] via-[#e4e4e7] to-[#a1a1aa] shadow-[0_12px_28px_-10px_rgba(0,0,0,0.28)]">
              <div className="mx-auto h-1.5 w-24 rounded-b-md bg-[#a1a1aa]/80" />
            </div>
          </div>
        )
      ) : (
        /* Mode 2: Side-by-Side Device Frames */
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {[
            { label: 'Before Patch', score: beforeScore, img: beforeUrl, highlight: false },
            { label: 'After LiveFix', score: afterScore, img: afterUrl, highlight: true },
          ].map((panel) => (
            <div key={panel.label} className="flex flex-col items-center">
              <div className="mb-3 flex w-full items-center justify-between px-1">
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.12em] text-[#52525b]">
                  {panel.label}
                </span>
                <span
                  className={`font-mono-tech rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    panel.highlight
                      ? 'bg-[#d4f22e] text-[#0a0a0a]'
                      : 'bg-white text-[#52525b] border border-[#e4e4e7]'
                  }`}
                >
                  {panel.score}/100
                </span>
              </div>

              {isMobile ? (
                <div className="w-full max-w-[270px] rounded-[38px] border-[2.5px] border-[#3a3a3f] bg-[#111113] p-[9px] shadow-xl">
                  <div className="overflow-hidden rounded-[30px] bg-white">
                    <img
                      src={panel.img}
                      alt={panel.label}
                      className="aspect-[390/700] w-full object-cover object-top"
                    />
                  </div>
                </div>
              ) : (
                <div className="w-full overflow-hidden rounded-xl border border-[#2a2a2e] bg-[#141416] p-2 shadow-lg">
                  <img
                    src={panel.img}
                    alt={panel.label}
                    className="aspect-[16/10] w-full rounded-md object-cover object-top"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
