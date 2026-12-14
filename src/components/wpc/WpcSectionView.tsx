import React, { useState } from 'react';
import {
  DoorClosed,
  Plus,
  ChevronsUp,
  ChevronsDown,
  FileText,
  Save,
  User,
  Phone,
  MapPin,
  Calendar,
  BookOpen,
  UserPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Tag,
  MessageSquare,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalculatedWpcDoor,
  CustomerInfo,
  NoteItem,
  SavedCustomer,
  WpcAddonId,
  WpcCalculationResult,
  WpcSettings,
} from '../../types';
import { WpcDoorCard } from './WpcDoorCard';

interface WpcSectionViewProps {
  customer: CustomerInfo;
  onCustomerChange: (field: keyof CustomerInfo, value: any) => void;
  calculations: WpcCalculationResult;
  wpcSettings: WpcSettings;
  onAddDoor: () => void;
  onUpdateDoor: (id: number, field: string, value: any) => void;
  onToggleDoorAddon: (doorId: number, addonId: WpcAddonId) => void;
  onRemoveDoor: (id: number) => void;
  onDuplicateDoor: (door: CalculatedWpcDoor) => void;
  collapsedDoorIds: Record<number, boolean>;
  onToggleDoorCollapse: (id: number) => void;
  onCollapseAllDoors: () => void;
  onExpandAllDoors: () => void;
  formatCurrency: (val: number) => string;
  onGoToQuotePreview: () => void;
  onSaveWpcQuoteAuto: () => void;
  onNewWpcQuote: () => void;
  savedCustomers: SavedCustomer[];
  onOpenCustomersModal: () => void;
  onSelectCustomer: (c: SavedCustomer) => void;
  onSaveCustomerFromForm: () => Promise<void>;
}

