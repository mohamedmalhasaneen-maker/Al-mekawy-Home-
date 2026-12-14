import React from 'react';
import { AnimatePresence } from 'motion/react';
import { ChevronsUp, ChevronsDown, Plus, Calculator, FileText, DoorClosed } from 'lucide-react';
import {
  QuoteItem,
  CalculatedItem,
  CalculationResult,
  CustomerInfo,
  Profile,
  Addon,
  SavedQuote,
  SavedCustomer,
  QuoteSystemType,
  WpcSettings,
  WpcCalculationResult,
  WpcAddonId,
  CalculatedWpcDoor,
} from '../../types';

import { MobileHeader } from './MobileHeader';
import { MobileBottomBar } from './MobileBottomBar';
import { MobileItemCard } from './MobileItemCard';
import { MobileCustomerForm } from './MobileCustomerForm';
import { MobileSummaryBox } from './MobileSummaryBox';
import DetailedQuoteView from '../DetailedQuoteView';
import PricingTable from '../PricingTable';
import Features from '../Features';
import { SyncStatusSnapshot } from '../../pwa/syncEngine';
import { WpcSectionView } from '../wpc/WpcSectionView';
import { DetailedWpcQuoteView } from '../wpc/DetailedWpcQuoteView';

interface MobileViewProps {
  activeSystem: QuoteSystemType;
  setActiveSystem: (sys: QuoteSystemType) => void;
  customer: CustomerInfo;
  items: QuoteItem[];
  calculations: CalculationResult;
  profiles: Record<string, Profile>;
  addons: Record<string, Addon>;
  savedQuotes: SavedQuote[];
  totalSavedQuotesCount: number;
  savedCustomers: SavedCustomer[];
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  handleCustomerChange: (field: keyof CustomerInfo, value: any) => void;
  updateItem: (id: number, field: string, value: any) => void;
  removeItem: (id: number) => void;
  addNewItem: () => void;
  toggleAddon: (itemId: number, addonId: string) => void;
  handleSaveQuoteAuto: () => void;
  handleSaveCurrentQuote: (name: string) => void;
  onOpenDevSettings: () => void;
  onOpenSavedQuotes: () => void;
  onOpenCustomers: () => void;
  onOpenQr: () => void;
  handlePrint: () => void;
  activeMainTab: 'input' | 'quote';
  setActiveMainTab: (tab: 'input' | 'quote') => void;
  formatCurrency: (value: number) => string;
  handleSelectCustomer: (c: SavedCustomer) => void;
  handleSaveCustomerFromForm: () => Promise<void>;
  onDuplicateItem?: (item: CalculatedItem) => void;
  syncStatus?: SyncStatusSnapshot;
  onSyncNow?: () => void;
  collapsedItemIds?: Record<number, boolean>;
  onToggleItemCollapse?: (id: number) => void;
  onCollapseAllItems?: () => void;
  onExpandAllItems?: () => void;
  onNewQuote: () => void;
  // WPC independent props
  wpcActiveStep: 'input' | 'quote';
  setWpcActiveStep: (step: 'input' | 'quote') => void;
  wpcCustomer: CustomerInfo;
  onWpcCustomerChange: (field: keyof CustomerInfo, value: any) => void;
  wpcCalculations: WpcCalculationResult;
  wpcSettings: WpcSettings;
  onAddWpcDoor: () => void;
  onUpdateWpcDoor: (id: number, field: string, value: any) => void;
  onToggleWpcDoorAddon: (doorId: number, addonId: WpcAddonId) => void;
  onRemoveWpcDoor: (id: number) => void;
  onDuplicateWpcDoor: (door: CalculatedWpcDoor) => void;
  wpcCollapsedDoorIds: Record<number, boolean>;
  onToggleWpcDoorCollapse: (id: number) => void;
  onCollapseAllWpcDoors: () => void;
  onExpandAllWpcDoors: () => void;
  onSaveWpcQuoteAuto: () => void;
  onNewWpcQuote: () => void;
  onSelectWpcCustomer: (c: SavedCustomer) => void;
  onSaveWpcCustomerFromForm: () => Promise<void>;
}

