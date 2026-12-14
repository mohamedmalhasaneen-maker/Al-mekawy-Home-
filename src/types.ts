/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface NoteItem {
  id: string;
  text: string;
  amount: number;
}

export interface CustomerInfo {
  name: string;
  phone: string;
  address: string;
  date: string;
  deliveryDate?: string;
  discountType?: 'percentage' | 'cash';
  discountValue?: number;
  notes?: string;
  notesAmount?: number;
  additionalNotes?: NoteItem[];
  quoteNumber?: string;
}

export interface Profile {
  id: string;
  name: string;
  price: number;
}

export interface Addon {
  id: string;
  name: string;
  price: number;
  isFlat?: boolean;
  unit?: string;
}

export interface QuoteItem {
  id: number;
  title: string;
  itemType: 'window' | 'door' | 'balcony' | 'armored_door';
  width: number;
  height: number;
  profile: string;
  opening: string;
  innerType?: 'glass' | 'panel' | 'panel_glass';
  glassType: string;
  hingePanes?: string;
  extractorPresence?: 'with' | 'without';
  extractorLocation?: 'glass' | 'profile';
  addons: string[];
  quantity?: number;
  fixedPrice?: number;
}

export interface CalculatedItem extends QuoteItem {
  area: number;
  itemTotal: number;
  profilePrice: number;
  addonsPrice: number;
  flatAddonsPrice?: number;
}

export interface SavedQuote {
  id: string;
  quoteNumber?: string;
  name: string;
  customer: CustomerInfo;
  items: QuoteItem[];
  date: string;
  totalPrice: number;
}

export interface SavedCustomer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CalculationResult {
  itemsCalculated: CalculatedItem[];
  totalArea: number;
  totalPrice: number;
}

export type QuoteSystemType = 'upvc' | 'wpc';

export type WpcStandardSizeId = '70x215' | '80x215' | '90x215';
export type WpcSizeType = WpcStandardSizeId | 'custom';
export type WpcPackageType = 'full' | 'basic';
export type WpcAddonId =
  | 'accessories'
  | 'engraving'
  | 'printing'
  | 'customSize'
  | 'singleCladding'
  | 'doubleCladding';

export interface WpcStandardSizeOption {
  id: WpcStandardSizeId;
  label: string;
  width: number;
  height: number;
  extraPrice: number;
}

export interface WpcPackageOption {
  id: WpcPackageType;
  name: string;
  description: string;
  price: number;
}

export interface WpcAddonOption {
  id: WpcAddonId;
  name: string;
  price: number;
}

export interface WpcSettings {
  standardSizes: Record<WpcStandardSizeId, WpcStandardSizeOption>;
  packages: Record<WpcPackageType, WpcPackageOption>;
  addons: Record<WpcAddonId, WpcAddonOption>;
}

export interface WpcDoorItem {
  id: number;
  title: string;
  sizeType: WpcSizeType;
  customWidth?: number;
  customHeight?: number;
  packageType: WpcPackageType;
  addons: WpcAddonId[];
  quantity: number;
}

export interface CalculatedWpcDoor extends WpcDoorItem {
  sizeLabel: string;
  basePrice: number;
  sizeExtraPrice: number;
  addonsTotal: number;
  unitTotal: number;
  lineTotal: number;
}

export interface WpcCalculationResult {
  doorsCalculated: CalculatedWpcDoor[];
  totalDoorsCount: number;
  totalPrice: number;
}

export interface SavedWpcQuote {
  id: string;
  quoteNumber: string;
  name: string;
  customer: CustomerInfo;
  doors: WpcDoorItem[];
  date: string;
  totalPrice: number;
}

