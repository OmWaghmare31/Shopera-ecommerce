import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import SafeImage from '../../components/SafeImage';
import PriceSummary from '../../components/cart/PriceSummary';
import AddressForm from '../../components/account/AddressForm';
import AddressCard from '../../components/account/AddressCard';
import { ErrorState } from '../../components/StatusStates';
import { PinIcon, ShieldIcon, PlusIcon, AlertIcon, InfoIcon, TruckIcon, CheckIcon } from '../../components/Icons';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { profileService, orderService } from '../../services/accountService';
import { getErrorMessage } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { formatPrice } from '../../utils/format';

const METHOD_DETAILS = {
  demo_upi: 'A demo UPI ID (shopera.demo@upi) is used. No UPI app opens and nothing is debited.',
  demo_card: 'A demo test card (•••• 4242) is used. No card details are asked for, collected or stored.',
  cod: 'Pay in cash when the order arrives. (Demo store - nothing will actually be delivered.)',
};

/** /checkout (protected): address -> payment -> review & place order. */
export default function Checkout() {
  const { user, updateUser } = useAuth();
  const { items, totals, isLoaded, refreshCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const payment = useFetch(() => orderService.paymentOptions(), []);

  const addresses = [...(user.addresses || [])].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  const [addressId, setAddressId] = useState(() => addresses[0]?.id || null);
  const [adding, setAdding] = useState(addresses.length === 0);
  const [method, setMethod] = useState('demo_upi');
  const [stage, setStage] = useState('idle'); // idle | processing | placing
  const [error, setError] = useState('');

  useEffect(() => {
    if (!addressId && addresses[0]) setAddressId(addresses[0].id);
  }, [addresses, addressId]);

  if (!isLoaded) {
    return <div className="container page"><div className="spinner" aria-label="Loading your cart" /></div>;
  }
  if (!items.length && stage === 'idle') return <Navigate to="/cart" replace />;

  const unavailable = items.some((i) => i.available === false || i.stock <= 0);
  const canPlace = Boolean(addressId) && !adding && Boolean(method) && !unavailable && stage === 'idle';

  const placeOrder = async () => {
    setError('');
    try {
      if (method !== 'cod') {
        setStage('processing'); // simulated payment step - nothing is charged
        await new Promise((r) => setTimeout(r, 1200));
      }
      setStage('placing');
      // Only the address id and payment method are sent; the server prices the order from MongoDB.
      const order = await orderService.place({ addressId, paymentMethod: method });
      await refreshCart();
      navigate(`/order-success/${order._id}`, { replace: true, state: { order } });
    } catch (err) {
      setError(getErrorMessage(err));
      setStage('idle');
      refreshCart().catch(() => {});
    }
  };

  return (
    <div className="container page checkout">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/cart">Cart</Link> <span>/</span> <span className="crumb-current">Checkout</span>
      </nav>
      <h1 className="page-title">Checkout</h1>

      <div className="demo-banner" role="note">
        <ShieldIcon size={20} />
        <div>
          <strong>Demo store - no real payment will be taken.</strong>
          <span> Payments here are simulated for this portfolio project. No real money is charged and no financial transaction takes place.</span>
        </div>
      </div>

      {error && (
        <div className="form-alert" role="alert">
          <AlertIcon size={18} /> {error}
        </div>
      )}

      <div className="checkout-layout">
        <div className="checkout-steps">
          {/* 1. Address */}
          <section className="card checkout-step">
            <div className="section-row">
              <h2><span className="step-num">1</span> Delivery address</h2>
              {!adding && addresses.length < 10 && (
                <button className="btn btn-outline btn-sm" onClick={() => setAdding(true)}>
                  <PlusIcon size={16} /> Add new address
                </button>
              )}
            </div>

            {addresses.length > 0 && (
              <div className="address-options" role="radiogroup" aria-label="Choose a delivery address">
                {addresses.map((a) => (
                  <label key={a.id} className={`address-option ${addressId === a.id ? 'is-selected' : ''}`}>
                    <input type="radio" name="address" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                    <AddressCard address={a} compact />
                  </label>
                ))}
              </div>
            )}

            {adding && (
              <div className="address-editor">
                <h3><PinIcon size={18} /> New delivery address</h3>
                <AddressForm
                  initial={{ fullName: user.name, phone: user.phone || '', isDefault: addresses.length === 0 }}
                  submitLabel="Save and deliver here"
                  onCancel={addresses.length ? () => setAdding(false) : undefined}
                  onSubmit={async (values) => {
                    const res = await profileService.addAddress(values);
                    updateUser(res.user);
                    setAddressId(res.addressId);
                    setAdding(false);
                    toast.show('Address saved to your account');
                  }}
                />
              </div>
            )}
          </section>

          {/* 2. Payment */}
          <section className="card checkout-step">
            <h2><span className="step-num">2</span> Payment method</h2>
            <p className="demo-label">
              <InfoIcon size={16} /> Demo Payment (Simulated Checkout — No Real Money Charged)
            </p>
            {payment.loading && <div className="skeleton" style={{ height: 150 }} />}
            {payment.error && <ErrorState message={payment.error} onRetry={payment.retry} />}
            {payment.data && (
              <>
                <div className="payment-options" role="radiogroup" aria-label="Payment method">
                  {payment.data.methods.map((m) => (
                    <label key={m.id} className={`payment-option ${method === m.id ? 'is-selected' : ''}`}>
                      <input type="radio" name="payment" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} />
                      <div>
                        <strong>{m.label}</strong>
                        <span>{m.description}</span>
                        {method === m.id && <p className="payment-detail">{METHOD_DETAILS[m.id]}</p>}
                      </div>
                      {m.id !== 'cod' && <span className="demo-tag">DEMO</span>}
                    </label>
                  ))}
                </div>
                {!payment.data.razorpayConfigured && (
                  <p className="price-note">Online payment (Razorpay test mode) is not configured for this store, so only simulated payments are offered.</p>
                )}
              </>
            )}
          </section>

          {/* 3. Review */}
          <section className="card checkout-step">
            <h2><span className="step-num">3</span> Review items</h2>
            <ul className="checkout-items">
              {items.map((i) => (
                <li key={i.slug}>
                  <SafeImage src={i.image} alt="" />
                  <div>
                    <Link to={`/product/${i.slug}`} className="cart-name">{i.name}</Link>
                    <span className="unit-note">Qty {i.qty} × {formatPrice(i.price)}</span>
                    {i.available === false && <p className="field-error">Only {i.stock} left - update your cart</p>}
                  </div>
                  <strong>{formatPrice(i.price * i.qty)}</strong>
                </li>
              ))}
            </ul>
            <p className="price-note"><TruckIcon size={15} /> Estimated delivery in 3–6 days after the order is placed.</p>
          </section>
        </div>

        <aside className="cart-summary card">
          <PriceSummary totals={totals} title="Order summary">
            <button className="btn btn-coral btn-block" onClick={placeOrder} disabled={!canPlace}>
              {stage === 'processing'
                ? 'Simulating payment…'
                : stage === 'placing'
                  ? 'Placing your order…'
                  : method === 'cod'
                    ? `Place order · ${formatPrice(totals.total)}`
                    : `Pay ${formatPrice(totals.total)} (demo)`}
            </button>
            {!addressId && <p className="field-error">Add or choose a delivery address.</p>}
            {unavailable && <p className="field-error">Some items are no longer available in this quantity. <Link to="/cart">Update cart</Link></p>}
            <p className="pd-secure"><CheckIcon size={16} /> Final prices and stock are confirmed by our server.</p>
          </PriceSummary>
        </aside>
      </div>

      {stage !== 'idle' && (
        <div className="processing-overlay" role="status" aria-live="assertive">
          <div className="card processing-card">
            <div className="spinner" />
            <strong>{stage === 'processing' ? 'Processing demo payment…' : 'Confirming your order…'}</strong>
            <span>Simulated - no real money is being charged.</span>
          </div>
        </div>
      )}
    </div>
  );
}
