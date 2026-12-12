import { useState, useMemo, useEffect, useRef } from 'react';
import { Plus, Calculator, QrCode, FileText, ChevronsUp, ChevronsDown, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { QuoteItem, CalculationResult, CustomerInfo, Profile, Addon, SavedQuote, SavedCustomer } from './types';
import { PROFILES, ADDONS } from './constants';
import { DevSettingsModal } from './components/DevSettingsModal';
import { 
  fetchQuotesFromCloud, 
  subscribeToQuotes,
  fetchCustomersFromCloud,
  subscribeToCustomers,
  normalizePhoneNumber
} from './firebase';
import {
  initializeAndMigrateStorage,
  saveDraftQuoteState,
  seedCatalogToDb,
  upsertQuoteInDb,
  deleteQuoteInDb,
  replaceAllQuotesInDb,
  upsertCustomerInDb,
  deleteCustomerInDb,
  replaceAllCustomersInDb,
  setSetting,
  warmCoreBrandAssets,
  getOfflineQueue,
} from './pwa/offlineDb';
import {
  useOfflineSyncState,
  queueQuoteUpsert,
  queueQuoteDelete,
  queueCustomerUpsert,
  queueCustomerDelete,
  buildDeterministicCustomerRecord,
} from './pwa/syncEngine';
import logoUrl from './assets/images/almekawy_logo_1780823019540.png';

import Header from './components/Header';
import ItemCard from './components/ItemCard';
import CustomerForm from './components/CustomerForm';
import DetailedQuoteView from './components/DetailedQuoteView';
import SummaryBox from './components/SummaryBox';
import PricingTable from './components/PricingTable';
import Features from './components/Features';
import QrModal from './components/QrModal';
import SavedQuotesModal from './components/SavedQuotesModal';
import CustomersModal from './components/CustomersModal';
import PasswordModal from './components/PasswordModal';
import AiMekawyChat from './components/AiMekawyChat';
import { MobileView } from './components/mobile/MobileView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NewQuoteConfirmModal } from './components/NewQuoteConfirmModal';

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('en-US', { 
    maximumFractionDigits: 0 
  }).format(value) + ' ج.م';
};

const generateQuoteNumber = (existingQuotes: SavedQuote[] = [], excludeNumbers: string[] = []): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const prefix = `MH-${y}${m}${d}`;

  const used = new Set<string>(excludeNumbers.filter(Boolean));
  existingQuotes.forEach((q) => {
    if (q.quoteNumber) used.add(q.quoteNumber);
    if (q.customer?.quoteNumber) used.add(q.customer.quoteNumber);
  });

  let seq = existingQuotes.length + 1;
  let candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
  while (used.has(candidate)) {
    seq += 1;
    candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
  }
  return candidate;
};

const createEmptyCustomer = (quoteNumber: string): CustomerInfo => ({
  name: '',
  phone: '',
  address: '',
  date: new Date().toISOString().split('T')[0],
  deliveryDate: '',
  discountType: 'cash',
  discountValue: 0,
  notes: '',
  notesAmount: 0,
  additionalNotes: [],
  quoteNumber,
});

const cloneCustomer = (c: CustomerInfo): CustomerInfo => ({
  ...c,
  additionalNotes: Array.isArray(c.additionalNotes)
    ? c.additionalNotes.map((n) => ({ ...n }))
    : [],
});

const cloneItems = (list: QuoteItem[]): QuoteItem[] =>
  list.map((item) => ({
    ...item,
    addons: Array.isArray(item.addons) ? [...item.addons] : [],
  }));

const getQuoteSignature = (c: CustomerInfo, list: QuoteItem[]): string =>
  JSON.stringify({
    name: c.name || '',
    phone: c.phone || '',
    address: c.address || '',
    deliveryDate: c.deliveryDate || '',
    discountType: c.discountType || 'cash',
    discountValue: c.discountValue || 0,
    notes: c.notes || '',
    notesAmount: c.notesAmount || 0,
    additionalNotes: c.additionalNotes || [],
    items: list,
  });

