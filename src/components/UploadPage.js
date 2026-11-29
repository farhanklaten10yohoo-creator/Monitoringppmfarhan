'use client';
import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCcw } from 'lucide-react';
import { getLastUpdate } from '@/lib/data';
import { fmtUpdate } from '@/lib/utils';
import UploadModal from '@/components/modals/UploadModal';

export default function UploadPage({ kind, label }) {
  const [last, setLast] = useState(null);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(async () => setLast(await getLastUpdate(kind)), [kind]);
  useEffect(() => { refresh(); }, [refresh]);

  return (
    <div className="upload-page">
      <div className="last-update"><RefreshCcw size={12} /> Last Update on {fmtUpdate(last)}</div>
      <button className="plus-btn" onClick={() => setOpen(true)} aria-label="Upload file"><Plus size={56} strokeWidth={1} /></button>
      <p className="upload-label">{label}</p>
      <UploadModal open={open} kind={kind} onClose={() => setOpen(false)} onDone={refresh} />
    </div>
  );
}
