import { Package, Cog, Warehouse, FileSpreadsheet, Workflow, FilePlus, PackagePlus, ClipboardCheck, LayoutDashboard, FileInput, Files, ListChecks, Flame } from 'lucide-react';

export const MonitorPulse = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="14" rx="2" />
    <path d="M8 21h8M12 17v4" />
    <path d="M6 10h3l1.5-3 3 6L15 10h3" />
  </svg>
);

export const BurgerIcon = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 7l-4 5 4 5" />
    <path d="M11 6h9M11 12h9M11 18h9" />
  </svg>
);

export const ICONS = {
  monitor: MonitorPulse, stock: Package, wip: Cog, titip: Warehouse,
  file: FileSpreadsheet, flow: Workflow, filePlus: FilePlus, boxIn: PackagePlus,
  spo: ClipboardCheck, dash: LayoutDashboard, fileIn: FileInput, kertas: Files, bpcp: ListChecks, urgent: Flame,
};
export const Icon = ({ name, size = 18 }) => {
  const C = ICONS[name] || MonitorPulse;
  return <C size={size} />;
};