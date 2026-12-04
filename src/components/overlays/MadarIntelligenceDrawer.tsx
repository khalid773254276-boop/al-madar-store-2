import React, { useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { buildWhatsappConciergeUrl } from '../../lib/security-client';
import { openCheckoutOrExternal } from '../../lib/capacitor';
import { OrbitalSparkIcon } from '../brand/BrandLogo';

interface ChatTurn {
  role: 'assistant' | 'user';
  text: string;
}

export const MadarIntelligenceDrawer: React.FC = () => {
  const { isConciergeOpen, setConciergeOpen, locale, dict, settings } = useStore();
  const [messages, setMessages] = useState<ChatTurn[]>([
    { role: 'assistant', text: dict.concierge.greeting },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isConciergeOpen) return null;

  const sendPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setInput('');
    setLoading(true);
    try {
      const res = await fetch('/api/ai/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: clean, locale }),
      });
      const data = (await res.json()) as { available?: boolean; reply?: string; error?: string };
      if (res.ok && data.reply) {
        setMessages((prev) => [...prev, { role: 'assistant', text: data.reply! }]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text:
              data.error ||
              (locale === 'ar'
                ? 'تعذر الوصول إلى ذكاء المدار حالياً. يمكنك التواصل مباشرة مع الكونسيرج عبر واتساب.'
                : 'Madar Intelligence is currently unavailable. Please connect directly with our WhatsApp Concierge below.'),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            locale === 'ar'
              ? 'حدث خطأ في الاتصال. يرجى المحاولة لاحقاً.'
              : 'Connection interrupted. Please try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const waUrl = buildWhatsappConciergeUrl(
    settings.whatsappConciergeNumber,
    locale === 'ar'
      ? 'مرحباً دار المدار، أرغب في استشارة الكونسيرج الخاص.'
      : 'Hello AL-MADAR Private Concierge, I would like assistance with a selection.'
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#191919]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={dict.concierge.title}
      onClick={() => setConciergeOpen(false)}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col bg-[#F4F0E8] border-s border-[#E8E4DE]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 bg-[#191919] text-[#F4F0E8]">
          <div className="flex items-center gap-2.5">
            <OrbitalSparkIcon className="w-5 h-5 text-[#B7A48A]" />
            <div>
              <h2 className="text-xs font-medium uppercase tracking-[0.2em]">
                {dict.concierge.title}
              </h2>
              <p className="text-[11px] text-[#B7A48A]">{dict.concierge.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConciergeOpen(false)}
            aria-label={dict.common.close}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center text-[#F4F0E8] hover:text-[#B7A48A]"
          >
            <X className="w-4 h-4" strokeWidth={1.25} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-[#191919] text-[#F4F0E8]'
                    : 'bg-[#FFFFFF] border border-[#E8E4DE] text-[#191919]'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="text-xs uppercase tracking-[0.16em] text-[#77736D]">
              {dict.common.loading}
            </div>
          )}

          {/* Grounded Suggestion Buttons */}
          <div className="pt-2 flex flex-wrap gap-2">
            {dict.concierge.suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void sendPrompt(s)}
                className="border border-[#E8E4DE] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#191919] hover:border-[#191919] transition-colors text-start"
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-[#E8E4DE] bg-[#FFFFFF] p-4 space-y-3 pb-safe">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt(input);
            }}
            className="flex gap-2"
          >
            <label htmlFor="concierge-input" className="sr-only">
              {dict.concierge.placeholder}
            </label>
            <input
              id="concierge-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={dict.concierge.placeholder}
              className="flex-1 border border-[#E8E4DE] bg-[#F4F0E8]/60 px-3 py-2.5 text-xs text-[#191919] placeholder:text-[#77736D] focus:border-[#191919] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              aria-label={dict.concierge.send}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center bg-[#191919] text-[#F4F0E8] hover:bg-[#191919]/90 disabled:opacity-50"
            >
              <Send className="w-4 h-4 rtl:rotate-180" strokeWidth={1.25} />
            </button>
          </form>

          <button
            type="button"
            onClick={() => void openCheckoutOrExternal(waUrl)}
            className="w-full flex items-center justify-center gap-2 border border-[#E8E4DE] py-2.5 text-xs uppercase tracking-[0.14em] text-[#191919] hover:border-[#191919] transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#B7A48A]" strokeWidth={1.5} />
            <span>{dict.footer.whatsappCta}</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
