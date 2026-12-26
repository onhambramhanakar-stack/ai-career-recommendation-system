export default function StatusBadge({ tone = 'neutral', children }) {
  const cls =
    tone === 'mint'
      ? 'status-tag status-mint'
      : tone === 'amber'
      ? 'status-tag status-amber'
      : tone === 'danger'
      ? 'status-tag status-danger'
      : 'status-tag status-neutral';

  return <span className={cls}>{children}</span>;
}
