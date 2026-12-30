import { percent, ranked } from '../../lib/emotions';

export default function Scores({ scores }) {
  const rows = ranked(scores);
  return (
    <dl className="grid gap-2">
      {rows.map(([label, value], index) => (
        <div
          key={label}
          className={`grid grid-cols-[5rem_1fr_3rem] items-center gap-3 ${index === 0 ? 'best font-bold' : 'text-soft'}`}
        >
          <dt className="capitalize">{label}</dt>
          <dd className="col-span-2 grid grid-cols-subgrid items-center text-right tabular-nums">
            <span className="bar" aria-hidden="true">
              <i style={{ '--value': value }} />
            </span>
            {percent(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
