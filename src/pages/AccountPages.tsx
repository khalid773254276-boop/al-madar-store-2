import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Package, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DEFAULT_ORDERS } from '../lib/catalog-data';
import { formatMoney, type OrderRecord } from '../lib/commerce';
import { getStoredPreviewOrders } from '../lib/preferences';
import { ProductCard } from '../components/ui/ProductCard';
import { openCheckoutOrExternal } from '../lib/capacitor';

export const LoginPage: React.FC = () => {
  const { dict, locale, setCustomerSession, notify } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = (await res.json()) as { token?: string; user?: any; error?: string };
          if (!res.ok || !data.token || !data.user) {
            notify(data.error || 'Invalid credentials.', 'error');
            return;
          }
          setCustomerSession(data.token, data.user);
          navigate('/account');
          return;
        }
      } catch {
        // Standalone offline APK fallback below
      }

      const normEmail = email.trim().toLowerCase();
      if (normEmail === 'khalid773254276@gmail.com' && password === 'AlMadarPatron2026!') {
        setCustomerSession('offline-patron-session', {
          id: 'cust-1001',
          name: 'Khalid Al-Saud',
          email: normEmail,
          phone: '+966501112233',
          wishlistHandles: ['monolith-obsidian-oud-vessel', 'sahara-draped-cashmere-coat'],
          addresses: [
            {
              id: 'addr-1',
              label: 'Riyadh Residence',
              city: 'Riyadh',
              country: 'Saudi Arabia',
              street: 'Al Olaya District, Diplomatic Quarter Axis 14',
            },
          ],
        });
        navigate('/account');
      } else {
        notify('Invalid credentials.', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-8">
        <h1 className="font-serif text-3xl text-[#191919]">{dict.account.loginTitle}</h1>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-[11px] uppercase tracking-[0.16em] text-[#77736D] mb-1.5">
              {dict.account.email}
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[#E8E4DE] px-3 py-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="login-pass" className="block text-[11px] uppercase tracking-[0.16em] text-[#77736D] mb-1.5">
              {dict.account.password}
            </label>
            <input
              id="login-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-[#E8E4DE] px-3 py-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#191919] py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-[#F4F0E8]"
          >
            {dict.account.signIn}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#E8E4DE] flex items-center justify-between text-xs text-[#77736D]">
          <Link to="/account/forgot-password" className="hover:text-[#191919]">
            {dict.account.forgotTitle}
          </Link>
          <Link to="/account/register" className="text-[#191919] font-medium hover:underline">
            {dict.account.signUp}
          </Link>
        </div>

        <p className="mt-4 text-[11px] text-[#77736D]">
          {locale === 'ar'
            ? 'للمعاينة: البريد khalid773254276@gmail.com'
            : 'Preview Patron: khalid773254276@gmail.com · AlMadarPatron2026!'}
        </p>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { dict, setCustomerSession, notify } = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, phone, password }),
    });
    const data = (await res.json()) as { token?: string; user?: any; error?: string };
    if (!res.ok || !data.token || !data.user) {
      notify(data.error || 'Could not create profile.', 'error');
      return;
    }
    setCustomerSession(data.token, data.user);
    navigate('/account');
  };

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-8">
        <h1 className="font-serif text-3xl text-[#191919]">{dict.account.registerTitle}</h1>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={dict.account.fullName}
            className="w-full border border-[#E8E4DE] px-3 py-3 text-sm"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={dict.account.email}
            className="w-full border border-[#E8E4DE] px-3 py-3 text-sm"
          />
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={dict.account.phone}
            className="w-full border border-[#E8E4DE] px-3 py-3 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={dict.account.password}
            className="w-full border border-[#E8E4DE] px-3 py-3 text-sm"
          />
          <button
            type="submit"
            className="w-full bg-[#191919] py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-[#F4F0E8]"
          >
            {dict.account.signUp}
          </button>
        </form>
        <p className="mt-5 text-xs text-[#77736D]">
          {dict.account.hasAccount}{' '}
          <Link to="/account/login" className="text-[#191919] underline">
            {dict.account.signIn}
          </Link>
        </p>
      </div>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { dict } = useStore();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-8">
        <h1 className="font-serif text-3xl text-[#191919]">{dict.account.forgotTitle}</h1>
        {sent ? (
          <p className="mt-4 text-sm text-[#77736D]">{dict.account.recoverySent}</p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSent(true);
            }}
            className="mt-6 space-y-4"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={dict.account.email}
              className="w-full border border-[#E8E4DE] px-3 py-3 text-sm"
            />
            <button
              type="submit"
              className="w-full bg-[#191919] py-3.5 text-xs uppercase tracking-[0.16em] text-[#F4F0E8]"
            >
              {dict.account.sendRecovery}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const AccountDashboardPage: React.FC = () => {
  const { customerProfile, customerOrders, setCustomerSession, dict, locale, currency } = useStore();

  if (!customerProfile) {
    return <LoginPage />;
  }

  return (
    <div className="mx-auto max-w-[1440px] px-6 md:px-10 py-12">
      <header className="border-b border-[#E8E4DE] pb-6 mb-10 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#77736D]">
            {dict.account.dashboardTitle}
          </p>
          <h1 className="mt-1 font-serif text-4xl text-[#191919]">{customerProfile.name}</h1>
          <p className="mt-1 text-xs text-[#77736D]">{customerProfile.email} · {customerProfile.phone}</p>
        </div>
        <button
          type="button"
          onClick={() => setCustomerSession(null, null)}
          className="border border-[#191919] px-5 py-2.5 text-xs uppercase tracking-[0.14em]"
        >
          {dict.account.signOut}
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-4 h-fit">
          <h2 className="text-xs font-medium uppercase tracking-[0.18em] text-[#191919]">
            {locale === 'ar' ? 'العناوين المحفوظة' : 'Saved Addresses'}
          </h2>
          {customerProfile.addresses.length === 0 ? (
            <p className="text-xs text-[#77736D]">
              {locale === 'ar' ? 'لا توجد عناوين محفوظة بعد.' : 'No saved addresses yet.'}
            </p>
          ) : (
            customerProfile.addresses.map((addr) => (
              <div key={addr.id} className="border-t border-[#E8E4DE] pt-3 text-xs">
                <p className="font-medium text-[#191919]">{addr.label}</p>
                <p className="text-[#77736D]">{addr.street}</p>
                <p className="text-[#77736D]">{addr.city}, {addr.country}</p>
              </div>
            ))
          )}
          <div className="pt-3 border-t border-[#E8E4DE] flex flex-col gap-2 text-xs">
            <Link to="/account/orders" className="underline">{dict.account.ordersTitle}</Link>
            <Link to="/wishlist" className="underline">{dict.nav.wishlist}</Link>
          </div>
        </div>

        <div className="lg:col-span-8 border border-[#E8E4DE] bg-[#FFFFFF] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-medium uppercase tracking-[0.18em] text-[#191919]">
              {dict.account.ordersTitle}
            </h2>
            <Link to="/account/orders" className="text-xs underline">
              {dict.home.viewAll}
            </Link>
          </div>
          {customerOrders.length === 0 ? (
            <p className="text-sm text-[#77736D] py-6">
              {locale === 'ar' ? 'لا توجد طلبات مسجلة حتى الآن.' : 'No recorded acquisitions yet.'}
            </p>
          ) : (
            <div className="divide-y divide-[#E8E4DE]">
              {customerOrders.map((o) => (
                <Link
                  key={o.id}
                  to={`/account/orders/${o.orderNumber}`}
                  className="py-4 flex items-center justify-between gap-4 hover:bg-[#F4F0E8]/50 px-2"
                >
                  <div>
                    <p className="text-sm font-medium text-[#191919]">{o.orderNumber}</p>
                    <p className="text-xs text-[#77736D]">
                      {new Date(o.createdAt).toLocaleDateString()} · {o.status}
                    </p>
                  </div>
                  <span className="text-sm font-medium tabular-nums">
                    {formatMoney(o.totalSar, currency, locale)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const OrdersHistoryPage: React.FC = () => {
  const { customerProfile, customerOrders, dict, locale, currency } = useStore();
  if (!customerProfile) return <LoginPage />;

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="font-serif text-4xl text-[#191919] mb-8">{dict.account.ordersTitle}</h1>
      <div className="border border-[#E8E4DE] bg-[#FFFFFF] divide-y divide-[#E8E4DE]">
        {customerOrders.map((o) => (
          <Link
            key={o.id}
            to={`/account/orders/${o.orderNumber}`}
            className="p-6 flex items-center justify-between gap-4 hover:bg-[#F4F0E8]/40"
          >
            <div className="flex items-center gap-4">
              <Package className="w-5 h-5 text-[#B7A48A]" strokeWidth={1.25} />
              <div>
                <p className="text-sm font-medium text-[#191919]">{o.orderNumber}</p>
                <p className="text-xs text-[#77736D]">
                  {o.status} · {o.lines.length} {locale === 'ar' ? 'قطع' : 'items'}
                </p>
              </div>
            </div>
            <span className="text-sm font-medium tabular-nums">
              {formatMoney(o.totalSar, currency, locale)}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
};

export const OrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { customerOrders, locale, currency, dict } = useStore();
  const order = customerOrders.find((o) => o.orderNumber === id || o.id === id);

  if (!order) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 text-center">
        <p className="font-serif text-2xl">{dict.common.notFoundTitle}</p>
        <Link to="/track-order" className="mt-4 inline-block underline text-xs">
          {dict.nav.track}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[#E8E4DE] pb-4">
          <div>
            <h1 className="font-serif text-3xl text-[#191919]">{order.orderNumber}</h1>
            <p className="text-xs text-[#77736D]">
              {order.status} · {order.paymentStatus} · {order.fulfillmentStatus}
            </p>
          </div>
          {order.trackingUrl && (
            <button
              type="button"
              onClick={() => void openCheckoutOrExternal(order.trackingUrl!)}
              className="border border-[#191919] px-4 py-2 text-xs uppercase tracking-[0.14em]"
            >
              {order.carrier} ({order.trackingNumber})
            </button>
          )}
        </div>

        <div className="divide-y divide-[#E8E4DE]">
          {order.lines.map((l, idx) => (
            <div key={idx} className="py-3 flex justify-between text-sm">
              <span>
                {locale === 'ar' ? l.title.ar : l.title.en} ({locale === 'ar' ? l.variantTitle.ar : l.variantTitle.en}) × {l.quantity}
              </span>
              <span className="tabular-nums">
                {formatMoney(l.unitPriceSar * l.quantity, currency, locale)}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-[#E8E4DE] pt-4 text-sm font-medium flex justify-between">
          <span>{dict.cart.total}</span>
          <span className="tabular-nums">{formatMoney(order.totalSar, currency, locale)}</span>
        </div>
      </div>
    </div>
  );
};

export const TrackOrderPage: React.FC = () => {
  const { dict, locale, currency } = useStore();
  const [orderNumber, setOrderNumber] = useState('ALM-1048');
  const [contact, setContact] = useState('khalid773254276@gmail.com');
  const [result, setResult] = useState<OrderRecord | null>(null);
  const [error, setError] = useState('');

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, contact }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as { order?: OrderRecord; error?: string };
        if (!res.ok || !data.order) {
          setError(data.error || 'Order not found.');
          return;
        }
        setResult(data.order);
        return;
      }
    } catch {
      // Standalone offline APK fallback
    }

    const storedOrders = await getStoredPreviewOrders();
    const num = orderNumber.trim().toUpperCase();
    const c = contact.trim().toLowerCase();
    const matched = [...storedOrders, ...DEFAULT_ORDERS].find(
      (o) =>
        o.orderNumber.toUpperCase() === num &&
        (o.customerEmail.toLowerCase() === c || o.customerPhone.toLowerCase() === c)
    );
    if (!matched) {
      setError('No matching order found. Please verify your details.');
      return;
    }
    setResult(matched);
  };

  return (
    <div className="mx-auto max-w-xl px-6 py-16">
      <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-8 space-y-6">
        <div className="flex items-center gap-3">
          <Truck className="w-5 h-5 text-[#B7A48A]" strokeWidth={1.25} />
          <h1 className="font-serif text-3xl text-[#191919]">{dict.account.trackTitle}</h1>
        </div>

        <form onSubmit={handleTrack} className="space-y-3">
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder={dict.account.trackPlaceholderOrder}
            className="w-full border border-[#E8E4DE] px-3 py-3 text-sm"
          />
          <input
            type="text"
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder={dict.account.trackPlaceholderContact}
            className="w-full border border-[#E8E4DE] px-3 py-3 text-sm"
          />
          <button
            type="submit"
            className="w-full bg-[#191919] py-3.5 text-xs uppercase tracking-[0.16em] text-[#F4F0E8]"
          >
            {dict.account.trackButton}
          </button>
        </form>

        {error && <p className="text-xs text-[#191919] bg-[#F4F0E8] p-3 border border-[#E8E4DE]">{error}</p>}

        {result && (
          <div className="border border-[#E8E4DE] bg-[#F4F0E8] p-5 space-y-3 text-xs">
            <div className="flex justify-between font-medium text-sm text-[#191919]">
              <span>{result.orderNumber}</span>
              <span>{result.status}</span>
            </div>
            <p className="text-[#77736D]">
              {result.carrier ? `${result.carrier} · ${result.trackingNumber}` : result.fulfillmentStatus}
            </p>
            <p className="text-[#77736D]">
              {result.shippingAddress.city}, {result.shippingAddress.country}
            </p>
            <div className="pt-2 border-t border-[#E8E4DE] flex justify-between font-medium text-[#191919]">
              <span>{dict.cart.total}</span>
              <span className="tabular-nums">{formatMoney(result.totalSar, currency, locale)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const WishlistPage: React.FC = () => {
  const { wishlist, products, dict, locale } = useStore();
  const savedProducts = products.filter((p) => wishlist.includes(p.handle));

  return (
    <div className="mx-auto max-w-[1440px] px-6 md:px-10 py-12">
      <header className="border-b border-[#E8E4DE] pb-6 mb-10 flex items-baseline justify-between">
        <h1 className="font-serif text-4xl text-[#191919]">{dict.nav.wishlist}</h1>
        <span className="text-xs text-[#77736D] tabular-nums">{savedProducts.length}</span>
      </header>

      {savedProducts.length === 0 ? (
        <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-12 text-center">
          <p className="font-serif text-2xl text-[#191919]">
            {locale === 'ar' ? 'قائمة المقتنيات المفضلة فارغة' : 'Your saved curation is empty'}
          </p>
          <Link
            to="/shop"
            className="mt-5 inline-block bg-[#191919] px-6 py-3 text-xs uppercase tracking-[0.16em] text-[#F4F0E8]"
          >
            {dict.cart.exploreShop}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {savedProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
};
