import { useState } from 'react';
import { EyeIcon, EyeOffIcon } from '../../components/Icons';

export default function PasswordField({ id, label, error, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="field-password">
        <input id={id} type={visible ? 'text' : 'password'} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined} {...props} />
        <button type="button" className="field-eye" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Hide password' : 'Show password'}>
          {visible ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
        </button>
      </div>
      {error && <p className="field-error" id={`${id}-err`}>{error}</p>}
    </div>
  );
}
