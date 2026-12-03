import { useEffect, useState } from 'react';

/** Real countdown to local midnight, when "Today's deals" refresh. */
function timeLeft() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const s = Math.max(0, Math.floor((midnight - now) / 1000));
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export default function DealCountdown() {
  const [value, setValue] = useState(timeLeft);

  useEffect(() => {
    const id = setInterval(() => setValue(timeLeft()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <span className="countdown" aria-label={`Deals end in ${value}`}>
      Ends in <strong>{value}</strong>
    </span>
  );
}