export const WpcSectionView: React.FC<WpcSectionViewProps> = ({
  customer,
  onCustomerChange,
  calculations,
  wpcSettings,
  onAddDoor,
  onUpdateDoor,
  onToggleDoorAddon,
  onRemoveDoor,
  onDuplicateDoor,
  collapsedDoorIds,
  onToggleDoorCollapse,
  onCollapseAllDoors,
  onExpandAllDoors,
  formatCurrency,
  onGoToQuotePreview,
  onSaveWpcQuoteAuto,
  onNewWpcQuote,
  savedCustomers,
  onOpenCustomersModal,
  onSelectCustomer,
  onSaveCustomerFromForm,
}) => {
  const [isCustomerCollapsed, setIsCustomerCollapsed] = useState(false);
  const [isSummaryCollapsed, setIsSummaryCollapsed] = useState(false);
  const [customerSavedBadge, setCustomerSavedBadge] = useState(false);
  const [quoteSavedBadge, setQuoteSavedBadge] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  const matchingCustomers = React.useMemo(() => {
    if (!searchTerm.trim()) return [];
    const q = searchTerm.toLowerCase();
    return savedCustomers
      .filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q))
      .slice(0, 5);
  }, [savedCustomers, searchTerm]);

  const discountType = customer.discountType || 'cash';
  const discountValue = customer.discountValue || 0;
  const discountAmount =
    discountType === 'percentage'
      ? (calculations.totalPrice * discountValue) / 100
      : discountValue;
  const notesAmount = customer.notesAmount || 0;
  const additionalNotes: NoteItem[] = customer.additionalNotes || [];
  const additionalNotesSum = additionalNotes.reduce((sum, n) => sum + (n.amount || 0), 0);
  const totalNotesAmount = notesAmount + additionalNotesSum;
  const finalPrice = Math.max(0, calculations.totalPrice - discountAmount + totalNotesAmount);

  const allDoorsCollapsed =
    calculations.doorsCalculated.length > 0 &&
    calculations.doorsCalculated.every((d) => Boolean(collapsedDoorIds[d.id]));
  const someDoorsCollapsed = calculations.doorsCalculated.some((d) =>
    Boolean(collapsedDoorIds[d.id])
  );

  const handleAddNote = () => {
    const nextNotes = [
      ...additionalNotes,
      { id: Date.now().toString(), text: '', amount: 0 },
    ];
    onCustomerChange('additionalNotes', nextNotes);
  };

  const handleUpdateAdditionalNote = (id: string, field: 'text' | 'amount', value: any) => {
    const nextNotes = additionalNotes.map((n) => (n.id === id ? { ...n, [field]: value } : n));
    onCustomerChange('additionalNotes', nextNotes);
  };

  const handleRemoveAdditionalNote = (id: string) => {
    const nextNotes = additionalNotes.filter((n) => n.id !== id);
    onCustomerChange('additionalNotes', nextNotes);
  };

  const handleSaveCustomerClick = async () => {
    if (!customer.name?.trim() || !customer.phone?.trim()) return;
    await onSaveCustomerFromForm();
    setCustomerSavedBadge(true);
    setTimeout(() => setCustomerSavedBadge(false), 2000);
  };

  const handleQuickSaveQuote = () => {
    onSaveWpcQuoteAuto();
    setQuoteSavedBadge(true);
    setTimeout(() => setQuoteSavedBadge(false), 2000);
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Intro Banner */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 border-r-8 border-r-[#FACC15] p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-display font-black text-[#0F172A] flex items-center gap-2.5">
              <DoorClosed className="text-[#0F172A]" size={26} />
              <span>نظام تسعير أبواب WPC المستقل</span>
            </h2>
            <p className="text-slate-500 text-xs sm:text-sm font-bold mt-1.5 leading-relaxed">
              حساب فوري ثابت بالباب حسب المقاس والباقة والإضافات الاختيارية، مع عرض سعر PDF مستقل تماماً عن حسابات الـ UPVC.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleQuickSaveQuote}
              className={`px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer ${
                quoteSavedBadge
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#0F172A] hover:bg-black text-[#FACC15]'
              }`}
            >
              {quoteSavedBadge ? <Check size={15} /> : <Save size={15} />}
              <span>{quoteSavedBadge ? 'تم حفظ عرض WPC!' : 'حفظ عرض WPC'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Independent WPC Customer Form */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 overflow-hidden shadow-sm">
        <div className="bg-[#F8F9FA] px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <User size={18} className="text-[#0F172A]" />
            <h3 className="font-black text-sm sm:text-base text-[#0F172A]">بيانات عميل عرض WPC</h3>
            {customer.quoteNumber && (
              <span
                className="text-[11px] font-mono font-black bg-[#0F172A] text-[#FACC15] px-2.5 py-0.5 rounded-lg"
                dir="ltr"
              >
                {customer.quoteNumber}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onNewWpcQuote}
              className="px-3 py-1.5 rounded-xl bg-[#FACC15] hover:bg-yellow-400 text-[#0F172A] text-xs font-black flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer"
            >
              <Plus size={14} className="stroke-[3]" />
              <span>فتح عرض WPC جديد</span>
            </button>
            <button
              type="button"
              onClick={() => setIsCustomerCollapsed(!isCustomerCollapsed)}
              className="p-2 rounded-xl bg-white border border-slate-200 text-[#0F172A] hover:bg-slate-100 transition cursor-pointer"
              title={isCustomerCollapsed ? 'توسيع البيانات' : 'تصغير البيانات'}
            >
              {isCustomerCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {!isCustomerCollapsed && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              style={{ overflow: 'hidden' }}
            >
              <div className="p-5 space-y-4">
                {/* Quick customer search */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setShowDropdown(true);
                      }}
                      onFocus={() => setShowDropdown(true)}
                      placeholder="بحث سريع في دليل العملاء (الاسم أو الهاتف)..."
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:border-[#0F172A] focus:bg-white outline-none"
                    />
                    {showDropdown && matchingCustomers.length > 0 && (
                      <div className="absolute z-30 top-full inset-x-0 mt-1 bg-white border-2 border-slate-200 rounded-xl shadow-xl overflow-hidden">
                        {matchingCustomers.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              onSelectCustomer(c);
                              setSearchTerm('');
                              setShowDropdown(false);
                            }}
                            className="w-full px-3 py-2 text-right hover:bg-slate-50 border-b last:border-b-0 border-slate-100 flex items-center justify-between text-xs cursor-pointer"
                          >
                            <span className="font-black text-[#0F172A]">{c.name}</span>
                            <span className="font-mono text-slate-500" dir="ltr">{c.phone}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onOpenCustomersModal}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
                  >
                    <BookOpen size={14} />
                    <span>دليل العملاء</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCustomerClick}
                    disabled={!customer.name?.trim() || !customer.phone?.trim()}
                    className="px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-black disabled:opacity-40 text-[#FACC15] text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
                  >
                    {customerSavedBadge ? <Check size={14} /> : <UserPlus size={14} />}
                    <span>{customerSavedBadge ? 'تم حفظ العميل' : 'حفظ بالدليل'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block text-xs font-extrabold text-slate-500 mb-1 flex items-center gap-1">
                      <User size={13} />
                      <span>اسم العميل</span>
                    </label>
                    <input
                      type="text"
                      value={customer.name}
                      onChange={(e) => onCustomerChange('name', e.target.value)}
                      placeholder="اسم العميل أو المشروع"
                      className="w-full p-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-bold text-[#0F172A] focus:border-[#0F172A] focus:bg-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-slate-500 mb-1 flex items-center gap-1">
                      <Phone size={13} />
                      <span>رقم الهاتف</span>
                    </label>
                    <input
                      type="tel"
                      value={customer.phone}
                      onChange={(e) => onCustomerChange('phone', e.target.value)}
                      placeholder="01xxxxxxxxx"
                      dir="ltr"
                      className="w-full p-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-mono font-bold text-[#0F172A] text-right focus:border-[#0F172A] focus:bg-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-slate-500 mb-1 flex items-center gap-1">
                      <MapPin size={13} />
                      <span>موقع التركيب / العنوان</span>
                    </label>
                    <input
                      type="text"
                      value={customer.address}
                      onChange={(e) => onCustomerChange('address', e.target.value)}
                      placeholder="المدينة / المنطقة"
                      className="w-full p-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-bold text-[#0F172A] focus:border-[#0F172A] focus:bg-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-slate-500 mb-1 flex items-center gap-1">
                      <Calendar size={13} />
                      <span>تاريخ العرض</span>
                    </label>
                    <input
                      type="date"
                      value={customer.date}
                      onChange={(e) => onCustomerChange('date', e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-mono font-bold text-[#0F172A] focus:border-[#0F172A] focus:bg-white outline-none"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* WPC Doors Header Controls */}
      {calculations.doorsCalculated.length > 0 && (
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <span className="bg-[#0F172A] text-[#FACC15] text-xs font-black px-3 py-1.5 rounded-xl shadow-xs">
              {calculations.doorsCalculated.length}{' '}
              {calculations.doorsCalculated.length === 1 ? 'بند باب' : 'بنود أبواب'} ({calculations.totalDoorsCount} باب)
            </span>
            <h3 className="text-sm font-black text-[#0F172A]">قائمة أبواب WPC</h3>
          </div>
          <div className="flex items-center gap-1.5">
            {!allDoorsCollapsed && (
              <button
                type="button"
                onClick={onCollapseAllDoors}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-[#0F172A] border border-slate-200 text-xs font-black flex items-center gap-1 shadow-2xs transition cursor-pointer active:scale-95"
              >
                <ChevronsUp size={14} />
                <span>تصغير الكل</span>
              </button>
            )}
            {someDoorsCollapsed && (
              <button
                type="button"
                onClick={onExpandAllDoors}
                className="px-3 py-1.5 rounded-xl bg-[#0F172A] hover:bg-black text-[#FACC15] text-xs font-black flex items-center gap-1 shadow-2xs transition cursor-pointer active:scale-95"
              >
                <ChevronsDown size={14} />
                <span>توسيع الكل</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* WPC Doors List */}
      <div className="space-y-5">
        {calculations.doorsCalculated.length === 0 ? (
          <div className="bg-white rounded-3xl border-2 border-dashed border-slate-300 p-8 sm:p-10 text-center space-y-3 shadow-xs">
            <DoorClosed size={38} className="mx-auto text-slate-300" />
            <p className="text-base sm:text-lg font-black text-[#0F172A]">
              عرض أسعار أبواب WPC فارغ حالياً
            </p>
            <p className="text-xs sm:text-sm font-bold text-slate-500 max-w-md mx-auto">
              اضغط على الزر أدناه لإضافة أول باب WPC وتحديد مقاسه وباقته والإضافات الاختيارية.
            </p>
            <button
              type="button"
              onClick={onAddDoor}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#0F172A] hover:bg-black text-[#FACC15] text-sm font-black shadow transition active:scale-95 cursor-pointer"
            >
              <Plus size={18} />
              <span>إضافة أول باب WPC</span>
            </button>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {calculations.doorsCalculated.map((door, index) => (
              <WpcDoorCard
                key={door.id}
                door={door}
                index={index}
                wpcSettings={wpcSettings}
                onUpdateDoor={onUpdateDoor}
                onToggleAddon={onToggleDoorAddon}
                onRemoveDoor={onRemoveDoor}
                onDuplicateDoor={onDuplicateDoor}
                formatCurrency={formatCurrency}
                isCollapsed={Boolean(collapsedDoorIds[door.id])}
                onToggleCollapse={onToggleDoorCollapse}
              />
            ))}
          </AnimatePresence>
        )}
      </div>

      {/* Add Door CTA */}
      {calculations.doorsCalculated.length > 0 && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onAddDoor}
            className="flex items-center justify-center gap-2.5 bg-[#0F172A] hover:bg-black text-[#FACC15] border-2 border-[#FACC15] px-8 py-4 rounded-2xl font-black text-base sm:text-lg shadow-lg transition-all w-full sm:w-auto cursor-pointer active:scale-95"
          >
            <Plus size={22} />
            <span>إضافة باب WPC جديد</span>
          </button>
        </div>
      )}

      {/* Independent WPC Financial Summary Box */}
      <div className="bg-[#0F172A] text-white rounded-3xl border-2 border-[#FACC15] overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-[#FACC15]" />
            <h3 className="font-black text-base sm:text-lg">ملخص حساب أبواب WPC المستقل</h3>
          </div>
          <button
            type="button"
            onClick={() => setIsSummaryCollapsed(!isSummaryCollapsed)}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-[#FACC15] transition cursor-pointer"
          >
            {isSummaryCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {!isSummaryCollapsed && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              style={{ overflow: 'hidden' }}
            >
              <div className="p-5 space-y-5">
                {/* Discount & Notes Controls */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                    <label className="text-xs font-black text-[#FACC15] flex items-center gap-1.5">
                      <Tag size={14} />
                      <span>خصم خاص بعرض WPC</span>
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={discountType}
                        onChange={(e) => onCustomerChange('discountType', e.target.value)}
                        className="bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-[#FACC15]"
                      >
                        <option value="cash">مبلغ (ج.م)</option>
                        <option value="percentage">نسبة (%)</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        value={discountValue || ''}
                        onChange={(e) =>
                          onCustomerChange('discountValue', e.target.value ? Number(e.target.value) : 0)
                        }
                        placeholder="0"
                        className="flex-1 bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2 text-sm font-mono font-black text-center outline-none focus:border-[#FACC15]"
                      />
                    </div>
                  </div>

                  <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-[#FACC15] flex items-center gap-1.5">
                        <MessageSquare size={14} />
                        <span>ملاحظات أو تسوية مالية لعرض WPC</span>
                      </label>
                      <button
                        type="button"
                        onClick={handleAddNote}
                        className="text-[11px] font-black text-[#0F172A] bg-[#FACC15] hover:bg-yellow-400 px-2 py-0.5 rounded-lg cursor-pointer"
                      >
                        + بند ملاحظة
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customer.notes || ''}
                        onChange={(e) => onCustomerChange('notes', e.target.value)}
                        placeholder="ملاحظة تظهر في عرض WPC..."
                        className="flex-1 bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-[#FACC15]"
                      />
                      <input
                        type="number"
                        value={customer.notesAmount || ''}
                        onChange={(e) =>
                          onCustomerChange('notesAmount', e.target.value ? Number(e.target.value) : 0)
                        }
                        placeholder="± ج.م"
                        className="w-24 bg-slate-800 border border-slate-700 text-white rounded-xl px-2 py-2 text-xs font-mono font-black text-center outline-none focus:border-[#FACC15]"
                      />
                    </div>

                    {additionalNotes.map((n) => (
                      <div key={n.id} className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={n.text}
                          onChange={(e) => handleUpdateAdditionalNote(n.id, 'text', e.target.value)}
                          placeholder="ملاحظة إضافية..."
                          className="flex-1 bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-1.5 text-xs font-bold outline-none focus:border-[#FACC15]"
                        />
                        <input
                          type="number"
                          value={n.amount || ''}
                          onChange={(e) =>
                            handleUpdateAdditionalNote(
                              n.id,
                              'amount',
                              e.target.value ? Number(e.target.value) : 0
                            )
                          }
                          placeholder="± ج.م"
                          className="w-20 bg-slate-800 border border-slate-700 text-white rounded-xl px-2 py-1.5 text-xs font-mono font-black text-center outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveAdditionalNote(n.id)}
                          className="px-2 rounded-xl bg-red-500/20 text-red-300 hover:bg-red-500 hover:text-white text-xs font-black cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Totals Row */}
                <div className="bg-slate-900 rounded-2xl p-4 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 text-xs sm:text-sm">
                    <div className="text-slate-300 font-bold">
                      إجمالي عدد أبواب WPC:{' '}
                      <span className="text-[#FACC15] font-black font-mono">
                        {calculations.totalDoorsCount} باب
                      </span>
                    </div>
                    <div className="text-slate-400 font-bold">
                      الإجمالي قبل الخصم:{' '}
                      <span className="text-white font-mono">{formatCurrency(calculations.totalPrice)}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="text-emerald-400 font-bold">
                        الخصم: - {formatCurrency(discountAmount)}
                      </div>
                    )}
                    {totalNotesAmount !== 0 && (
                      <div className="text-sky-300 font-bold">
                        تسويات وملاحظات: {totalNotesAmount > 0 ? '+' : ''}
                        {formatCurrency(totalNotesAmount)}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:items-end gap-2">
                    <div className="text-xs font-extrabold text-slate-400">
                      صافي القيمة النهائية لأبواب WPC
                    </div>
                    <div className="text-2xl sm:text-3xl font-black text-[#FACC15] font-mono">
                      {formatCurrency(finalPrice)}
                    </div>
                  </div>
                </div>

                {/* Primary Next Step CTA */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={onGoToQuotePreview}
                    className="px-6 py-3.5 rounded-2xl bg-[#FACC15] hover:bg-yellow-400 text-[#0F172A] font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg transition cursor-pointer active:scale-95"
                  >
                    <FileText size={18} />
                    <span>معاينة عرض سعر أبواب WPC وتنزيل PDF</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
