import React from 'react';
import { motion } from 'motion/react';
import { FilePlus2, Save, Trash2, X, AlertTriangle } from 'lucide-react';

interface NewQuoteConfirmModalProps {
  isOpen: boolean;
  currentQuoteNumber?: string;
  currentCustomerName?: string;
  itemsCount: number;
  onSaveAndNew: () => void;
  onDiscardAndNew: () => void;
  onCancel: () => void;
}

export const NewQuoteConfirmModal: React.FC<NewQuoteConfirmModalProps> = ({
  isOpen,
  currentQuoteNumber,
  currentCustomerName,
  itemsCount,
  onSaveAndNew,
  onDiscardAndNew,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:hidden">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onCancel}
        className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm cursor-pointer"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ type: 'spring', duration: 0.35 }}
        className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl border-2 border-slate-200 overflow-hidden z-10 text-right"
        dir="rtl"
      >
        <div className="h-2 bg-gradient-to-r from-[#FACC15] via-amber-400 to-[#0F172A]" />

        <div className="bg-[#0F172A] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#FACC15] text-[#0F172A] rounded-xl">
              <FilePlus2 size={20} />
            </div>
            <div>
              <h3 className="font-black text-base font-display">فتح عرض سعر جديد</h3>
              <p className="text-[11px] text-slate-300 font-bold">
                يوجد بيانات حالية غير محفوظة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
            aria-label="إغلاق"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex items-start gap-3">
            <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-950 space-y-1 leading-relaxed">
              <p className="font-black">
                العرض الحالي يحتوي على {itemsCount} {itemsCount === 1 ? 'بند' : 'بنود'}
                {currentCustomerName?.trim() ? ` للعميل "${currentCustomerName.trim()}"` : ''}.
              </p>
              {currentQuoteNumber && (
                <p className="text-[11px] font-mono font-bold text-amber-800">
                  رقم العرض الحالي: {currentQuoteNumber}
                </p>
              )}
              <p className="font-bold text-amber-900/90">
                اختر حفظ العرض الحالي قبل فتح عرض سعر جديد فارغ، أو المتابعة بدون حفظ.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onSaveAndNew}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md transition active:scale-98 cursor-pointer"
            >
              <Save size={16} />
              <span>حفظ العرض الحالي وفتح عرض جديد</span>
            </button>

            <button
              type="button"
              onClick={onDiscardAndNew}
              className="w-full py-3 px-4 rounded-xl bg-[#FACC15] hover:bg-amber-400 text-[#0F172A] font-black text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-98 cursor-pointer"
            >
              <Trash2 size={16} />
              <span>فتح عرض جديد بدون حفظ الحالي</span>
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs transition cursor-pointer"
            >
              إلغاء والبقاء في العرض الحالي
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
