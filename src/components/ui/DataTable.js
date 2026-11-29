'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { fmtDate, fmtNum } from '@/lib/utils';
import { usePersistedState } from '@/lib/usePersistedState';
import { useSmoothScroll } from '@/lib/useSmoothScroll';

const SK_ROWS = Array.from({ length: 10 }, (_, i) => i);

function cell(r, c) {
  if (c.render) return c.render(r);
  const v = r[c.key];
  if (c.type === 'date') return fmtDate(v);
  if (c.type === 'num') return fmtNum(v);
  return v ?? '';
}

/**
 * Tabel standar: skeleton loader, pagination, teks dipotong (...) & melebar saat baris dipilih.
 * columns: [{ key, label, type: 'date'|'num'|'pick', align: 'left', truncate: px, render(row) }]
 */
export default function DataTable({
  columns, rows, loading = false, error = '', rowKey,
  selectedKey, onSelect,            // pilih baris (melebarkan teks)
  pickedKey, onPick,                // mode pilih (checkbox)
  sizeKey = 'default', fixedSize = 0, emptyText = 'Tidak ada data.', plain = false,
  sortable = !plain,                // klik judul kolom untuk mengurutkan (tabel modal tidak)
}) {
  const [savedSize, setSavedSize] = usePersistedState(`tbl.size.${sizeKey}`, 25);
  const size = fixedSize || savedSize;
  const [page, setPage] = useState(1);
  const scrollRef = useRef(null);
  useSmoothScroll(scrollRef);
  const [sort, setSort] = usePersistedState(`tbl.sort.${sizeKey}`, { key: '', dir: '' });

  // klik judul kolom: naik -> turun -> kembali normal. Kolom bisa memberi sortValue(row) bila nilainya bukan r[key].
  const canSort = (c) => sortable && c.type !== 'pick' && c.sortable !== false && c.key !== 'aksi';
  const toggleSort = (key) => setSort((p) => (p.key !== key ? { key, dir: 'asc' } : p.dir === 'asc' ? { key, dir: 'desc' } : { key: '', dir: '' }));
  const list = useMemo(() => {
    const col = columns.find((c) => c.key === sort.key);
    if (!col || !canSort(col)) return rows;
    const dir = sort.dir === 'desc' ? -1 : 1;
    const val = (r) => {
      const v = col.sortValue ? col.sortValue(r) : r[col.key];
      if (v === null || v === undefined || v === '') return null;
      return col.type === 'num' ? Number(v) : v;
    };
    return [...rows].sort((a, b) => {
      const x = val(a), y = val(b);
      if (x === null && y === null) return 0;
      if (x === null) return 1;   // data kosong selalu di bawah
      if (y === null) return -1;
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
      return String(x).localeCompare(String(y), 'id', { numeric: true, sensitivity: 'base' }) * dir;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort, columns]);

  useEffect(() => { setPage(1); }, [rows, size, sort]);

  const initialLoading = loading && rows.length === 0;
  const totalPages = Math.max(1, Math.ceil(list.length / size));
  const cur = Math.min(page, totalPages);
  const start = (cur - 1) * size;
  const view = list.slice(start, start + size);
  const activeKey = onPick ? pickedKey : selectedKey;
  const handleRow = (r) => { if (onPick) onPick(r); else if (onSelect) onSelect(r); };

  return (
    <div className={`table-card ${plain ? 'plain' : ''}`}>
      <div ref={scrollRef} className={`table-scroll ${loading && rows.length > 0 ? 'refreshing' : ''}`}>
        <table>
          <thead>
            <tr>
              {columns.map((c) => {
                if (!canSort(c)) return <th key={c.key}>{c.label}</th>;
                const active = sort.key === c.key;
                return (
                  <th key={c.key} className={`sortable ${active ? 'sorted' : ''}`} onClick={() => toggleSort(c.key)}
                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    {c.label}
                    <span className={`sort-ic ${active ? 'on' : ''}`}>
                      {active ? (sort.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} />}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {initialLoading && !error && SK_ROWS.map((i) => (
              <tr key={`sk${i}`} className="skel-row">
                {columns.map((c) => (
                  <td key={c.key} className={c.align === 'left' ? 'left' : ''}>
                    <span className="sk sk-bar" style={{ width: c.type === 'pick' ? 16 : c.truncate ? Math.min(c.truncate, 200) : 70 }} />
                  </td>
                ))}
              </tr>
            ))}
            {error && <tr><td colSpan={columns.length} className="state err">{error}</td></tr>}
            {!loading && !error && view.length === 0 && <tr><td colSpan={columns.length} className="state">{emptyText}</td></tr>}
            {view.map((r) => {
              const k = rowKey(r);
              const isSel = activeKey === k;
              return (
                <tr key={k} className={isSel ? 'sel' : ''} onClick={() => handleRow(r)}>
                  {columns.map((c) => (
                    <td key={c.key} className={c.type === 'num' ? 'num' : c.align === 'left' ? 'left' : ''}>
                      {c.type === 'pick' ? (
                        <input type="checkbox" className="pick-box" checked={isSel} onChange={() => onPick && onPick(r)} onClick={(e) => e.stopPropagation()} />
                      ) : c.truncate ? (
                        <div className="trunc" style={isSel ? undefined : { maxWidth: c.truncate }} title={String(r[c.key] ?? '')}>{cell(r, c)}</div>
                      ) : cell(r, c)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="pager">
        <span>{initialLoading ? 'Memuat data...' : list.length ? `${start + 1}–${Math.min(start + size, list.length)} dari ${list.length}` : '0 data'}</span>
        <div className="pager-ctl">
          {!fixedSize && (
            <select value={size} onChange={(e) => setSavedSize(Number(e.target.value))}>
              {[25, 50, 100, 200].map((n) => <option key={n} value={n}>{n} / halaman</option>)}
            </select>
          )}
          <button disabled={cur <= 1} onClick={() => setPage(cur - 1)}>‹</button>
          <span>{cur} / {totalPages}</span>
          <button disabled={cur >= totalPages} onClick={() => setPage(cur + 1)}>›</button>
        </div>
      </div>
    </div>
  );
}