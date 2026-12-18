import React, { useEffect, useMemo, useRef, useState } from 'react';
import Moveable from 'react-moveable';
import { PopupAnnouncementItem, PopupCtaAction } from './popupAnnouncementConfig';

interface PopupCanvasEditorModalProps {
  item: PopupAnnouncementItem;
  isNew: boolean;
  savedImages: string[];
  savedFrames: string[];
  saving: boolean;
  uploading: boolean;
  onChange: (patch: Partial<PopupAnnouncementItem>) => void;
  onUploadPoster: (file: File) => void;
  onUploadFrame: (file: File) => void;
  onSave: () => void;
  onClose: () => void;
}

type CanvasLayer = 'image' | 'frame' | 'cta';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function normalizeAngle(deg: number): number {
  let a = Math.round(deg) % 360;
  if (a > 180) a -= 360;
  if (a < -180) a += 360;
  // Magnetic snap to 0°, ±90°, ±180° like Canva
  for (const snap of [-180, -90, 0, 90, 180]) {
    if (Math.abs(a - snap) <= 3) return snap;
  }
  return a;
}

export const PopupCanvasEditorModal: React.FC<PopupCanvasEditorModalProps> = ({
  item,
  isNew,
  savedImages: _savedImages,
  savedFrames,
  saving,
  uploading,
  onChange,
  onUploadPoster,
  onUploadFrame,
  onSave,
  onClose,
}) => {
  const [activeLayer, setActiveLayer] = useState<CanvasLayer>('image');
  const [isInteracting, setIsInteracting] = useState<boolean>(false);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 380,
    height: 380,
  });

  const [stageEl, setStageEl] = useState<HTMLDivElement | null>(null);
  const [posterEl, setPosterEl] = useState<HTMLImageElement | null>(null);
  const [frameEl, setFrameEl] = useState<HTMLDivElement | null>(null);
  const [ctaEl, setCtaEl] = useState<HTMLDivElement | null>(null);
  const moveableRef = useRef<Moveable | null>(null);

  const dragStartRef = useRef<{
    origX: number;
    origY: number;
    baseW: number;
    baseH: number;
  }>({ origX: 0, origY: 0, baseW: 380, baseH: 380 });

  const scaleStartRef = useRef<number>(100);
  const rotateStartRef = useRef<number>(0);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const hasCta = item.ctaAction !== 'none' && Boolean(item.ctaLabel);
  const effectiveLayer: CanvasLayer | null =
    activeLayer === 'cta' && hasCta
      ? 'cta'
      : activeLayer === 'frame' && item.frameImage
        ? 'frame'
        : activeLayer === 'image' && item.image
          ? 'image'
          : item.image
            ? 'image'
            : item.frameImage
              ? 'frame'
              : hasCta
                ? 'cta'
                : null;

  // Keep stage dimensions synced for exact Canva center/edge magnetic guidelines
  useEffect(() => {
    const el = stageEl;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
      moveableRef.current?.updateRect();
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [stageEl, item.image, item.frameImage, item.framePadding]);

  // Keep Moveable's selection box 100% synced after any state or layer change
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      moveableRef.current?.updateRect();
    });
    return () => cancelAnimationFrame(raf);
  }, [
    effectiveLayer,
    item.image,
    item.frameImage,
    item.imageScale,
    item.imageOffsetX,
    item.imageOffsetY,
    item.imageRotate,
    item.frameScale,
    item.frameOffsetX,
    item.frameOffsetY,
    item.frameRotate,
    item.framePadding,
    item.ctaLabel,
    item.ctaAction,
    item.ctaScale,
    item.ctaOffsetX,
    item.ctaOffsetY,
    item.ctaRotate,
  ]);

  // Canva-style arrow key nudging (1% per press, 5% with Shift)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!effectiveLayer) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const step = e.shiftKey ? 5 : 1;
      const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
      const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;

      if (effectiveLayer === 'image') {
        onChangeRef.current({
          imageOffsetX: clamp(item.imageOffsetX + dx, -50, 50),
          imageOffsetY: clamp(item.imageOffsetY + dy, -50, 50),
        });
      } else if (effectiveLayer === 'frame') {
        onChangeRef.current({
          frameOffsetX: clamp(item.frameOffsetX + dx, -25, 25),
          frameOffsetY: clamp(item.frameOffsetY + dy, -25, 25),
        });
      } else if (effectiveLayer === 'cta') {
        onChangeRef.current({
          ctaOffsetX: clamp(item.ctaOffsetX + dx, -48, 48),
          ctaOffsetY: clamp(item.ctaOffsetY + dy, -78, 16),
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    effectiveLayer,
    item.imageOffsetX,
    item.imageOffsetY,
    item.frameOffsetX,
    item.frameOffsetY,
    item.ctaOffsetX,
    item.ctaOffsetY,
  ]);

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!effectiveLayer) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 3 : -3;
    if (effectiveLayer === 'frame' && item.frameImage) {
      onChange({ frameScale: clamp(item.frameScale + step, 80, 140) });
    } else if (effectiveLayer === 'cta' && hasCta) {
      onChange({ ctaScale: clamp(item.ctaScale + step, 60, 160) });
    } else if (effectiveLayer === 'image' && item.image) {
      onChange({ imageScale: clamp(item.imageScale + step, 50, 150) });
    }
  };

  // Resolve active DOM element target for Moveable
  const activeTarget: HTMLElement | null =
    effectiveLayer === 'cta'
      ? ctaEl
      : effectiveLayer === 'frame'
        ? frameEl
        : effectiveLayer === 'image'
          ? posterEl
          : null;

  // Sibling layers become magnetic snap guidelines too
  const elementGuidelines = useMemo(() => {
    const list: HTMLElement[] = [];
    if (effectiveLayer !== 'image' && posterEl) list.push(posterEl);
    if (effectiveLayer !== 'frame' && frameEl) list.push(frameEl);
    if (effectiveLayer !== 'cta' && ctaEl) list.push(ctaEl);
    return list;
  }, [effectiveLayer, posterEl, frameEl, ctaEl]);

  // Accent color for Moveable handles based on selected layer
  const moveableColor =
    effectiveLayer === 'frame'
      ? '#F59E0B'
      : effectiveLayer === 'cta'
        ? '#10B981'
        : '#EF4444';

  const curX =
    effectiveLayer === 'image'
      ? item.imageOffsetX
      : effectiveLayer === 'frame'
        ? item.frameOffsetX
        : item.ctaOffsetX;
  const curY =
    effectiveLayer === 'image'
      ? item.imageOffsetY
      : effectiveLayer === 'frame'
        ? item.frameOffsetY
        : item.ctaOffsetY;
  const isCenteredX = curX === 0;
  const isCenteredY =
    effectiveLayer === 'cta' ? Math.abs(82 + curY - 50) <= 2 : curY === 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pop-up Announcement Canvas Editor"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
    >
      {/* Scoped Canva-style theme for react-moveable handles & magnetic snap lines */}
      <style>{`
        .jmc-popup-moveable-stage .moveable-control-box {
          --moveable-color: ${moveableColor};
          z-index: 60 !important;
        }
        .jmc-popup-moveable-stage .moveable-line {
          background: ${moveableColor} !important;
          height: 1.5px !important;
        }
        .jmc-popup-moveable-stage .moveable-control {
          width: 12px !important;
          height: 12px !important;
          margin-top: -6px !important;
          margin-left: -6px !important;
          border: 2px solid ${moveableColor} !important;
          background: #ffffff !important;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.55) !important;
        }
        .jmc-popup-moveable-stage .moveable-rotation-control {
          width: 16px !important;
          height: 16px !important;
          margin-left: -8px !important;
          background: #ffffff !important;
          border: 2px solid ${moveableColor} !important;
        }
        .jmc-popup-moveable-stage .moveable-guideline.moveable-horizontal,
        .jmc-popup-moveable-stage .moveable-guideline.moveable-vertical {
          background: #22d3ee !important;
        }
        .jmc-popup-moveable-stage .moveable-guideline-group .moveable-size-value {
          background: #09090b !important;
          color: #22d3ee !important;
          border: 1px solid #22d3ee !important;
          font-size: 9px !important;
          padding: 1px 4px !important;
        }
      `}</style>

      <div className="bg-[#FFFFFF] text-[#111111] border-2 border-[#111111] w-full max-w-6xl max-h-[95dvh] flex flex-col overflow-hidden shadow-[4px_4px_0px_#111111] sm:shadow-[8px_8px_0px_#111111]">
        {/* Top Modal Header */}
        <div className="bg-[#111111] text-white px-4 sm:px-5 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="bg-primary-container text-white font-space text-[9.5px] font-extrabold px-2 py-0.5 uppercase tracking-wider shrink-0">
              CANVAS EDITOR
            </span>
            <h2 className="font-anton text-[18px] sm:text-[22px] uppercase tracking-wide truncate leading-none">
              {isNew ? 'CREATE POP-UP ANNOUNCEMENT' : `EDIT: ${item.title || 'POP-UP'}`}
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close pop-up canvas editor"
            className="w-9 h-9 bg-white/10 hover:bg-primary-container text-white flex items-center justify-center shrink-0 transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Main 2-Column Body: Left Canva-Style Moveable Canvas + Right Settings Form */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT COLUMN (6 cols): Canva-Style Moveable Interactive Canvas */}
          <div className="lg:col-span-6 bg-[#0B0B0D] text-white p-4 sm:p-5 flex flex-col justify-between gap-3 lg:h-full lg:overflow-y-auto border-b lg:border-b-0 lg:border-r border-[#27272A]">
            {/* Layer Switcher + Direct Manipulation Hint */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveLayer('image')}
                  disabled={!item.image}
                  className={`px-3 py-1.5 font-space text-[10px] font-extrabold uppercase tracking-wider border transition-colors disabled:opacity-40 ${
                    effectiveLayer === 'image'
                      ? 'bg-primary-container text-white border-primary-container'
                      : 'bg-[#18181B] text-[#A1A1AA] border-white/15 hover:text-white'
                  }`}
                >
                  POSTER IMAGE
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLayer('frame')}
                  disabled={!item.frameImage}
                  className={`px-3 py-1.5 font-space text-[10px] font-extrabold uppercase tracking-wider border transition-colors disabled:opacity-40 ${
                    effectiveLayer === 'frame'
                      ? 'bg-amber-500 text-[#111111] border-amber-400'
                      : 'bg-[#18181B] text-[#A1A1AA] border-white/15 hover:text-white'
                  }`}
                >
                  FRAME
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLayer('cta')}
                  disabled={!hasCta}
                  className={`px-3 py-1.5 font-space text-[10px] font-extrabold uppercase tracking-wider border transition-colors disabled:opacity-40 ${
                    effectiveLayer === 'cta'
                      ? 'bg-emerald-500 text-[#111111] border-emerald-400'
                      : 'bg-[#18181B] text-[#A1A1AA] border-white/15 hover:text-white'
                  }`}
                >
                  SHOP NOW BTN
                </button>
              </div>
              <span className="font-space text-[9.5px] text-[#A1A1AA] uppercase tracking-wider">
                DRAG • RESIZE • ROTATE • ARROWS NUDGE
              </span>
            </div>

            {/* Interactive Canvas Stage */}
            <div
              onWheel={handleWheelZoom}
              className="jmc-popup-moveable-stage relative w-full min-h-[360px] sm:min-h-[430px] flex-1 bg-[#141418] border border-white/15 flex items-center justify-center overflow-hidden select-none touch-none p-7 sm:p-10"
            >
              {/* Canva-Style Center Alignment Guide Lines while dragging */}
              {isInteracting && (
                <>
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 z-50 transition-all ${
                      isCenteredX
                        ? 'w-[1.5px] bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.95)]'
                        : 'w-0 border-l border-dashed border-white/20'
                    }`}
                  >
                    {isCenteredX && (
                      <span className="absolute top-2.5 left-2 px-1.5 py-0.5 bg-cyan-400 text-[#09090B] font-space text-[8.5px] font-extrabold uppercase tracking-wider whitespace-nowrap shadow">
                        CENTER
                      </span>
                    )}
                  </div>
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 z-50 transition-all ${
                      isCenteredY
                        ? 'h-[1.5px] bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.95)]'
                        : 'h-0 border-t border-dashed border-white/20'
                    }`}
                  >
                    {isCenteredY && (
                      <span className="absolute left-2.5 -top-5 px-1.5 py-0.5 bg-cyan-400 text-[#09090B] font-space text-[8.5px] font-extrabold uppercase tracking-wider whitespace-nowrap shadow">
                        MIDDLE
                      </span>
                    )}
                  </div>
                </>
              )}

              {/* Live Coordinate, Scale & Rotation HUD */}
              <div className="absolute top-2.5 left-2.5 z-50 px-2.5 py-1 bg-black/85 border border-white/15 font-space text-[9.5px] font-bold uppercase tracking-wider text-[#E4E4E7] tabular-nums pointer-events-none">
                {effectiveLayer === 'image'
                  ? `POSTER • ${item.imageScale}% • X:${item.imageOffsetX}% Y:${item.imageOffsetY}% • ${item.imageRotate || 0}°`
                  : effectiveLayer === 'frame'
                    ? `FRAME • ${item.frameScale}% • X:${item.frameOffsetX}% Y:${item.frameOffsetY}% • ${item.frameRotate || 0}° • GAP:${item.framePadding}px`
                    : effectiveLayer === 'cta'
                      ? `SHOP NOW • ${item.ctaScale}% • X:${item.ctaOffsetX}% Y:${item.ctaOffsetY}% • ${item.ctaRotate || 0}°`
                      : 'EMPTY CANVAS • UPLOAD POSTER OR FRAME'}
              </div>

              {item.image || item.frameImage ? (
                <div className="w-full max-w-[380px]">
                  <div
                    ref={setStageEl}
                    style={
                      item.frameImage
                        ? { padding: `${((item.framePadding / 480) * 100).toFixed(2)}%` }
                        : undefined
                    }
                    className="relative w-full flex items-center justify-center"
                  >
                    {/* LAYER 1: POSTER IMAGE */}
                    {item.image ? (
                      <div className="relative z-20 w-full overflow-hidden rounded-xl shadow-2xl">
                        <img
                          ref={setPosterEl}
                          src={item.image}
                          alt={item.title || 'Poster preview'}
                          draggable={false}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setActiveLayer('image');
                          }}
                          onLoad={() => moveableRef.current?.updateRect()}
                          style={{
                            transform: `translate(${item.imageOffsetX}%, ${item.imageOffsetY}%) scale(${item.imageScale / 100}) rotate(${item.imageRotate || 0}deg)`,
                          }}
                          className="w-full h-auto block cursor-move touch-none"
                        />
                      </div>
                    ) : (
                      <div className="relative z-20 w-full aspect-square rounded-xl border-2 border-dashed border-white/25 bg-[#1B1B20]/90 flex flex-col items-center justify-center text-center p-5 gap-2">
                        <span className="material-symbols-outlined text-[34px] text-white/40">
                          add_photo_alternate
                        </span>
                        <span className="font-space text-[10.5px] font-bold uppercase tracking-wider text-white/70">
                          NO POSTER IMAGE YET
                        </span>
                        <span className="font-hanken text-[11.5px] text-white/45 max-w-[200px]">
                          Upload a poster image on the right to preview it here.
                        </span>
                      </div>
                    )}

                    {/* LAYER 2: TRANSPARENT FRAME (PNG / GIF / WEBP) */}
                    {item.frameImage && (
                      <div
                        ref={setFrameEl}
                        onPointerDown={
                          effectiveLayer === 'frame'
                            ? (e) => {
                                e.stopPropagation();
                                setActiveLayer('frame');
                              }
                            : undefined
                        }
                        style={{
                          transform: `translate(${item.frameOffsetX}%, ${item.frameOffsetY}%) scale(${item.frameScale / 100}) rotate(${item.frameRotate || 0}deg)`,
                        }}
                        className={`absolute inset-0 w-full h-full touch-none ${
                          effectiveLayer === 'frame'
                            ? 'z-30 cursor-move pointer-events-auto'
                            : 'z-30 pointer-events-none'
                        }`}
                      >
                        <img
                          src={item.frameImage}
                          alt=""
                          aria-hidden="true"
                          draggable={false}
                          onLoad={() => moveableRef.current?.updateRect()}
                          className="w-full h-full object-fill pointer-events-none drop-shadow-[0_10px_20px_rgba(0,0,0,0.65)]"
                        />
                      </div>
                    )}

                    {/* Preview Close X (non-interactive indicator) */}
                    <span
                      className={`pointer-events-none absolute z-30 w-8 h-8 rounded-full bg-black/80 text-white border border-white/40 flex items-center justify-center shadow-xl ${
                        item.frameImage ? 'top-2.5 right-2.5' : 'top-2 right-2'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]">close</span>
                    </span>

                    {/* LAYER 3: FREE-POSITIONED CTA BUTTON */}
                    {hasCta && (
                      <div
                        ref={setCtaEl}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setActiveLayer('cta');
                        }}
                        style={{
                          left: `${50 + item.ctaOffsetX}%`,
                          top: `${82 + item.ctaOffsetY}%`,
                          transform: `translate(-50%, -50%) scale(${item.ctaScale / 100}) rotate(${item.ctaRotate || 0}deg)`,
                        }}
                        className="absolute z-40 pointer-events-auto touch-none cursor-grab active:cursor-grabbing"
                      >
                        <span
                          style={{
                            backgroundColor: item.ctaBgColor || '#DC2626',
                            color: item.ctaTextColor || '#FFFFFF',
                          }}
                          className="block px-6 py-2 border border-white/40 font-space text-[11px] font-extrabold uppercase tracking-widest shadow-xl whitespace-nowrap select-none"
                        >
                          {item.ctaLabel} →
                        </span>
                      </div>
                    )}

                    {/* CANVA-STYLE REACT-MOVEABLE CONTROLLER */}
                    {activeTarget && stageEl && effectiveLayer && (
                      <Moveable
                        ref={moveableRef}
                        target={activeTarget}
                        container={stageEl}
                        draggable={true}
                        scalable={true}
                        rotatable={true}
                        pinchable={true}
                        keepRatio={true}
                        origin={false}
                        throttleDrag={0}
                        throttleScale={0}
                        throttleRotate={0}
                        renderDirections={['nw', 'ne', 'sw', 'se']}
                        rotationPosition="top"
                        snappable={true}
                        snapThreshold={6}
                        isDisplaySnapDigit={true}
                        snapDirections={{
                          top: true,
                          left: true,
                          bottom: true,
                          right: true,
                          center: true,
                          middle: true,
                        }}
                        elementSnapDirections={{
                          top: true,
                          left: true,
                          bottom: true,
                          right: true,
                          center: true,
                          middle: true,
                        }}
                        verticalGuidelines={[0, stageSize.width / 2, stageSize.width]}
                        horizontalGuidelines={[0, stageSize.height / 2, stageSize.height]}
                        elementGuidelines={elementGuidelines}
                        onDragStart={() => {
                          setIsInteracting(true);
                          const stageRect = stageEl.getBoundingClientRect();
                          const baseW =
                            effectiveLayer === 'image' && posterEl
                              ? Math.max(1, posterEl.offsetWidth)
                              : Math.max(1, stageRect.width || stageSize.width);
                          const baseH =
                            effectiveLayer === 'image' && posterEl
                              ? Math.max(1, posterEl.offsetHeight)
                              : Math.max(1, stageRect.height || stageSize.height);
                          dragStartRef.current = {
                            origX:
                              effectiveLayer === 'image'
                                ? item.imageOffsetX
                                : effectiveLayer === 'frame'
                                  ? item.frameOffsetX
                                  : item.ctaOffsetX,
                            origY:
                              effectiveLayer === 'image'
                                ? item.imageOffsetY
                                : effectiveLayer === 'frame'
                                  ? item.frameOffsetY
                                  : item.ctaOffsetY,
                            baseW,
                            baseH,
                          };
                        }}
                        onDrag={({ dist }) => {
                          const { origX, origY, baseW, baseH } = dragStartRef.current;
                          const dxPct = Math.round((dist[0] / baseW) * 100);
                          const dyPct = Math.round((dist[1] / baseH) * 100);
                          const snapZero = (v: number) => (Math.abs(v) <= 2 ? 0 : v);

                          if (effectiveLayer === 'image') {
                            onChange({
                              imageOffsetX: snapZero(clamp(origX + dxPct, -50, 50)),
                              imageOffsetY: snapZero(clamp(origY + dyPct, -50, 50)),
                            });
                          } else if (effectiveLayer === 'frame') {
                            onChange({
                              frameOffsetX: snapZero(clamp(origX + dxPct, -25, 25)),
                              frameOffsetY: snapZero(clamp(origY + dyPct, -25, 25)),
                            });
                          } else if (effectiveLayer === 'cta') {
                            onChange({
                              ctaOffsetX: snapZero(clamp(origX + dxPct, -48, 48)),
                              ctaOffsetY: clamp(origY + dyPct, -78, 16),
                            });
                          }
                        }}
                        onDragEnd={() => {
                          setIsInteracting(false);
                        }}
                        onScaleStart={() => {
                          setIsInteracting(true);
                          scaleStartRef.current =
                            effectiveLayer === 'image'
                              ? item.imageScale
                              : effectiveLayer === 'frame'
                                ? item.frameScale
                                : item.ctaScale;
                        }}
                        onScale={({ dist }) => {
                          const ratio = Math.max(0.1, dist[0]);
                          const nextScale = Math.round(scaleStartRef.current * ratio);
                          if (effectiveLayer === 'image') {
                            onChange({ imageScale: clamp(nextScale, 50, 150) });
                          } else if (effectiveLayer === 'frame') {
                            onChange({ frameScale: clamp(nextScale, 80, 140) });
                          } else if (effectiveLayer === 'cta') {
                            onChange({ ctaScale: clamp(nextScale, 60, 160) });
                          }
                        }}
                        onScaleEnd={() => {
                          setIsInteracting(false);
                        }}
                        onRotateStart={() => {
                          setIsInteracting(true);
                          rotateStartRef.current =
                            effectiveLayer === 'image'
                              ? item.imageRotate || 0
                              : effectiveLayer === 'frame'
                                ? item.frameRotate || 0
                                : item.ctaRotate || 0;
                        }}
                        onRotate={({ dist }) => {
                          const nextDeg = normalizeAngle(rotateStartRef.current + dist);
                          if (effectiveLayer === 'image') {
                            onChange({ imageRotate: nextDeg });
                          } else if (effectiveLayer === 'frame') {
                            onChange({ frameRotate: nextDeg });
                          } else if (effectiveLayer === 'cta') {
                            onChange({ ctaRotate: nextDeg });
                          }
                        }}
                        onRotateEnd={() => {
                          setIsInteracting(false);
                        }}
                      />
                    )}
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-sm bg-[#161618] border border-white/20 p-5 text-white space-y-2.5 pointer-events-none">
                  {item.badge && (
                    <span className="inline-block bg-primary-container text-white font-space text-[8.5px] font-extrabold px-2 py-0.5 uppercase tracking-widest">
                      {item.badge}
                    </span>
                  )}
                  <h3 className="font-anton text-[22px] uppercase leading-tight">
                    {item.title || 'ANNOUNCEMENT HEADLINE'}
                  </h3>
                  <p className="font-hanken text-[13px] text-[#D4D4D8] whitespace-pre-line">
                    {item.message || 'Upload a poster image or write your announcement message.'}
                  </p>
                </div>
              )}
            </div>

            {/* Compact Bottom Toolbar: Outer Gap + Quick Reset */}
            <div className="bg-[#18181B] border border-white/10 px-3 py-2.5 flex flex-wrap items-center justify-between gap-3">
              {item.frameImage ? (
                <div className="flex items-center gap-2.5 flex-1 min-w-[180px]">
                  <label className="font-space text-[9.5px] font-bold text-[#D4D4D8] uppercase whitespace-nowrap tabular-nums">
                    FRAME OUTER GAP: {item.framePadding}px
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={96}
                    step={2}
                    value={item.framePadding}
                    onChange={(e) => onChange({ framePadding: Number(e.target.value) })}
                    className="flex-1 accent-amber-400 cursor-pointer"
                  />
                </div>
              ) : (
                <span className="font-space text-[9.5px] text-[#A1A1AA] uppercase">
                  TIP: CLICK ANY LAYER TO DRAG, RESIZE, OR ROTATE
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  onChange({
                    imageScale: 100,
                    imageOffsetX: 0,
                    imageOffsetY: 0,
                    imageRotate: 0,
                    frameScale: 100,
                    frameOffsetX: 0,
                    frameOffsetY: 0,
                    frameRotate: 0,
                    framePadding: 48,
                    ctaScale: 100,
                    ctaOffsetX: 0,
                    ctaOffsetY: 0,
                    ctaRotate: 0,
                  })
                }
                className="px-3 py-1 bg-white/10 hover:bg-primary-container text-white font-space text-[9.5px] font-bold uppercase tracking-wider transition-colors shrink-0"
              >
                RESET POSITION &amp; SIZE
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN (6 cols): Assets, Saved Library & Content Settings */}
          <div className="lg:col-span-6 p-4 sm:p-5 space-y-4 lg:h-full lg:overflow-y-auto">
            {/* Live Toggle */}
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
              <div>
                <span className="font-space text-[10px] font-extrabold text-[#111111] uppercase tracking-wider block">
                  VISIBILITY ON HOMEPAGE
                </span>
                <span className="font-hanken text-[12px] text-[#6B7280]">
                  Only one pop-up can be live at a time.
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={item.enabled}
                onClick={() => onChange({ enabled: !item.enabled })}
                className={`min-h-[38px] px-3.5 py-1.5 border font-space text-[10.5px] font-extrabold uppercase tracking-wider inline-flex items-center gap-2 transition-colors ${
                  item.enabled
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-[#F4F4F5] text-[#52525B] border-[#D4D4D8]'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${item.enabled ? 'bg-white' : 'bg-[#A1A1AA]'}`} />
                <span>{item.enabled ? 'LIVE ON SITE' : 'DRAFT / HIDDEN'}</span>
              </button>
            </div>

            {/* Poster Upload */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-space text-[10px] font-bold text-[#6B7280] uppercase tracking-wider">
                  POSTER IMAGE
                </span>
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer px-3 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1 transition-colors">
                    <span className="material-symbols-outlined text-[14px]">upload</span>
                    <span>{uploading ? 'UPLOADING...' : 'UPLOAD POSTER'}</span>
                    <input
                      type="file"
                      accept="image/gif,image/png,image/jpeg,image/webp,.gif,.png,.jpg,.jpeg,.webp"
                      disabled={uploading}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) onUploadPoster(file);
                      }}
                    />
                  </label>
                  {item.image && (
                    <button
                      type="button"
                      onClick={() => onChange({ image: '' })}
                      className="px-2.5 py-1.5 bg-white hover:bg-red-50 text-primary-container border border-[#D4D4D8] font-space text-[10px] font-bold uppercase"
                    >
                      REMOVE
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Frame Upload + Saved Frames Library */}
            <div className="space-y-2 pt-2 border-t border-[#E5E7EB]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-space text-[10px] font-bold text-[#6B7280] uppercase tracking-wider">
                  TRANSPARENT FRAME (PNG / GIF / WEBP)
                </span>
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer px-3 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1 transition-colors">
                    <span className="material-symbols-outlined text-[14px]">filter_frames</span>
                    <span>UPLOAD FRAME</span>
                    <input
                      type="file"
                      accept="image/gif,image/png,image/webp,.gif,.png,.webp"
                      disabled={uploading}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) onUploadFrame(file);
                      }}
                    />
                  </label>
                  {item.frameImage && (
                    <button
                      type="button"
                      onClick={() => onChange({ frameImage: '' })}
                      className="px-2.5 py-1.5 bg-white hover:bg-red-50 text-primary-container border border-[#D4D4D8] font-space text-[10px] font-bold uppercase"
                    >
                      REMOVE
                    </button>
                  )}
                </div>
              </div>
              {savedFrames.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {savedFrames.map((frameUrl) => (
                    <button
                      key={frameUrl}
                      type="button"
                      onClick={() => {
                        onChange({ frameImage: frameUrl });
                        setActiveLayer('frame');
                      }}
                      className={`relative w-12 h-12 border-2 overflow-hidden bg-[#18181B] p-0.5 ${
                        item.frameImage === frameUrl
                          ? 'border-amber-500 ring-2 ring-amber-500/25'
                          : 'border-[#D4D4D8] hover:border-[#111111]'
                      }`}
                      title="Use saved transparent frame"
                    >
                      <img src={frameUrl} alt="Saved frame" className="w-full h-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Title & Badge */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E7EB]">
              <div>
                <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                  POP-UP TITLE
                </label>
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => onChange({ title: e.target.value })}
                  placeholder="CHRISTMAS BIG SALE"
                  className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[13px] font-semibold text-[#111111] focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                  TOP BADGE (TEXT MODE)
                </label>
                <input
                  type="text"
                  value={item.badge}
                  onChange={(e) => onChange({ badge: e.target.value })}
                  placeholder="SPECIAL OFFER"
                  className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-space text-[12px] text-[#111111] focus:outline-none focus:border-[#111111]"
                />
              </div>
            </div>

            {/* CTA Button & Destination */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                  BUTTON LABEL
                </label>
                <input
                  type="text"
                  value={item.ctaLabel}
                  onChange={(e) => onChange({ ctaLabel: e.target.value })}
                  placeholder="SHOP NOW"
                  className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-space text-[12px] text-[#111111] focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                  BUTTON DESTINATION
                </label>
                <select
                  value={item.ctaAction}
                  onChange={(e) => onChange({ ctaAction: e.target.value as PopupCtaAction })}
                  className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-space text-[11px] font-bold text-[#111111] uppercase focus:outline-none focus:border-[#111111]"
                >
                  <option value="products">ALL PRODUCTS CATALOG</option>
                  <option value="cars">CARS &amp; 4X4 INVENTORY</option>
                  <option value="motors">MOTORCYCLES INVENTORY</option>
                  <option value="about">ABOUT US PAGE</option>
                  <option value="external">CUSTOM EXTERNAL LINK</option>
                  <option value="none">HIDE BUTTON</option>
                </select>
              </div>
            </div>

            {item.ctaAction !== 'none' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                    BUTTON BACKGROUND
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={item.ctaBgColor || '#DC2626'}
                      onChange={(e) => onChange({ ctaBgColor: e.target.value })}
                      className="w-10 h-10 border border-[#D4D4D8] bg-white cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      value={item.ctaBgColor || '#DC2626'}
                      onChange={(e) => onChange({ ctaBgColor: e.target.value })}
                      className="flex-1 min-w-0 h-10 px-2.5 bg-[#F9FAFB] border border-[#D4D4D8] font-space text-[12px] uppercase focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                    BUTTON TEXT COLOR
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={item.ctaTextColor || '#FFFFFF'}
                      onChange={(e) => onChange({ ctaTextColor: e.target.value })}
                      className="w-10 h-10 border border-[#D4D4D8] bg-white cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      value={item.ctaTextColor || '#FFFFFF'}
                      onChange={(e) => onChange({ ctaTextColor: e.target.value })}
                      className="flex-1 min-w-0 h-10 px-2.5 bg-[#F9FAFB] border border-[#D4D4D8] font-space text-[12px] uppercase focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>
              </div>
            )}

            {item.ctaAction === 'external' && (
              <div>
                <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                  EXTERNAL URL
                </label>
                <input
                  type="url"
                  value={item.ctaUrl}
                  onChange={(e) => onChange({ ctaUrl: e.target.value })}
                  placeholder="https://www.facebook.com/jmccarmoto055"
                  className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                />
              </div>
            )}

            {/* Frequency & Delay */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                  FREQUENCY
                </label>
                <select
                  value={item.showOncePerSession ? 'once' : 'always'}
                  onChange={(e) => onChange({ showOncePerSession: e.target.value === 'once' })}
                  className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-space text-[11px] font-bold text-[#111111] uppercase focus:outline-none focus:border-[#111111]"
                >
                  <option value="once">ONCE PER SESSION</option>
                  <option value="always">EVERY HOMEPAGE VISIT</option>
                </select>
              </div>
              <div>
                <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1 tabular-nums">
                  DELAY: {item.delaySeconds}S
                </label>
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={item.delaySeconds}
                  onChange={(e) => onChange({ delaySeconds: Number(e.target.value) })}
                  className="w-full h-10 accent-primary-container cursor-pointer"
                />
              </div>
            </div>

            {/* Text Message (used when no poster image is set) */}
            <div>
              <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                ANNOUNCEMENT MESSAGE (TEXT FALLBACK)
              </label>
              <textarea
                rows={2}
                value={item.message}
                onChange={(e) => onChange({ message: e.target.value })}
                className="w-full p-2.5 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[12.5px] text-[#111111] focus:outline-none focus:border-[#111111]"
              />
            </div>
          </div>
        </div>

        {/* Sticky Footer Action Bar */}
        <div className="px-4 sm:px-5 py-3 bg-[#F9FAFB] border-t border-[#E5E7EB] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 bg-white hover:bg-[#F4F4F5] text-[#111111] border border-[#D4D4D8] font-space text-[11px] font-bold uppercase tracking-wider transition-colors"
          >
            CANCEL
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSave}
            className="min-h-[42px] px-6 py-2 bg-primary-container hover:bg-[#111111] disabled:opacity-60 text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors"
          >
            {saving ? 'SAVING POP-UP...' : 'SAVE POP-UP ANNOUNCEMENT'}
          </button>
        </div>
      </div>
    </div>
  );
};
