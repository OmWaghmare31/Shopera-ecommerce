import { useEffect, useRef, useState } from 'react';
import { PinIcon } from './Icons';
import useLocalStorage from '../hooks/useLocalStorage';

/**
 * Delivery location selector. For now it stores a PIN code in the browser
 * (demo). In Phase 5 saved addresses from the customer's account are used.
 */
export default function LocationPicker() {
  const [location, setLocation] = useLocalStorage('shopera_location', { city: 'Pune', pin: '411001' });
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const ref = useRef(null);

  // Close the popover when clicking outside it.
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const save = (e) => {
    e.preventDefault();
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      setError('Enter a valid 6-digit Indian PIN code');
      return;
    }
    setLocation({ city: '', pin });
    setPin('');
    setError('');
    setOpen(false);
  };

  return (
    <div className="location" ref={ref}>
      <button className="location-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <PinIcon size={20} />
        <span className="action-text">
          <small>Deliver to</small>
          <strong>{[location.city, location.pin].filter(Boolean).join(' ')}</strong>
        </span>
      </button>

      {open && (
        <form className="popover location-pop" onSubmit={save}>
          <h4>Choose your location</h4>
          <p>Delivery options and speeds may vary by location.</p>
          <div className="pin-row">
            <input
              inputMode="numeric"
              maxLength={6}
              placeholder="Enter PIN code"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              aria-label="PIN code"
              autoFocus
            />
            <button className="btn btn-primary btn-sm" type="submit">
              Apply
            </button>
          </div>
          {error && <p className="field-error">{error}</p>}
        </form>
      )}
    </div>
  );
}
