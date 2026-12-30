import { EMOTIONS, TONES, percent, ranked } from '../../lib/emotions';

/** `fixed` keeps the rows in place, so live scores do not jump around. */
export default function Scores({ scores, fixed = false }) {
  const order = ranked(scores);
  const best = order[0][0];
  const rows = fixed ? EMOTIONS.map((label) => [label, scores[label]]) : order;
  return (
    <dl className="grid gap-2.5">
      {rows.map(([label, value], index) => (
        <div
          key={label}
          style={{ '--tone': TONES[label], '--row': index }}
          className={`grid grid-cols-[5rem_1fr_3rem] items-center gap-3 ${label === best ? 'best font-semibold' : 'text-soft'}`}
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
