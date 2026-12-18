import React, { useMemo, useState } from 'react';

export interface BulkFbVehicleDraft {
  draftId: string;
  photoIndex: number;
  selected: boolean;
  brand: string;
  name: string;
  categoryKey: 'underbone-clutch' | 'scooters' | 'superbikes' | 'cars';
  categoryBadge: string;
  transmissionType:
    | 'Manual Transmission'
    | 'Semi-Auto Underbone'
    | 'Automatic Scooter'
    | 'Automatic / CVT Car'
    | '4x4 Off-Road / AT';
  numericPrice: number;
  monthlyPrice: string;
  engineSpec: string;
  powerSpec: string;
  description: string;
  image: string;
  visionExtracted: boolean;
}

interface BulkFbAlbumModalProps {
  isOpen: boolean;
  onClose: () => void;
  authHeaders: () => Record<string, string>;
  existingProductNames: string[];
  onPublished: (createdCount: number) => void;
}

const CATEGORY_OPTIONS: Array<{
  value: BulkFbVehicleDraft['categoryKey'];
  label: string;
  defaultBadge: string;
  defaultTransmission: BulkFbVehicleDraft['transmissionType'];
}> = [
  {
    value: 'cars',
    label: 'Cars, SUVs & 4x4',
    defaultBadge: 'CAR / SUV',
    defaultTransmission: 'Automatic / CVT Car',
  },
  {
    value: 'scooters',
    label: 'Scooters & Maxi',
    defaultBadge: 'AUTOMATIC SCOOTER',
    defaultTransmission: 'Automatic Scooter',
  },
  {
    value: 'underbone-clutch',
    label: 'Underbone & Manual',
    defaultBadge: 'UNDERBONE',
    defaultTransmission: 'Manual Transmission',
  },
  {
    value: 'superbikes',
    label: 'Big Bikes & Touring',
    defaultBadge: 'BIG BIKE',
    defaultTransmission: 'Manual Transmission',
  },
];

const TRANSMISSION_OPTIONS: BulkFbVehicleDraft['transmissionType'][] = [
  'Automatic / CVT Car',
  '4x4 Off-Road / AT',
  'Automatic Scooter',
  'Semi-Auto Underbone',
  'Manual Transmission',
];

