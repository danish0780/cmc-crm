import React, { useState, useRef, useEffect, useId } from 'react';
import { Search, ChevronDown, X, Check } from 'lucide-react';

export interface AutocompleteOption {
  label: string;
  value: string;
  sublabel?: string;
  category?: string;
}

interface AutocompleteProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: (string | AutocompleteOption)[];
  placeholder?: string;
  allowCustom?: boolean;
  required?: boolean;
  error?: string;
  disabled?: boolean;
  id?: string;
  helperText?: string;
  emptyMessage?: string;
}

export const Autocomplete: React.FC<AutocompleteProps> = ({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select or type...',
  allowCustom = true,
  required = false,
  error,
  disabled = false,
  id: customId,
  helperText,
  emptyMessage = 'No matching options found',
}) => {
  const generatedId = useId();
  const inputId = customId || generatedId;
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState(value || '');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxRef = useRef<HTMLUListElement>(null);

  // Sync internal query state with external value prop
  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  // Normalize options into AutocompleteOption objects
  const normalizedOptions: AutocompleteOption[] = React.useMemo(() => {
    return options.map(opt => {
      if (typeof opt === 'string') {
        return { label: opt, value: opt };
      }
      return opt;
    });
  }, [options]);

  // Filter options based on query
  const filteredOptions = React.useMemo(() => {
    const q = (query || '').trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter(opt =>
      opt.label.toLowerCase().includes(q) ||
      (opt.sublabel && opt.sublabel.toLowerCase().includes(q)) ||
      (opt.category && opt.category.toLowerCase().includes(q))
    );
  }, [normalizedOptions, query]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
        // If not custom and query doesn't match an exact option, reset or keep value
        if (!allowCustom) {
          const match = normalizedOptions.find(o => o.label.toLowerCase() === (query || '').toLowerCase());
          if (match) {
            onChange(match.value);
            setQuery(match.label);
          } else {
            onChange('');
            setQuery('');
          }
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside, true);
    return () => document.removeEventListener('mousedown', handleClickOutside, true);
  }, [allowCustom, normalizedOptions, query, onChange]);

  // Scroll active option into view
  useEffect(() => {
    if (highlightedIndex >= 0 && listboxRef.current) {
      const items = listboxRef.current.querySelectorAll('li[role="option"]');
      if (items[highlightedIndex]) {
        items[highlightedIndex].scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex]);

  const handleSelectOption = (opt: AutocompleteOption, e?: React.SyntheticEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    onChange(opt.value);
    setQuery(opt.label);
    setIsOpen(false);
    setHighlightedIndex(-1);
    // Don't steal focus aggressively if in mobile/touch, but keep input reference intact
  };

  const handleClear = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onChange('');
    setQuery('');
    setHighlightedIndex(-1);
    setIsOpen(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    setQuery(newVal);
    setIsOpen(true);
    setHighlightedIndex(-1);
    if (allowCustom) {
      onChange(newVal);
    }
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
      if (isOpen && highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
        e.preventDefault();
        e.stopPropagation();
        handleSelectOption(filteredOptions[highlightedIndex]);
      } else if (isOpen && allowCustom && query.trim()) {
        e.preventDefault();
        e.stopPropagation();
        onChange(query.trim());
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      setHighlightedIndex(-1);
    } else if (e.key === 'Tab') {
      setIsOpen(false);
      if (!allowCustom) {
        const match = normalizedOptions.find(o => o.label.toLowerCase() === (query || '').toLowerCase());
        if (match) {
          onChange(match.value);
          setQuery(match.label);
        } else {
          onChange('');
          setQuery('');
        }
      }
    }
  };

  // Group filtered options if categories exist
  const hasCategories = filteredOptions.some(opt => !!opt.category);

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

      <div className="relative">
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          className={`w-full rounded-xl border px-3.5 py-2.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 transition-all duration-200 outline-none pr-16 ${
            error
              ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
              : 'border-slate-300 dark:border-slate-700 focus:border-emerald-500 dark:focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20'
          } ${disabled ? 'opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-800' : ''}`}
        />

        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center space-x-1">
          {query && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Clear input"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!disabled) setIsOpen(prev => !prev);
            }}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            tabIndex={-1}
          >
            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
          </button>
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
          style={{ maxHeight: '280px' }}
        >
          <ul
            ref={listboxRef}
            role="listbox"
            className="overflow-y-auto max-h-64 p-1 space-y-0.5 divide-y divide-transparent"
          >
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-3 text-xs text-slate-500 dark:text-slate-400 text-center">
                {emptyMessage}
                {allowCustom && query.trim() && (
                  <div className="mt-1 font-medium text-emerald-600 dark:text-emerald-400">
                    Press Enter or click away to use &ldquo;{query.trim()}&rdquo;
                  </div>
                )}
              </li>
            ) : (
              filteredOptions.map((opt, index) => {
                const isSelected = value === opt.value;
                const isHighlighted = highlightedIndex === index;

                return (
                  <li
                    key={`${opt.value}-${index}`}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onMouseDown={(e) => {
                      // Prevent input blur before selection completes
                      e.preventDefault();
                    }}
                    onClick={(e) => handleSelectOption(opt, e)}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer text-sm transition-colors ${
                      isHighlighted
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : isSelected
                        ? 'bg-slate-50 dark:bg-slate-800/80 font-semibold text-slate-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex flex-col min-w-0 pr-2">
                      <div className="flex items-center space-x-2">
                        <span className="truncate">{opt.label}</span>
                        {opt.category && (
                          <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-medium shrink-0">
                            {opt.category}
                          </span>
                        )}
                      </div>
                      {opt.sublabel && (
                        <span className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {opt.sublabel}
                        </span>
                      )}
                    </div>

                    {isSelected && (
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 ml-2" />
                    )}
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
