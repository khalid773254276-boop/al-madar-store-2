import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo, BrandMonogram, DirectionalArrowIcon } from '../components/brand/BrandLogo';

export const ReviewsPage: React.FC = () => {
  const { reviews, locale, dict } = useStore();

  return (
    <div className="mx-auto max-w-[1440px] px-6 md:px-10 py-12 md:py-16">
      <header className="border-b border-[#E8E4DE] pb-8 mb-10">
        <p className="text-[11px] uppercase tracking-[0.22em] text-[#77736D]">
          {dict.product.verifiedBuyer}
        </p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl text-[#191919]">{dict.nav.reviews}</h1>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {reviews.map((rev) => (
          <article key={rev.id} className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex gap-1">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-[#191919]" strokeWidth={1.25} />
                  ))}
                </div>
                {rev.verifiedPurchase && (
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#77736D]">
                    {dict.product.verifiedBuyer}
                  </span>
                )}
              </div>
              <h2 className="mt-3 text-base font-medium text-[#191919]">{rev.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#77736D]">{rev.comment}</p>
            </div>
            <div className="mt-5 pt-4 border-t border-[#E8E4DE] text-xs flex justify-between text-[#77736D]">
              <span>{rev.authorName}</span>
              <Link to={`/products/${rev.productHandle}`} className="text-[#191919] underline">
                {locale === 'ar' ? rev.productTitle.ar : rev.productTitle.en}
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export const AboutPage: React.FC = () => {
  const { editorial, locale } = useStore();

  return (
    <div className="mx-auto max-w-[1440px] px-6 md:px-10 py-12 md:py-20 space-y-20">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#77736D]">
            {locale === 'ar' ? editorial.storyEyebrow.ar : editorial.storyEyebrow.en}
          </p>
          <h1 className="font-serif text-4xl md:text-5xl text-[#191919] text-balance">
            {locale === 'ar' ? editorial.storyTitle.ar : editorial.storyTitle.en}
          </h1>
          <p className="text-base leading-relaxed text-[#77736D]">
            {locale === 'ar' ? editorial.storyBody.ar : editorial.storyBody.en}
          </p>
        </div>
        <div className="lg:col-span-6 aspect-[4/3] border border-[#E8E4DE] overflow-hidden bg-[#E5DED2]">
          <img src={editorial.storyImage} alt="AL-MADAR Atelier" className="h-full w-full object-cover" />
        </div>
      </section>

      {/* Brand Identity & Monogram Architecture Showcase */}
      <section className="border-t border-[#E8E4DE] pt-16">
        <p className="text-[11px] uppercase tracking-[0.22em] text-[#77736D]">
          {locale === 'ar' ? 'الهوية البصرية والشعار' : 'Visual Identity & Orbital Monogram'}
        </p>
        <h2 className="mt-2 font-serif text-3xl text-[#191919]">
          {locale === 'ar' ? 'نظام شعار المدار وأيقونة التطبيق' : 'Bespoke Wordmark & App Icon Suite'}
        </h2>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-8 flex flex-col justify-between gap-6">
            <span className="text-[11px] uppercase tracking-[0.16em] text-[#77736D]">
              01. Primary Bilingual Wordmark
            </span>
            <div className="py-4">
              <BrandLogo />
            </div>
            <p className="text-xs text-[#77736D]">Obsidian Charcoal `#191919` on Warm Alabaster `#F4F0E8`</p>
          </div>
          <div className="border border-[#E8E4DE] bg-[#191919] text-[#F4F0E8] p-8 flex flex-col justify-between gap-6">
            <span className="text-[11px] uppercase tracking-[0.16em] text-[#B7A48A]">
              02. Orbital Monogram Seal
            </span>
            <div className="py-4 flex items-center gap-4">
              <BrandMonogram className="w-14 h-14" inverted />
              <span className="text-xs text-[#E5DED2]">M / مدار Celestial Orbit</span>
            </div>
            <p className="text-xs text-[#E5DED2]/70">Champagne `#B7A48A` & Alabaster `#F4F0E8`</p>
          </div>
          <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-8 flex flex-col justify-between gap-6">
            <span className="text-[11px] uppercase tracking-[0.16em] text-[#77736D]">
              03. Native PWA & Android App Icon
            </span>
            <div className="flex items-center gap-4">
              <img src="/pwa-192x192.png" alt="AL-MADAR App Icon" className="w-16 h-16 rounded-xl border border-[#E8E4DE]" />
              <div className="text-xs text-[#77736D]">
                <p className="font-medium text-[#191919]">com.almadar.luxury</p>
                <p>192px · 512px · Adaptive APK</p>
              </div>
            </div>
            <p className="text-xs text-[#77736D]">Installable across iOS, Android, and Desktop</p>
          </div>
        </div>
      </section>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { dict, locale, notify } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [refId, setRefId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, subject, message }),
    });
    const data = (await res.json()) as { reference?: string; error?: string };
    if (!res.ok) {
      notify(data.error || 'Please verify all fields.', 'error');
      return;
    }
    setRefId(data.reference || 'CNG-1001');
    setName('');
    setEmail('');
    setSubject('');
    setMessage('');
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 md:py-16">
      <h1 className="font-serif text-4xl text-[#191919] mb-4">{dict.footer.contact}</h1>
      <p className="text-sm text-[#77736D] mb-10">
        {locale === 'ar'
          ? 'صالون الرياض الرئيسي: حي العليا · ساعات العمل يومياً ١٠ صباحاً – ١٠ مساءً.'
          : 'Riyadh Flagship Salon: Al Olaya District · Private Appointments Available Daily 10:00 – 22:00.'}
      </p>

      <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-8">
        {refId ? (
          <div className="p-6 bg-[#F4F0E8] border border-[#E8E4DE] text-sm">
            <p className="font-medium text-[#191919]">
              {locale === 'ar'
                ? `تم استلام رسالتك بنجاح. الرقم المرجعي: ${refId}`
                : `Your message has been received by our concierge. Reference: ${refId}`}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={dict.account.fullName}
                className="border border-[#E8E4DE] px-3 py-3 text-sm"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={dict.account.email}
                className="border border-[#E8E4DE] px-3 py-3 text-sm"
              />
            </div>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={locale === 'ar' ? 'الموضوع' : 'Subject'}
              className="w-full border border-[#E8E4DE] px-3 py-3 text-sm"
            />
            <textarea
              required
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={locale === 'ar' ? 'رسالتك…' : 'Your inquiry…'}
              className="w-full border border-[#E8E4DE] px-3 py-3 text-sm"
            />
            <button
              type="submit"
              className="bg-[#191919] px-7 py-3.5 text-xs uppercase tracking-[0.16em] text-[#F4F0E8]"
            >
              {dict.concierge.send}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const FaqPage: React.FC = () => {
  const { locale, dict } = useStore();
  const items =
    locale === 'ar'
      ? [
          {
            q: 'ما هي مدة التوصيل داخل المملكة ودول الخليج؟',
            a: 'تُشحن الطلبات من مشغل الرياض خلال ٢٤ ساعة، ويستغرق التوصيل ١–٣ أيام عمل داخل السعودية ودول الخليج.',
          },
          {
            q: 'ما هي وسائل الدفع المتاحة؟',
            a: 'نقبل بطاقات مدى، فيزا، ماستركارد، وApple Pay عبر بوابة شوبيفاي المشفرة بالكامل.',
          },
          {
            q: 'هل تتوفر خدمة تغليف الهدايا والنقش الخاص؟',
            a: 'نعم، تتوفر خدمة النقش المخصص والتغليف الفاخر بصناديق الترافرتين دون رسوم إضافية.',
          },
        ]
      : [
          {
            q: 'How quickly are orders dispatched from Riyadh?',
            a: 'All in-stock architectural objects and tailored garments dispatch within 24 hours. GCC deliveries arrive in 1–3 business days; international DHL Express arrives in 3–5 business days.',
          },
          {
            q: 'Which payment methods are supported at checkout?',
            a: 'AL-MADAR processes authoritative payments via Shopify Checkout supporting Apple Pay, Mada, Visa, Mastercard, and multi-currency settlement.',
          },
          {
            q: 'Can I request bespoke gifting or calligraphy monogramming?',
            a: 'Yes. Select pieces qualify for complimentary presentation boxes and subtle monogramming through our Private Concierge.',
          },
        ];

  return (
    <div className="mx-auto max-w-3xl px-6 py-12 md:py-16">
      <h1 className="font-serif text-4xl text-[#191919] mb-10">{dict.footer.faq}</h1>
      <div className="border border-[#E8E4DE] bg-[#FFFFFF] divide-y divide-[#E8E4DE]">
        {items.map((it) => (
          <div key={it.q} className="p-6">
            <h2 className="text-base font-medium text-[#191919]">{it.q}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#77736D]">{it.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PolicyPage: React.FC<{ kind: 'shipping' | 'returns' | 'privacy' | 'terms' }> = ({
  kind,
}) => {
  const { dict, locale } = useStore();
  const titles = {
    shipping: dict.footer.shippingPolicy,
    returns: dict.footer.returnsPolicy,
    privacy: dict.footer.privacyPolicy,
    terms: dict.footer.termsPolicy,
  };
  const body = {
    shipping:
      locale === 'ar'
        ? 'الشحن السريع مجاني للطلبات التي تتجاوز ١٬٠٠٠ ر.س. يتم شحن جميع الطلبات مؤمنة بالكامل مع رقم تتبع مباشر.'
        : 'Complimentary insured express courier is provided on all orders exceeding 1,000 SAR. All shipments include live DHL Express or Aramex tracking.',
    returns:
      locale === 'ar'
        ? 'يحق للمقتني استرجاع أو استبدال القطع غير المستخدمة خلال ١٤ يوماً من الاستلام مع احتفاظها بالتغليف والأختام الأصلية.'
        : 'Unopened objects and unworn garments with original atelier seals intact may be returned or exchanged within 14 days of delivery via complimentary courier collection.',
    privacy:
      locale === 'ar'
        ? 'تلتزم دار المدار بحماية خصوصية بيانات المقتنين وتشفير كافة المعاملات عبر شوبيفاي دون تخزين بيانات البطاقات الائتمانية.'
        : 'AL-MADAR safeguards all patron records using encrypted server-side sessions and delegates all payment processing strictly to PCI-compliant Shopify Checkout.',
    terms:
      locale === 'ar'
        ? 'تخضع كافة المشتريات من متجر المدار للأنظمة التجارية المعمول بها في المملكة العربية السعودية ومواصفات الإصدارات المحدودة.'
        : 'All acquisitions from AL-MADAR are governed by applicable commerce regulations and limited-edition provenance specifications.',
  };

  return (
    <div className="mx-auto max-w-3xl px-6 py-12 md:py-16">
      <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-8 md:p-12 space-y-5">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#77736D]">AL-MADAR · {dict.footer.policies}</p>
        <h1 className="font-serif text-4xl text-[#191919]">{titles[kind]}</h1>
        <p className="text-sm leading-relaxed text-[#77736D]">{body[kind]}</p>
      </div>
    </div>
  );
};

export const NotFoundPage: React.FC = () => {
  const { dict } = useStore();
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <BrandMonogram className="w-12 h-12 mx-auto mb-6" />
      <p className="text-xs uppercase tracking-[0.24em] text-[#77736D]">404</p>
      <h1 className="mt-2 font-serif text-4xl text-[#191919]">{dict.common.notFoundTitle}</h1>
      <p className="mt-3 text-sm text-[#77736D]">{dict.common.notFoundDesc}</p>
      <Link
        to="/"
        className="mt-8 inline-flex items-center gap-2 bg-[#191919] px-7 py-3.5 text-xs uppercase tracking-[0.16em] text-[#F4F0E8]"
      >
        <span>{dict.common.returnHome}</span>
        <DirectionalArrowIcon className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
};
