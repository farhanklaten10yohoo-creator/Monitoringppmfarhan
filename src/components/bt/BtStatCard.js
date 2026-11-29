'use client';
import CountUp from '@/components/ui/CountUp';

export default function BtStatCard({ tone, title, sub, count, Icon, active, onClick, loading }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`card ${tone} ${active ? 'on' : ''}`} onClick={onClick} aria-pressed={onClick ? !!active : undefined}>
      <div className="card-title">{title}</div>
      <div className="card-main">
        {loading ? <span className="sk sk-num" /> : <span className="card-num"><CountUp value={count} /> SPO</span>}
        <Icon size={34} strokeWidth={1.4} />
      </div>
      <div className="card-sub">{sub}</div>
    </Tag>
  );
}