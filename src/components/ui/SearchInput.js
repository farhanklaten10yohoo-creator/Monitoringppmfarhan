'use client';
import { useRef } from 'react';
import { Search, X } from 'lucide-react';

/** Kotak pencarian dengan tombol silang (X) cepat untuk mengosongkan teks */
export default function SearchInput({ value, onChange, placeholder, className = 'search', iconSize = 16 }) {
  const ref = useRef(null);
  return (
    <div className={className} onClick={() => ref.current?.focus()}>
      <Search size={iconSize} className="search-ic" />
      <input
        ref={ref}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.stopPropagation();
            onChange('');
          }
        }}
      />
      {value && (
        <button
          type="button"
          className="search-clear"
          aria-label="Hapus pencarian"
          title="Hapus pencarian"
          onClick={(e) => {
            e.stopPropagation();
            onChange('');
            ref.current?.focus();
          }}
        >
          <X size={13} strokeWidth={2.4} />
        </button>
      )}
    </div>
  );
}
