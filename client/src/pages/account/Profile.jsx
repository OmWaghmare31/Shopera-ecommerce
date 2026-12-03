import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AddressForm from '../../components/account/AddressForm';
import AddressCard from '../../components/account/AddressCard';
import { UserIcon, PinIcon, BoxIcon, HeartIcon, LogOutIcon, PlusIcon, AlertIcon, CheckIcon } from '../../components/Icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { profileService } from '../../services/accountService';
import { getErrorMessage, getFieldErrors } from '../../services/api';

const dateFmt = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });

function DetailsForm({ user, onSaved }) {
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const dirty = form.name.trim() !== user.name || form.phone.trim() !== (user.phone || '');

  const change = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (form.name.trim().length < 2) found.name = 'Name must be at least 2 characters';
    if (form.phone.trim() && !/^[6-9]\d{9}$/.test(form.phone.trim())) found.phone = 'Enter a valid 10-digit Indian mobile number';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setFormError('');
    try {
      onSaved(await profileService.update({ name: form.name.trim(), phone: form.phone.trim() }));
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="profile-form" onSubmit={submit} noValidate>
      {formError && <div className="form-alert" role="alert"><AlertIcon size={18} /> {formError}</div>}
      <div className={`field ${errors.name ? 'has-error' : ''}`}>
        <label htmlFor="p-name">Full name</label>
        <input id="p-name" name="name" value={form.name} onChange={change} autoComplete="name" />
        {errors.name && <p className="field-error">{errors.name}</p>}
      </div>
      <div className="field">
        <label htmlFor="p-email">Email address</label>
        <input id="p-email" value={user.email} readOnly disabled />
        <p className="field-hint">Your email is your sign-in ID and cannot be changed.</p>
      </div>
      <div className={`field ${errors.phone ? 'has-error' : ''}`}>
        <label htmlFor="p-phone">Mobile number</label>
        <input id="p-phone" name="phone" value={form.phone} onChange={change} inputMode="numeric" maxLength={10} autoComplete="tel" placeholder="10-digit mobile number" />
        {errors.phone && <p className="field-error">{errors.phone}</p>}
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={saving || !dirty}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}

/** /profile - account details, address book and sign out (protected route). */
export default function Profile() {
  const { user, updateUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(null); // null | 'new' | addressId
  const [busyId, setBusyId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const addresses = [...(user.addresses || [])].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));

  const runAddressAction = async (id, action, message) => {
    setBusyId(id);
    try {
      updateUser(await action());
      toast.show(message);
    } catch (err) {
      toast.show(getErrorMessage(err), { type: 'error' });
    } finally {
      setBusyId(null);
      setConfirmDelete(null);
    }
  };

  const signOut = () => {
    logout();
    toast.show('You have been signed out', { type: 'info' });
    navigate('/');
  };

  return (
    <div className="container page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link> <span>/</span> <span className="crumb-current">Your account</span>
      </nav>

      <div className="profile-hero card">
        <span className="avatar avatar-lg" aria-hidden="true">{user.name[0]?.toUpperCase()}</span>
        <div>
          <h1>{user.name}</h1>
          <p>{user.email}{user.createdAt ? ` · Member since ${dateFmt.format(new Date(user.createdAt))}` : ''}</p>
        </div>
        <button className="btn btn-outline profile-logout" onClick={signOut}>
          <LogOutIcon size={18} /> Sign out
        </button>
      </div>

      <div className="profile-shortcuts">
        <Link to="/orders" className="card shortcut"><BoxIcon /> <span><strong>Your orders</strong><small>Track, view or cancel</small></span></Link>
        <Link to="/wishlist" className="card shortcut"><HeartIcon /> <span><strong>Your wishlist</strong><small>Saved for later</small></span></Link>
        <a href="#addresses" className="card shortcut"><PinIcon /> <span><strong>Your addresses</strong><small>{addresses.length} saved</small></span></a>
      </div>

      <div className="profile-layout">
        <section className="card profile-section">
          <h2><UserIcon size={20} /> Personal details</h2>
          <DetailsForm
            key={`${user.name}|${user.phone}`}
            user={user}
            onSaved={(u) => {
              updateUser(u);
              toast.show('Profile updated');
            }}
          />
        </section>

        <section className="card profile-section" id="addresses">
          <div className="section-row">
            <h2><PinIcon size={20} /> Delivery addresses</h2>
            {editing !== 'new' && addresses.length < 10 && (
              <button className="btn btn-outline btn-sm" onClick={() => setEditing('new')}>
                <PlusIcon size={16} /> Add new address
              </button>
            )}
          </div>

          {editing === 'new' && (
            <div className="address-editor">
              <h3>New address</h3>
              <AddressForm
                initial={{ fullName: user.name, phone: user.phone || '', isDefault: addresses.length === 0 }}
                onCancel={() => setEditing(null)}
                onSubmit={async (values) => {
                  const res = await profileService.addAddress(values);
                  updateUser(res.user);
                  setEditing(null);
                  toast.show('Address saved');
                }}
              />
            </div>
          )}

          {addresses.length === 0 && editing !== 'new' && (
            <div className="reviews-empty">
              <span className="state-icon"><PinIcon /></span>
              <h3>No saved addresses yet</h3>
              <p>Add an address to check out faster.</p>
            </div>
          )}

          <div className="address-grid">
            {addresses.map((a) =>
              editing === a.id ? (
                <div key={a.id} className="address-editor span-all">
                  <h3>Edit address</h3>
                  <AddressForm
                    initial={a}
                    submitLabel="Update address"
                    onCancel={() => setEditing(null)}
                    onSubmit={async (values) => {
                      updateUser(await profileService.updateAddress(a.id, values));
                      setEditing(null);
                      toast.show('Address updated');
                    }}
                  />
                </div>
              ) : (
                <AddressCard key={a.id} address={a}>
                  {confirmDelete === a.id ? (
                    <div className="address-actions confirm">
                      <span>Delete this address?</span>
                      <button className="link-btn danger" disabled={busyId === a.id} onClick={() => runAddressAction(a.id, () => profileService.deleteAddress(a.id), 'Address deleted')}>
                        Yes, delete
                      </button>
                      <button className="link-btn" onClick={() => setConfirmDelete(null)}>Keep</button>
                    </div>
                  ) : (
                    <div className="address-actions">
                      <button className="link-btn" onClick={() => setEditing(a.id)}>Edit</button>
                      <button className="link-btn danger" onClick={() => setConfirmDelete(a.id)}>Delete</button>
                      {!a.isDefault && (
                        <button className="link-btn" disabled={busyId === a.id} onClick={() => runAddressAction(a.id, () => profileService.setDefault(a.id), 'Default address updated')}>
                          <CheckIcon size={14} /> Set as default
                        </button>
                      )}
                    </div>
                  )}
                </AddressCard>
              )
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
