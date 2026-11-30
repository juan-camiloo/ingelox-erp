import React from 'react';
import { Search } from 'lucide-react';

export interface FilterTabOption<T extends string = string> {
  value: T;
  label: string;
}

interface ListFilterBarProps<T extends string = string> {
  tabs?: readonly FilterTabOption<T>[];
  activeTab?: T;
  onTabChange?: (tab: T) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  children?: React.ReactNode;
}

export function ListFilterBar<T extends string = string>({
  tabs,
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  searchPlaceholder,
  children,
}: ListFilterBarProps<T>) {
  const hasTabs = Boolean(tabs && tabs.length > 0 && onTabChange);

  return (
    <div className="erp-filter-bar flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
      {(hasTabs || children) && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2.5 flex-wrap min-w-0">
          {hasTabs && tabs && onTabChange && (
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 sm:pb-0">
              {tabs.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => onTabChange(tab.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                    activeTab === tab.value ? 'erp-btn-primary' : 'erp-btn-secondary'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
          {children}
        </div>
      )}

      <div className={`relative w-full lg:max-w-xs shrink-0 ${!hasTabs && !children ? 'lg:ml-auto' : ''}`}>
        <Search
          className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: 'var(--text-disabled)' }}
        />
        <input
          type="text"
          placeholder={searchPlaceholder}
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="erp-search-input"
        />
      </div>
    </div>
  );
}
