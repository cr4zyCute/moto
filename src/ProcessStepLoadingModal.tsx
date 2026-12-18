import React from 'react';

export interface ProcessStep {
  label: string;
  detail?: string;
}

export interface ProcessStepLoadingModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  steps: ProcessStep[];
  currentStepIndex: number;
  progressPercent: number;
  badge?: string;
}

export const ProcessStepLoadingModal: React.FC<ProcessStepLoadingModalProps> = ({
  isOpen,
  title,
  subtitle,
  steps,
  currentStepIndex,
  progressPercent,
  badge = 'LIVE DATABASE OPERATION',
}) => {
  if (!isOpen) return null;

  const boundedProgress = Math.max(0, Math.min(100, Math.round(progressPercent)));
  const activeStep = steps[currentStepIndex] || steps[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-live="polite"
      className="fixed inset-0 z-[140] bg-black/85 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-[#FFFFFF] text-[#111111] border-2 border-[#111111] w-full max-w-md max-h-[92dvh] flex flex-col shadow-[4px_4px_0px_#DC2626] sm:shadow-[8px_8px_0px_#DC2626] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header Bar */}
        <div className="bg-[#111111] text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-[#27272A] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-primary-container animate-ping shrink-0" />
            <span className="font-space text-[10px] font-extrabold uppercase tracking-widest text-[#A1A1AA] truncate">
              {badge}
            </span>
          </div>
          <span className="font-space text-[12px] font-extrabold text-primary-container tabular-nums shrink-0">
            {boundedProgress}%
          </span>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 shrink-0 border-2 border-[#111111] bg-[#F4F4F5] flex items-center justify-center">
              <span className="w-5 h-5 rounded-full border-2 border-[#111111] border-t-primary-container animate-spin" />
            </div>
            <div className="min-w-0 flex-1">
              {subtitle && (
                <div className="font-space text-[9.5px] font-extrabold text-[#71717A] uppercase tracking-wider mb-0.5">
                  {subtitle}
                </div>
              )}
              <h2 className="font-anton text-[22px] text-[#111111] uppercase leading-tight">
                {title}
              </h2>
              <p className="font-space text-[11px] font-bold text-primary-container truncate mt-0.5">
                {activeStep?.label || 'Processing...'}
              </p>
            </div>
          </div>

          {/* Precision Animated Progress Bar */}
          <div className="space-y-1">
            <div className="w-full h-3 bg-[#E5E7EB] border border-[#111111] overflow-hidden">
              <div
                className="h-full bg-primary-container transition-all duration-300 ease-out"
                style={{ width: `${boundedProgress}%` }}
              />
            </div>
            <div className="flex items-center justify-between font-space text-[9.5px] text-[#71717A] uppercase font-bold tabular-nums">
              <span>STEP {Math.min(currentStepIndex + 1, steps.length)} OF {steps.length}</span>
              <span>{boundedProgress}% COMPLETE</span>
            </div>
          </div>

          {/* Detailed Steps Checklist */}
          {steps.length > 1 && (
            <div className="bg-[#F9FAFB] border border-[#E5E7EB] p-3 space-y-2">
              {steps.map((st, idx) => {
                const isPast = idx < currentStepIndex;
                const isCurrent = idx === currentStepIndex;

                return (
                  <div
                    key={st.label}
                    className={`flex items-center gap-2.5 font-space text-[10.5px] transition-colors ${
                      isPast
                        ? 'text-[#16A34A] font-bold'
                        : isCurrent
                          ? 'text-[#111111] font-extrabold'
                          : 'text-[#A1A1AA]'
                    }`}
                  >
                    <span className="shrink-0 w-4 h-4 flex items-center justify-center">
                      {isPast ? (
                        <svg
                          className="w-3.5 h-3.5 text-[#16A34A]"
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3.5 8.5l3 3 6-7" />
                        </svg>
                      ) : isCurrent ? (
                        <span className="w-2.5 h-2.5 rounded-full bg-primary-container animate-pulse" />
                      ) : (
                        <span className="w-2 h-2 rounded-full border border-[#D4D4D8]" />
                      )}
                    </span>
                    <span className="truncate">{st.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
