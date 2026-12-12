export default function StatCard({ label, value, hint, tone = 'neutral' }) {
  return (
    <article className={`fp-stat-card tone-${tone}`}>
      <div className="fp-stat-label">{label}</div>
      <div className="fp-stat-value">{value}</div>
      {hint && <div className="fp-stat-hint">{hint}</div>}
    </article>
  );
}
