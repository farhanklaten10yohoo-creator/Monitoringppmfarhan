/** Logo MJC + tulisan "Partner Of MJC". Dipakai di halaman login dan di sidebar. */
export default function BrandMark({ compact = false, className = '' }) {
  return (
    <div className={`brand-mark ${className}`}>
      <span className="brand-logo"><img src="/logo-mjc.png" alt="MJC" /></span>
      {!compact && <span className="brand-text">Partner Of MJC</span>}
    </div>
  );
}
