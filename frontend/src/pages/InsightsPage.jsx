import metrics from '../data/model-metrics.json';
import { percent } from '../lib/emotions';

const { labels, test, test_without_training_duplicates: unseen, test_f1_per_class: f1, test_confusion: confusion } = metrics;

const rows = labels
  .map((label, i) => {
    const total = confusion[i].reduce((a, b) => a + b);
    return { label, i, total, shares: confusion[i].map((n) => n / total) };
  })
  .sort((a, b) => b.shares[b.i] - a.shares[a.i]);

export default function InsightsPage() {
  return (
    <div className="grid gap-12">
      <div className="grid gap-4">
        <h1>How often is it right?</h1>
        <p className="max-w-[60ch] text-xl">
          About six times in ten. On {unseen.n.toLocaleString('en')} test photos the model had never seen, it named the
          labelled expression {percent(unseen.accuracy)} of the time.
        </p>
        <p className="max-w-[65ch] text-soft">
          On the full FER2013 test set of {test.n.toLocaleString('en')} photos the figure is {percent(test.accuracy)}, but{' '}
          {(test.n - unseen.n).toLocaleString('en')} of those also appear in the training photos, so the lower number is
          the fair one. The average F1 score on unseen photos is {unseen.macro_f1.toFixed(2)}.
        </p>
      </div>

      <section className="grid min-w-0 gap-5">
        <h2>What it mistakes for what</h2>
        <p className="max-w-[65ch] text-soft">
          Each row is one labelled expression and shows what the model called it, on the full test set. Fear is the
          weakest: it is called fear less than a third of the time.
        </p>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Confusion table">
          <table className="w-full min-w-[46rem] border-separate border-spacing-1 text-center tabular-nums">
            <thead>
              <tr>
                <th scope="col" className="p-2 text-left font-semibold">Labelled as</th>
                {rows.map(({ label }) => <th key={label} scope="col" className="p-2 font-semibold capitalize">{label}</th>)}
                <th scope="col" className="p-2 font-semibold">F1</th>
                <th scope="col" className="p-2 font-semibold">Photos</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="p-2 text-left font-semibold capitalize">{row.label}</th>
                  {rows.map(({ i, label }) => {
                    const share = row.shares[i];
                    const right = i === row.i;
                    return (
                      <td
                        key={label}
                        className={`h-11 ${right ? 'bg-ink font-bold text-ground' : ''}`}
                        style={right ? undefined : { background: `color-mix(in srgb, var(--wax) ${Math.round(share * 130)}%, var(--sheet))` }}
                      >
                        {percent(share)}
                      </td>
                    );
                  })}
                  <td>{f1[row.label].toFixed(2)}</td>
                  <td className="text-soft">{row.total.toLocaleString('en')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-3">
        <h2>What is inside</h2>
        <p className="max-w-[65ch]">
          A small residual network with 1,259,751 parameters, trained on FER2013: 48 by 48 pixel grey photos labelled by
          people. It scores each face and its mirror image, then averages the two. A separate detector finds the faces first.
        </p>
      </section>
    </div>
  );
}
