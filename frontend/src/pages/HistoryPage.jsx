import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button, { buttonClass } from '../components/common/Button';
import FeedbackImage from '../components/common/FeedbackImage';
import Waiting from '../components/common/Waiting';
import { feedbackApi } from '../lib/api/feedback';

const PAGE = 24;
const REVIEW = { pending: 'Waiting for review', approved: 'Approved', rejected: 'Not used' };

export default function HistoryPage() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (offset) => {
    setBusy(true);
    setError('');
    try {
      const page = await feedbackApi.getMine(PAGE, offset);
      setItems((old) => [...old.slice(0, offset), ...page.items]);
      setTotal(page.total);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }, []);

  async function remove(id) {
    if (!window.confirm('Delete this label and its face picture? This cannot be undone.')) return;
    setBusy(true);
    setError('');
    try {
      await feedbackApi.deleteMine(id);
    } catch (problem) {
      if (problem.status !== 404) {
        setError(problem.message);
        setBusy(false);
        return;
      }
    }
    setItems((old) => old.filter((item) => item.feedback_id !== id));
    setTotal((old) => old - 1);
    setBusy(false);
  }

  useEffect(() => {
    load(0);
  }, [load]);

  return (
    <div className="grid gap-6">
      <div>
        <h1>Your labels</h1>
        <p className="mt-2 max-w-[60ch] text-soft">Every face you labelled, newest first. Photos you only analyzed are not kept.</p>
      </div>
      {total === 0 && (
        <div className="grid justify-items-start gap-4">
          <p>Nothing here yet. Analyze a photo, then tell the model what you see.</p>
          <Link to="/analyze" className={buttonClass()}>Analyze a photo</Link>
        </div>
      )}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {items.map((item, index) => (
          <li key={item.feedback_id} style={{ '--delay': `${(index % PAGE) * 40}ms` }} className="enter panel grid content-start gap-2 p-3">
            <FeedbackImage url={item.image_url} alt="" />
            <div>
              <p className="font-semibold capitalize">
                {item.state === 'uncertain' ? "Can't tell" : item.corrected_emotion || item.predicted_emotion}
              </p>
              <p className="text-sm text-soft">Model said {item.predicted_emotion}</p>
              <p className="text-sm text-soft">{REVIEW[item.review_status]}</p>
              <p className="text-sm text-soft">{new Date(item.created_at).toLocaleDateString()}</p>
            </div>
            <button
              type="button"
              className="link min-h-11 justify-self-start"
              disabled={busy}
              aria-label={`Delete label ${index + 1}`}
              onClick={() => remove(item.feedback_id)}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
      <div role="status">
        {busy && <Waiting>Loading…</Waiting>}
        {error && <p className="mb-4 font-semibold text-alert">{error}</p>}
      </div>
      {!busy && (error || items.length < total) && (
        <Button variant="quiet" className="justify-self-start" onClick={() => load(items.length)}>
          {error ? 'Try again' : 'Show more'}
        </Button>
      )}
    </div>
  );
}
