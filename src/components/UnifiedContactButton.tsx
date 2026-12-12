import React, { useState, useRef, useEffect } from 'react';
import { Phone, MessageCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const COMPANY_CONTACTS = [
  {
    id: 'primary',
    label: 'الفرع الرئيسي والمبيعات',
    phoneDisplay: '01141761261',
    telLink: 'tel:+201141761261',
    waLink: 'https://wa.me/201141761261',
  },
  {
    id: 'secondary',
    label: 'المبيعات والدعم الفني',
    phoneDisplay: '01060524985',
    telLink: 'tel:+201060524985',
    waLink: 'https://wa.me/201060524985',
  },
] as const;

interface UnifiedContactButtonProps {
  variant?: 'desktop' | 'mobile';
}

export const UnifiedContactButton: React.FC<UnifiedContactButtonProps> = ({ variant = 'desktop' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label="أرقام الاتصال والتواصل"
        title="أرقام الاتصال والواتساب"
        className={
          variant === 'mobile'
            ? 'p-2 bg-[#16A34A] hover:bg-[#15803D] text-white rounded-xl transition active:scale-95 shadow-sm flex items-center justify-center cursor-pointer border border-emerald-400/30'
            : 'w-9 h-9 bg-[#16A34A] hover:bg-[#15803D] text-white rounded-xl transition-all flex items-center justify-center active:scale-95 cursor-pointer shadow-md shadow-emerald-950/20 border border-emerald-400/30'
        }
      >
        <Phone size={variant === 'mobile' ? 16 : 15} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="absolute left-0 top-full mt-2 w-64 sm:w-72 bg-[#0F172A] border-2 border-[#FACC15] rounded-2xl shadow-2xl p-2.5 z-50 text-right"
            dir="rtl"
          >
            <div className="px-2 pb-2 mb-2 border-b border-slate-800 flex items-center justify-between">
              <span className="text-[11px] font-black text-[#FACC15]">أرقام التواصل المباشر</span>
              <span className="text-[10px] font-bold text-slate-400">اتصال أو واتساب</span>
            </div>

            <div className="space-y-2">
              {COMPANY_CONTACTS.map((contact) => (
                <div
                  key={contact.id}
                  className="bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 rounded-xl p-2 flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold text-slate-300 truncate">
                      {contact.label}
                    </span>
                    <span className="block font-mono text-xs font-black text-white mt-0.5" dir="ltr">
                      {contact.phoneDisplay}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={contact.telLink}
                      onClick={() => setIsOpen(false)}
                      title={`اتصال بـ ${contact.phoneDisplay}`}
                      aria-label={`اتصال بـ ${contact.phoneDisplay}`}
                      className="w-8 h-8 rounded-lg bg-slate-700 hover:bg-[#FACC15] text-[#FACC15] hover:text-[#0F172A] flex items-center justify-center transition-colors border border-slate-600 cursor-pointer active:scale-95"
                    >
                      <Phone size={14} />
                    </a>
                    <a
                      href={contact.waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setIsOpen(false)}
                      title={`واتساب ${contact.phoneDisplay}`}
                      aria-label={`واتساب ${contact.phoneDisplay}`}
                      className="w-8 h-8 rounded-lg bg-[#25D366] hover:bg-[#20ba5a] text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer active:scale-95"
                    >
                      <MessageCircle size={14} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