export default function App() {
  const syncStatus = useOfflineSyncState();
  const isDbHydratedRef = useRef(false);
  const lastSavedSignatureRef = useRef<string | null>(null);

  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isDevModalOpen, setIsDevModalOpen] = useState(false);
  const [isSavedQuotesModalOpen, setIsSavedQuotesModalOpen] = useState(false);
  const [isCustomersModalOpen, setIsCustomersModalOpen] = useState(false);
  const [isNewQuoteModalOpen, setIsNewQuoteModalOpen] = useState(false);
  const [newQuoteNotice, setNewQuoteNotice] = useState<string | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<'quotes' | 'customers' | null>(null);
  const [activeMainTab, setActiveMainTab] = useState<'input' | 'quote'>('input');
  const [collapsedItemIds, setCollapsedItemIds] = useState<Record<number, boolean>>(() => {
    try {
      const saved = localStorage.getItem('almekawy_collapsed_items');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [savedCustomers, setSavedCustomers] = useState<SavedCustomer[]>(() => {
    try {
      const saved = localStorage.getItem('almekawy_saved_customers');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [savedQuotes, setSavedQuotes] = useState<SavedQuote[]>(() => {
    try {
      const saved = localStorage.getItem('almekawy_saved_quotes');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const mergeQuotesWithPendingQueue = async (incomingQuotes: SavedQuote[]): Promise<SavedQuote[]> => {
    const queue = await getOfflineQueue();
    const pendingUpserts = queue.filter((op) => op.entity === 'quote' && op.action === 'upsert');
    const pendingDeletes = new Set(
      queue.filter((op) => op.entity === 'quote' && op.action === 'delete').map((op) => op.entityId)
    );

    const map = new Map<string, SavedQuote>();
    for (const q of incomingQuotes) {
      if (!pendingDeletes.has(q.id)) {
        map.set(q.id, q);
      }
    }
    for (const op of pendingUpserts) {
      map.set(op.entityId, op.payload as SavedQuote);
    }
    return Array.from(map.values()).sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
  };

  const mergeCustomersWithPendingQueue = async (incomingCustomers: SavedCustomer[]): Promise<SavedCustomer[]> => {
    const queue = await getOfflineQueue();
    const pendingUpserts = queue.filter((op) => op.entity === 'customer' && op.action === 'upsert');
    const pendingDeletes = new Set(
      queue.filter((op) => op.entity === 'customer' && op.action === 'delete').map((op) => op.entityId)
    );

    const map = new Map<string, SavedCustomer>();
    for (const c of incomingCustomers) {
      if (!pendingDeletes.has(c.id)) {
        map.set(c.id, c);
      }
    }
    for (const op of pendingUpserts) {
      map.set(op.entityId, op.payload as SavedCustomer);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
    );
  };

  const fetchCustomersFromAllSources = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const cloudCust = await fetchCustomersFromCloud();
      if (cloudCust && cloudCust.length > 0) {
        const merged = await mergeCustomersWithPendingQueue(cloudCust);
        setSavedCustomers(merged);
        void replaceAllCustomersInDb(merged);
        try {
          localStorage.setItem('almekawy_saved_customers', JSON.stringify(merged));
        } catch (e) {}
        return;
      }
    } catch (err) {
      console.warn("Cloud customers fetch fallback:", err);
    }

    fetch('/api/customers')
      .then(res => res.json())
      .then(async (data) => {
        if (Array.isArray(data) && data.length > 0) {
          const merged = await mergeCustomersWithPendingQueue(data);
          setSavedCustomers(merged);
          void replaceAllCustomersInDb(merged);
          try {
            localStorage.setItem('almekawy_saved_customers', JSON.stringify(merged));
          } catch (e) {}
        }
      })
      .catch(err => {
        console.warn("Error loading customers from backend:", err);
      });
  };

  const syncCustomersFromQuotesList = (quotes: SavedQuote[], currentCustList?: SavedCustomer[]) => {
    if (!Array.isArray(quotes) || quotes.length === 0) return;
    const existingList = currentCustList || savedCustomers;
    const knownKeys = new Set(
      existingList.map(c => {
        const cleanDigits = normalizePhoneNumber(c.phone);
        return cleanDigits.length >= 7 ? `phone_${cleanDigits}` : `name_${c.name.trim().toLowerCase()}`;
      })
    );

    for (const q of quotes) {
      if (q.customer && q.customer.name && q.customer.name.trim()) {
        const custName = q.customer.name.trim();
        const custPhone = (q.customer.phone || '').trim();
        const custAddress = (q.customer.address || '').trim();
        const cleanDigits = normalizePhoneNumber(custPhone);
        const key = cleanDigits.length >= 7 ? `phone_${cleanDigits}` : `name_${custName.toLowerCase()}`;
        
        if (!knownKeys.has(key)) {
          knownKeys.add(key);
          const customerRecord = buildDeterministicCustomerRecord({
            name: custName,
            phone: custPhone,
            address: custAddress,
          });
          void upsertCustomerInDb(customerRecord);
          void queueCustomerUpsert(customerRecord);
        }
      }
    }
  };

  const fetchQuotesFromAllSources = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const cloudQuotes = await fetchQuotesFromCloud();
      if (cloudQuotes && cloudQuotes.length > 0) {
        const merged = await mergeQuotesWithPendingQueue(cloudQuotes);
        setSavedQuotes(merged);
        void replaceAllQuotesInDb(merged);
        syncCustomersFromQuotesList(merged);
        try {
          localStorage.setItem('almekawy_saved_quotes', JSON.stringify(merged));
        } catch (e) {}
        return;
      }
    } catch (err) {
      console.warn("Cloud quotes fetch fallback:", err);
    }

    // Fallback to local server API if cloud is empty or during offline transitions
    fetch('/api/quotes')
      .then(res => res.json())
      .then(async (data) => {
        if (Array.isArray(data) && data.length > 0) {
          const merged = await mergeQuotesWithPendingQueue(data);
          setSavedQuotes(merged);
          void replaceAllQuotesInDb(merged);
          syncCustomersFromQuotesList(merged);
          try {
            localStorage.setItem('almekawy_saved_quotes', JSON.stringify(merged));
          } catch (e) {}
        }
      })
      .catch(err => {
        console.error("Error loading quotes from server:", err);
      });
  };

  useEffect(() => {
    let active = true;

    // 1. Fast local hydration from IndexedDB (works 100% offline)
    initializeAndMigrateStorage()
      .then((hydrated) => {
        if (!active) return;
        if (hydrated.quotes.length > 0) setSavedQuotes(hydrated.quotes);
        if (hydrated.customers.length > 0) setSavedCustomers(hydrated.customers);
        setProfiles(hydrated.profiles);
        setAddons(hydrated.addons);
        setTheme(hydrated.theme);
        if (hydrated.draft) {
          const loadedCustomer: CustomerInfo = hydrated.draft.customer
            ? {
                ...hydrated.draft.customer,
                quoteNumber:
                  hydrated.draft.customer.quoteNumber ||
                  generateQuoteNumber(hydrated.quotes),
              }
            : createEmptyCustomer(generateQuoteNumber(hydrated.quotes));
          const loadedItems = Array.isArray(hydrated.draft.items)
            ? hydrated.draft.items
            : [];

          setCustomer(loadedCustomer);
          if (Array.isArray(hydrated.draft.items)) {
            setItems(loadedItems);
          }
          if (hydrated.draft.activeQuoteId) {
            setActiveQuoteId(hydrated.draft.activeQuoteId);
          }
          if (hydrated.draft.activeMainTab) {
            setActiveMainTab(hydrated.draft.activeMainTab);
          }

          // If hydrated draft matches an already saved quote, mark clean so New Quote doesn't prompt unnecessarily
          const matchedSaved = hydrated.quotes.find(
            (q) =>
              q.id === hydrated.draft?.activeQuoteId ||
              (q.quoteNumber && q.quoteNumber === loadedCustomer.quoteNumber)
          );
          if (
            matchedSaved &&
            getQuoteSignature(matchedSaved.customer, matchedSaved.items) ===
              getQuoteSignature(loadedCustomer, loadedItems)
          ) {
            lastSavedSignatureRef.current = getQuoteSignature(
              loadedCustomer,
              loadedItems
            );
          }
        }
        isDbHydratedRef.current = true;
      })
      .catch(() => {
        isDbHydratedRef.current = true;
      });

    // 2. Warm brand logo image inside IndexedDB asset cache
    void warmCoreBrandAssets(logoUrl);

    // 3. Online cloud hydration & real-time Firestore listeners
    fetchQuotesFromAllSources();
    fetchCustomersFromAllSources();

    const unsubscribeQuotes = subscribeToQuotes((liveQuotes) => {
      if (liveQuotes && liveQuotes.length > 0) {
        void mergeQuotesWithPendingQueue(liveQuotes).then((merged) => {
          if (!active) return;
          setSavedQuotes(merged);
          void replaceAllQuotesInDb(merged);
          syncCustomersFromQuotesList(merged);
          try {
            localStorage.setItem('almekawy_saved_quotes', JSON.stringify(merged));
          } catch (e) {}
        });
      }
    });

    const unsubscribeCustomers = subscribeToCustomers((liveCustomers) => {
      if (liveCustomers && liveCustomers.length > 0) {
        void mergeCustomersWithPendingQueue(liveCustomers).then((merged) => {
          if (!active) return;
          setSavedCustomers(merged);
          void replaceAllCustomersInDb(merged);
          try {
            localStorage.setItem('almekawy_saved_customers', JSON.stringify(merged));
          } catch (e) {}
        });
      }
    });

    return () => {
      active = false;
      if (typeof unsubscribeQuotes === 'function') unsubscribeQuotes();
      if (typeof unsubscribeCustomers === 'function') unsubscribeCustomers();
    };
  }, []);

  useEffect(() => {
    if (isSavedQuotesModalOpen) {
      fetchQuotesFromAllSources();
    }
  }, [isSavedQuotesModalOpen]);

  useEffect(() => {
    if (isCustomersModalOpen) {
      fetchCustomersFromAllSources();
    }
  }, [isCustomersModalOpen]);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('almekawy_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch (e) {
      return 'light';
    }
  });

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    void setSetting('theme', newTheme);
    try {
      localStorage.setItem('almekawy_theme', newTheme);
    } catch (e) {}
  };

  const [profiles, setProfiles] = useState<Record<string, Profile>>(() => {
    try {
      const saved = localStorage.getItem('almekawy_custom_profiles');
      return saved ? JSON.parse(saved) : PROFILES;
    } catch (e) {
      return PROFILES;
    }
  });

  const [addons, setAddons] = useState<Record<string, Addon>>(() => {
    try {
      const saved = localStorage.getItem('almekawy_custom_addons');
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...ADDONS, ...parsed };
      }
      return ADDONS;
    } catch (e) {
      return ADDONS;
    }
  });

  const handleSavePrices = (updatedProfiles: Record<string, Profile>, updatedAddons: Record<string, Addon>) => {
    setProfiles(updatedProfiles);
    setAddons(updatedAddons);
    void seedCatalogToDb(updatedProfiles, updatedAddons);
    localStorage.setItem('almekawy_custom_profiles', JSON.stringify(updatedProfiles));
    localStorage.setItem('almekawy_custom_addons', JSON.stringify(updatedAddons));
  };

  const handleResetPrices = () => {
    setProfiles(PROFILES);
    setAddons(ADDONS);
    void seedCatalogToDb(PROFILES, ADDONS);
    localStorage.removeItem('almekawy_custom_profiles');
    localStorage.removeItem('almekawy_custom_addons');
  };

  const [activeQuoteId, setActiveQuoteId] = useState<string>(() => Date.now().toString());

  const [customer, setCustomer] = useState<CustomerInfo>(() =>
    createEmptyCustomer(generateQuoteNumber(savedQuotes))
  );

  const [items, setItems] = useState<QuoteItem[]>([
    {
      id: Date.now(),
      title: 'بند رقم 1 (مثال: شباك غرفه)',
      itemType: 'window',
      width: 120,
      height: 120,
      profile: 'newline',
      opening: 'جرار',
      innerType: 'glass',
      glassType: 'أبيض شفاف',
      addons: [],
      quantity: 1
    }
  ]);

  // Persist user's active quote draft & selections into IndexedDB automatically (works offline & survives reload)
  useEffect(() => {
    if (!isDbHydratedRef.current) return;
    const timer = setTimeout(() => {
      void saveDraftQuoteState({
        customer,
        items,
        activeMainTab,
        activeQuoteId,
        updatedAt: Date.now(),
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [customer, items, activeMainTab, activeQuoteId]);

  const addNewItem = () => {
    setActiveMainTab('input');
    setItems([
      ...items,
      {
        id: Date.now(),
        title: `بند رقم ${items.length + 1}`,
        itemType: 'window',
        width: 100,
        height: 100,
        profile: 'newline',
        opening: 'جرار',
        innerType: 'glass',
        glassType: 'أبيض شفاف',
        addons: [],
        quantity: 1
      }
    ]);
  };

  const handleDuplicateItem = (itemToDuplicate: QuoteItem) => {
    setActiveMainTab('input');
    const newId = Date.now();
    const newItem: QuoteItem = {
      ...itemToDuplicate,
      id: newId,
      title: `${itemToDuplicate.title} (نسخة)`,
    };
    setItems(prev => [...prev, newItem]);
  };

  const removeItem = (id: number) => {
    setItems(prev => {
      const remaining = prev.filter(item => item.id !== id);
      if (remaining.length === 0) {
        // If all items removed, reset with 1 default window item
        return [{
          id: Date.now(),
          title: 'شباك 1',
          itemType: 'window',
          width: 100,
          height: 100,
          profile: 'pensa',
          opening: 'جرار',
          innerType: 'glass',
          glassType: 'شفاف 6 مم',
          addons: [],
          quantity: 1
        }];
      }
      return remaining;
    });
  };

  const updateItem = (id: number, field: string, value: any) => {
    setItems(items.map(item => {
      if (item.id === id) {
        let updatedItem = { ...item, [field]: value };
        
        // Logical constraints when switching item type
        if (field === 'itemType') {
          let newAddons = [...item.addons];
          if (value === 'window') {
            // Remove balcony items
            newAddons = newAddons.filter(id => id !== 'skewBalcony1' && id !== 'skewBalcony2');
          } else if (value === 'balcony') {
            // Remove window items
            newAddons = newAddons.filter(id => id !== 'skewWindow1' && id !== 'skewWindow2');
          } else if (value === 'door') {
            // Remove tilt-and-turn (skew) additions, double handle, and pombe
            newAddons = newAddons.filter(id => 
              id !== 'skewWindow1' && 
              id !== 'skewWindow2' && 
              id !== 'skewBalcony1' && 
              id !== 'skewBalcony2' && 
              id !== 'doubleHandle' && 
              id !== 'pombe'
            );
          }
          updatedItem.addons = newAddons;
        }

        // Logical constraints when switching opening mechanism & sash counts (hingePanes)
        if (field === 'opening') {
          if (value !== 'مفصلي') {
            updatedItem.addons = item.addons.filter(id => 
              id !== 'skewWindow1' && 
              id !== 'skewWindow2' && 
              id !== 'skewBalcony1' && 
              id !== 'skewBalcony2'
            );
          } else {
            const currentHinge = item.hingePanes || 'ضلفة';
            if (currentHinge === 'ضلفة') {
              updatedItem.addons = item.addons.filter(id => 
                id !== 'skewWindow2' && 
                id !== 'skewBalcony2' && 
                id !== 'doubleHandle'
              );
            } else if (currentHinge === 'ضلفتين') {
              updatedItem.addons = item.addons.filter(id => 
                id !== 'skewWindow1' && 
                id !== 'skewBalcony1'
              );
            }
          }
        }

        if (field === 'hingePanes') {
          if (item.opening === 'مفصلي') {
            if (value === 'ضلفة') {
              updatedItem.addons = item.addons.filter(id => 
                id !== 'skewWindow2' && 
                id !== 'skewBalcony2' && 
                id !== 'doubleHandle'
              );
            } else if (value === 'ضلفتين') {
              updatedItem.addons = item.addons.filter(id => 
                id !== 'skewWindow1' && 
                id !== 'skewBalcony1'
              );
            }
          }
        }

        // Logical constraints for innerType (Panel vs Glass)
        if (field === 'innerType') {
          if (value === 'panel') {
            // Remove glass-related addons when Panel Only is selected
            updatedItem.addons = item.addons.filter(id => id !== 'doubleGlass' && id !== 'colorGlass');
            updatedItem.glassType = 'بدون زجاج (بنل فقط)';
          } else if ((value === 'glass' || value === 'panel_glass') && item.glassType === 'بدون زجاج (بنل فقط)') {
            updatedItem.glassType = 'أبيض شفاف';
          }
        }
        
        // Logical constraints for add-ons
        if (field === 'addons') {
            const newAddons = [...value];
            if (value.includes('blackout') && item.addons.indexOf('blackout') === -1) {
                const index = newAddons.indexOf('pleated');
                if (index > -1) newAddons.splice(index, 1);
            }
            if (value.includes('pleated') && item.addons.indexOf('pleated') === -1) {
                 const index = newAddons.indexOf('blackout');
                 if (index > -1) newAddons.splice(index, 1);
            }
            if (value.includes('doubleGlass') && item.addons.indexOf('doubleGlass') === -1) {
                 const index = newAddons.indexOf('colorGlass');
                 if (index > -1) newAddons.splice(index, 1);
            }
            if (value.includes('colorGlass') && item.addons.indexOf('colorGlass') === -1) {
                 const index = newAddons.indexOf('doubleGlass');
                 if (index > -1) newAddons.splice(index, 1);
            }
            if (value.includes('skewWindow1') && item.addons.indexOf('skewWindow1') === -1) {
                 const index = newAddons.indexOf('skewWindow2');
                 if (index > -1) newAddons.splice(index, 1);
            }
            if (value.includes('skewWindow2') && item.addons.indexOf('skewWindow2') === -1) {
                 const index = newAddons.indexOf('skewWindow1');
                 if (index > -1) newAddons.splice(index, 1);
            }
            if (value.includes('skewBalcony1') && item.addons.indexOf('skewBalcony1') === -1) {
                 const index = newAddons.indexOf('skewBalcony2');
                 if (index > -1) newAddons.splice(index, 1);
            }
            if (value.includes('skewBalcony2') && item.addons.indexOf('skewBalcony2') === -1) {
                 const index = newAddons.indexOf('skewBalcony1');
                 if (index > -1) newAddons.splice(index, 1);
            }
            updatedItem.addons = newAddons;
        }

        return updatedItem;
      }
      return item;
    }));
  };

  const toggleAddon = (itemId: number, addonId: string) => {
    const item = items.find(i => i.id === itemId);
    if (!item) return;
    
    let newAddons = [...item.addons];
    if (newAddons.includes(addonId)) {
      newAddons = newAddons.filter(a => a !== addonId);
    } else {
      newAddons.push(addonId);
    }
    updateItem(itemId, 'addons', newAddons);
  };

  const calculations = useMemo<CalculationResult>(() => {
    let totalArea = 0;
    let totalPrice = 0;

    const itemsCalculated = items.map(item => {
      const qty = item.quantity || 1;
      const w = item.width || 0;
      const h = item.height || 0;
      let area = (w * h) / 10000;
      
      // Industrial norm: minimum 1m² for both windows and doors
      const minArea = 1.0;
      if (area > 0 && area < minArea) area = minArea; 
      
      totalArea += area * qty;

      let profilePrice = profiles[item.profile]?.price || 0;
      if (item.addons.includes('panda')) {
        profilePrice = profilePrice * 1.5;
      }
      let addonsPrice = 0;
      let flatAddonsPrice = 0;
      
      item.addons.forEach(id => {
        const addon = addons[id];
        if (addon) {
          if (addon.isFlat) {
            flatAddonsPrice += addon.price;
          } else {
            addonsPrice += addon.price;
          }
        }
      });

      let singleItemTotal = (area * (profilePrice + addonsPrice)) + flatAddonsPrice;
      if (item.fixedPrice && item.fixedPrice > 0) {
        singleItemTotal = item.fixedPrice;
      }
      const itemTotal = singleItemTotal * qty;
      totalPrice += itemTotal;

      return { ...item, area, itemTotal, profilePrice, addonsPrice, flatAddonsPrice };
    });

    return { itemsCalculated, totalArea, totalPrice };
  }, [items, profiles, addons]);

  const handleCustomerChange = (field: keyof CustomerInfo, value: any) => {
    setCustomer(prev => ({ ...prev, [field]: value }));
  };

  const handleSaveCurrentQuote = (name: string) => {
    const finalPrice = (() => {
      const val = customer.discountValue || 0;
      const type = customer.discountType || 'cash';
      const notesAmount = customer.notesAmount || 0;
      const additionalNotesSum = customer.additionalNotes?.reduce((sum, n) => sum + (n.amount || 0), 0) || 0;
      const totalNotesAmount = notesAmount + additionalNotesSum;
      const discountAmt = type === 'percentage' ? (calculations.totalPrice * (val / 100)) : val;
      return Math.max(0, calculations.totalPrice - discountAmt + totalNotesAmount);
    })();

    const quoteId = activeQuoteId || Date.now().toString();
    const quoteNumber = customer.quoteNumber?.trim() || generateQuoteNumber(savedQuotes);
    const clonedCustomer = cloneCustomer({ ...customer, quoteNumber });
    const clonedItems = cloneItems(items);

    const newQuote: SavedQuote = {
      id: quoteId,
      quoteNumber,
      name: name,
      customer: clonedCustomer,
      items: clonedItems,
      date: new Date().toLocaleDateString('ar-EG'),
      totalPrice: finalPrice,
    };
    const updated = [newQuote, ...savedQuotes.filter(q => q.id !== newQuote.id)];
    setSavedQuotes(updated);
    setActiveQuoteId(quoteId);
    if (!customer.quoteNumber) {
      setCustomer((prev) => ({ ...prev, quoteNumber }));
    }
    lastSavedSignatureRef.current = getQuoteSignature(clonedCustomer, clonedItems);

    void upsertQuoteInDb(newQuote);
    try {
      localStorage.setItem('almekawy_saved_quotes', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }

    // Enqueue in IndexedDB Offline Sync Queue (syncs immediately if online, or queued safely until reconnect)
    void queueQuoteUpsert(newQuote);

    // Also automatically register or update customer in local + offline queue
    if (customer.name?.trim()) {
      void handleSaveCustomer({
        name: customer.name.trim(),
        phone: (customer.phone || '').trim(),
        address: (customer.address || '').trim(),
      });
    }
  };

  const handleSaveCustomer = async (data: { name: string; phone: string; address?: string; notes?: string }) => {
    const saved = buildDeterministicCustomerRecord(data);
    setSavedCustomers(prev => {
      const cleanTarget = normalizePhoneNumber(saved.phone);
      const filtered = prev.filter(c => {
        const cClean = normalizePhoneNumber(c.phone);
        const samePhone = cleanTarget.length >= 7 && cClean.length >= 7 && cleanTarget === cClean;
        const sameId = c.id === saved.id;
        return !samePhone && !sameId;
      });
      const updated = [saved, ...filtered];
      try {
        localStorage.setItem('almekawy_saved_customers', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    await upsertCustomerInDb(saved);
    await queueCustomerUpsert(saved);
  };

  const handleDeleteCustomer = async (id: string) => {
    setSavedCustomers(prev => {
      const updated = prev.filter(c => c.id !== id);
      try {
        localStorage.setItem('almekawy_saved_customers', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    await deleteCustomerInDb(id);
    await queueCustomerDelete(id);
  };

  const handleSelectCustomer = (selected: SavedCustomer) => {
    setCustomer(prev => ({
      ...prev,
      name: selected.name,
      phone: selected.phone,
      address: selected.address || prev.address,
    }));
    setActiveMainTab('input');
  };

  const handleSaveCustomerFromForm = async () => {
    if (!customer.name?.trim() || !customer.phone?.trim()) return;
    await handleSaveCustomer({
      name: customer.name.trim(),
      phone: customer.phone.trim(),
      address: customer.address?.trim() || '',
    });
  };

  const handleLoadQuote = (quote: SavedQuote) => {
    const quoteNumber =
      quote.quoteNumber ||
      quote.customer?.quoteNumber ||
      generateQuoteNumber(savedQuotes);
    const clonedCustomer = cloneCustomer({
      ...quote.customer,
      quoteNumber,
    });
    const clonedItems = cloneItems(Array.isArray(quote.items) ? quote.items : []);

    setActiveQuoteId(quote.id);
    setCustomer(clonedCustomer);
    setItems(clonedItems);
    setActiveMainTab('input');
    lastSavedSignatureRef.current = getQuoteSignature(clonedCustomer, clonedItems);

    void saveDraftQuoteState({
      customer: clonedCustomer,
      items: clonedItems,
      activeMainTab: 'input',
      activeQuoteId: quote.id,
      updatedAt: Date.now(),
    });
  };

  const handleDeleteQuote = (id: string) => {
    const updated = savedQuotes.filter(q => q.id !== id);
    setSavedQuotes(updated);
    void deleteQuoteInDb(id);
    try {
      localStorage.setItem('almekawy_saved_quotes', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }

    void queueQuoteDelete(id);
  };

  const handleSaveQuoteAuto = () => {
    const defaultName = customer.name?.trim() 
      ? `عرض سعر - ${customer.name.trim()}`
      : `عرض سعر ${customer.quoteNumber ? `(${customer.quoteNumber})` : 'تلقائي'} - ${new Date().toLocaleDateString('ar-EG')} ${new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`;
    handleSaveCurrentQuote(defaultName);
  };

  const toggleItemCollapse = (id: number) => {
    setCollapsedItemIds(prev => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem('almekawy_collapsed_items', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const collapseAllItems = () => {
    const next: Record<number, boolean> = {};
    items.forEach(item => {
      next[item.id] = true;
    });
    setCollapsedItemIds(next);
    try {
      localStorage.setItem('almekawy_collapsed_items', JSON.stringify(next));
    } catch {}
  };

  const expandAllItems = () => {
    setCollapsedItemIds({});
    try {
      localStorage.setItem('almekawy_collapsed_items', JSON.stringify({}));
    } catch {}
  };

  const allItemsCollapsed = items.length > 0 && items.every(item => Boolean(collapsedItemIds[item.id]));
  const someItemsCollapsed = items.some(item => Boolean(collapsedItemIds[item.id]));

  const handlePrint = () => {
    setActiveMainTab('quote');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeNewQuote = () => {
    const existingIds = new Set(savedQuotes.map((q) => q.id));
    existingIds.add(activeQuoteId);
    let numericId = Date.now();
    while (existingIds.has(numericId.toString())) {
      numericId += 1;
    }
    const nextId = numericId.toString();

    const nextQuoteNumber = generateQuoteNumber(savedQuotes, [
      customer.quoteNumber || '',
    ]);
    const freshCustomer = createEmptyCustomer(nextQuoteNumber);
    const freshItems: QuoteItem[] = [];

    setActiveQuoteId(nextId);
    setCustomer(freshCustomer);
    setItems(freshItems);
    setActiveMainTab('input');
    setIsNewQuoteModalOpen(false);
    lastSavedSignatureRef.current = getQuoteSignature(freshCustomer, freshItems);

    // Immediately persist the empty quote draft state so reload or offline keeps the fresh empty quote
    void saveDraftQuoteState({
      customer: freshCustomer,
      items: freshItems,
      activeMainTab: 'input',
      activeQuoteId: nextId,
      updatedAt: Date.now(),
    });

    setNewQuoteNotice(`تم فتح عرض سعر جديد فارغ برقم ${nextQuoteNumber}`);
    setTimeout(() => {
      setNewQuoteNotice((prev) =>
        prev?.includes(nextQuoteNumber) ? null : prev
      );
    }, 3500);

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNewQuote = () => {
    const isQuoteEmpty =
      items.length === 0 &&
      !customer.name?.trim() &&
      !customer.phone?.trim() &&
      !customer.address?.trim() &&
      !customer.deliveryDate?.trim() &&
      !(customer.discountValue && customer.discountValue > 0) &&
      !customer.notes?.trim() &&
      !(customer.notesAmount && customer.notesAmount !== 0) &&
      (!customer.additionalNotes || customer.additionalNotes.length === 0);

    const isUntouchedDefaultPlaceholder =
      items.length === 1 &&
      items[0].title === 'بند رقم 1 (مثال: شباك غرفه)' &&
      items[0].width === 120 &&
      items[0].height === 120 &&
      items[0].addons.length === 0 &&
      !customer.name?.trim() &&
      !customer.phone?.trim() &&
      !customer.address?.trim() &&
      !customer.deliveryDate?.trim() &&
      !(customer.discountValue && customer.discountValue > 0) &&
      !customer.notes?.trim() &&
      !(customer.notesAmount && customer.notesAmount !== 0) &&
      (!customer.additionalNotes || customer.additionalNotes.length === 0);

    if (isQuoteEmpty || isUntouchedDefaultPlaceholder) {
      executeNewQuote();
      return;
    }

    const currentSignature = getQuoteSignature(customer, items);
    if (
      lastSavedSignatureRef.current &&
      currentSignature === lastSavedSignatureRef.current
    ) {
      // Current quote is already saved with no unsaved edits — open fresh empty quote immediately
      executeNewQuote();
      return;
    }

    // Current quote has unsaved data/edits — open in-app confirmation modal (safe inside iframes)
    setIsNewQuoteModalOpen(true);
  };

  return (
    <div className={`min-h-screen ${theme === 'dark' ? 'dark-mode' : ''} bg-[#F8F9FA] text-[#1A1A1A] font-sans selection:bg-yellow-200 selection:text-[#0F172A] transition-colors duration-300`} dir="rtl">
      {/* 1. Ground-up Mobile-Dedicated View (Mobile Only < md) */}
      <MobileView
        customer={customer}
        items={items}
        calculations={calculations}
        profiles={profiles}
        addons={addons}
        savedQuotes={savedQuotes}
        savedCustomers={savedCustomers}
        theme={theme}
        onToggleTheme={toggleTheme}
        handleCustomerChange={handleCustomerChange}
        updateItem={updateItem}
        removeItem={removeItem}
        addNewItem={addNewItem}
        toggleAddon={toggleAddon}
        handleSaveQuoteAuto={handleSaveQuoteAuto}
        handleSaveCurrentQuote={handleSaveCurrentQuote}
        onOpenDevSettings={() => setIsDevModalOpen(true)}
        onOpenSavedQuotes={() => setPasswordTarget('quotes')}
        onOpenCustomers={() => setPasswordTarget('customers')}
        onOpenQr={() => setIsQrModalOpen(true)}
        handlePrint={handlePrint}
        activeMainTab={activeMainTab}
        setActiveMainTab={setActiveMainTab}
        formatCurrency={formatCurrency}
        handleSelectCustomer={handleSelectCustomer}
        handleSaveCustomerFromForm={handleSaveCustomerFromForm}
        onDuplicateItem={handleDuplicateItem}
        syncStatus={syncStatus}
        onSyncNow={syncStatus.triggerManualSync}
        collapsedItemIds={collapsedItemIds}
        onToggleItemCollapse={toggleItemCollapse}
        onCollapseAllItems={collapseAllItems}
        onExpandAllItems={expandAllItems}
        onNewQuote={handleNewQuote}
      />

      {/* 2. Desktop-Dedicated View (Desktop Layout >= md, also active for @media print across all viewports) */}
      <div className="hidden md:block print:block pb-24 md:pb-0">
        <Header 
          onOpenDevSettings={() => setIsDevModalOpen(true)} 
          theme={theme}
          onToggleTheme={toggleTheme}
          savedQuotesCount={savedQuotes.length}
          onOpenSavedQuotes={() => setPasswordTarget('quotes')}
          onSaveQuoteAuto={handleSaveQuoteAuto}
          customersCount={savedCustomers.length}
          onOpenCustomers={() => setPasswordTarget('customers')}
          syncStatus={syncStatus}
          onSyncNow={syncStatus.triggerManualSync}
        />

        <main className={activeMainTab === 'quote' ? 'w-full max-w-full mx-auto px-0 py-4' : 'max-w-5xl mx-auto px-4 py-12'}>
          {activeMainTab === 'input' && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-3xl border-2 border-slate-200 border-r-8 border-r-[#0F172A] p-8 mb-12 print:hidden overflow-hidden relative shadow-sm"
            >
              <h2 className="text-2xl font-display font-black text-[#0F172A] mb-4 flex items-center gap-3">
                <Calculator className="text-[#0F172A]" size={26} />
                بوابة المكاوي هوم للتسعير التفاعلي
              </h2>
              <p className="text-slate-500 leading-relaxed text-base max-w-3xl">
                أدخل مقاسات الفتحات لديك (العرض والارتفاع بالسنتيمتر)، ثم اختر نوع القطاع والإضافات التي ترغب بها لكل بند. سيقوم النظام تلقائياً بحساب المساحات (المتر المربع) وعرض التكلفة الإجمالية بدقة وبشفافية تامة.
              </p>
            </motion.div>
          )}

          {/* Navigation Tabs for adjacent pages view */}
          <div className="px-4 print:hidden">
            <div className={`flex bg-slate-200/60 p-1.5 rounded-2xl ${activeMainTab === 'quote' ? 'mb-4' : 'mb-8'} max-w-xl mx-auto border border-slate-200/80 shadow-inner relative justify-between gap-1.5`}>
            <button
              onClick={() => setActiveMainTab('input')}
              className={`flex-1 py-3 px-3 sm:px-5 rounded-xl font-black text-sm transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer relative z-10 select-none ${
                activeMainTab === 'input'
                  ? 'bg-[#0F172A] text-[#FACC15] shadow-md shadow-slate-900/10'
                  : 'text-slate-600 hover:text-[#0F172A] hover:bg-slate-200'
              }`}
            >
              <Calculator size={18} />
              <span>بيانات العميل وحساب البنود</span>
            </button>
            <button
              onClick={() => setActiveMainTab('quote')}
              className={`flex-1 py-3 px-3 sm:px-5 rounded-xl font-black text-sm transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer relative z-10 select-none ${
                activeMainTab === 'quote'
                  ? 'bg-[#0F172A] text-[#FACC15] shadow-md shadow-slate-900/10'
                  : 'text-slate-600 hover:text-[#0F172A] hover:bg-slate-200'
              }`}
            >
              <FileText size={18} />
              <span>عرض السعر التفصيلي (PDF)</span>
            </button>
            </div>
          </div>

          <div className={activeMainTab === 'input' ? 'block' : 'hidden print:hidden'}>
            <PricingTable profiles={profiles} addons={addons} />

            <CustomerForm 
              customer={customer} 
              onChange={handleCustomerChange} 
              savedCustomers={savedCustomers}
              onOpenCustomersModal={() => setPasswordTarget('customers')}
              onSaveCustomerToDirectory={handleSaveCustomerFromForm}
              onSelectCustomer={handleSelectCustomer}
              onNewQuote={handleNewQuote}
            />

            {calculations.itemsCalculated.length > 0 && (
              <div className="flex items-center justify-between gap-3 mb-4 px-1 print:hidden">
                <div className="flex items-center gap-2.5">
                  <span className="bg-[#0F172A] text-[#FACC15] text-xs font-black px-3 py-1.5 rounded-xl shadow-xs">
                    {calculations.itemsCalculated.length} {calculations.itemsCalculated.length === 1 ? 'بند' : 'بنود'}
                  </span>
                  <h3 className="text-sm font-black text-[#0F172A]">قائمة بنود التسعير</h3>
                </div>
                <div className="flex items-center gap-2">
                  {!allItemsCollapsed && (
                    <button
                      type="button"
                      onClick={collapseAllItems}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-[#0F172A] border border-slate-200 text-xs font-black flex items-center gap-1.5 shadow-2xs transition cursor-pointer active:scale-95"
                    >
                      <ChevronsUp size={15} />
                      <span>تصغير الكل</span>
                    </button>
                  )}
                  {someItemsCollapsed && (
                    <button
                      type="button"
                      onClick={expandAllItems}
                      className="px-3 py-1.5 rounded-xl bg-[#0F172A] hover:bg-black text-[#FACC15] text-xs font-black flex items-center gap-1.5 shadow-2xs transition cursor-pointer active:scale-95"
                    >
                      <ChevronsDown size={15} />
                      <span>توسيع الكل</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-6 print:hidden">
              {calculations.itemsCalculated.length === 0 ? (
                <div className="bg-white rounded-3xl border-2 border-dashed border-slate-300 p-10 text-center space-y-3 shadow-xs">
                  <p className="text-lg font-black text-[#0F172A]">عرض السعر الحالي فارغ تماماً</p>
                  <p className="text-sm font-bold text-slate-500 max-w-md mx-auto">
                    تم تصفير جميع البنود والمساحات والخصومات. أدخل بيانات العميل بالأعلى ثم اضغط «إضافة بند جديد» لبدء الحساب.
                  </p>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {calculations.itemsCalculated.map((item, index) => (
                    <ItemCard 
                      key={item.id}
                      item={item}
                      index={index}
                      updateItem={updateItem}
                      removeItem={removeItem}
                      toggleAddon={toggleAddon}
                      formatCurrency={formatCurrency}
                      profiles={profiles}
                      addons={addons}
                      isCollapsed={Boolean(collapsedItemIds[item.id])}
                      onToggleCollapse={toggleItemCollapse}
                    />
                  ))}
                </AnimatePresence>
              )}
            </div>

            <div className="mt-10 flex justify-center print:hidden">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={addNewItem}
                className="hidden md:flex items-center gap-3 bg-[#0F172A] hover:bg-black text-white px-10 py-5 rounded-2xl font-black text-xl shadow-lg transition-all w-full md:w-auto justify-center cursor-pointer"
              >
                <Plus size={28} />
                إضافة بند جديد (شباك / باب)
              </motion.button>
            </div>

            <SummaryBox 
              calculations={calculations}
              customer={customer}
              onChange={handleCustomerChange}
              formatCurrency={formatCurrency}
              handlePrint={handlePrint}
            />
          </div>

          <div className={activeMainTab === 'quote' ? 'block' : 'hidden print:block'}>
            <ErrorBoundary context="DetailedQuoteView" fallbackTitle="تعذر عرض معاينة عرض السعر">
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
            </ErrorBoundary>
          </div>

          {activeMainTab === 'input' && (
            <div className="print:hidden">
              <Features />
            </div>
          )}

          <footer className="max-w-5xl mx-auto px-4 mt-20 text-center text-slate-400 text-sm print:hidden border-t border-slate-200/65 pt-10 pb-8 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex flex-col md:flex-row items-center gap-4">
              <p className="font-extrabold tracking-wide text-xs text-slate-400">© {new Date().getFullYear()} AL-MAKKAWI HOME • ALL RIGHTS RESERVED</p>
              <button
                type="button"
                onClick={() => setIsQrModalOpen(true)}
                className="px-3.5 py-1.5 bg-[#0F172A]/5 hover:bg-[#FACC15] hover:text-[#0F172A] text-[#0F172A] border border-slate-200 hover:border-transparent transition-all duration-200 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm hover:shadow active:scale-95 cursor-pointer"
              >
                <QrCode size={13} />
                <span>رمز الاستجابة السريعة (QR)</span>
              </button>
            </div>
            <div className="flex gap-4 text-xs font-black uppercase text-[#0F172A]">
              <span>خامات معتمدة</span>
              <span>•</span>
              <span>تركيب احترافي</span>
              <span>•</span>
              <span>معاينة مجانية</span>
            </div>
          </footer>
        </main>
      </div>

      {/* Shared Dialog Modals across Mobile and Desktop */}
      <AnimatePresence>
        {isQrModalOpen && (
          <QrModal isOpen={isQrModalOpen} onClose={() => setIsQrModalOpen(false)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isDevModalOpen && (
          <DevSettingsModal
            isOpen={isDevModalOpen}
            onClose={() => setIsDevModalOpen(false)}
            profiles={profiles}
            addons={addons}
            onSavePrices={handleSavePrices}
            onResetPrices={handleResetPrices}
            isOnline={syncStatus.isOnline}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isSavedQuotesModalOpen && (
          <SavedQuotesModal
            isOpen={isSavedQuotesModalOpen}
            onClose={() => setIsSavedQuotesModalOpen(false)}
            savedQuotes={savedQuotes}
            onSaveCurrent={handleSaveCurrentQuote}
            onLoadQuote={handleLoadQuote}
            onDeleteQuote={handleDeleteQuote}
            currentCustomerName={customer.name}
            formatCurrency={formatCurrency}
            onRefresh={fetchQuotesFromAllSources}
            isOnline={syncStatus.isOnline}
            queuedEntityIds={syncStatus.queuedEntityIds}
            onNewQuote={handleNewQuote}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isNewQuoteModalOpen && (
          <NewQuoteConfirmModal
            isOpen={isNewQuoteModalOpen}
            currentQuoteNumber={customer.quoteNumber}
            currentCustomerName={customer.name}
            itemsCount={items.length}
            onSaveAndNew={() => {
              handleSaveQuoteAuto();
              executeNewQuote();
            }}
            onDiscardAndNew={() => {
              executeNewQuote();
            }}
            onCancel={() => setIsNewQuoteModalOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {newQuoteNotice && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0F172A] text-[#FACC15] border-2 border-[#FACC15] px-4 py-2.5 rounded-2xl shadow-xl font-black text-xs sm:text-sm flex items-center gap-2 print:hidden whitespace-nowrap"
          >
            <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
            <span>{newQuoteNotice}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isCustomersModalOpen && (
          <CustomersModal
            isOpen={isCustomersModalOpen}
            onClose={() => setIsCustomersModalOpen(false)}
            customers={savedCustomers}
            onSelectCustomer={handleSelectCustomer}
            onSaveCustomer={handleSaveCustomer}
            onDeleteCustomer={handleDeleteCustomer}
            onRefresh={fetchCustomersFromAllSources}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {passwordTarget && (
          <PasswordModal
            isOpen={Boolean(passwordTarget)}
            onClose={() => setPasswordTarget(null)}
            onSuccess={() => {
              const target = passwordTarget;
              setPasswordTarget(null);
              if (target === 'quotes') {
                fetchQuotesFromAllSources();
                setIsSavedQuotesModalOpen(true);
              } else if (target === 'customers') {
                fetchCustomersFromAllSources();
                setIsCustomersModalOpen(true);
              }
            }}
            requiredPassword="662006"
          />
        )}
      </AnimatePresence>

      {activeMainTab === 'input' && (
        <AiMekawyChat
          isOnline={syncStatus.isOnline}
          profiles={profiles}
          addons={addons}
        />
      )}

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body { background-color: white !important; }
          .print\\:hidden { display: none !important; }
          input[type="number"], input[type="text"], select {
            -webkit-appearance: none;
            -moz-appearance: none;
            appearance: none;
            background: transparent;
          }
        }
      `}} />
    </div>
  );
}