export const BulkFbAlbumModal: React.FC<BulkFbAlbumModalProps> = ({
  isOpen,
  onClose,
  authHeaders,
  existingProductNames,
  onPublished,
}) => {
  const [albumUrl, setAlbumUrl] = useState('');
  const [maxItems, setMaxItems] = useState<number>(25);
  const [scanning, setScanning] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [warningMsg, setWarningMsg] = useState('');
  const [scanMeta, setScanMeta] = useState<{
    totalFound: number;
    usedGraphApi: boolean;
    usedVisionAi: boolean;
    permanentCdn: boolean;
  } | null>(null);
  const [drafts, setDrafts] = useState<BulkFbVehicleDraft[]>([]);
  const [zoomImage, setZoomImage] = useState<string | null>(null);

  const normalizedExistingSet = useMemo(
    () =>
      new Set(
        existingProductNames
          .map((n) => n.trim().toLowerCase().replace(/\s+/g, ' '))
          .filter(Boolean)
      ),
    [existingProductNames]
  );

  if (!isOpen) return null;

  const selectedDrafts = drafts.filter((d) => d.selected && d.name.trim().length > 0);
  const allSelected = drafts.length > 0 && drafts.every((d) => d.selected);

  const handleScanAlbum = async () => {
    const trimmed = albumUrl.trim();
    if (!trimmed) {
      setErrorMsg('Please paste a public Facebook album or multi-photo post link first.');
      return;
    }
    setScanning(true);
    setErrorMsg('');
    setWarningMsg('');
    setDrafts([]);
    setScanMeta(null);

    try {
      const res = await fetch('/api/admin/import-facebook-album', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ url: trimmed, maxItems, useVision: true }),
      });
      const data = (await res.json()) as {
        error?: string;
        drafts?: BulkFbVehicleDraft[];
        totalFound?: number;
        usedGraphApi?: boolean;
        usedVisionAi?: boolean;
        permanentCdn?: boolean;
        warning?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to scan Facebook album post.');
      }
      setDrafts(Array.isArray(data.drafts) ? data.drafts : []);
      setScanMeta({
        totalFound: Number(data.totalFound || 0),
        usedGraphApi: Boolean(data.usedGraphApi),
        usedVisionAi: Boolean(data.usedVisionAi),
        permanentCdn: Boolean(data.permanentCdn),
      });
      if (data.warning) {
        setWarningMsg(data.warning);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not scan Facebook album link.');
    } finally {
      setScanning(false);
    }
  };

  const updateDraft = (draftId: string, patch: Partial<BulkFbVehicleDraft>) => {
    setDrafts((prev) =>
      prev.map((item) => (item.draftId === draftId ? { ...item, ...patch } : item))
    );
  };

  const handleToggleAll = () => {
    const next = !allSelected;
    setDrafts((prev) => prev.map((d) => ({ ...d, selected: next })));
  };

  const handleSetAllCategory = (catKey: BulkFbVehicleDraft['categoryKey']) => {
    const meta = CATEGORY_OPTIONS.find((c) => c.value === catKey);
    if (!meta) return;
    setDrafts((prev) =>
      prev.map((d) => ({
        ...d,
        categoryKey: catKey,
        categoryBadge: meta.defaultBadge,
        transmissionType: meta.defaultTransmission,
      }))
    );
  };

  const handlePublishSelected = async () => {
    if (selectedDrafts.length === 0) {
      setErrorMsg('Select at least one vehicle with a title before publishing.');
      return;
    }
    setPublishing(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin/products/bulk', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ products: selectedDrafts }),
      });
      const data = (await res.json()) as { error?: string; createdCount?: number };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to publish selected vehicles.');
      }
      const createdCount = Number(data.createdCount || selectedDrafts.length);
      setDrafts([]);
      setAlbumUrl('');
      setScanMeta(null);
      setWarningMsg('');
      onPublished(createdCount);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish vehicles.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && !scanning && !publishing) onClose();
      }}
    >
      <div className="w-full max-w-[1160px] max-h-[92vh] bg-[#FFFFFF] border-2 border-[#111111] shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="bg-[#111111] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-[#1877F2] text-white font-space text-[9.5px] font-extrabold uppercase tracking-wider">
                1-LINK BULK IMPORTER
              </span>
              <span className="font-space text-[10px] text-[#A1A1AA] uppercase tracking-wider hidden sm:inline">
                0-MB LINK-FIRST • INDIVIDUAL VEHICLE LISTINGS
              </span>
            </div>
            <h2 className="font-anton text-[22px] sm:text-[24px] uppercase tracking-wide leading-tight mt-1">
              IMPORT MULTI-VEHICLE FACEBOOK ALBUM
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={scanning || publishing}
            aria-label="Close bulk importer"
            className="w-9 h-9 bg-white/10 hover:bg-primary-container text-white flex items-center justify-center transition-colors shrink-0 disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Step 1: Paste 1 Link Bar */}
        <div className="p-4 sm:p-5 bg-[#FAFAFA] border-b border-[#E5E7EB] space-y-3 shrink-0">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              value={albumUrl}
              onChange={(e) => setAlbumUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !scanning) handleScanAlbum();
              }}
              placeholder="Paste 1 JMC CarMoto Facebook multi-photo post link (https://www.facebook.com/...)"
              className="flex-1 h-11 px-3.5 bg-white border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13.5px] text-[#111111]"
            />
            <select
              value={maxItems}
              onChange={(e) => setMaxItems(Number(e.target.value))}
              aria-label="Maximum units to scan"
              className="h-11 px-3 bg-white border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-space text-[11px] font-bold uppercase text-[#111111]"
            >
              <option value={12}>UP TO 12 UNITS</option>
              <option value={25}>UP TO 25 UNITS</option>
              <option value={40}>UP TO 40 UNITS</option>
              <option value={60}>UP TO 60 UNITS</option>
            </select>
            <button
              type="button"
              onClick={handleScanAlbum}
              disabled={scanning || publishing}
              className="h-11 px-5 bg-[#1877F2] hover:bg-[#111111] disabled:opacity-50 text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors shrink-0 flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">
                {scanning ? 'hourglass_top' : 'auto_awesome'}
              </span>
              <span>{scanning ? 'SCANNING ALBUM...' : 'SCAN ALBUM'}</span>
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 font-hanken text-[13px]">
              {errorMsg}
            </div>
          )}

          {warningMsg && (
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 font-hanken text-[12.5px] leading-snug">
              <strong>Heads up:</strong> {warningMsg}
            </div>
          )}

          {scanMeta && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 bg-[#111111] text-white font-space text-[10px] font-bold uppercase tracking-wider">
                  {drafts.length} UNIT DRAFTS EXTRACTED
                </span>
                <span className="px-2.5 py-1 bg-white border border-[#D4D4D8] text-[#111111] font-space text-[10px] font-bold uppercase tracking-wider">
                  {scanMeta.permanentCdn ? 'CLOUDINARY CDN' : '0-MB FB LINK PROXY'}
                </span>
                <span
                  className={`px-2.5 py-1 font-space text-[10px] font-bold uppercase tracking-wider ${
                    scanMeta.usedVisionAi
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-[#F4F4F5] text-[#52525B] border border-[#D4D4D8]'
                  }`}
                >
                  {scanMeta.usedVisionAi ? '✓ GEMINI FLYER OCR ACTIVE' : 'MANUAL EDIT MODE'}
                </span>
                {scanMeta.usedGraphApi && (
                  <span className="px-2.5 py-1 bg-blue-100 text-blue-800 border border-blue-200 font-space text-[10px] font-bold uppercase tracking-wider">
                    ✓ FULL GRAPH API ALBUM
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleAll}
                  className="px-2.5 py-1 bg-white hover:bg-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[10px] font-bold uppercase transition-colors"
                >
                  {allSelected ? 'DESELECT ALL' : 'SELECT ALL'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAllCategory('cars')}
                  className="px-2.5 py-1 bg-white hover:bg-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[10px] font-bold uppercase transition-colors"
                >
                  ALL CARS
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAllCategory('scooters')}
                  className="px-2.5 py-1 bg-white hover:bg-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[10px] font-bold uppercase transition-colors"
                >
                  ALL SCOOTERS
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Step 2: Scrollable Draft Review List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[#F4F4F5] space-y-3">
          {scanning ? (
            <div className="py-16 text-center space-y-2">
              <span className="material-symbols-outlined text-[40px] text-[#1877F2] animate-spin">
                progress_activity
              </span>
              <p className="font-space text-[13px] font-bold uppercase tracking-wider text-[#111111]">
                Extracting vehicle flyers from Facebook post...
              </p>
              <p className="font-hanken text-[13px] text-[#71717A]">
                Reading flyer photos and preparing individual unit drafts.
              </p>
            </div>
          ) : drafts.length === 0 ? (
            <div className="py-14 px-6 bg-white border border-dashed border-[#D4D4D8] text-center space-y-2">
              <span className="material-symbols-outlined text-[40px] text-[#A1A1AA]">
                photo_library
              </span>
              <p className="font-space text-[13px] font-bold uppercase tracking-wider text-[#111111]">
                Paste 1 multi-vehicle Facebook post link above to start
              </p>
              <p className="font-hanken text-[13px] text-[#71717A] max-w-lg mx-auto">
                Each flyer photo in the post will become its own editable vehicle listing so you can
                publish all units individually in one click without using database storage.
              </p>
            </div>
          ) : (
            drafts.map((draft, idx) => {
              const isPossibleDuplicate = normalizedExistingSet.has(
                draft.name.trim().toLowerCase().replace(/\s+/g, ' ')
              );
              return (
                <div
                  key={draft.draftId}
                  className={`bg-white border p-3.5 transition-all ${
                    draft.selected ? 'border-[#111111]' : 'border-[#E5E7EB] opacity-60'
                  }`}
                >
                  <div className="flex flex-col md:flex-row gap-3.5 items-start">
                    {/* Checkbox + Flyer Thumbnail */}
                    <div className="flex items-start gap-3 shrink-0">
                      <input
                        type="checkbox"
                        checked={draft.selected}
                        onChange={(e) => updateDraft(draft.draftId, { selected: e.target.checked })}
                        aria-label={`Select unit ${idx + 1}`}
                        className="mt-1 w-4 h-4 accent-[#111111] cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => setZoomImage(draft.image)}
                        title="Click to inspect full flyer"
                        className="relative w-28 h-28 bg-[#F4F4F5] border border-[#E5E7EB] overflow-hidden shrink-0 group cursor-zoom-in"
                      >
                        <img
                          src={draft.image}
                          alt={draft.name}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-black/75 text-white font-space text-[9px] font-bold">
                          #{idx + 1}
                        </span>
                      </button>
                    </div>

                    {/* Editable Vehicle Fields */}
                    <div className="flex-1 min-w-0 w-full space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {draft.visionExtracted && (
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 font-space text-[9px] font-bold uppercase">
                            AI READ FROM FLYER
                          </span>
                        )}
                        {isPossibleDuplicate && (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 font-space text-[9px] font-bold uppercase">
                            ⚠ SIMILAR NAME ALREADY IN INVENTORY
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block font-space text-[9px] font-bold uppercase text-[#71717A] mb-0.5">
                            BRAND
                          </label>
                          <input
                            type="text"
                            value={draft.brand}
                            onChange={(e) =>
                              updateDraft(draft.draftId, { brand: e.target.value.toUpperCase() })
                            }
                            className="w-full px-2.5 py-1.5 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-space text-[12px] font-bold uppercase"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block font-space text-[9px] font-bold uppercase text-[#71717A] mb-0.5">
                            VEHICLE MODEL / TITLE
                          </label>
                          <input
                            type="text"
                            value={draft.name}
                            onChange={(e) => updateDraft(draft.draftId, { name: e.target.value })}
                            placeholder="e.g. NISSAN TERRA VE 2024 4X2"
                            className="w-full px-2.5 py-1.5 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px] font-semibold"
                          />
                        </div>

                        <div>
                          <label className="block font-space text-[9px] font-bold uppercase text-[#71717A] mb-0.5">
                            CASH PRICE (₱)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={draft.numericPrice || ''}
                            onChange={(e) =>
                              updateDraft(draft.draftId, {
                                numericPrice: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            placeholder="e.g. 1195000"
                            className="w-full px-2.5 py-1.5 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-space text-[13px] font-bold tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block font-space text-[9px] font-bold uppercase text-[#71717A] mb-0.5">
                            CATEGORY
                          </label>
                          <select
                            value={draft.categoryKey}
                            onChange={(e) => {
                              const nextCat = e.target.value as BulkFbVehicleDraft['categoryKey'];
                              const meta = CATEGORY_OPTIONS.find((c) => c.value === nextCat);
                              updateDraft(draft.draftId, {
                                categoryKey: nextCat,
                                categoryBadge: meta?.defaultBadge || draft.categoryBadge,
                                transmissionType:
                                  meta?.defaultTransmission || draft.transmissionType,
                              });
                            }}
                            className="w-full px-2.5 py-1.5 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[12.5px]"
                          >
                            {CATEGORY_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block font-space text-[9px] font-bold uppercase text-[#71717A] mb-0.5">
                            TRANSMISSION
                          </label>
                          <select
                            value={draft.transmissionType}
                            onChange={(e) =>
                              updateDraft(draft.draftId, {
                                transmissionType: e.target
                                  .value as BulkFbVehicleDraft['transmissionType'],
                              })
                            }
                            className="w-full px-2.5 py-1.5 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[12.5px]"
                          >
                            {TRANSMISSION_OPTIONS.map((tx) => (
                              <option key={tx} value={tx}>
                                {tx}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block font-space text-[9px] font-bold uppercase text-[#71717A] mb-0.5">
                            DP / MONTHLY / PAPERS
                          </label>
                          <input
                            type="text"
                            value={draft.monthlyPrice}
                            onChange={(e) =>
                              updateDraft(draft.draftId, { monthlyPrice: e.target.value })
                            }
                            placeholder="₱195K DP • ₱40K/mo (4 Yrs)"
                            className="w-full px-2.5 py-1.5 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[12.5px]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-space text-[9px] font-bold uppercase text-[#71717A] mb-0.5">
                          DESCRIPTION
                        </label>
                        <input
                          type="text"
                          value={draft.description}
                          onChange={(e) =>
                            updateDraft(draft.draftId, { description: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[12.5px] text-[#3F3F46]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="px-5 py-3.5 bg-white border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="font-space text-[11px] font-bold uppercase tracking-wider text-[#52525B]">
            {selectedDrafts.length} OF {drafts.length} UNITS READY TO PUBLISH
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={publishing}
              className="px-4 py-2.5 bg-white hover:bg-[#F4F4F5] border border-[#D4D4D8] font-space text-[11px] font-bold uppercase tracking-wider text-[#111111] transition-colors"
            >
              CANCEL
            </button>
            <button
              type="button"
              onClick={handlePublishSelected}
              disabled={publishing || scanning || selectedDrafts.length === 0}
              className="px-5 py-2.5 bg-primary-container hover:bg-[#111111] disabled:opacity-45 text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors"
            >
              {publishing
                ? 'PUBLISHING UNITS...'
                : `PUBLISH ${selectedDrafts.length} INDIVIDUAL ${
                    selectedDrafts.length === 1 ? 'UNIT' : 'UNITS'
                  }`}
            </button>
          </div>
        </div>
      </div>

      {/* Quick Flyer Zoom Lightbox */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-[130] bg-black/85 flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setZoomImage(null)}
        >
          <img
            src={zoomImage}
            alt="Full vehicle flyer preview"
            className="max-w-full max-h-[90vh] object-contain shadow-2xl border border-white/20"
          />
        </div>
      )}
    </div>
  );
};
