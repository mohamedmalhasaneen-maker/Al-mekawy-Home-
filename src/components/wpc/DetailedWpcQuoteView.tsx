import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  FileText,
  Download,
  ChevronRight,
  ChevronLeft,
  Printer,
  DoorClosed,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import jspdf from 'jspdf';
import * as htmlToImage from 'html-to-image';
import html2canvas from 'html2canvas';
import logoUrl from '../../assets/images/almekawy_logo_1780823019540.png';
import { CustomerInfo, WpcAddonId, WpcCalculationResult, WpcSettings } from '../../types';

interface DetailedWpcQuoteViewProps {
  customer: CustomerInfo;
  calculations: WpcCalculationResult;
  wpcSettings: WpcSettings;
  formatCurrency: (val: number) => string;
  onBack?: () => void;
}

const BASE_PAGE_WIDTH = 794;
const A4_MIN_HEIGHT = 1123;
const DOORS_PER_PAGE = 10;
const TRANSPARENT_PIXEL_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const FALLBACK_LOGO_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">' +
      '<rect width="128" height="128" rx="22" fill="#0F172A"/>' +
      '<rect x="6" y="6" width="116" height="116" rx="18" fill="none" stroke="#FACC15" stroke-width="4"/>' +
      '<text x="64" y="58" text-anchor="middle" fill="#FACC15" font-family="sans-serif" font-size="24" font-weight="900">MH</text>' +
      '<text x="64" y="88" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="14" font-weight="700">WPC DOORS</text>' +
      '</svg>'
  );

function normalizeModernColorsForHtml2Canvas(clonedDoc: Document, clonedEl: HTMLElement) {
  const view = clonedDoc.defaultView;
  if (!view) return;
  const elements = [clonedEl, ...Array.from(clonedEl.querySelectorAll<HTMLElement>('*'))];
  for (const el of elements) {
    const cs = view.getComputedStyle(el);
    if (cs.color?.includes('oklch') || cs.color?.includes('oklab')) {
      el.style.color = '#0F172A';
    }
    if (cs.backgroundColor?.includes('oklch') || cs.backgroundColor?.includes('oklab')) {
      el.style.backgroundColor = '#FFFFFF';
    }
  }
}

function renderSvgDataUriToJpeg(
  svgDataUri: string,
  width: number,
  height: number,
  pixelRatio: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.95));
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = (e) => reject(e);
    img.src = svgDataUri;
  });
}

