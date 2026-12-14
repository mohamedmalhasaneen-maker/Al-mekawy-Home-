import React from 'react';
import {
  Trash2,
  Copy,
  ChevronDown,
  ChevronUp,
  DoorClosed,
  Check,
  AlertCircle,
  Lock,
  Plus,
  Minus,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  CalculatedWpcDoor,
  WpcAddonId,
  WpcPackageType,
  WpcSettings,
  WpcSizeType,
  WpcStandardSizeId,
} from '../../types';

interface WpcDoorCardProps {
  door: CalculatedWpcDoor;
  index: number;
  wpcSettings: WpcSettings;
  onUpdateDoor: (id: number, field: string, value: any) => void;
  onToggleAddon: (doorId: number, addonId: WpcAddonId) => void;
  onRemoveDoor: (id: number) => void;
  onDuplicateDoor?: (door: CalculatedWpcDoor) => void;
  formatCurrency: (value: number) => string;
  isCollapsed?: boolean;
  onToggleCollapse?: (id: number) => void;
}

const STANDARD_SIZE_KEYS: WpcStandardSizeId[] = ['70x215', '80x215', '90x215'];
const ADDON_ORDER: WpcAddonId[] = [
  'accessories',
  'engraving',
  'printing',
  'customSize',
  'singleCladding',
  'doubleCladding',
];

