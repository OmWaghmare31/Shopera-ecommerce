import { PinIcon } from '../Icons';

/** Read-only view of a saved address. */
export default function AddressCard({ address, children, compact = false }) {
  return (
    <div className={`address-card ${compact ? 'is-compact' : ''}`}>
      {(address.label || address.isDefault) && (
        <div className="address-top">
          {address.label && <span className="address-label"><PinIcon size={14} /> {address.label}</span>}
          {address.isDefault && <span className="default-badge">Default</span>}
        </div>
      )}
      <strong>{address.fullName}</strong>
      <p>
        {address.line1}
        {address.line2 ? `, ${address.line2}` : ''}
        <br />
        {address.city}, {address.state} – {address.pincode}
      </p>
      <p className="address-phone">Phone: {address.phone}</p>
      {children}
    </div>
  );
}
