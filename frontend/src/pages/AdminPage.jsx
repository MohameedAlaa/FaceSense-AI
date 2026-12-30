import { useCallback, useEffect, useState } from 'react';
import Button from '../components/common/Button';
import FeedbackImage from '../components/common/FeedbackImage';
import Waiting from '../components/common/Waiting';
import { feedbackApi } from '../lib/api/feedback';
import { EMOTIONS, percent } from '../lib/emotions';

const PAGE = 20;
const SOURCES = { upload: 'Upload', camera: 'Camera', live_snapshot: 'Live snapshot' };

function Choice({ label, value, onChange, options }) {
  return (
    <label className="grid gap-1 text-sm font-semibold">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className="min-h-11 rounded-lg border border-soft bg-sheet px-3 text-base font-normal">
        {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
  );
}

function Item({ item, onDecide }) {
  const suggested = item.final_label || item.corrected_emotion || (EMOTIONS.includes(item.predicted_emotion) ? item.predicted_emotion : 'neutral');
  const [label, setLabel] = useState(suggested);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function decide(decision) {
    setBusy(true);
    setError('');
    try {
      await onDecide(item.feedback_id, decision, decision === 'approve' ? label : null);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="enter panel grid grid-cols-[7rem_1fr] gap-4 p-4">
      <FeedbackImage url={item.image_url} alt="Labelled face" />
      <div className="grid content-start gap-1">
        <p className="font-semibold">
          {item.state === 'correct' && `Agreed: ${item.predicted_emotion}`}
          {item.state === 'incorrect' && `Corrected to ${item.corrected_emotion}`}
          {item.state === 'uncertain' && 'Could not tell'}
        </p>
        <p className="text-sm text-soft">Model said {item.predicted_emotion}, {percent(item.confidence)} sure</p>
        <p className="text-sm text-soft">
          {SOURCES[item.source] || item.source}
          {item.created_at && `, ${new Date(item.created_at).toLocaleDateString()}`}
        </p>
        <p className="text-sm font-semibold">
          {item.review_status === 'approved' ? `Approved as ${item.final_label}` : item.review_status === 'rejected' ? 'Rejected' : 'Waiting for review'}
        </p>
      </div>
      <div className="col-span-2 flex flex-wrap items-end gap-2">
        <Choice label="Final label" value={label} onChange={setLabel} options={Object.fromEntries(EMOTIONS.map((name) => [name, name]))} />
        <Button disabled={busy || (item.review_status === 'approved' && label === item.final_label)} onClick={() => decide('approve')}>Approve</Button>
        <Button variant="quiet" disabled={busy || item.review_status === 'rejected'} onClick={() => decide('reject')}>Reject</Button>
      </div>
      {error && <p role="alert" className="col-span-2 font-semibold text-alert">{error}</p>}
    </li>
  );
}

export default function AdminPage() {
  const [stats, setStats] = useState(null);
  const [filter, setFilter] = useState({ emotion: 'all', status: 'pending', source: 'all', page: 0 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const { emotion, status, source, page } = filter;
      const [list, totals] = await Promise.all([
        feedbackApi.getReviewByEmotion(emotion, status, source, PAGE, page * PAGE),
        feedbackApi.getStats(),
      ]);
      setResult(list);
      setStats(totals);
      setError('');
      // Deciding the last item of a page leaves it empty
      if (!list.items.length && page > 0) setFilter((old) => ({ ...old, page: page - 1 }));
    } catch (problem) {
      setError(problem.message);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const change = (key) => (value) => {
    setResult(null);
    setFilter((old) => ({ ...old, page: 0, [key]: value }));
  };
  const last = result ? Math.max(0, Math.ceil(result.total / PAGE) - 1) : 0;

  return (
    <div className="grid gap-6">
      <div>
        <h1>Review labels</h1>
        <p className="mt-2 max-w-[65ch] text-soft">
          Your decision is final: rejected faces never train the model, and approved ones use the label you choose.
          {stats && ` So far ${stats.total_records} labels: ${stats.correct} agreed with the model, ${stats.incorrect} corrected it and ${stats.uncertain} could not tell.`}
        </p>
      </div>
      <div className="flex flex-wrap gap-4">
        <Choice label="Status" value={filter.status} onChange={change('status')} options={{ pending: 'Waiting', approved: 'Approved', rejected: 'Rejected', all: 'All' }} />
        <Choice label="Expression" value={filter.emotion} onChange={change('emotion')} options={{ all: 'All', ...Object.fromEntries(EMOTIONS.map((name) => [name, name])) }} />
        <Choice label="Source" value={filter.source} onChange={change('source')} options={{ all: 'All', ...SOURCES }} />
      </div>
      {error && (
        <div role="alert" className="grid justify-items-start gap-3">
          <p className="font-semibold text-alert">{error}</p>
          <Button variant="quiet" onClick={load}>Try again</Button>
        </div>
      )}
      {!result && !error && <p role="status"><Waiting>Loading…</Waiting></p>}
      {result?.total === 0 && <p>No labels match these filters.</p>}
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {result?.items.map((item) => (
          <Item
            key={`${item.feedback_id}-${item.review_status}`}
            item={item}
            onDecide={async (...decision) => {
              await feedbackApi.updateReviewDecision(...decision);
              await load();
            }}
          />
        ))}
      </ul>
      {result && last > 0 && (
        <div className="flex items-center gap-4">
          <Button variant="quiet" disabled={filter.page === 0} onClick={() => setFilter({ ...filter, page: filter.page - 1 })}>Previous</Button>
          <span>Page {filter.page + 1} of {last + 1}</span>
          <Button variant="quiet" disabled={filter.page >= last} onClick={() => setFilter({ ...filter, page: filter.page + 1 })}>Next</Button>
        </div>
      )}
    </div>
  );
}
