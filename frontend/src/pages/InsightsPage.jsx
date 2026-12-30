import Reveal, { CountUp } from '../components/common/Reveal';
import metrics from '../data/model-metrics.json';
import { TONES, percent } from '../lib/emotions';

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
      <div className="grid items-center gap-x-12 gap-y-6 lg:grid-cols-[1fr_auto]">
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
       <p className="panel px-10 py-8 text-center">
         <span className="block font-display text-7xl font-bold tracking-tighter text-accent sm:text-8xl">
           <CountUp to={unseen.accuracy * 100} format={(value) => `${Math.round(value)}%`} />
         </span>
         <span className="text-soft">right on unseen photos</span>
       </p>
      </div>

      <Reveal as="section" className="panel grid min-w-0 gap-5 p-5 sm:p-8">
        <h2>What it mistakes for what</h2>
        <p className="max-w-[65ch] text-soft">
          Each row is one labelled expression and shows what the model called it, on the full test set. Fear is the
          weakest: it is called fear only about a third of the time.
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
                        className={`h-12 rounded-md ${right ? 'font-bold text-film' : ''}`}
                        style={{ background: right ? TONES[label] : `color-mix(in srgb, ${TONES[label]} ${Math.round(share * 130)}%, var(--sheet))` }}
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
      </Reveal>

      <Reveal as="section" className="panel grid gap-3 p-5 sm:p-8">
        <h2>What is inside</h2>
        <p className="max-w-[65ch]">
          Two models score every face and their answers are blended, the second counting four times as much. The first was trained for this project on FER2013: 48 by 48
          pixel grey photos labelled by people. The second is EfficientNet-B0 from{' '}
          <a className="link" href="https://github.com/sb-ai-lab/EmotiEffLib">EmotiEffLib</a>, which reads larger faces in
          colour; its last layers were trained for this project. A separate detector finds the faces first.
        </p>
        <p className="max-w-[65ch]">
          On 1,708 colour photos kept out of training, mostly from RAF-DB, the first model alone was right 40% of the time and
          the two together 82%. Expect less on your own photos: the training photos came from the same collections. When the
          pair is less than half sure, the app says it is a close call.
        </p>
      </Reveal>
    </div>
  );
}
