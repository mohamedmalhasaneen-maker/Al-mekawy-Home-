/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Layers,
  CheckCircle2,
  Sliders,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  BookOpen,
  Search,
  X,
} from 'lucide-react';
import { Profile, Addon } from '../types';

const formatCurrency = (value: number) => {
  return (
    new Intl.NumberFormat('en-US', {
      maximumFractionDigits: 0,
    }).format(value) + ' ج.م'
  );
};

/**
 * Normalizes Arabic & English text for resilient case-insensitive & diacritic-insensitive partial search.
 */
function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Remove Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[-_–—/()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const PROFILE_BILINGUAL_KEYWORDS: Record<string, string> = {
  newline: 'newline new line نيولاين نيو لاين مصري اقتصادي upvc',
  premier: 'premier برمير بريمير اوروبي تقفيل مصري upvc',
  craftline: 'craftline craft line كرافت لاين كرافتلاين تركي تقفيل مصري upvc',
  wintech: 'wintech win tech وينتك وين تيك تركي تقفيل تركي upvc',
  proline: 'proline pro line برو لاين برولاين تركي تقفيل تركي upvc',
  kompen: 'kompen كومبن كومبين تركي تقفيل تركي upvc',
};

const ADDON_BILINGUAL_KEYWORDS: Record<string, string> = {
  pleated: 'pleated screen mesh سلك بليسيه حشرات ناموسيه',
  blackout: 'blackout black out بلاك اوت سلك بليسيه حجب ضوء',
  doubleGlass: 'double glass دبل جلاس زجاج مزدوج عادي',
  colorGlass: 'color glass colored زجاج دبل الوان خاصه ملون',
  specialColor: 'special color خشبي ارو رمادي اسود الوان قطاعات',
  panda: 'panda باندا ضلفه علي ضلفه',
  pombe: 'pombe بومبي دوران مقوس',
  dawr: 'dawr دوران',
  doubleHandle: 'double handle اتنين مقبض مقبضين',
  skewWindow1: 'skew window tilt turn مفصلي قلاب شباك شبابيك ضلفه واحده',
  skewWindow2: 'skew window tilt turn مفصلي قلاب شباك شبابيك ضلفتين',
  skewBalcony1: 'skew balcony tilt turn مفصلي قلاب بلكونه بلكونات ضلفه واحده',
  skewBalcony2: 'skew balcony tilt turn مفصلي قلاب بلكونه بلكونات ضلفتين',
  singleColorGlass: 'single color glass زجاج سنجل الوان خاصه',
};

function extractProfileSpecs(profile: Profile): { title: string; spec: string } {
  const match = profile.name.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
  if (match) {
    return {
      title: match[1].trim(),
      spec: match[2].trim(),
    };
  }
  return {
    title: profile.name,
    spec: 'قطاع UPVC معتمد',
  };
}

function matchesTokens(haystackRaw: string, queryNormalized: string): boolean {
  if (!queryNormalized) return true;
  const haystack = normalizeSearchText(haystackRaw);
  const compactHaystack = haystack.replace(/\s+/g, '');
  const tokens = queryNormalized.split(' ').filter(Boolean);

  return tokens.every(
    (token) => haystack.includes(token) || compactHaystack.includes(token)
  );
}

interface PricingTableProps {
  profiles: Record<string, Profile>;
  addons: Record<string, Addon>;
}

export default function PricingTable({ profiles, addons }: PricingTableProps) {
  const [isOpen, setIsOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('almekawy_section_pricing_open');
      return saved ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });
  const [searchQuery, setSearchQuery] = useState('');

  const toggleOpen = () => {
    const next = !isOpen;
    setIsOpen(next);
    try {
      localStorage.setItem('almekawy_section_pricing_open', JSON.stringify(next));
    } catch {}
  };

  const normalizedQuery = useMemo(() => normalizeSearchText(searchQuery), [searchQuery]);

  const allProfiles = useMemo(() => Object.values(profiles), [profiles]);
  const allAddons = useMemo(() => Object.values(addons), [addons]);

  const filteredProfiles = useMemo(() => {
    if (!normalizedQuery) return allProfiles;
    return allProfiles.filter((p) => {
      const keywords = PROFILE_BILINGUAL_KEYWORDS[p.id] || '';
      const haystack = `${p.id} ${p.name} ${p.price} ${keywords} قطاع upvc`;
      return matchesTokens(haystack, normalizedQuery);
    });
  }, [allProfiles, normalizedQuery]);

  const filteredAddons = useMemo(() => {
    if (!normalizedQuery) return allAddons;
    return allAddons.filter((a) => {
      const keywords = ADDON_BILINGUAL_KEYWORDS[a.id] || '';
      const unitText = a.isFlat ? `مقطوع ${a.unit || ''}` : 'متر مربع';
      const haystack = `${a.id} ${a.name} ${a.price} ${unitText} ${keywords}`;
      return matchesTokens(haystack, normalizedQuery);
    });
  }, [allAddons, normalizedQuery]);

  const totalMatches = filteredProfiles.length + filteredAddons.length;
  const isSearching = normalizedQuery.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl sm:rounded-3xl border-2 border-slate-200 shadow-sm relative overflow-hidden print:hidden mb-6 sm:mb-12"
    >
      <div className="absolute top-0 right-0 w-32 h-32 bg-[#FACC15]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-[#0F172A]/5 rounded-full blur-3xl pointer-events-none" />

      {/* Accordion Trigger Header */}
      <div
        onClick={toggleOpen}
        className="p-4 sm:p-6 md:p-8 cursor-pointer flex items-center justify-between transition-colors hover:bg-slate-50/50 select-none"
      >
        <div className="relative text-right flex-1">
          <div className="flex items-center gap-2">
            <span className="bg-[#FACC15] text-[#0F172A] text-[9.5px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              لائحة الأسعار الرسمية
            </span>
            <span className="text-xs text-slate-400 font-extrabold hidden sm:inline">
              (اضغط للتوسيع أو الإغلاق)
            </span>
          </div>
          <h2 className="text-lg sm:text-2xl font-display font-black text-[#0F172A] mt-2 mb-1 flex items-center gap-2">
            <BookOpen size={20} className="text-[#0F172A] shrink-0" />
            <span>أسعار قطاعات الـ UPVC والإضافات المعتمدة</span>
          </h2>
          <p className="text-slate-500 text-xs sm:text-sm font-bold">
            أسعار شفافة لجميع أنواع القطاعات التركية والأوروبية مع تفاصيل الإضافات والزجاج الدبل.
          </p>
        </div>

        <button
          type="button"
          aria-expanded={isOpen}
          aria-label={isOpen ? 'تصغير قائمة الأسعار' : 'توسيع قائمة الأسعار'}
          className="mr-3 sm:mr-4 p-2 sm:p-2.5 bg-slate-100 hover:bg-[#FACC15] rounded-xl sm:rounded-2xl text-[#0F172A] transition-all duration-200 shrink-0 cursor-pointer"
        >
          {isOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </button>
      </div>

      <motion.div
        initial={false}
        animate={{
          height: isOpen ? 'auto' : 0,
          opacity: isOpen ? 1 : 0,
        }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        style={{ overflow: 'hidden' }}
        className={isOpen ? 'border-t border-slate-150' : ''}
      >
        {/* Search Input Bar */}
        <div className="px-4 sm:px-6 md:px-8 pt-4 pb-2 bg-white relative z-10">
          <div className="relative flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                placeholder="ابحث بالاسم أو الماركة أو النوع (مثال: وينتك، Wintech، نيولاين، بليسيه، دبل)..."
                aria-label="البحث في أسعار قطاعات UPVC والإضافات"
                className="w-full pr-10 pl-10 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-800 focus:ring-2 focus:ring-[#FACC15] focus:border-[#0F172A] focus:bg-white outline-none transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-1 rounded-full bg-slate-200/80 hover:bg-slate-300 text-slate-600 hover:text-slate-900 cursor-pointer transition-colors"
                  aria-label="مسح البحث"
                  title="مسح البحث"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-black shrink-0 cursor-pointer transition-colors"
              >
                عرض الكل
              </button>
            )}
          </div>

          {isSearching && (
            <div className="mt-2 flex items-center justify-between text-[11px] font-extrabold text-slate-500 px-1">
              <span>
                نتائج البحث عن «<span className="text-[#0F172A]">{searchQuery.trim()}</span>»: {totalMatches}{' '}
                {totalMatches === 1 ? 'نتيجة' : 'نتائج'}
              </span>
              {totalMatches > 0 && (
                <span className="text-emerald-700">
                  {filteredProfiles.length} قطاعات · {filteredAddons.length} إضافات
                </span>
              )}
            </div>
          )}
        </div>

        {/* Unified Empty State when nothing matches at all */}
        {isSearching && totalMatches === 0 ? (
          <div className="p-6 sm:p-8 pt-4 bg-white relative z-10">
            <div className="text-center py-8 px-4 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 space-y-3">
              <p className="text-sm font-black text-[#0F172A]">
                لم يتم العثور على قطاعات أو إضافات مطابقة لـ «{searchQuery.trim()}»
              </p>
              <p className="text-xs font-bold text-slate-500">
                تأكد من كتابة اسم القطاع أو النوع بالعربية أو الإنجليزية (مثل: Wintech، نيولاين، تركي، دبل جلاس).
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-black text-[#FACC15] text-xs font-black cursor-pointer transition active:scale-95"
              >
                <X size={14} />
                <span>مسح البحث والعودة للقائمة الكاملة</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 sm:p-6 md:p-8 pt-2 grid grid-cols-1 lg:grid-cols-2 gap-5 md:gap-8 relative z-10 bg-white">
            {/* Profiles Section */}
            <div className="bg-slate-50/50 rounded-xl sm:rounded-2xl border border-slate-100 p-3.5 sm:p-5 md:p-6">
              <div className="flex items-center justify-between border-b border-slate-200/60 pb-3.5 mb-4">
                <h3 className="text-lg font-black text-[#0F172A] flex items-center gap-2">
                  <Layers size={18} className="text-[#0F172A]" />
                  <span>أسعار قطاعات الـ UPVC</span>
                </h3>
                <span className="text-xs text-slate-400 font-bold">سعر المتر المربع</span>
              </div>

              <div className="space-y-3">
                {filteredProfiles.length === 0 ? (
                  <div className="text-center py-6 px-3 text-xs font-bold text-slate-400 bg-white rounded-xl border border-dashed border-slate-200 space-y-2">
                    <p>لا توجد قطاعات مطابقة للبحث</p>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-[#0F172A] underline font-black cursor-pointer"
                    >
                      مسح البحث
                    </button>
                  </div>
                ) : (
                  filteredProfiles.map((profile) => {
                    const { title, spec } = extractProfileSpecs(profile);
                    return (
                      <div
                        key={profile.id}
                        className="flex items-center justify-between gap-3 p-3.5 bg-white rounded-xl border border-slate-150 transition-all hover:shadow-md hover:border-[#FACC15]/40"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="w-2 h-2 rounded-full bg-[#0F172A] mt-2 shrink-0" />
                          <div className="min-w-0">
                            <h4 className="text-sm font-black text-[#0F172A] leading-snug">{title}</h4>
                            <span className="inline-block text-[11px] font-bold text-slate-500 mt-0.5">
                              {spec} · {profile.id.toUpperCase()}
                            </span>
                          </div>
                        </div>
                        <div className="text-left font-mono font-black text-[#0F172A] shrink-0">
                          <span className="block text-sm">{formatCurrency(profile.price)}</span>
                          <span className="block text-[10px] text-slate-400 font-sans font-bold">للمتر المربع</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-4 flex items-start gap-2 bg-[#0F172A]/5 p-3 rounded-xl border border-[#0F172A]/10">
                <ShieldCheck size={16} className="text-[#0F172A] shrink-0 mt-0.5" />
                <p className="text-xs leading-normal font-bold text-slate-500">
                  جميع قطاعات الـ UPVC لدينا تتميز بمقاومتها الشديدة للعوامل الجوية والحرارة وعزل تام للصوت والتربة.
                </p>
              </div>
            </div>

            {/* Addons / Options Section */}
            <div className="bg-slate-50/50 rounded-2xl border border-slate-100 p-5 md:p-6">
              <div className="flex items-center justify-between border-b border-slate-200/60 pb-3.5 mb-4">
                <h3 className="text-base sm:text-lg font-black text-[#0F172A] flex items-center gap-2">
                  <Sliders size={18} className="text-[#0F172A]" />
                  <span>الإضافات والأنظمة الخاصة</span>
                </h3>
                <span className="text-xs text-slate-400 font-bold">تكلفة إضافية</span>
              </div>

              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {filteredAddons.length === 0 ? (
                  <div className="text-center py-6 px-3 text-xs font-bold text-slate-400 bg-white rounded-xl border border-dashed border-slate-200 space-y-2">
                    <p>لا توجد إضافات مطابقة للبحث</p>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-[#0F172A] underline font-black cursor-pointer"
                    >
                      مسح البحث
                    </button>
                  </div>
                ) : (
                  filteredAddons.map((addon) => (
                    <div
                      key={addon.id}
                      className="flex items-center justify-between gap-3 p-3.5 bg-white rounded-xl border border-slate-150 transition-all hover:shadow-md hover:border-[#FACC15]/40"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <CheckCircle2 size={15} className="text-[#FACC15] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <h4 className="text-sm font-black text-[#0F172A] leading-snug">{addon.name}</h4>
                          <span className="inline-block text-[10.5px] font-bold text-slate-400 mt-0.5">
                            {addon.id === 'panda'
                              ? 'معامل مضاعفة على المتر المربع'
                              : addon.isFlat
                              ? `إضافة مقطوعة (${addon.unit || 'للقطعة'})`
                              : 'تكلفة إضافية لكل متر مربع'}
                          </span>
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <span className="text-sm font-black text-[#0F172A] font-mono leading-none">
                          {addon.id === 'panda' ? (
                            <span className="text-xs text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100 font-bold block">
                              سعر المتر × 1.5
                            </span>
                          ) : addon.isFlat ? (
                            <span className="text-xs text-amber-600 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-100 font-bold block">
                              +{formatCurrency(addon.price)} / {addon.unit || 'قطعة'}
                            </span>
                          ) : (
                            `${formatCurrency(addon.price)} / م²`
                          )}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-4 flex items-start gap-2 bg-yellow-50/70 p-3 rounded-xl border border-yellow-100">
                <span className="text-amber-600 font-black text-xs shrink-0 mt-0.5">⚠️</span>
                <p className="text-xs text-slate-500 leading-normal font-bold">
                  يتم دمج واحتساب قيمة الإضافات المختارة ضمن تكلفة البند تلقائياً في حاسبة الأسعار بالأسفل.
                </p>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
