import React, { useState, useRef, useEffect, useCallback } from 'react';

export interface HeroImageCropperProps {
  imageSrc: string;
  fileName?: string;
  uploading?: boolean;
  imageFit?: 'cover' | 'contain';
  imageScale?: number;
  imagePosition?: string;
  aspectRatio?: number;
  maxOutputWidth?: number;
  title?: string;
  ratioLabel?: string;
  minRecommendedWidth?: number;
  onCancel: () => void;
  onCropComplete: (croppedFile: File) => Promise<void> | void;
  onUseOriginal?: () => Promise<void> | void;
}

interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se';

const HERO_ASPECT_RATIO = 1440 / 470;
const MIN_NORM_SIZE = 0.08;
const MAX_OUTPUT_WIDTH = 2880;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function buildCenteredCrop(imgAspect: number, targetAspect = HERO_ASPECT_RATIO): CropRect {
  const safeImgAspect = imgAspect > 0 ? imgAspect : 16 / 9;
  const normAspect = targetAspect / safeImgAspect;
  if (normAspect >= 1) {
    const width = 1;
    const height = clamp(1 / normAspect, MIN_NORM_SIZE, 1);
    return {
      x: 0,
      y: (1 - height) / 2,
      width,
      height,
    };
  }
  const height = 1;
  const width = clamp(normAspect, MIN_NORM_SIZE, 1);
  return {
    x: (1 - width) / 2,
    y: 0,
    width,
    height,
  };
}

