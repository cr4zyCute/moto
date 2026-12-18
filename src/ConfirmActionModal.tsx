import React, { useEffect, useRef } from 'react';

export interface ConfirmActionModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  message: string;
  badge?: string;
  variant?: 'danger' | 'warning' | 'primary';
  confirmLabel?: string;
  cancelLabel?: string;
  isProcessing?: boolean;
  processingLabel?: string;
  itemPreview?: {
    image?: string;
    title: string;
    subtitle?: string;
    badge?: string;
    detail?: string;
  };
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  isOpen,
  title,
  subtitle,
  message,
  badge = 'ACTION REQUIRED',
  variant = 'danger',
  confirmLabel = 'CONFIRM',
  cancelLabel = 'CANCEL',
  isProcessing = false,
  processingLabel = 'PROCESSING...',
  itemPreview,
  onConfirm,
  onCancel,
}) => {
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isProcessing) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isProcessing, onCancel]);

  useEffect(() => {
    if (isOpen) {
      confirmBtnRef.current?.focus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const shadowColor =
    variant === 'danger'
      ? 'shadow-[4px_4px_0px_#DC2626] sm:shadow-[8px_8px_0px_#DC2626]'
      : variant === 'warning'
        ? 'shadow-[4px_4px_0px_#F59E0B] sm:shadow-[8px_8px_0px_#F59E0B]'
        : 'shadow-[4px_4px_0px_#111111] sm:shadow-[8px_8px_0px_#111111]';

  const confirmBtnBg =
    variant === 'danger'
      ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
      : variant === 'warning'
        ? 'bg-[#D97706] hover:bg-[#B45309] text-white'
        : 'bg-[#111111] hover:bg-primary-container text-white';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
    >
      <div
        className={`bg-[#FFFFFF] text-[#111111] border-2 border-[#111111] w-full max-w-lg max-h-[92dvh] flex flex-col ${shadowColor} overflow-hidden animate-in fade-in zoom-in-95 duration-150`}
      >
        {/* Header Bar */}
        <div className="bg-[#111111] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-[#27272A] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                variant === 'danger'
                  ? 'bg-[#EF4444] animate-pulse'
                  : variant === 'warning'
                    ? 'bg-[#F59E0B]'
                    : 'bg-white'
              }`}
            />
            <span className="font-space text-[10px] font-extrabold uppercase tracking-widest text-[#A1A1AA] truncate">
              {badge}
            </span>
          </div>
          {!isProcessing && (
            <button
              type="button"
              onClick={onCancel}
              className="font-space text-[11px] font-bold uppercase text-[#A1A1AA] hover:text-white transition-colors shrink-0"
              aria-label="Close confirmation dialog"
            >
              CLOSE ✕
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          <div className="flex items-start gap-3.5">
            {/* Architectural Icon Box */}
            <div
              className={`w-12 h-12 shrink-0 border-2 border-[#111111] flex items-center justify-center ${
                variant === 'danger'
                  ? 'bg-[#FEE2E2] text-[#DC2626]'
                  : variant === 'warning'
                    ? 'bg-[#FEF3C7] text-[#D97706]'
                    : 'bg-[#F4F4F5] text-[#111111]'
              }`}
            >
              {variant === 'danger' ? (
                <svg
                  className="w-6 h-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
              ) : (
                <svg
                  className="w-6 h-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              )}
            </div>

            <div className="min-w-0 flex-1">
              {subtitle && (
                <div className="font-space text-[10px] font-extrabold text-[#71717A] uppercase tracking-wider mb-0.5">
                  {subtitle}
                </div>
              )}
              <h2
                id="confirm-modal-title"
                className="font-anton text-[22px] sm:text-[24px] uppercase text-[#111111] leading-tight"
              >
                {title}
              </h2>
              <p className="font-hanken text-[13px] text-[#52525B] mt-1.5 leading-relaxed">
                {message}
              </p>
            </div>
          </div>

          {/* Optional Item Snapshot Card */}
          {itemPreview && (
            <div className="bg-[#F9FAFB] border border-[#E5E7EB] p-3 sm:p-3.5 flex items-center gap-3">
              {itemPreview.image && (
                <div className="w-16 h-14 bg-white border border-[#D4D4D8] p-1 flex items-center justify-center shrink-0">
                  <img
                    src={itemPreview.image}
                    alt={itemPreview.title}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {itemPreview.badge && (
                    <span className="px-1.5 py-0.5 bg-[#111111] text-white font-space text-[9px] font-bold uppercase shrink-0">
                      {itemPreview.badge}
                    </span>
                  )}
                  <span className="font-space text-[11px] font-extrabold text-[#111111] uppercase truncate">
                    {itemPreview.title}
                  </span>
                </div>
                {itemPreview.subtitle && (
                  <div className="font-hanken text-[12px] text-[#52525B] truncate mt-0.5">
                    {itemPreview.subtitle}
                  </div>
                )}
                {itemPreview.detail && (
                  <div className="font-space text-[11px] font-extrabold text-primary-container tabular-nums mt-1">
                    {itemPreview.detail}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={onCancel}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] font-space text-[11px] font-bold uppercase tracking-wider text-[#111111] transition-colors disabled:opacity-50"
            >
              {cancelLabel}
            </button>
            <button
              ref={confirmBtnRef}
              type="button"
              disabled={isProcessing}
              onClick={onConfirm}
              className={`w-full sm:w-auto min-h-[44px] px-6 py-2.5 font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 ${confirmBtnBg} disabled:opacity-60`}
            >
              {isProcessing && (
                <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin shrink-0" />
              )}
              <span>{isProcessing ? processingLabel : confirmLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
