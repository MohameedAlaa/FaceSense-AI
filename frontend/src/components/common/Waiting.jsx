import { useEffect, useState } from 'react';

/** Says what is happening, and after a few seconds explains the wait: the free server sleeps when nobody uses it. */
export default function Waiting({ children }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, []);
  return <span>{slow ? 'Waking the server. This can take up to a minute.' : children}</span>;
}
