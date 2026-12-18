import React, { useState, useRef, useEffect, useId, useCallback } from 'react';

export interface CustomSelectOption {
  value: string;
  label: string;
  count?: number;
  badge?: string;
  description?: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  headerTitle?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Select option...',
  className = '',
  triggerClassName = '',
  menuClassName = '',
  headerTitle,
  ariaLabel = 'Select option',
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLUListElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  const selectedOption = options.find((opt) => opt.value === value);

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside, true);
    };
  }, [isOpen]);

  // Keep highlighted index in sync when opening
  useEffect(() => {
    if (isOpen) {
      const idx = options.findIndex((opt) => opt.value === value);
      setHighlightedIndex(idx >= 0 ? idx : 0);
    } else {
      setHighlightedIndex(-1);
    }
  }, [isOpen, value, options]);

  // Scroll active item into view
  useEffect(() => {
    if (isOpen && highlightedIndex >= 0 && listboxRef.current) {
      const item = listboxRef.current.children[highlightedIndex] as HTMLElement;
      if (item && item.scrollIntoView) {
        item.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [isOpen, highlightedIndex]);

  const selectOption = useCallback(
    (optValue: string) => {
      onChange(optValue);
      setIsOpen(false);
      triggerRef.current?.focus();
    },
    [onChange]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    switch (e.key) {
      case 'Escape':
      case 'Tab':
        e.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
        break;
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev < options.length - 1 ? prev + 1 : 0));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : options.length - 1));
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < options.length) {
          selectOption(options[highlightedIndex].value);
        }
        break;
      default:
        break;
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative inline-block text-left ${className}`}
      onKeyDown={handleKeyDown}
    >
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        id={`${id}-trigger`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={`${id}-menu`}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`w-full min-h-[44px] h-11 sm:h-10 px-3.5 bg-[#FFFFFF] border transition-all text-left flex items-center justify-between gap-3 font-space text-[11px] font-bold uppercase tracking-wider select-none ${
          disabled
            ? 'opacity-50 cursor-not-allowed border-[#E5E7EB] bg-[#F9FAFB] text-[#9CA3AF]'
            : isOpen
              ? 'border-[#111111] ring-1 ring-[#111111] text-[#111111] bg-[#FFFFFF] shadow-sm'
              : 'border-[#D4D4D8] hover:border-[#111111] text-[#111111] bg-[#FFFFFF]'
        } ${triggerClassName}`}
      >
        <span className="truncate flex items-center gap-2">
          {selectedOption ? (
            <>
              <span className="truncate">{selectedOption.label}</span>
              {typeof selectedOption.count === 'number' && (
                <span className="px-1.5 py-0.5 bg-[#F4F4F5] border border-[#E5E7EB] text-[10px] text-[#52525B] font-extrabold tabular-nums shrink-0">
                  {selectedOption.count}
                </span>
              )}
            </>
          ) : (
            <span className="text-[#9CA3AF] font-normal">{placeholder}</span>
          )}
        </span>

        {/* Clean SVG Chevron Icon */}
        <span
          className={`shrink-0 text-[#111111] transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-primary-container' : 'rotate-0'
          }`}
          aria-hidden="true"
        >
          <svg
            className="w-3.5 h-3.5"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 6l4 4 4-4" />
          </svg>
        </span>
      </button>

      {/* Popover Menu */}
      {isOpen && (
        <div
          className={`absolute left-0 right-0 sm:w-max sm:min-w-full sm:max-w-[min(320px,calc(100vw-2rem))] top-[calc(100%+4px)] z-50 bg-[#FFFFFF] border-2 border-[#111111] shadow-[0_12px_28px_rgba(0,0,0,0.18)] ${menuClassName}`}
        >
          {/* Header pill */}
          <div className="px-3 py-1.5 bg-[#111111] text-white flex items-center justify-between text-[9px] font-space font-extrabold uppercase tracking-widest border-b border-[#27272A]">
            <span>{headerTitle || 'SELECT OPTION'}</span>
            <span className="text-primary-container tabular-nums">
              {options.length} OPTIONS
            </span>
          </div>

          <ul
            ref={listboxRef}
            id={`${id}-menu`}
            role="listbox"
            tabIndex={-1}
            aria-label={ariaLabel}
            className="max-h-64 overflow-y-auto py-1 divide-y divide-[#F4F4F5] focus:outline-none"
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;

              return (
                <li
                  key={opt.value}
                  role="option"
                  id={`${id}-opt-${idx}`}
                  aria-selected={isSelected}
                  onClick={() => selectOption(opt.value)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`group relative px-3.5 py-2.5 cursor-pointer font-space text-[11px] font-bold uppercase transition-colors flex items-center justify-between gap-3 select-none ${
                    isSelected
                      ? 'bg-[#111111] text-white border-l-4 border-primary-container'
                      : isHighlighted
                        ? 'bg-[#F4F4F5] text-[#111111] border-l-4 border-[#111111]'
                        : 'text-[#111111] bg-white border-l-4 border-transparent hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {/* Active check icon or bullet */}
                    <span
                      className={`w-3.5 h-3.5 shrink-0 flex items-center justify-center ${
                        isSelected ? 'text-primary-container' : 'text-transparent'
                      }`}
                      aria-hidden="true"
                    >
                      <svg
                        className="w-3.5 h-3.5"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3.5 8.5l3 3 6-7" />
                      </svg>
                    </span>

                    <span className="truncate">{opt.label}</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {opt.badge && (
                      <span
                        className={`px-1 py-0.5 text-[8.5px] font-extrabold uppercase tracking-wider ${
                          isSelected
                            ? 'bg-[#27272A] text-white'
                            : 'bg-[#E4E4E7] text-[#52525B]'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    )}
                    {typeof opt.count === 'number' && (
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                          isSelected
                            ? 'bg-primary-container text-white'
                            : 'bg-[#F4F4F5] text-[#52525B] border border-[#E5E7EB]'
                        }`}
                      >
                        {opt.count}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};