export const MobileView: React.FC<MobileViewProps> = ({
  activeSystem,
  setActiveSystem,
  customer,
  calculations,
  profiles,
  addons,
  totalSavedQuotesCount,
  savedCustomers,
  theme,
  onToggleTheme,
  handleCustomerChange,
  updateItem,
  removeItem,
  addNewItem,
  toggleAddon,
  handleSaveQuoteAuto,
  onOpenDevSettings,
  onOpenSavedQuotes,
  onOpenCustomers,
  onOpenQr,
  handlePrint,
  activeMainTab,
  setActiveMainTab,
  formatCurrency,
  handleSelectCustomer,
  handleSaveCustomerFromForm,
  onDuplicateItem,
  syncStatus,
  onSyncNow,
  collapsedItemIds = {},
  onToggleItemCollapse,
  onCollapseAllItems,
  onExpandAllItems,
  onNewQuote,
  wpcActiveStep,
  setWpcActiveStep,
  wpcCustomer,
  onWpcCustomerChange,
  wpcCalculations,
  wpcSettings,
  onAddWpcDoor,
  onUpdateWpcDoor,
  onToggleWpcDoorAddon,
  onRemoveWpcDoor,
  onDuplicateWpcDoor,
  wpcCollapsedDoorIds,
  onToggleWpcDoorCollapse,
  onCollapseAllWpcDoors,
  onExpandAllWpcDoors,
  onSaveWpcQuoteAuto,
  onNewWpcQuote,
  onSelectWpcCustomer,
  onSaveWpcCustomerFromForm,
}) => {
  const activeStep = activeSystem === 'upvc' ? activeMainTab : wpcActiveStep;
  const setActiveStep = activeSystem === 'upvc' ? setActiveMainTab : setWpcActiveStep;

  const renderSystemNavigation = () => (
    <div className="px-3 pt-3 pb-1 space-y-2 print:hidden">
      {/* Primary Top Bar: 2 Systems Only (UPVC | WPC) */}
      <div className="grid grid-cols-2 gap-1.5 bg-slate-200/80 p-1.5 rounded-2xl border border-slate-300/70 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveSystem('upvc')}
          className={`py-2.5 px-2 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeSystem === 'upvc'
              ? 'bg-[#FACC15] text-[#0F172A] shadow-sm'
              : 'bg-[#0F172A] text-white opacity-90 hover:opacity-100'
          }`}
        >
          <Calculator size={14} />
          <span className="truncate">نظام عروض أسعار UPVC</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSystem('wpc')}
          className={`py-2.5 px-2 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeSystem === 'wpc'
              ? 'bg-[#FACC15] text-[#0F172A] shadow-sm'
              : 'bg-[#0F172A] text-white opacity-90 hover:opacity-100'
          }`}
        >
          <DoorClosed size={14} />
          <span className="truncate">نظام عروض أسعار WPC</span>
        </button>
      </div>

      {/* Sub-bar: 2 Steps for Active System */}
      <div className="grid grid-cols-2 gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveStep('input')}
          className={`py-2 px-2 rounded-lg font-black text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer ${
            activeStep === 'input'
              ? 'bg-[#0F172A] text-[#FACC15] shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <span>{activeSystem === 'upvc' ? '1. حساب بنود UPVC' : '1. تصميم وتعديل أبواب WPC'}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveStep('quote')}
          className={`py-2 px-2 rounded-lg font-black text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer ${
            activeStep === 'quote'
              ? 'bg-[#0F172A] text-[#FACC15] shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileText size={13} />
          <span>{activeSystem === 'upvc' ? '2. معاينة عرض سعر (PDF)' : '2. معاينة عرض سعر WPC (PDF)'}</span>
        </button>
      </div>
    </div>
  );

  // WPC Quote Preview Step
  if (activeSystem === 'wpc' && wpcActiveStep === 'quote') {
    return (
      <div
        className="block md:hidden min-h-[100dvh] w-full max-w-full box-border bg-white text-[#1A1A1A] pb-20 font-sans print:hidden"
        dir="rtl"
      >
        <MobileHeader
          theme={theme}
          onToggleTheme={onToggleTheme}
          savedQuotesCount={totalSavedQuotesCount}
          customersCount={savedCustomers.length}
          onOpenSavedQuotes={onOpenSavedQuotes}
          onOpenCustomers={onOpenCustomers}
          onOpenDevSettings={onOpenDevSettings}
          onOpenQr={onOpenQr}
          onSaveQuoteAuto={onSaveWpcQuoteAuto}
          syncStatus={syncStatus}
          onSyncNow={onSyncNow}
          onNewQuote={onNewWpcQuote}
        />

        {renderSystemNavigation()}

        <DetailedWpcQuoteView
          customer={wpcCustomer}
          calculations={wpcCalculations}
          wpcSettings={wpcSettings}
          formatCurrency={formatCurrency}
          onBack={() => {
            setWpcActiveStep('input');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        <MobileBottomBar
          activeMainTab={wpcActiveStep}
          setActiveMainTab={(tab) => {
            setWpcActiveStep(tab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onAddNewItem={onAddWpcDoor}
          inputLabel="تصميم أبواب WPC"
          quoteLabel="عرض WPC (PDF)"
          addTitle="إضافة باب WPC جديد"
        />
      </div>
    );
  }

  // UPVC Quote Preview Step
  if (activeSystem === 'upvc' && activeMainTab === 'quote') {
    return (
      <div
        className="block md:hidden min-h-[100dvh] w-full max-w-full box-border bg-white text-[#1A1A1A] pb-20 font-sans print:hidden"
        dir="rtl"
      >
        <MobileHeader
          theme={theme}
          onToggleTheme={onToggleTheme}
          savedQuotesCount={totalSavedQuotesCount}
          customersCount={savedCustomers.length}
          onOpenSavedQuotes={onOpenSavedQuotes}
          onOpenCustomers={onOpenCustomers}
          onOpenDevSettings={onOpenDevSettings}
          onOpenQr={onOpenQr}
          onSaveQuoteAuto={handleSaveQuoteAuto}
          syncStatus={syncStatus}
          onSyncNow={onSyncNow}
          onNewQuote={onNewQuote}
        />

        {renderSystemNavigation()}

        <DetailedQuoteView
          customer={customer}
          calculations={calculations}
          formatCurrency={formatCurrency}
          profiles={profiles}
          addons={addons}
          onBack={() => {
            setActiveMainTab('input');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        <MobileBottomBar
          activeMainTab={activeMainTab}
          setActiveMainTab={(tab) => {
            setActiveMainTab(tab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onAddNewItem={addNewItem}
          inputLabel="حساب بنود UPVC"
          quoteLabel="معاينة عرض (PDF)"
          addTitle="إضافة بند UPVC جديد"
        />
      </div>
    );
  }

  return (
    <div className="block md:hidden min-h-screen w-full max-w-full box-border bg-[#F8F9FA] text-[#1A1A1A] pb-24 font-sans print:hidden select-none" dir="rtl">
      {/* Mobile Header Top App Bar */}
      <MobileHeader
        theme={theme}
        onToggleTheme={onToggleTheme}
        savedQuotesCount={totalSavedQuotesCount}
        customersCount={savedCustomers.length}
        onOpenSavedQuotes={onOpenSavedQuotes}
        onOpenCustomers={onOpenCustomers}
        onOpenDevSettings={onOpenDevSettings}
        onOpenQr={onOpenQr}
        onSaveQuoteAuto={activeSystem === 'wpc' ? onSaveWpcQuoteAuto : handleSaveQuoteAuto}
        syncStatus={syncStatus}
        onSyncNow={onSyncNow}
        onNewQuote={activeSystem === 'wpc' ? onNewWpcQuote : onNewQuote}
      />

      {renderSystemNavigation()}

      {/* Main Container */}
      <main className="px-3 py-3 space-y-4 w-full max-w-full box-border">
        {activeSystem === 'wpc' ? (
          <WpcSectionView
            customer={wpcCustomer}
            onCustomerChange={onWpcCustomerChange}
            calculations={wpcCalculations}
            wpcSettings={wpcSettings}
            onAddDoor={onAddWpcDoor}
            onUpdateDoor={onUpdateWpcDoor}
            onToggleDoorAddon={onToggleWpcDoorAddon}
            onRemoveDoor={onRemoveWpcDoor}
            onDuplicateDoor={onDuplicateWpcDoor}
            collapsedDoorIds={wpcCollapsedDoorIds}
            onToggleDoorCollapse={onToggleWpcDoorCollapse}
            onCollapseAllDoors={onCollapseAllWpcDoors}
            onExpandAllDoors={onExpandAllWpcDoors}
            formatCurrency={formatCurrency}
            onGoToQuotePreview={() => {
              setWpcActiveStep('quote');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSaveWpcQuoteAuto={onSaveWpcQuoteAuto}
            onNewWpcQuote={onNewWpcQuote}
            savedCustomers={savedCustomers}
            onOpenCustomersModal={onOpenCustomers}
            onSelectCustomer={onSelectWpcCustomer}
            onSaveCustomerFromForm={onSaveWpcCustomerFromForm}
          />
        ) : (
          <div className="space-y-4">
            {/* Guide Accordion Table */}
            <PricingTable profiles={profiles} addons={addons} />

            {/* Customer Details Form */}
            <MobileCustomerForm
              customer={customer}
              onChange={handleCustomerChange}
              savedCustomers={savedCustomers}
              onOpenCustomersModal={onOpenCustomers}
              onSaveCustomerToDirectory={handleSaveCustomerFromForm}
              onSelectCustomer={handleSelectCustomer}
              onNewQuote={onNewQuote}
            />

            {/* Items Header */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <span className="bg-[#0F172A] text-[#FACC15] text-xs font-black px-2.5 py-1 rounded-xl shadow-sm">
                  {calculations.itemsCalculated.length} بنود
                </span>
                <span className="font-black text-sm text-[#0F172A]">بنود الشباك والأبواب</span>
              </div>

              {calculations.itemsCalculated.length > 0 && (
                <div className="flex items-center gap-1.5">
                  {onCollapseAllItems && !calculations.itemsCalculated.every(i => Boolean(collapsedItemIds[i.id])) && (
                    <button
                      type="button"
                      onClick={onCollapseAllItems}
                      className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-[#0F172A] text-[11px] font-black flex items-center gap-1 shadow-2xs active:scale-95 cursor-pointer"
                    >
                      <ChevronsUp size={13} />
                      <span>تصغير الكل</span>
                    </button>
                  )}
                  {onExpandAllItems && calculations.itemsCalculated.some(i => Boolean(collapsedItemIds[i.id])) && (
                    <button
                      type="button"
                      onClick={onExpandAllItems}
                      className="px-2.5 py-1 rounded-xl bg-[#0F172A] text-[#FACC15] text-[11px] font-black flex items-center gap-1 shadow-2xs active:scale-95 cursor-pointer"
                    >
                      <ChevronsDown size={13} />
                      <span>توسيع الكل</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Items List */}
            <div className="space-y-3">
              {calculations.itemsCalculated.length === 0 ? (
                <div className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-6 text-center space-y-3 shadow-xs">
                  <p className="text-sm font-black text-[#0F172A]">عرض السعر الحالي فارغ</p>
                  <p className="text-xs font-bold text-slate-500">
                    لا توجد أي بنود مضافة بعد. اضغط على الزر أدناه لإضافة أول بند (شباك أو باب).
                  </p>
                  <button
                    type="button"
                    onClick={addNewItem}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-black text-[#FACC15] text-xs font-black shadow transition active:scale-95 cursor-pointer"
                  >
                    <Plus size={15} />
                    <span>إضافة أول بند</span>
                  </button>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {calculations.itemsCalculated.map((item, index) => (
                    <MobileItemCard
                      key={item.id}
                      item={item}
                      index={index}
                      updateItem={updateItem}
                      removeItem={removeItem}
                      toggleAddon={toggleAddon}
                      formatCurrency={formatCurrency}
                      profiles={profiles}
                      addons={addons}
                      onDuplicateItem={onDuplicateItem}
                      isCollapsed={Boolean(collapsedItemIds[item.id])}
                      onToggleCollapse={onToggleItemCollapse}
                    />
                  ))}
                </AnimatePresence>
              )}
            </div>

            {/* Summary Box */}
            <MobileSummaryBox
              calculations={calculations}
              customer={customer}
              onChange={handleCustomerChange}
              formatCurrency={formatCurrency}
              handlePrint={handlePrint}
              onSaveQuoteAuto={handleSaveQuoteAuto}
            />

            {/* Features Info */}
            <div className="pt-2">
              <Features />
            </div>
          </div>
        )}
      </main>

      {/* Sticky Bottom Thumb Navigation Bar */}
      <MobileBottomBar
        activeMainTab={activeStep}
        setActiveMainTab={(tab) => {
          setActiveStep(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onAddNewItem={activeSystem === 'wpc' ? onAddWpcDoor : addNewItem}
        inputLabel={activeSystem === 'wpc' ? 'تصميم أبواب WPC' : 'حساب بنود UPVC'}
        quoteLabel={activeSystem === 'wpc' ? 'عرض WPC (PDF)' : 'معاينة عرض (PDF)'}
        addTitle={activeSystem === 'wpc' ? 'إضافة باب WPC جديد' : 'إضافة بند UPVC جديد'}
      />
    </div>
  );
};
