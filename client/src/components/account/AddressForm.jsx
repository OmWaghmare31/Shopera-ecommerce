import { useState } from 'react';
import { AlertIcon } from '../Icons';
import { getErrorMessage, getFieldErrors } from '../../services/api';

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];
const LABELS = ['Home', 'Work', 'Other'];
const EMPTY = { label: 'Home', fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', isDefault: false };

// Mirrors the server rules for instant feedback; the server validates again.
function validate(f) {
  const e = {};
  if (f.fullName.trim().length < 2) e.fullName = 'Enter the recipient’s full name';
  if (!/^[6-9]\d{9}$/.test(f.phone.trim())) e.phone = 'Enter a valid 10-digit Indian mobile number';
  if (f.line1.trim().length < 3) e.line1 = 'Enter the street address';
  if (f.city.trim().length < 2) e.city = 'Enter a city';
  if (!f.state) e.state = 'Choose a state';
  if (!/^[1-9]\d{5}$/.test(f.pincode.trim())) e.pincode = 'Enter a valid 6-digit PIN code';
  return e;
}

/**
 * Add / edit address form used by the profile page and checkout.
 * `onSubmit(values)` must return a promise; API validation errors are shown per field.
 */
export default function AddressForm({ initial, onSubmit, onCancel, submitLabel = 'Save address', showDefault = true }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const change = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
    setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setFormError('');
    try {
      await onSubmit({
        label: form.label,
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        line1: form.line1.trim(),
        line2: form.line2.trim(),
        city: form.city.trim(),
        state: form.state,
        pincode: form.pincode.trim(),
        isDefault: form.isDefault,
      });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setSaving(false);
    }
  };

  const input = (name, label, props = {}) => (
    <div className={`field ${errors[name] ? 'has-error' : ''} ${props.wide ? 'span-2' : ''}`}>
      <label htmlFor={`addr-${name}`}>{label}</label>
      <input id={`addr-${name}`} name={name} value={form[name]} onChange={change} aria-invalid={Boolean(errors[name])} {...props} wide={undefined} />
      {errors[name] && <p className="field-error">{errors[name]}</p>}
    </div>
  );

  return (
    <form className="address-form" onSubmit={submit} noValidate>
      {formError && (
        <div className="form-alert" role="alert">
          <AlertIcon size={18} /> {formError}
        </div>
      )}
      <div className="label-picker span-2" role="radiogroup" aria-label="Address type">
        {LABELS.map((l) => (
          <label key={l} className={`chip-radio ${form.label === l ? 'is-active' : ''}`}>
            <input type="radio" name="label" value={l} checked={form.label === l} onChange={change} />
            {l}
          </label>
        ))}
      </div>
      {input('fullName', 'Full name', { autoComplete: 'name' })}
      {input('phone', 'Mobile number', { type: 'tel', inputMode: 'numeric', maxLength: 10, autoComplete: 'tel' })}
      {input('line1', 'Street address', { wide: true, autoComplete: 'address-line1', placeholder: 'House no., building, street' })}
      {input('line2', 'Landmark / area (optional)', { wide: true, autoComplete: 'address-line2' })}
      {input('city', 'City', { autoComplete: 'address-level2' })}
      <div className={`field ${errors.state ? 'has-error' : ''}`}>
        <label htmlFor="addr-state">State</label>
        <select id="addr-state" name="state" value={form.state} onChange={change} aria-invalid={Boolean(errors.state)}>
          <option value="">Select state</option>
          {INDIAN_STATES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {errors.state && <p className="field-error">{errors.state}</p>}
      </div>
      {input('pincode', 'PIN code', { inputMode: 'numeric', maxLength: 6, autoComplete: 'postal-code' })}
      {showDefault && (
        <label className="filter-option span-2">
          <input type="checkbox" name="isDefault" checked={form.isDefault} onChange={change} />
          Make this my default address
        </label>
      )}
      <div className="form-actions span-2">
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button className="btn btn-outline" type="button" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