export const WpcDoorCard: React.FC<WpcDoorCardProps> = ({
  door,
  index,
  wpcSettings,
  onUpdateDoor,
  onToggleAddon,
  onRemoveDoor,
  onDuplicateDoor,
  formatCurrency,
  isCollapsed = false,
  onToggleCollapse,
}) => {
  const doorNumber = String(index + 1).padStart(2, '0');
  const isCustomSize = door.sizeType === 'custom';
  const hasInvalidCustomSize =
    isCustomSize && (!(door.customWidth && door.customWidth > 0) || !(door.customHeight && door.customHeight > 0));

  const pkg = wpcSettings.packages[door.packageType];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2 }}
      className="bg-white rounded-3xl border-2 border-slate-200 overflow-hidden shadow-sm hover:border-[#FACC15] border-r-8 border-r-[#FACC15] transition-colors duration-300"
      dir="rtl"
    >
      {/* Card Header */}
      <div className="bg-[#0F172A] text-white px-4 sm:px-6 py-3.5 flex items-center justify-between gap-2 border-b-2 border-[#FACC15]">
        <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 bg-[#FACC15] text-[#0F172A] rounded-xl flex items-center justify-center font-black text-sm sm:text-base shrink-0">
            {doorNumber}
          </div>
          <input
            type="text"
            value={door.title}
            onChange={(e) => onUpdateDoor(door.id, 'title', e.target.value)}
            className="bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-white font-black text-sm sm:text-base px-3 py-1.5 rounded-xl outline-none focus:border-[#FACC15] flex-1 min-w-0 max-w-md"
            placeholder="اسم الباب (مثال: باب غرفة النوم)"
          />
          {isCollapsed && (
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-bold bg-slate-800 text-slate-200 px-2.5 py-1 rounded-lg font-mono" dir="ltr">
                {door.sizeLabel}
              </span>
              <span className="text-[11px] font-black bg-slate-800 text-amber-300 px-2.5 py-1 rounded-lg">
                الكمية: {door.quantity}
              </span>
              <span className="text-xs font-black bg-[#FACC15] text-[#0F172A] px-2.5 py-1 rounded-lg font-mono">
                {formatCurrency(door.lineTotal)}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleCollapse && (
            <button
              type="button"
              onClick={() => onToggleCollapse(door.id)}
              aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? 'توسيع الباب' : 'تصغير الباب'}
              className="h-9 px-2.5 sm:px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-[#FACC15] border border-slate-700 transition-colors flex items-center gap-1 text-xs font-black cursor-pointer active:scale-95"
              title={isCollapsed ? 'توسيع الباب' : 'تصغير الباب'}
            >
              <span className="hidden sm:inline">{isCollapsed ? 'توسيع' : 'تصغير'}</span>
              {isCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
            </button>
          )}
          {onDuplicateDoor && (
            <button
              type="button"
              onClick={() => onDuplicateDoor(door)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
              title="نسخ هذا الباب"
            >
              <Copy size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={() => onRemoveDoor(door.id)}
            className="p-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white border border-red-500/30 transition cursor-pointer"
            title="حذف الباب"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Compact Summary Bar when collapsed (Mobile & Tablet) */}
      {isCollapsed && (
        <div
          onClick={() => onToggleCollapse?.(door.id)}
          className="md:hidden px-4 py-2.5 bg-slate-50 flex items-center justify-between text-xs cursor-pointer hover:bg-slate-100 transition"
        >
          <span className="font-bold text-slate-700">
            {door.sizeLabel} · {door.quantity} باب
          </span>
          <span className="font-black font-mono text-[#0F172A]">
            {formatCurrency(door.lineTotal)}
          </span>
        </div>
      )}

      {/* Expandable Body */}
      <motion.div
        initial={false}
        animate={{
          height: isCollapsed ? 0 : 'auto',
          opacity: isCollapsed ? 0 : 1,
        }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        style={{ overflow: 'hidden' }}
      >
        <div className="p-4 sm:p-6 space-y-6">
          {/* A) Size Selection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-black text-[#0F172A] text-sm flex items-center gap-2">
                <DoorClosed size={17} className="text-[#0F172A]" />
                <span>أ) اختيار المقاس (سم)</span>
              </h3>
              <span className="text-[11px] font-bold text-slate-500 font-mono" dir="ltr">
                {door.sizeLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {STANDARD_SIZE_KEYS.map((sizeId) => {
                const sizeOpt = wpcSettings.standardSizes[sizeId];
                const isSelected = door.sizeType === sizeId;
                return (
                  <button
                    key={sizeId}
                    type="button"
                    onClick={() => onUpdateDoor(door.id, 'sizeType', sizeId as WpcSizeType)}
                    className={`p-3 rounded-2xl border-2 text-center transition-all cursor-pointer active:scale-95 ${
                      isSelected
                        ? 'bg-[#0F172A] border-[#0F172A] text-[#FACC15] shadow-md'
                        : 'bg-slate-50 border-slate-200 text-[#0F172A] hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div className="font-mono font-black text-sm" dir="ltr">
                      {sizeOpt.width} × {sizeOpt.height}
                    </div>
                    <div className={`text-[10px] font-bold mt-0.5 ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                      مقاس قياسي
                      {sizeOpt.extraPrice > 0 ? ` (+${formatCurrency(sizeOpt.extraPrice)})` : ''}
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onUpdateDoor(door.id, 'sizeType', 'custom')}
                className={`p-3 rounded-2xl border-2 text-center transition-all cursor-pointer active:scale-95 ${
                  isCustomSize
                    ? 'bg-[#FACC15] border-[#0F172A] text-[#0F172A] shadow-md'
                    : 'bg-slate-50 border-slate-200 text-[#0F172A] hover:border-slate-300 hover:bg-white'
                }`}
              >
                <div className="font-black text-sm">مقاس آخر</div>
                <div className={`text-[10px] font-bold mt-0.5 ${isCustomSize ? 'text-[#0F172A]' : 'text-amber-700'}`}>
                  +{formatCurrency(wpcSettings.addons.customSize.price)} مقاس خاص
                </div>
              </button>
            </div>

            {isCustomSize && (
              <div className="bg-amber-50/70 border-2 border-amber-300 rounded-2xl p-3.5 sm:p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#0F172A]">
                    أدخل المقاس المطلوب بالسنتيمتر <span className="text-red-600">*</span>
                  </span>
                  <span className="text-[11px] font-black bg-[#0F172A] text-[#FACC15] px-2.5 py-0.5 rounded-lg">
                    تم تفعيل إضافة «مقاس خاص» تلقائياً (+{formatCurrency(wpcSettings.addons.customSize.price)})
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
                      العرض (سم) <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="مثال: 85"
                      value={door.customWidth || ''}
                      onChange={(e) =>
                        onUpdateDoor(door.id, 'customWidth', e.target.value ? Number(e.target.value) : 0)
                      }
                      className="w-full p-2.5 bg-white border-2 border-slate-300 focus:border-[#0F172A] focus:ring-2 focus:ring-[#FACC15] rounded-xl text-center font-mono font-black text-sm text-[#0F172A] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
                      الارتفاع (سم) <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="مثال: 220"
                      value={door.customHeight || ''}
                      onChange={(e) =>
                        onUpdateDoor(door.id, 'customHeight', e.target.value ? Number(e.target.value) : 0)
                      }
                      className="w-full p-2.5 bg-white border-2 border-slate-300 focus:border-[#0F172A] focus:ring-2 focus:ring-[#FACC15] rounded-xl text-center font-mono font-black text-sm text-[#0F172A] outline-none"
                    />
                  </div>
                </div>
                {hasInvalidCustomSize && (
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-red-700">
                    <AlertCircle size={14} />
                    <span>يرجى إدخال العرض والارتفاع بشكل صحيح للمقاس الخاص.</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* B) Base Package Selection (Mandatory, Mutually Exclusive) */}
          <div className="space-y-3">
            <h3 className="font-black text-[#0F172A] border-b border-slate-100 pb-2 text-sm">
              ب) نظام الباقة الأساسية (إلزامي)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['full', 'basic'] as WpcPackageType[]).map((pkgId) => {
                const option = wpcSettings.packages[pkgId];
                const isSelected = door.packageType === pkgId;
                return (
                  <button
                    key={pkgId}
                    type="button"
                    onClick={() => onUpdateDoor(door.id, 'packageType', pkgId)}
                    className={`p-3.5 rounded-2xl border-2 text-right transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#0F172A] border-[#0F172A] text-white shadow-md'
                        : 'bg-slate-50 border-slate-200 text-[#0F172A] hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-5 h-5 mt-0.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-[#FACC15] bg-[#FACC15]' : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && <div className="w-2 h-2 rounded-full bg-[#0F172A]" />}
                      </div>
                      <div className="min-w-0">
                        <div className={`font-black text-xs sm:text-sm ${isSelected ? 'text-[#FACC15]' : 'text-[#0F172A]'}`}>
                          {option.name}
                        </div>
                        <div className={`text-[11px] font-bold mt-0.5 ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                          {option.description}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`font-mono font-black text-sm px-2.5 py-1 rounded-xl shrink-0 ${
                        isSelected ? 'bg-[#FACC15] text-[#0F172A]' : 'bg-white border border-slate-200 text-[#0F172A]'
                      }`}
                    >
                      {formatCurrency(option.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* C) Optional Addons */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-black text-[#0F172A] text-sm">ج) الإضافات الاختيارية</h3>
              <span className="text-xs font-extrabold text-slate-400">
                ({door.addons.length}) مختار
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {ADDON_ORDER.map((addonId) => {
                const addon = wpcSettings.addons[addonId];
                if (!addon) return null;

                const isCustomSizeLocked = addonId === 'customSize' && isCustomSize;
                const isFullPkgAccessoriesLocked =
                  addonId === 'accessories' && door.packageType === 'full';
                const isLocked = isCustomSizeLocked || isFullPkgAccessoriesLocked;
                const isChecked = isFullPkgAccessoriesLocked
                  ? true
                  : door.addons.includes(addonId);
                const isExcludedByOtherCladding =
                  (addonId === 'singleCladding' && door.addons.includes('doubleCladding')) ||
                  (addonId === 'doubleCladding' && door.addons.includes('singleCladding'));

                return (
                  <button
                    key={addonId}
                    type="button"
                    disabled={isLocked}
                    onClick={() => {
                      if (!isLocked) {
                        onToggleAddon(door.id, addonId);
                      }
                    }}
                    className={`p-3 rounded-2xl border-2 text-right transition-all flex items-start justify-between gap-2 ${
                      isLocked
                        ? 'bg-amber-50 border-[#FACC15] text-[#0F172A] cursor-not-allowed'
                        : isChecked
                        ? 'bg-[#FDFBF7] border-[#FACC15] text-[#0F172A] shadow-xs cursor-pointer'
                        : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-white cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-5 h-5 mt-0.5 rounded-md border-2 flex items-center justify-center shrink-0 transition ${
                          isChecked
                            ? 'bg-[#0F172A] border-[#0F172A] text-[#FACC15]'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {isLocked ? (
                          <Lock size={11} />
                        ) : isChecked ? (
                          <Check size={12} strokeWidth={3} />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <div className="font-black text-xs sm:text-sm leading-snug">
                          {addon.name}
                        </div>
                        {isCustomSizeLocked && (
                          <div className="text-[10px] font-bold text-amber-700 mt-0.5">
                            مفعلة تلقائياً مع «مقاس آخر»
                          </div>
                        )}
                        {isFullPkgAccessoriesLocked && (
                          <div className="text-[10px] font-bold text-emerald-700 mt-0.5">
                            مفعلة تلقائياً وإلزامياً مع النظام الشامل
                          </div>
                        )}
                        {isExcludedByOtherCladding && (
                          <div className="text-[10px] font-bold text-amber-700 mt-0.5">
                            الضغط سيبدّل خيار التجليدة المحدد
                          </div>
                        )}
                      </div>
                    </div>

                    {isFullPkgAccessoriesLocked ? (
                      <span className="text-[10px] font-black bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg text-emerald-800 shrink-0 whitespace-nowrap">
                        مضمنة ضمن السعر
                      </span>
                    ) : (
                      <span className="text-[11px] font-mono font-black bg-white border border-slate-200 px-2 py-0.5 rounded-lg text-[#0F172A] shrink-0">
                        +{formatCurrency(addon.price)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* D) Quantity & Door Subtotal Footer */}
          <div className="bg-slate-50 border-2 border-slate-200/80 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex items-center justify-between sm:justify-start gap-3">
              <span className="text-xs sm:text-sm font-black text-[#0F172A]">عدد الأبواب المطلوبة:</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateDoor(door.id, 'quantity', Math.max(1, (door.quantity || 1) - 1))}
                  className="w-9 h-9 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-[#0F172A] flex items-center justify-center font-black active:scale-95 cursor-pointer"
                >
                  <Minus size={15} />
                </button>
                <input
                  type="number"
                  min="1"
                  value={door.quantity || 1}
                  onChange={(e) =>
                    onUpdateDoor(door.id, 'quantity', e.target.value ? Math.max(1, Number(e.target.value)) : 1)
                  }
                  className="w-14 h-9 bg-white border border-slate-300 rounded-xl text-center font-mono font-black text-sm text-[#0F172A] outline-none focus:border-[#0F172A]"
                />
                <button
                  type="button"
                  onClick={() => onUpdateDoor(door.id, 'quantity', (door.quantity || 1) + 1)}
                  className="w-9 h-9 rounded-xl bg-[#0F172A] text-[#FACC15] hover:bg-black flex items-center justify-center font-black active:scale-95 cursor-pointer"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-1 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 flex flex-wrap items-center gap-x-2">
                <span>الباقة ({pkg.description}): {formatCurrency(door.basePrice)}</span>
                {door.sizeExtraPrice > 0 && <span>+ فرق مقاس: {formatCurrency(door.sizeExtraPrice)}</span>}
                {door.addonsTotal > 0 && (
                  <span className="text-emerald-700 font-extrabold">
                    + إضافات: {formatCurrency(door.addonsTotal)}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-2">
                {door.quantity > 1 && (
                  <span className="text-xs font-bold text-slate-400 font-mono">
                    ({formatCurrency(door.unitTotal)} × {door.quantity})
                  </span>
                )}
                <span className="text-sm font-black text-slate-700">إجمالي الباب:</span>
                <span className="text-xl sm:text-2xl font-black text-[#0F172A] font-mono">
                  {formatCurrency(door.lineTotal)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