export const HeroImageCropper: React.FC<HeroImageCropperProps> = ({
  imageSrc,
  fileName = 'hero-slide-crop.jpg',
  uploading = false,
  imageFit = 'cover',
  imageScale = 100,
  imagePosition = 'center center',
  aspectRatio = HERO_ASPECT_RATIO,
  maxOutputWidth = MAX_OUTPUT_WIDTH,
  title = 'CROP & FRAME HERO SLIDE IMAGE',
  ratioLabel = '1440 × 470',
  minRecommendedWidth = 1440,
  onCancel,
  onCropComplete,
  onUseOriginal,
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0.25, width: 1, height: 0.5 });
  const [cropError, setCropError] = useState<string>('');
  const [processing, setProcessing] = useState<boolean>(false);

  const dragStateRef = useRef<{
    mode: DragMode;
    startClientX: number;
    startClientY: number;
    startCrop: CropRect;
    stageRect: DOMRect;
  } | null>(null);

  const imgAspect = naturalSize ? naturalSize.width / naturalSize.height : 16 / 9;

  useEffect(() => {
    setNaturalSize(null);
    setCropError('');
  }, [imageSrc]);

  const handleImageLoad = useCallback(() => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    setNaturalSize({ width: nw, height: nh });
    setCrop(buildCenteredCrop(nw / nh, aspectRatio));
    setCropError('');
  }, [aspectRatio]);

  const handleResetCrop = () => {
    setCrop(buildCenteredCrop(imgAspect, aspectRatio));
    setCropError('');
  };

  const startDrag = (mode: DragMode) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    dragStateRef.current = {
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCrop: { ...crop },
      stageRect: rect,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;

    const dx = (e.clientX - drag.startClientX) / drag.stageRect.width;
    const dy = (e.clientY - drag.startClientY) / drag.stageRect.height;
    const sc = drag.startCrop;

    if (drag.mode === 'move') {
      const nextX = clamp(sc.x + dx, 0, 1 - sc.width);
      const nextY = clamp(sc.y + dy, 0, 1 - sc.height);
      setCrop({ ...sc, x: nextX, y: nextY });
      return;
    }

    const ax = drag.mode === 'nw' || drag.mode === 'sw' ? sc.x + sc.width : sc.x;
    const ay = drag.mode === 'nw' || drag.mode === 'ne' ? sc.y + sc.height : sc.y;

    const maxW = drag.mode === 'nw' || drag.mode === 'sw' ? ax : 1 - ax;
    const maxH = drag.mode === 'nw' || drag.mode === 'ne' ? ay : 1 - ay;

    const rawW = drag.mode === 'nw' || drag.mode === 'sw' ? sc.width - dx : sc.width + dx;
    const rawH = drag.mode === 'nw' || drag.mode === 'ne' ? sc.height - dy : sc.height + dy;

    const normAspect = aspectRatio / imgAspect;
    const effectiveMaxW = Math.min(maxW, maxH * normAspect);
    const minW = Math.min(effectiveMaxW, Math.max(MIN_NORM_SIZE, MIN_NORM_SIZE * normAspect));
    const candidateW =
      Math.abs(dx) >= Math.abs(dy) * normAspect ? rawW : rawH * normAspect;
    const nextW = clamp(candidateW, minW, effectiveMaxW);
    const nextH = nextW / normAspect;

    const nextX = drag.mode === 'nw' || drag.mode === 'sw' ? ax - nextW : ax;
    const nextY = drag.mode === 'nw' || drag.mode === 'ne' ? ay - nextH : ay;

    setCrop({
      x: clamp(nextX, 0, 1 - nextW),
      y: clamp(nextY, 0, 1 - nextH),
      width: nextW,
      height: nextH,
    });
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current) return;
    dragStateRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const rawOutputWidth = naturalSize ? Math.max(1, Math.round(crop.width * naturalSize.width)) : 0;
  const rawOutputHeight = naturalSize ? Math.max(1, Math.round(crop.height * naturalSize.height)) : 0;
  const exportWidth = Math.min(maxOutputWidth, rawOutputWidth);
  const exportHeight =
    rawOutputWidth > 0 ? Math.max(1, Math.round((exportWidth / rawOutputWidth) * rawOutputHeight)) : 0;

  const handleApplyCrop = async () => {
    const img = imgRef.current;
    if (!img || !naturalSize) {
      setCropError('Image is still loading. Please wait a moment and try again.');
      return;
    }

    setProcessing(true);
    setCropError('');
    try {
      const sx = Math.max(0, Math.round(crop.x * naturalSize.width));
      const sy = Math.max(0, Math.round(crop.y * naturalSize.height));
      const sw = Math.max(1, Math.min(naturalSize.width - sx, Math.round(crop.width * naturalSize.width)));
      const sh = Math.max(1, Math.min(naturalSize.height - sy, Math.round(crop.height * naturalSize.height)));

      const outW = Math.min(maxOutputWidth, sw);
      const outH = Math.max(1, Math.round((outW / sw) * sh));

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not initialize image canvas context.');
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

      const isPngSource = /\.png$/i.test(fileName || '');
      const exportMime = isPngSource ? 'image/png' : 'image/jpeg';
      const exportExt = isPngSource ? 'png' : 'jpg';

      const blob = await new Promise<Blob>((resolve, reject) => {
        try {
          canvas.toBlob(
            (b) => {
              if (b) {
                resolve(b);
              } else {
                reject(new Error('Failed to export cropped image.'));
              }
            },
            exportMime,
            isPngSource ? undefined : 0.97
          );
        } catch (err) {
          reject(err);
        }
      });

      const baseName = (fileName || 'hero-slide-crop')
        .replace(/\.[^.]+$/, '')
        .replace(/[^a-zA-Z0-9._-]/g, '_');
      const croppedFile = new File([blob], `${baseName || 'hero-slide'}-cropped.${exportExt}`, {
        type: exportMime,
      });

      await onCropComplete(croppedFile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/tainted|security|cross-origin/i.test(msg)) {
        setCropError(
          'This external image URL cannot be cropped directly due to browser security restrictions. Please upload or paste (Ctrl+V) the image file instead.'
        );
      } else {
        setCropError(
          msg ||
            'Could not crop this image. If it is an external URL, please upload or paste (Ctrl+V) the image file directly.'
        );
      }
    } finally {
      setProcessing(false);
    }
  };

  const isLocalBlobOrData = imageSrc.startsWith('blob:') || imageSrc.startsWith('data:');
  const isBusy = processing || uploading;

  return (
    <div className="border-2 border-[#111111] bg-[#0B0B0F] text-white p-2.5 sm:p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-space text-[10.5px] font-bold uppercase tracking-wider text-white">
            {title}
          </span>
          <span className="hidden md:inline font-space text-[9px] text-white/60 uppercase tracking-wider">
            • DRAG BOX / CORNERS ({ratioLabel})
          </span>
        </div>
        {naturalSize && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="bg-white/10 border border-white/20 px-2 py-0.5 font-space text-[9.5px] font-bold uppercase text-white/85">
              SOURCE: {naturalSize.width} × {naturalSize.height} PX
            </span>
            <span
              className={`border px-2 py-0.5 font-space text-[9.5px] font-bold uppercase ${
                exportWidth < minRecommendedWidth
                  ? 'bg-amber-950/80 border-amber-400/70 text-amber-200'
                  : 'bg-black/80 border-white/25 text-white'
              }`}
            >
              OUTPUT: {exportWidth} × {exportHeight} PX
            </span>
          </div>
        )}
      </div>

      {naturalSize && exportWidth < minRecommendedWidth && (
        <div className="bg-amber-950/60 border border-amber-500/60 text-amber-200 px-2.5 py-1.5 font-space text-[9.5px] leading-snug">
          <strong>QUALITY TIP:</strong> File is <strong>{naturalSize.width} × {naturalSize.height} px</strong>. For sharpest display, use <strong>{ratioLabel} px</strong> or click <strong>UPLOAD ORIGINAL (NO CROP)</strong>.
        </div>
      )}

      {/* Interactive Crop Stage */}
      <div className="relative bg-[#050507] border border-white/15 p-1.5 flex items-center justify-center overflow-hidden select-none">
        {imageFit === 'contain' && (
          <>
            <img
              src={imageSrc}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl saturate-150 brightness-75 opacity-85 pointer-events-none"
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(0,0,0,0.08),rgba(0,0,0,0.45)_85%)] pointer-events-none" />
          </>
        )}
        <div
          ref={stageRef}
          className="relative z-10 inline-block max-w-full overflow-hidden select-none touch-none"
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <img
            ref={imgRef}
            src={imageSrc}
            alt="Crop source"
            crossOrigin={isLocalBlobOrData ? undefined : 'anonymous'}
            onLoad={handleImageLoad}
            onError={() =>
              setCropError(
                'Failed to load image for cropping. Please upload or paste (Ctrl+V) a valid image file.'
              )
            }
            draggable={false}
            style={{
              transform: `scale(${(Number(imageScale) || 100) / 100})`,
              transformOrigin: imagePosition || 'center center',
            }}
            className="block max-h-[240px] sm:max-h-[285px] max-w-full w-auto h-auto pointer-events-none select-none transition-transform duration-150"
          />

          {naturalSize && (
            <>
              {/* Clipped Dark Scrim Layer Outside Crop Box */}
              <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div
                  style={{
                    left: `${crop.x * 100}%`,
                    top: `${crop.y * 100}%`,
                    width: `${crop.width * 100}%`,
                    height: `${crop.height * 100}%`,
                    boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.65)',
                  }}
                  className="absolute"
                />
              </div>

              {/* Interactive Crop Box & Corner Handles */}
              <div
                onPointerDown={startDrag('move')}
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.width * 100}%`,
                  height: `${crop.height * 100}%`,
                }}
                className="absolute border-2 border-white shadow-[0_0_0_1px_rgba(220,38,38,0.85)] cursor-move touch-none"
              >
                {/* 3x3 Rule-of-Thirds Grid */}
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/30" />
                  <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/30" />
                  <div className="absolute top-1/3 left-0 right-0 h-px bg-white/30" />
                  <div className="absolute top-2/3 left-0 right-0 h-px bg-white/30" />
                </div>

                {/* Corner Resize Handles (larger touch targets on mobile) */}
                <div
                  onPointerDown={startDrag('nw')}
                  title="Resize top-left"
                  className="absolute -left-2.5 -top-2.5 w-5 h-5 sm:-left-1.5 sm:-top-1.5 sm:w-3.5 sm:h-3.5 bg-primary-container border-2 border-white cursor-nwse-resize touch-none"
                />
                <div
                  onPointerDown={startDrag('ne')}
                  title="Resize top-right"
                  className="absolute -right-2.5 -top-2.5 w-5 h-5 sm:-right-1.5 sm:-top-1.5 sm:w-3.5 sm:h-3.5 bg-primary-container border-2 border-white cursor-nesw-resize touch-none"
                />
                <div
                  onPointerDown={startDrag('sw')}
                  title="Resize bottom-left"
                  className="absolute -left-2.5 -bottom-2.5 w-5 h-5 sm:-left-1.5 sm:-bottom-1.5 sm:w-3.5 sm:h-3.5 bg-primary-container border-2 border-white cursor-nesw-resize touch-none"
                />
                <div
                  onPointerDown={startDrag('se')}
                  title="Resize bottom-right"
                  className="absolute -right-2.5 -bottom-2.5 w-5 h-5 sm:-right-1.5 sm:-bottom-1.5 sm:w-3.5 sm:h-3.5 bg-primary-container border-2 border-white cursor-nwse-resize touch-none"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {cropError && (
        <div className="bg-red-950/80 border border-red-500 text-red-200 px-3 py-2 font-space text-[11px]">
          {cropError}
        </div>
      )}

      {/* Cropper Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          disabled={isBusy}
          onClick={handleResetCrop}
          className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3 py-1.5 sm:py-1 border border-white/25 hover:border-white text-white/85 hover:text-white font-space text-[10px] font-bold uppercase transition-colors disabled:opacity-50"
        >
          RESET CROP
        </button>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-1.5">
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3 py-1.5 sm:py-1 border border-white/25 hover:border-white text-white font-space text-[10px] font-bold uppercase transition-colors disabled:opacity-50"
          >
            CANCEL
          </button>
          {onUseOriginal && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onUseOriginal()}
              className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3 py-1.5 sm:py-1 bg-white hover:bg-[#E4E4E7] text-[#111111] font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors disabled:opacity-50"
            >
              {isBusy ? 'UPLOADING...' : 'UPLOAD ORIGINAL (NO CROP)'}
            </button>
          )}
          <button
            type="button"
            disabled={isBusy || !naturalSize}
            onClick={handleApplyCrop}
            className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3.5 py-1.5 sm:py-1 bg-primary-container hover:bg-white hover:text-[#111111] text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors disabled:opacity-50"
          >
            {isBusy ? 'UPLOADING CROPPED IMAGE...' : 'APPLY CROP & UPLOAD ↑'}
          </button>
        </div>
      </div>
    </div>
  );
};
