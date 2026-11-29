import React, { useState, useRef, useEffect, useId } from 'react';
import { X, ChevronDown, Check } from 'lucide-react';

interface MultiSelectProps {
  label?: string;
  values: string[];
  onChange: (values: string[]) => void;
  options: string[];
  placeholder?: string;
  allowCustom?: boolean;
  required?: boolean;
  error?: string;
  disabled?: boolean;
  id?: string;
  helperText?: string;
}

export const MultiSelect: React.FC<MultiSelectProps> = ({
  label,
  values = [],
  onChange,
  options = [],
  placeholder = 'Select or type and press Enter...',
  allowCustom = true,
  required = false,
  error,
  disabled = false,
  id: customId,
  helperText,
}) => {
  const generatedId = useId();
  const inputId = customId || generatedId;
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filteredOptions = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(opt => opt.toLowerCase().includes(q));
  }, [options, query]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside, true);
    return () => document.removeEventListener('mousedown', handleClickOutside, true);
  }, []);

  const toggleOption = (opt: string, closeAfterSelect = false) => {
    if (values.includes(opt)) {
      onChange(values.filter(v => v !== opt));
    } else {
      onChange([...values, opt]);
    }
    if (closeAfterSelect) {
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const removeValue = (valToRemove: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onChange(values.filter(v => v !== valToRemove));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedIndex(0);
      } else {
        setHighlightedIndex(prev =>
          prev < filteredOptions.length - 1 ? prev + 1 : 0
        );
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedIndex(filteredOptions.length - 1);
      } else {
        setHighlightedIndex(prev =>
          prev > 0 ? prev - 1 : filteredOptions.length - 1
        );
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (isOpen && highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
        toggleOption(filteredOptions[highlightedIndex], true);
        setQuery('');
      } else if (query.trim() && allowCustom) {
        const customVal = query.trim();
        if (!values.includes(customVal)) {
          onChange([...values, customVal]);
        }
        setQuery('');
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    } else if (e.key === 'Backspace' && !query && values.length > 0) {
      // Remove last tag when query is empty
      onChange(values.slice(0, -1));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {label && (
        <label 
          htmlFor={inputId}
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
        >
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Input container with chips */}
      <div
        onClick={() => {
          if (!disabled) {
            inputRef.current?.focus();
            setIsOpen(true);
          }
        }}
        className={`min-h-[42px] w-full rounded-xl border p-1.5 text-sm bg-white dark:bg-slate-900 transition-all duration-200 flex flex-wrap items-center gap-1.5 cursor-text ${
          error
            ? 'border-rose-400 focus-within:border-rose-500 focus-within:ring-2 focus-within:ring-rose-500/20'
            : 'border-slate-300 dark:border-slate-700 focus-within:border-emerald-500 dark:focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-500/20'
        } ${disabled ? 'opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-800' : ''}`}
      >
        {values.map(val => (
          <span
            key={val}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 animate-in fade-in zoom-in-95 duration-100"
          >
            <span>{val}</span>
            {!disabled && (
              <button
                type="button"
                onClick={(e) => removeValue(val, e)}
                className="hover:text-emerald-950 dark:hover:text-white p-0.5 rounded transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </span>
        ))}

        <input
          id={inputId}
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={values.length === 0 ? placeholder : 'Add more...'}
          className="flex-1 min-w-[120px] bg-transparent outline-none text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 px-2 py-1 text-sm"
        />

        <div 
          className="ml-auto pr-1 cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            if (!disabled) setIsOpen(prev => !prev);
          }}
        >
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </div>

      {helperText && !error && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{helperText}</p>
      )}
      {error && (
        <p className="mt-1 text-xs text-rose-500 font-medium">{error}</p>
      )}

      {/* Dropdown Menu */}
      {isOpen && (
        <div 
          className="absolute z-50 mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
          style={{ maxHeight: '240px' }}
        >
          <ul role="listbox" className="overflow-y-auto max-h-56 p-1 space-y-0.5">
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400 text-center">
                No matching options
                {allowCustom && query.trim() && (
                  <div className="mt-1 font-medium text-emerald-600 dark:text-emerald-400">
                    Press Enter to add &ldquo;{query.trim()}&rdquo;
                  </div>
                )}
              </li>
            ) : (
              filteredOptions.map((opt, index) => {
                const isSelected = values.includes(opt);
                const isHighlighted = highlightedIndex === index;

                return (
                  <li
                    key={opt}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleOption(opt, true);
                    }}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer text-sm transition-colors ${
                      isHighlighted
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : isSelected
                        ? 'bg-slate-50 dark:bg-slate-800/80 font-semibold text-slate-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span className="truncate">{opt}</span>
                    <div className="flex items-center">
                      <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                        isSelected 
                          ? 'bg-emerald-600 border-emerald-600 text-white' 
                          : 'border-slate-300 dark:border-slate-600 bg-transparent'
                      }`}>
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