export const DetailedWpcQuoteView: React.FC<DetailedWpcQuoteViewProps> = ({
  customer,
  calculations,
  wpcSettings,
  formatCurrency,
  onBack,
}) => {
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const exportContainerRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState(1);
  const [currentPage, setCurrentPage] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [safeLogoSrc, setSafeLogoSrc] = useState<string>(logoUrl);

  const quoteNumber = useMemo(() => {
    if (customer.quoteNumber?.trim()) return customer.quoteNumber.trim();
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `WPC-${y}${m}${day}-001`;
  }, [customer.quoteNumber]);

  const displayDate = customer.date || new Date().toISOString().split('T')[0];

  const discountType = customer.discountType || 'cash';
  const discountValue = customer.discountValue || 0;
  const discountAmount =
    discountType === 'percentage'
      ? (calculations.totalPrice * discountValue) / 100
      : discountValue;
  const notesAmount = customer.notesAmount || 0;
  const additionalNotes = customer.additionalNotes || [];
  const totalNotesAmount =
    notesAmount + additionalNotes.reduce((sum, n) => sum + (n.amount || 0), 0);
  const finalPrice = Math.max(0, calculations.totalPrice - discountAmount + totalNotesAmount);

  const pages = useMemo(() => {
    const list = calculations.doorsCalculated;
    if (list.length === 0) return [[]];
    const chunks = [];
    for (let i = 0; i < list.length; i += DOORS_PER_PAGE) {
      chunks.push(list.slice(i, i + DOORS_PER_PAGE));
    }
    return chunks;
  }, [calculations.doorsCalculated]);

  const totalPages = pages.length;

  useEffect(() => {
    if (currentPage >= totalPages) {
      setCurrentPage(Math.max(0, totalPages - 1));
    }
  }, [totalPages, currentPage]);

  useEffect(() => {
    const updateScale = () => {
      if (!previewContainerRef.current) return;
      const w = previewContainerRef.current.clientWidth;
      if (w > 0 && w < BASE_PAGE_WIDTH) {
        setPreviewScale(w / BASE_PAGE_WIDTH);
      } else {
        setPreviewScale(1);
      }
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    if (previewContainerRef.current) ro.observe(previewContainerRef.current);
    window.addEventListener('resize', updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch(logoUrl)
      .then((res) => res.blob())
      .then((blob) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (active && typeof reader.result === 'string') {
            setSafeLogoSrc(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleDownloadPdf = async () => {
    if (isExporting) return;
    setPdfError(null);
    setIsExporting(true);

    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 90)))
      );
      const container = exportContainerRef.current;
      if (!container) {
        setPdfError('تعذر الوصول إلى قالب التصدير، يرجى المحاولة مرة أخرى.');
        return;
      }

      const targets = Array.from(container.querySelectorAll<HTMLElement>('.wpc-export-page'));
      if (targets.length === 0) {
        setPdfError('لا توجد صفحات متاحة للتصدير حالياً.');
        return;
      }

      const pdf = new jspdf('p', 'mm', 'a4');
      const pdfPageW = 210;
      const pdfPageH = 297;

      for (let i = 0; i < targets.length; i++) {
        const pageEl = targets[i];
        const elW = pageEl.offsetWidth || BASE_PAGE_WIDTH;
        const elH = pageEl.offsetHeight || A4_MIN_HEIGHT;

        let imgData = '';
        try {
          const svgUri = await htmlToImage.toSvg(pageEl, {
            width: elW,
            height: elH,
            backgroundColor: '#ffffff',
            pixelRatio: 2,
            skipFonts: true,
            fontEmbedCSS: '',
            imagePlaceholder: TRANSPARENT_PIXEL_PNG,
            style: { transform: 'none', margin: '0px', borderRadius: '0px' },
          });
          imgData = await renderSvgDataUriToJpeg(svgUri, elW, elH, 2);
        } catch {
          const canvas = await html2canvas(pageEl, {
            scale: 2,
            backgroundColor: '#ffffff',
            useCORS: true,
            allowTaint: false,
            logging: false,
            width: elW,
            height: elH,
            windowWidth: BASE_PAGE_WIDTH,
            onclone: (clonedDoc, clonedEl) =>
              normalizeModernColorsForHtml2Canvas(clonedDoc, clonedEl),
          });
          imgData = canvas.toDataURL('image/jpeg', 0.95);
        }

        if (i > 0) pdf.addPage();
        let renderW = pdfPageW;
        let renderH = (elH * pdfPageW) / elW;
        if (renderH > pdfPageH) {
          const ratio = pdfPageH / renderH;
          renderH = pdfPageH;
          renderW *= ratio;
        }
        const offsetX = (pdfPageW - renderW) / 2;
        pdf.addImage(imgData, 'JPEG', offsetX, 0, renderW, renderH, undefined, 'FAST');
      }

      const clientNameClean = (customer.name || 'عميل').trim().replace(/\s+/g, '_');
      const fileName = `عرض_سعر_أبواب_WPC_${clientNameClean}.pdf`;
      const blob = pdf.output('blob');
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
    } catch {
      setPdfError('تعذر تجهيز ملف PDF حالياً، يرجى إعادة المحاولة أو استخدام الطباعة.');
    } finally {
      setIsExporting(false);
    }
  };

  const renderPage = (pageIdx: number, mode: 'screen' | 'export' | 'print') => {
    const pageDoors = pages[pageIdx] || [];
    const isFirstPage = pageIdx === 0;
    const isLastPage = pageIdx === totalPages - 1;
    const pageSubtotal = pageDoors.reduce((s, d) => s + d.lineTotal, 0);
    const pageDoorsCount = pageDoors.reduce((s, d) => s + (d.quantity || 1), 0);
    const startNum = pageIdx * DOORS_PER_PAGE + 1;
    const endNum = startNum + pageDoors.length - 1;

    return (
      <article
        key={`${mode}-${pageIdx}`}
        dir="rtl"
        style={{
          width: `${BASE_PAGE_WIDTH}px`,
          height: `${A4_MIN_HEIGHT}px`,
          minHeight: `${A4_MIN_HEIGHT}px`,
          maxHeight: `${A4_MIN_HEIGHT}px`,
          padding: '20px 32px',
          overflow: 'hidden',
        }}
        className={`flex flex-col justify-between bg-white text-[#0F172A] box-border ${
          mode === 'screen' ? 'border border-slate-200 shadow-sm' : ''
        } ${mode === 'export' ? 'wpc-export-page' : ''}`}
      >
        <div className="w-full box-border">
          {isFirstPage ? (
            <>
              <div className="flex flex-row items-stretch justify-between gap-5 pb-3 border-b-[3px] border-[#0F172A]">
                <div className="flex-1 min-w-0 flex flex-col justify-between text-right">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={
                        mode === 'export'
                          ? safeLogoSrc.startsWith('data:')
                            ? safeLogoSrc
                            : FALLBACK_LOGO_DATA_URL
                          : safeLogoSrc
                      }
                      alt="Al-Mekawy Home Logo"
                      className="w-[64px] h-[64px] rounded-2xl border-2 border-[#0F172A] object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h1 className="text-[25px] font-black text-[#0F172A] leading-tight">
                          المكاوي هوم
                        </h1>
                        <span className="bg-[#FACC15] text-[#0F172A] text-[10px] font-black px-2 py-0.5 rounded-md">
                          أبواب WPC
                        </span>
                      </div>
                      <p className="text-slate-600 font-bold text-xs mt-0.5">
                        Al-Mekawy Home · نظام أبواب WPC المقاومة للماء والرطوبة
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 font-bold mt-1.5 tabular-nums">
                        <span>
                          تاريخ العرض: <strong className="font-mono text-[#0F172A]">{displayDate}</strong>
                        </span>
                        <span>·</span>
                        <span>
                          رقم العرض: <strong className="font-mono text-[#0F172A]">{quoteNumber}</strong>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="w-[300px] shrink-0 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-right flex flex-col justify-center space-y-1">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                    <h3 className="text-[11px] font-extrabold text-slate-500">بيانات العميل</h3>
                    <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                      صفحة {pageIdx + 1} من {totalPages}
                    </span>
                  </div>
                  <div className="space-y-0.5 text-[11.5px] leading-snug">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500 shrink-0 font-semibold">اسم العميل:</span>
                      <span className="font-extrabold text-[#0F172A] text-left break-words min-w-0">
                        {customer.name?.trim() || 'عميل المكاوي هوم الموقر'}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500 shrink-0 font-semibold">رقم الهاتف:</span>
                      <span className="font-bold text-[#0F172A] font-mono tabular-nums" dir="ltr">
                        {customer.phone?.trim() || 'غير محدد'}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500 shrink-0 font-semibold">موقع التركيب:</span>
                      <span className="font-bold text-[#0F172A] text-left break-words min-w-0">
                        {customer.address?.trim() || 'بناءً على مقاسات العميل'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <p className="my-2 text-right text-slate-600 leading-snug text-[11px]">
                بناءً على طلبكم الكريم، يتشرف <strong className="text-[#0F172A] font-extrabold">المكاوي هوم</strong> بتقديم عرض الأسعار المستقل لأبواب <strong className="text-[#0F172A]">WPC</strong>، المصنعة وفق أعلى معايير مقاومة المياه والرطوبة والحشرات وعزل الصوت.
              </p>
            </>
          ) : (
            <div className="flex flex-row items-center justify-between gap-4 pb-2.5 mb-2 border-b-[3px] border-[#0F172A]">
              <div className="flex items-center gap-3 text-right min-w-0">
                <img
                  src={
                    mode === 'export'
                      ? safeLogoSrc.startsWith('data:')
                        ? safeLogoSrc
                        : FALLBACK_LOGO_DATA_URL
                      : safeLogoSrc
                  }
                  alt="Logo"
                  className="w-12 h-12 rounded-xl border-2 border-[#0F172A] object-cover shrink-0"
                />
                <div>
                  <h2 className="text-lg font-black text-[#0F172A]">
                    المكاوي هوم · تابع عرض سعر أبواب WPC
                  </h2>
                  <p className="text-xs font-bold text-slate-600">
                    العميل: <strong className="text-[#0F172A]">{customer.name?.trim() || 'عميل المكاوي هوم'}</strong>
                  </p>
                </div>
              </div>
              <div className="text-left text-xs font-bold text-slate-600 tabular-nums">
                <div>رقم العرض: <span className="font-mono text-[#0F172A]">{quoteNumber}</span></div>
                <div className="text-[#0F172A] font-extrabold">
                  صفحة {pageIdx + 1} من {totalPages} · البنود ({startNum}–{endNum})
                </div>
              </div>
            </div>
          )}

          {/* WPC Doors Table */}
          <div className="my-2 border-2 border-[#0F172A] rounded-xl overflow-hidden box-border">
            <table className="w-full table-fixed border-collapse text-right text-xs">
              <colgroup>
                <col className="w-[34px]" />
                <col className="w-[140px]" />
                <col className="w-[82px]" />
                <col className="w-[162px]" />
                <col className="w-[148px]" />
                <col className="w-[42px]" />
                <col className="w-[122px]" />
              </colgroup>
              <thead>
                <tr className="bg-[#0F172A] text-white border-b border-[#0F172A] font-extrabold text-[11px]">
                  <th className="py-2 px-1 text-center border-l border-slate-700">م</th>
                  <th className="py-2 px-2 border-l border-slate-700">بيان الباب</th>
                  <th className="py-2 px-1.5 text-center border-l border-slate-700">المقاس (سم)</th>
                  <th className="py-2 px-2 border-l border-slate-700">الباقة الأساسية</th>
                  <th className="py-2 px-2 border-l border-slate-700">الإضافات المختارة</th>
                  <th className="py-2 px-1 text-center border-l border-slate-700">العدد</th>
                  <th className="py-2 px-2 text-left">الإجمالي</th>
                </tr>
              </thead>
              <tbody>
                {pageDoors.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400 font-bold text-sm">
                      لا توجد أبواب WPC مضافة في عرض السعر حالياً
                    </td>
                  </tr>
                ) : (
                  pageDoors.map((door, idxInPage) => {
                    const globalIdx = pageIdx * DOORS_PER_PAGE + idxInPage;
                    const pkg = wpcSettings.packages[door.packageType];
                    const effectiveAddonIds: WpcAddonId[] = Array.from(
                      new Set<WpcAddonId>(
                        door.packageType === 'full' && !door.addons.includes('accessories')
                          ? ['accessories', ...door.addons]
                          : door.addons
                      )
                    );
                    const activeAddonItems = effectiveAddonIds
                      .map((id) => {
                        const a = wpcSettings.addons[id];
                        if (!a) return null;
                        if (id === 'accessories' && door.packageType === 'full') {
                          return {
                            text: `${a.name} (مضمنة ضمن السعر)`,
                            isIncluded: true,
                          };
                        }
                        return {
                          text: `${a.name} (+${formatCurrency(a.price)})`,
                          isIncluded: false,
                        };
                      })
                      .filter(Boolean) as { text: string; isIncluded: boolean }[];

                    return (
                      <tr key={door.id} className="border-b border-slate-200 align-middle">
                        <td className="py-2.5 px-1 text-center font-mono font-bold text-slate-500 border-l border-slate-100">
                          {String(globalIdx + 1).padStart(2, '0')}
                        </td>
                        <td className="py-2.5 px-2 border-l border-slate-100">
                          <div className="font-extrabold text-[#0F172A] text-[11.5px] leading-snug break-words">
                            {door.title}
                          </div>
                          <div className="text-[10px] text-slate-500 font-bold">
                            باب WPC
                          </div>
                        </td>
                        <td className="py-2.5 px-1.5 text-center font-mono font-bold text-[#0F172A] border-l border-slate-100 text-[11px]" dir="ltr">
                          {door.sizeType === 'custom'
                            ? `${door.customWidth || 0} × ${door.customHeight || 0}`
                            : `${wpcSettings.standardSizes[door.sizeType]?.width} × ${wpcSettings.standardSizes[door.sizeType]?.height}`}
                        </td>
                        <td className="py-2.5 px-2 border-l border-slate-100">
                          <div className="font-extrabold text-[#0F172A] text-[10.5px] leading-snug">
                            {pkg.description}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 font-bold">
                            {formatCurrency(door.basePrice)}
                            {door.sizeExtraPrice > 0 ? ` + فرق مقاس ${formatCurrency(door.sizeExtraPrice)}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 border-l border-slate-100">
                          {activeAddonItems.length > 0 ? (
                            <div className="space-y-0.5 text-[9.5px] font-bold text-slate-700 leading-tight">
                              {activeAddonItems.map((item, idx) => (
                                <div
                                  key={idx}
                                  className={item.isIncluded ? 'text-emerald-800 font-extrabold' : ''}
                                >
                                  • {item.text}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-bold">بدون إضافات</span>
                          )}
                        </td>
                        <td className="py-2.5 px-1 text-center font-mono font-black text-[#0F172A] border-l border-slate-100">
                          {door.quantity || 1}
                        </td>
                        <td className="py-2.5 px-2 text-left tabular-nums">
                          <div className="font-black text-[#0F172A] text-[12px] font-mono">
                            {formatCurrency(door.lineTotal)}
                          </div>
                          {door.quantity > 1 && (
                            <div className="text-[9.5px] text-slate-500 font-mono">
                              ({formatCurrency(door.unitTotal)} × {door.quantity})
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {!isLastPage ? (
            <div className="mt-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 flex items-center justify-between text-xs font-bold text-slate-700">
              <span>
                أبواب الصفحة: <strong className="text-[#0F172A]">{pageDoorsCount}</strong> · الإجمالي:{' '}
                <strong className="text-[#0F172A] font-mono">{formatCurrency(pageSubtotal)}</strong>
              </span>
              <span className="text-[#0F172A] font-extrabold">
                يتبع في صفحة {pageIdx + 2} من {totalPages} ←
              </span>
            </div>
          ) : (
            <>
              {/* Financial Summary Banner */}
              <div className="bg-[#0F172A] text-white rounded-xl py-3 px-4 flex flex-row items-center justify-between gap-4 tabular-nums">
                <div className="text-right shrink-0">
                  <h4 className="font-black text-[15px] text-white">الملخص المالي لعرض أبواب WPC</h4>
                  <p className="text-slate-300 text-[11px] mt-0.5">
                    عدد البنود: {calculations.doorsCalculated.length} · إجمالي عدد الأبواب:{' '}
                    <span className="font-mono font-bold text-[#FACC15]">{calculations.totalDoorsCount} باب</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
                  {(discountAmount > 0 || totalNotesAmount !== 0) && (
                    <>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 font-bold block">الإجمالي قبل الخصم</span>
                        <span className="text-xs font-bold font-mono text-slate-200">
                          {formatCurrency(calculations.totalPrice)}
                        </span>
                      </div>
                      {discountAmount > 0 && (
                        <div className="text-right border-r border-slate-700 pr-3">
                          <span className="text-[10px] text-emerald-400 font-bold block">الخصم</span>
                          <span className="text-xs font-bold font-mono text-emerald-300">
                            - {formatCurrency(discountAmount)}
                          </span>
                        </div>
                      )}
                      {totalNotesAmount !== 0 && (
                        <div className="text-right border-r border-slate-700 pr-3">
                          <span className="text-[10px] text-sky-300 font-bold block">ملاحظات وتسويات</span>
                          <span className="text-xs font-bold font-mono text-sky-200">
                            {totalNotesAmount > 0 ? '+' : ''}
                            {formatCurrency(totalNotesAmount)}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                  <div className="text-right border-r border-slate-700 pr-3">
                    <span className="text-[10px] text-[#FACC15] font-extrabold block">صافي القيمة النهائية</span>
                    <span className="text-xl font-black text-[#FACC15] font-mono">
                      {formatCurrency(finalPrice)}
                    </span>
                  </div>
                </div>
              </div>

              {(customer.notes || additionalNotes.some((n) => n.text)) && (
                <div className="mt-2 bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-right space-y-1">
                  <h3 className="text-[10.5px] font-extrabold text-[#0F172A]">
                    ملاحظات وتفاصيل إضافية:
                  </h3>
                  {customer.notes && (
                    <div className="text-xs text-slate-700 font-semibold">
                      {customer.notes}
                      {notesAmount !== 0 && (
                        <span className="mr-2 font-extrabold text-[#0F172A] font-mono">
                          ({notesAmount > 0 ? '+' : ''}
                          {formatCurrency(notesAmount)})
                        </span>
                      )}
                    </div>
                  )}
                  {additionalNotes.map(
                    (note) =>
                      note.text && (
                        <div key={note.id} className="text-xs text-slate-700 font-semibold border-t border-dashed border-slate-200 pt-1">
                          {note.text}
                          {note.amount !== 0 && (
                            <span className="mr-2 font-extrabold text-[#0F172A] font-mono">
                              ({note.amount > 0 ? '+' : ''}
                              {formatCurrency(note.amount)})
                            </span>
                          )}
                        </div>
                      )
                  )}
                </div>
              )}

              <div className="mt-2 border-t border-slate-200 pt-2 text-right">
                <h3 className="text-[10.5px] font-extrabold text-slate-500 mb-1">
                  مواصفات وضمان أبواب WPC — المكاوي هوم
                </h3>
                <div className="grid grid-cols-2 gap-x-5 gap-y-1 text-[10.5px] text-slate-600 leading-snug">
                  <p>
                    <strong className="text-[#0F172A]">· مقاومة الماء والرطوبة:</strong> أبواب WPC مقاومة للماء 100% ومناسبة للحمامات والمطابخ والغرف.
                  </p>
                  <p>
                    <strong className="text-[#0F172A]">· المتانة والعزل:</strong> مقاومة للحشرات والتقوس وعازلة للصوت والحرارة.
                  </p>
                  <p>
                    <strong className="text-[#0F172A]">· الباقات:</strong> يُطبق نظام الباقة المختارة لكل باب بدقة (شامل النقل والتركيب والإكسسوارات أو الباب فقط).
                  </p>
                  <p>
                    <strong className="text-[#0F172A]">· المقاسات:</strong> يتم مراجعة الفتحات المعمارية بالموقع قبل التصنيع النهائي.
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="w-full pt-2 mt-2">
          {isLastPage && (
            <div className="grid grid-cols-2 gap-8 text-center text-xs font-bold border-t border-slate-200 pt-2 mb-2">
              <div>
                <p className="text-slate-500 mb-3.5 font-extrabold text-[10.5px]">توقيع واعتماد العميل</p>
                <div className="border-b border-dashed border-slate-400 w-44 mx-auto" />
                <p className="text-[#0F172A] text-[11.5px] font-extrabold mt-1 truncate">
                  {customer.name?.trim() || 'العميل المحترم'}
                </p>
              </div>
              <div>
                <p className="text-slate-500 mb-3.5 font-extrabold text-[10.5px]">اعتماد المكاوي هوم</p>
                <div className="border-b border-dashed border-slate-400 w-44 mx-auto" />
                <p className="text-[#0F172A] font-extrabold text-[11.5px] mt-1">مهندس / حامد مكاوي</p>
              </div>
            </div>
          )}
          <div className="border-t border-slate-200 pt-2 flex items-center justify-between text-[10px] text-slate-500 font-bold tabular-nums">
            <div className="flex items-center gap-2" dir="ltr">
              <span>© {new Date().getFullYear()} Al-Mekawy Home · WPC Doors</span>
              <span>·</span>
              <span className="font-mono text-[#0F172A]">01141761261 / 01060524985</span>
            </div>
            <div className="text-[#0F172A] font-extrabold">
              صفحة {pageIdx + 1} من {totalPages}
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <section
      className="w-full max-w-full min-w-0 box-border flex flex-col bg-white border-y border-slate-300/90 print:border-none"
      dir="rtl"
    >
      {/* Executive Header & Action Bar */}
      <div className="bg-[#0F172A] text-white border-b-2 border-[#FACC15] px-3 py-3 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1 cursor-pointer shrink-0"
            >
              <ChevronRight size={15} />
              <span>تعديل الأبواب</span>
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <DoorClosed size={18} className="text-[#FACC15] shrink-0" />
              <h2 className="text-sm sm:text-lg font-black text-white truncate">
                معاينة عرض سعر أبواب WPC
              </h2>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-300 mt-0.5 tabular-nums">
              <span className="font-mono text-[#FACC15] font-bold">{quoteNumber}</span>
              {customer.name?.trim() && (
                <>
                  <span>·</span>
                  <span className="truncate font-semibold">{customer.name.trim()}</span>
                </>
              )}
              <span>·</span>
              <span>{calculations.totalDoorsCount} باب</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[40px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
          >
            <Printer size={15} />
            <span>طباعة</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isExporting}
            className="min-h-[40px] px-4 rounded-xl bg-[#FACC15] hover:bg-yellow-400 text-[#0F172A] text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer active:scale-95 disabled:opacity-60"
          >
            {isExporting ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-[#0F172A] border-t-transparent rounded-full animate-spin" />
                <span>جاري التجهيز...</span>
              </>
            ) : (
              <>
                <Download size={15} />
                <span>تنزيل PDF</span>
              </>
            )}
          </button>
        </div>
      </div>

      {pdfError && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2.5 text-xs font-bold text-red-800 flex items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{pdfError}</span>
          </div>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-black flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw size={12} />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      )}

      {totalPages > 1 && (
        <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 flex items-center justify-center gap-3 text-xs font-black print:hidden">
          <button
            type="button"
            disabled={currentPage === 0}
            onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
            className="px-3 py-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
          >
            <ChevronRight size={14} />
            <span>السابق</span>
          </button>
          <span>
            صفحة {currentPage + 1} من {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages - 1}
            onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
            className="px-3 py-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
          >
            <span>التالي</span>
            <ChevronLeft size={14} />
          </button>
        </div>
      )}

      {/* Screen Preview */}
      <div
        ref={previewContainerRef}
        className="w-full overflow-x-hidden bg-slate-100/70 py-4 flex justify-center print:hidden"
      >
        <div
          style={{
            width: `${BASE_PAGE_WIDTH * previewScale}px`,
            height: `${A4_MIN_HEIGHT * previewScale}px`,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              width: `${BASE_PAGE_WIDTH}px`,
              height: `${A4_MIN_HEIGHT}px`,
              transform: `scale(${previewScale})`,
              transformOrigin: 'top right',
            }}
          >
            {renderPage(Math.min(currentPage, totalPages - 1), 'screen')}
          </div>
        </div>
      </div>

      {/* Print Sheets */}
      <div className="hidden print:block">
        {pages.map((_, idx) => renderPage(idx, 'print'))}
      </div>

      {/* Hidden Export Container for PDF */}
      <div
        ref={exportContainerRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: '-10000px',
          left: '-10000px',
          width: `${BASE_PAGE_WIDTH}px`,
          pointerEvents: 'none',
          opacity: 0,
        }}
      >
        {pages.map((_, idx) => renderPage(idx, 'export'))}
      </div>
    </section>
  );
};
