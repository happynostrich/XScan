import React from 'react';
import { Filter } from 'lucide-react';
import { PRESET_LIST_IDS } from '../services/twitter';

interface ListFilterProps {
  selectedListIds: string[];
  onToggleList: (listId: string) => void;
}

export function ListFilter({ selectedListIds, onToggleList }: ListFilterProps) {
  return (
    <div className="p-4 border-b border-twitter-border bg-twitter-dark-gray">
      <div className="flex items-center gap-2 mb-3">
        <Filter className="w-4 h-4 text-twitter-text-secondary" />
        <h3 className="font-semibold text-twitter-text">筛选 List</h3>
      </div>
      
      <div className="flex flex-wrap gap-2">
        {PRESET_LIST_IDS.map((listId) => (
          <button
            key={listId}
            onClick={() => onToggleList(listId)}
            className={`px-3 py-1 rounded-full text-sm transition-colors ${
              selectedListIds.includes(listId)
                ? 'bg-twitter-blue text-white'
                : 'bg-twitter-darker-gray text-twitter-text-secondary hover:bg-twitter-border'
            }`}
          >
            List {listId.slice(-4)}
          </button>
        ))}
      </div>
    </div>
  );
}

