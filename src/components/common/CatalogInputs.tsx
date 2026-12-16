import React, { useId, useState } from 'react';
import { Plus, Check, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const ADD = '__add_new__';

/**
 * Service category dropdown with a "+ Add new category" option.
 * A new category is saved for the whole company and shows up in every list right away.
 */
export const CategorySelect: React.FC<{
  value: string;
  onChange: (value: string) => void;
  className?: string;
  includeAll?: boolean;
  allLabel?: string;
}> = ({ value, onChange, className = '', includeAll, allLabel = 'All Categories' }) => {
  const { categoryOptions, addCustomCategory } = useApp();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');

  const save = () => {
    const v = addCustomCategory(text);
    if (v) onChange(v);
    setText('');
    setAdding(false);
  };

  if (adding) {
    return (
      <div className="flex gap-1.5">
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); save(); }
            if (e.key === 'Escape') setAdding(false);
          }}
          placeholder="e.g. AirPods, PlayStation"
          className={`${className} flex-1 min-w-0`}
        />
        <button type="button" onClick={save} disabled={!text.trim()} className="px-2.5 rounded-xl bg-emerald-600 disabled:opacity-40 text-white" title="Add">
          <Check className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => setAdding(false)} className="px-2.5 rounded-xl border border-slate-200 dark:border-slate-700" title="Cancel">
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const known = includeAll && value === 'all' ? true : categoryOptions.some((c) => c.value === value);
  return (
    <select
      value={value}
      onChange={(e) => (e.target.value === ADD ? setAdding(true) : onChange(e.target.value))}
      className={className}
    >
      {includeAll && <option value="all">{allLabel}</option>}
      {!known && value && <option value={value}>{value}</option>}
      {categoryOptions.map((c) => (
        <option key={c.value} value={c.value}>{c.label}</option>
      ))}
      <option value={ADD}>＋ Add new category…</option>
    </select>
  );
};

/** Brand box: type any brand or pick from suggestions. New brands are remembered for next time. */
export const BrandInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  className?: string;
  required?: boolean;
  placeholder?: string;
}> = ({ value, onChange, className = '', required, placeholder = 'Type or pick: Apple, Samsung, OnePlus…' }) => {
  const { brandOptions } = useApp();
  const listId = useId();
  return (
    <>
      <input
        type="text"
        list={listId}
        required={required}
        value={value}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={className}
      />
      <datalist id={listId}>
        {brandOptions.map((b) => <option key={b} value={b} />)}
      </datalist>
    </>
  );
};

export const AddHint: React.FC = () => (
  <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400 font-normal ml-1">
    <Plus className="w-2.5 h-2.5" />new allowed
  </span>
);
