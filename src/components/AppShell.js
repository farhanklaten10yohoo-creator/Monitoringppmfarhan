'use client';
import { useState } from 'react';
import { UserRoundCheck, LogOut } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { supabase } from '@/lib/supabase';
import { MODULES } from '@/lib/config';
import Dropdown from '@/components/ui/Dropdown';
import { Icon } from '@/components/ui/Icons';
import Sidebar from '@/components/Sidebar';
import NotesBell from '@/components/NotesBell';
import AlarmBell from '@/components/AlarmBell';
import ThemeSwitcher from '@/components/ThemeSwitcher';
import MonitoringPage from '@/components/MonitoringPage';
import UploadPage from '@/components/UploadPage';
import BtMonitoringPage from '@/components/bt/BtMonitoringPage';
import BtMasterPage from '@/components/bt/BtMasterPage';
import BtInputPage from '@/components/bt/BtInputPage';
import SpoDashboardPage from '@/components/spo/SpoDashboardPage';
import SpoFilePage from '@/components/spo/SpoFilePage';
import SpoKertasPage from '@/components/spo/SpoKertasPage';
import SpoBpCpPage from '@/components/spo/SpoBpCpPage';
import WipDashboardPage from '@/components/wip/WipDashboardPage';
import WipBmPage from '@/components/wip/WipBmPage';
import WipUrgentPage from '@/components/wip/WipUrgentPage';
import WipUploadPage from '@/components/wip/WipUploadPage';

export default function AppShell({ session }) {
  const [modKey, setModKey] = useState('order');
  const [sub, setSub] = useState('monitoring');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const m = MODULES.find((x) => x.key === modKey);
  const username = session.user.user_metadata?.username || session.user.email.split('@')[0];

  function pickModule(key) {
    const next = MODULES.find((x) => x.key === key);
    setModKey(key);
    if (next.subs[0]) setSub(next.subs[0].key); // sub paling atas jadi halaman awal
  }

  return (
    <div className="app">
      <Sidebar module={m} sub={sub} onSub={setSub} open={sidebarOpen} onToggle={() => setSidebarOpen((o) => !o)} />

      <main className="panel">
        <header className="topbar">
          <Dropdown
            renderTrigger={({ toggle }) => (
              <button className="mod-btn" onClick={toggle}>
                <Icon name={m.icon} size={18} /> {m.short || m.label}
              </button>
            )}
          >
            {({ close }) => (
              <div className="mod-grid">
                {MODULES.map((x) => (
                  <button key={x.key} className="mod-item" onClick={() => { pickModule(x.key); close(); }}>
                    <Icon name={x.icon} size={26} />
                    <span>{x.label.replace('MONITORING ', 'MONITORING\n')}</span>
                  </button>
                ))}
              </div>
            )}
          </Dropdown>

          <div className="top-right">
          <ThemeSwitcher />
          <NotesBell key={modKey} modul={modKey} label={m.short || m.label} />
          <AlarmBell />
          <Dropdown
            align="right"
            renderTrigger={({ toggle }) => (
              <button className="user-btn" onClick={toggle}>
                <b>{username}</b>
                <UserRoundCheck size={28} strokeWidth={1.4} />
              </button>
            )}
          >
            {() => (
              <button className="logout-item" onClick={() => supabase.auth.signOut()}>
                <LogOut size={14} /> Keluar
              </button>
            )}
          </Dropdown>
          </div>
        </header>
        <div className="divider" />

        <AnimatePresence mode="wait" initial={false}>
        <motion.section
          key={`${modKey}:${sub}`} className="content"
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          {!m.ready ? (
            <div className="wip-note">{m.label}<br /><small>Dalam pengembangan</small></div>
          ) : modKey === 'spo' ? (
            sub === 'spo-file' ? <SpoFilePage /> : sub === 'spo-kertas' ? <SpoKertasPage /> : sub === 'spo-bpcp' ? <SpoBpCpPage /> : <SpoDashboardPage />
          ) : modKey === 'wip' ? (
            sub === 'wip-bm' ? <WipBmPage /> : sub === 'wip-urgent' ? <WipUrgentPage /> : sub === 'wip-upload' ? <WipUploadPage /> : <WipDashboardPage />
          ) : modKey === 'titip' ? (
            sub === 'bt-master' ? <BtMasterPage /> : sub === 'bt-input' ? <BtInputPage /> : <BtMonitoringPage />
          ) : sub === 'monitoring' ? (
            <MonitoringPage />
          ) : sub === 'sumda' ? (
            <UploadPage key="sumda" kind="sumda" label="PERBARUI FILE EXCEL DATA TARIKAN HARIAN DI SINI" />
          ) : (
            <UploadPage key="ppic" kind="ppic" label="PERBARUI FILE EXCEL DATA PPIC DI SINI" />
          )}
        </motion.section>
        </AnimatePresence>
      </main>
    </div>
  );
}