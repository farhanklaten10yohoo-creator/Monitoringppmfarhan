'use client';
import { ChevronDown } from 'lucide-react';
import Dropdown from '@/components/ui/Dropdown';

export default function FilterDropdown({ label, options, value, onChange, minWidth }) {
  return (
    <Dropdown
      renderTrigger={({ open, toggle }) => (
        <button className={`fbtn ${open ? 'open' : ''}`} onClick={toggle}>
          {value && <i className="dot" />}
          <span className="fbtn-text">{value || label}</span>
          <ChevronDown size={14} />
        </button>
      )}
    >
      {({ close }) => (
        <div className="pill-list" style={minWidth ? { minWidth } : undefined}>
          {options.length === 0 && <div className="empty">Belum ada data</div>}
          {options.map((o) => (
            <button key={o} className={`pill ${value === o ? 'sel' : ''}`} onClick={() => { onChange(value === o ? '' : o); close(); }}>
              {o}
            </button>
          ))}
        </div>
      )}
    </Dropdown>
  );
}
