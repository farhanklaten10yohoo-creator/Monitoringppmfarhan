'use client';
import { Palette, Check } from 'lucide-react';
import Dropdown from '@/components/ui/Dropdown';
import { THEMES, useTheme } from '@/lib/theme';

/** variant "menu" = tombol palet + dropdown (di topbar aplikasi), "dots" = bulatan kecil (di halaman login) */
export default function ThemeSwitcher({ variant = 'menu' }) {
  const { theme, choose } = useTheme();

  if (variant === 'dots') {
    return (
      <div className="theme-dots" role="group" aria-label="Pilih tema warna">
        {THEMES.map((t) => (
          <button
            key={t.key} type="button" title={t.label} aria-label={t.label} aria-pressed={theme === t.key}
            className={`theme-dot ${theme === t.key ? 'on' : ''}`}
            style={{ background: `linear-gradient(135deg, ${t.swatch[1]} 50%, ${t.swatch[3]} 50%)` }}
            onClick={() => choose(t.key)}
          />
        ))}
      </div>
    );
  }

  return (
    <Dropdown
      align="right"
      renderTrigger={({ toggle, open }) => (
        <button type="button" className={`bell-btn ${open ? 'open' : ''}`} onClick={toggle} title="Ganti tema warna" aria-label="Ganti tema warna">
          <Palette size={20} />
        </button>
      )}
    >
      {({ close }) => (
        <div className="theme-panel">
          <div className="notes-title">Tema warna</div>
          {THEMES.map((t) => (
            <button key={t.key} type="button" className={`theme-opt ${theme === t.key ? 'on' : ''}`} onClick={() => { choose(t.key); close(); }}>
              <span className="theme-sw">{t.swatch.map((c) => <span key={c} style={{ background: c }} />)}</span>
              <span className="theme-name">{t.label}</span>
              {theme === t.key && <Check size={15} />}
            </button>
          ))}
        </div>
      )}
    </Dropdown>
  );
}
