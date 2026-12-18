import React, { useId, useMemo, useState } from 'react';

export interface RealtimeKpiPoint {
  value: number;
  recordedAt: string;
  label?: string;
}

interface RealtimeKpiLineGraphProps {
  data: RealtimeKpiPoint[];
  strokeColor?: string;
  theme?: 'light' | 'dark';
  formatValue?: (val: number) => string;
  ariaLabel: string;
}

function formatTimeShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'LIVE';
  return date.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const RealtimeKpiLineGraph: React.FC<RealtimeKpiLineGraphProps> = ({
  data,
  strokeColor = '#DC2626',
  theme = 'light',
  formatValue = (v) => v.toLocaleString('en-US'),
  ariaLabel,
}) => {
  const gradientId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 240;
  const height = 52;
  const padX = 6;
  const padTop = 8;
  const padBottom = 6;

  const safeData = useMemo<RealtimeKpiPoint[]>(() => {
    if (data.length >= 2) return data;
    if (data.length === 1) {
      return [data[0], data[0]];
    }
    return [
      { value: 0, recordedAt: '' },
      { value: 0, recordedAt: '' },
    ];
  }, [data]);

  const { coords, linePath, areaPath } = useMemo(() => {
    const values = safeData.map((d) => d.value);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const isFlat = rawMax === rawMin;
    const minVal = isFlat ? rawMin - 1 : rawMin - (rawMax - rawMin) * 0.14;
    const maxVal = isFlat ? rawMax + 1 : rawMax + (rawMax - rawMin) * 0.14;
    const range = maxVal - minVal || 1;

    const plotW = width - padX * 2;
    const plotH = height - padTop - padBottom;

    const pts = safeData.map((pt, idx) => {
      const x =
        safeData.length === 1
          ? padX + plotW
          : padX + (idx / (safeData.length - 1)) * plotW;
      const normalized = (pt.value - minVal) / range;
      const y = padTop + (1 - normalized) * plotH;
      return { x, y, point: pt };
    });

    // Build smooth monotone-friendly cubic spline path
    let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cpX = ((p0.x + p1.x) / 2).toFixed(2);
      d += ` C ${cpX} ${p0.y.toFixed(2)}, ${cpX} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
    }

    const last = pts[pts.length - 1];
    const first = pts[0];
    const baselineY = height - padBottom + 2;
    const area = `${d} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;

    return { coords: pts, linePath: d, areaPath: area };
  }, [safeData]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    let closest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < coords.length; i++) {
      const dist = Math.abs(coords[i].x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        closest = i;
      }
    }
    setHoverIdx(closest);
  };

  const activePoint = hoverIdx !== null ? coords[hoverIdx] : null;
  const lastPoint = coords[coords.length - 1];
  const gridColor = theme === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(17,17,17,0.08)';
  const crosshairColor = theme === 'dark' ? 'rgba(255,255,255,0.35)' : 'rgba(17,17,17,0.28)';
  const dotBg = theme === 'dark' ? '#111111' : '#FFFFFF';

  return (
    <div className="relative mt-2.5 w-full select-none">
      {activePoint && (
        <div
          className={`pointer-events-none absolute -top-5 right-0 z-10 flex items-center gap-1.5 px-1.5 py-0.5 font-space text-[9px] font-bold uppercase tracking-wider tabular-nums border ${
            theme === 'dark'
              ? 'bg-[#1F1F23] text-white border-[#3F3F46]'
              : 'bg-[#111111] text-white border-[#111111]'
          }`}
        >
          <span>{formatValue(activePoint.point.value)}</span>
          <span className="opacity-65">{formatTimeShort(activePoint.point.recordedAt)}</span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={ariaLabel}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoverIdx(null)}
        className="block w-full h-[46px] sm:h-[52px] overflow-visible cursor-crosshair"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity={theme === 'dark' ? 0.34 : 0.22} />
            <stop offset="100%" stopColor={strokeColor} stopOpacity={0.01} />
          </linearGradient>
        </defs>

        {/* Subtle horizontal telemetry reference lines */}
        <line
          x1={padX}
          y1={padTop}
          x2={width - padX}
          y2={padTop}
          stroke={gridColor}
          strokeWidth="1"
          strokeDasharray="2 3"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={padX}
          y1={height / 2}
          x2={width - padX}
          y2={height / 2}
          stroke={gridColor}
          strokeWidth="1"
          strokeDasharray="2 3"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={padX}
          y1={height - padBottom}
          x2={width - padX}
          y2={height - padBottom}
          stroke={gridColor}
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />

        {/* Area Fill */}
        <path d={areaPath} fill={`url(#${gradientId})`} />

        {/* Main Line */}
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />

        {/* Hover Crosshair & Active Node */}
        {activePoint ? (
          <>
            <line
              x1={activePoint.x}
              y1={padTop - 2}
              x2={activePoint.x}
              y2={height - padBottom + 2}
              stroke={crosshairColor}
              strokeWidth="1"
              strokeDasharray="2 2"
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx={activePoint.x}
              cy={activePoint.y}
              r="3.8"
              fill={dotBg}
              stroke={strokeColor}
              strokeWidth="2"
            />
          </>
        ) : (
          /* Steady Terminal Dot (only shifts when DB changes) */
          <circle
            cx={lastPoint.x}
            cy={lastPoint.y}
            r="3"
            fill={dotBg}
            stroke={strokeColor}
            strokeWidth="2"
          />
        )}
      </svg>
    </div>
  );
};
