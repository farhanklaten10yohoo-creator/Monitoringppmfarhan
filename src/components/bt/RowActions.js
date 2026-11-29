'use client';
import { Pencil, Trash2 } from 'lucide-react';

export default function RowActions({ onEdit, onDelete }) {
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  return (
    <div className="row-actions">
      <button className="row-act" onClick={stop(onEdit)} title="Edit" aria-label="Edit"><Pencil size={13} /></button>
      <button className="row-act del" onClick={stop(onDelete)} title="Hapus" aria-label="Hapus"><Trash2 size={13} /></button>
    </div>
  );
}
