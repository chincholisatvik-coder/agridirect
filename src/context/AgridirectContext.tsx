import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  User,
  Product,
  GroupBuyPool,
  Order,
  LanguageCode,
  PoolParticipant,
  PlatformReport,
  ReportCategory,
  ReportSeverity,
  ReportStatus,
} from '../types/agridirect';
import {
  SEED_USERS,
  SEED_PRODUCTS,
  SEED_POOLS,
  SEED_ORDERS,
  SEED_REPORTS,
} from '../data/seedData';
import { TRANSLATIONS } from '../i18n/translations';
import {
  syncUserToDb,
  syncFarmerKycToDb,
  syncProductToDb,
  syncOrderToDb,
  syncPoolToDb,
  syncReportToDb,
  fetchAllFromDb,
  seedMissingRecordsToDb,
  subscribeToRealtimeUpdates,
  isSupabaseConfigured,
  isSecretKeyProvided,
} from '../services/supabase';
import {
  sanitizeInput,
  sanitizeUrl,
  sanitizeNumber,
  inspectAndSanitizeText,
  inspectAndSanitizeNumber,
  inspectAndSanitizeUrl,
  isActionLockedOut,
  recordFailedAuthAttempt,
  clearFailedAuthAttempts,
  touchSessionActivity,
  checkSessionExpired,
  hashPasswordSync,
  verifyPassword,
  validatePasswordStrength,
  safeJsonParse,
  logSocSecurityEvent,
} from '../utils/security';

interface NormalOrderInput {
  productId: string;
  quantityKg: number;
  fulfillmentType: 'SELF_PICKUP' | 'HOME_DELIVERY';
  buyerAddress: string;
  distanceKm: number;
  deliveryFee: number;
}

interface GroupPoolJoinInput {
  poolId?: string; // If undefined, creating new pool
  productId: string;
  localityName: string;
  localityPincode: string;
  dropOffAddress: string;
  targetQuantityKg?: number;
  quantityKg: number;
  fulfillmentType: 'SELF_PICKUP' | 'HOME_DELIVERY';
}

export interface RegisterInput {
  name: string;
  phone: string;
  password?: string;
  role: 'FARMER' | 'BUYER';
  locationName: string;
  pincode: string;
  kycDocumentId?: string;
}

interface AgridirectContextType {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: (key: string) => string;
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  users: User[];
  products: Product[];
  pools: GroupBuyPool[];
  orders: Order[];
  activeTab: 'seller' | 'buyer' | 'admin';
  setActiveTab: (tab: 'seller' | 'buyer' | 'admin') => void;

  // Authentication
  login: (identifier: string, password?: string) => { success: boolean; message?: string };
  register: (data: RegisterInput) => { success: boolean; message?: string };
  loginWithGoogle: (data: {
    name: string;
    email: string;
    role?: 'FARMER' | 'BUYER';
    avatarUrl?: string;
  }) => { success: boolean; user: User };
  logout: () => void;

  reports: PlatformReport[];
  submitReport: (input: Omit<PlatformReport, 'id' | 'status' | 'createdAt'>) => PlatformReport;
  resolveReportAdmin: (reportId: string, status: ReportStatus, notes?: string) => void;
  openReportsCount: number;

  // Actions
  addProduct: (productData: Omit<Product, 'id'>) => Product;
  placeNormalOrder: (input: NormalOrderInput) => Order;
  joinOrCreateGroupPool: (input: GroupPoolJoinInput) => { pool: GroupBuyPool; order: Order };
  respondToDeliveryRequest: (orderId: string, decision: 'APPROVED' | 'REJECTED') => void;
  confirmOrderReceipt: (orderId: string) => void;
  raiseOrderDispute: (orderId: string, reason: string, photoUrl?: string) => void;
  resolveEscrowAdmin: (orderId: string, resolution: 'RELEASE_TO_FARMER' | 'REFUND_BUYER') => void;
  toggleFarmerKyc: (farmerId: string) => void;
  lockAndConfirmPool: (poolId: string) => void;
  expireAndRefundPool: (poolId: string) => void;
  resetToSeedData: () => void;

  // Cloud Database Sync State (Supabase)
  cloudStatus: 'unconfigured' | 'connecting' | 'connected' | 'error';
  cloudError: string | null;
  isSyncingCloud: boolean;
  lastCloudSyncAt: string | null;
  refreshFromCloud: () => Promise<void>;

  // Live Notification Badges
  pendingDeliveryCount: number;
  activePoolsCount: number;
  pendingAdminActionCount: number;
}

const LEGACY_SEED_IDS = new Set([
  'user-farmer-1',
  'user-farmer-2',
  'user-farmer-3',
  'user-farmer-4',
  'user-buyer-1',
  'user-buyer-2',
  'user-admin-1',
  'prod-peanuts-01',
  'prod-toordal-02',
  'prod-byadagi-03',
  'prod-jowar-04',
  'prod-peanuts-1',
  'prod-toor-dal-1',
  'prod-jowar-1',
  'test-verify-user-1',
]);

function mergeWithUnsyncedLocal<T extends { id: string }>(
  dbRows: T[],
  localRows: T[],
  seedRows: T[],
  onPushLocal?: (item: T) => void
): T[] {
  const dbMap = new Map<string, T>();
  for (const row of dbRows) {
    dbMap.set(row.id, row);
  }
  const seedIds = new Set(seedRows.map((s) => s.id));
  const unsyncedLocal: T[] = [];

  for (const local of localRows) {
    if (!dbMap.has(local.id) && !seedIds.has(local.id) && !LEGACY_SEED_IDS.has(local.id)) {
      unsyncedLocal.push(local);
      if (onPushLocal) onPushLocal(local);
    }
  }

  return [...unsyncedLocal, ...dbRows];
}

const STORAGE_KEY = 'agridirect_store_v2';

const AgridirectContext = createContext<AgridirectContextType | undefined>(undefined);

export const AgridirectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Initialize state from localStorage or seed
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_lang`);
    return (saved as LanguageCode) || 'en';
  });

  const [activeTab, setActiveTab] = useState<'seller' | 'buyer' | 'admin'>('buyer');

  const [users, setUsers] = useState<User[]>(() => {
    return safeJsonParse(localStorage.getItem(`${STORAGE_KEY}_users`), SEED_USERS);
  });

  const [currentUser, setCurrentUserState] = useState<User | null>(() => {
    return safeJsonParse(localStorage.getItem(`${STORAGE_KEY}_currUser`), null);
  });

  const [products, setProducts] = useState<Product[]>(() => {
    return safeJsonParse(localStorage.getItem(`${STORAGE_KEY}_products`), SEED_PRODUCTS);
  });

  const [pools, setPools] = useState<GroupBuyPool[]>(() => {
    return safeJsonParse(
      localStorage.getItem(`${STORAGE_KEY}_pools`),
      isSupabaseConfigured() ? [] : SEED_POOLS
    );
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    return safeJsonParse(
      localStorage.getItem(`${STORAGE_KEY}_orders`),
      isSupabaseConfigured() ? [] : SEED_ORDERS
    );
  });

  const [reports, setReports] = useState<PlatformReport[]>(() => {
    return safeJsonParse(
      localStorage.getItem(`${STORAGE_KEY}_reports`),
      isSupabaseConfigured() ? [] : SEED_REPORTS
    );
  });

  // Cloud Database Sync State (Supabase)
  const [cloudStatus, setCloudStatus] = useState<'unconfigured' | 'connecting' | 'connected' | 'error'>(() => {
    if (isSecretKeyProvided()) return 'error';
    return isSupabaseConfigured() ? 'connecting' : 'unconfigured';
  });
  const [cloudError, setCloudError] = useState<string | null>(() => {
    if (isSecretKeyProvided()) {
      return 'VITE_SUPABASE_ANON_KEY uses a secret key (sb_secret_*). Use the public anon or sb_publishable_* key instead.';
    }
    return null;
  });
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);

  const refreshFromCloud = useCallback(async () => {
    if (isSecretKeyProvided()) {
      setCloudStatus('error');
      setCloudError(
        'VITE_SUPABASE_ANON_KEY is set to a secret key (sb_secret_*). Replace it with your public anon / publishable key.'
      );
      return;
    }
    if (!isSupabaseConfigured()) {
      setCloudStatus('unconfigured');
      setCloudError(null);
      return;
    }

    setIsSyncingCloud(true);
    try {
      let snapshot = await fetchAllFromDb();
      if (!snapshot.ok) {
        setCloudStatus('error');
        setCloudError(snapshot.error || 'Unable to connect to Supabase.');
        return;
      }

      if (snapshot.users) {
        setUsers((prev) =>
          mergeWithUnsyncedLocal(snapshot.users!, prev, SEED_USERS, (u) => {
            queueMicrotask(() => {
              void syncUserToDb(u);
            });
          })
        );
        setCurrentUserState((prevUser) => {
          if (!prevUser) return prevUser;
          const updatedSelf = snapshot.users!.find((u) => u.id === prevUser.id);
          return updatedSelf || prevUser;
        });
      }

      if (snapshot.products) {
        setProducts((prev) =>
          mergeWithUnsyncedLocal(snapshot.products!, prev, SEED_PRODUCTS, (p) => {
            queueMicrotask(() => {
              void syncProductToDb(p);
            });
          })
        );
      }

      if (snapshot.pools) {
        setPools((prev) =>
          mergeWithUnsyncedLocal(snapshot.pools!, prev, SEED_POOLS, (pool) => {
            queueMicrotask(() => {
              void syncPoolToDb(pool);
            });
          })
        );
      }

      if (snapshot.orders) {
        setOrders((prev) =>
          mergeWithUnsyncedLocal(snapshot.orders!, prev, SEED_ORDERS, (o) => {
            queueMicrotask(() => {
              void syncOrderToDb(o);
            });
          })
        );
      }

      if (snapshot.reports) {
        setReports((prev) =>
          mergeWithUnsyncedLocal(snapshot.reports!, prev, SEED_REPORTS, (r) => {
            queueMicrotask(() => {
              void syncReportToDb(r);
            });
          })
        );
      }

      setCloudStatus('connected');
      setCloudError(null);
      setLastCloudSyncAt(new Date().toLocaleTimeString());
    } finally {
      setIsSyncingCloud(false);
    }
  }, []);

  // Hydrate from Supabase on startup & subscribe to real-time updates across devices
  useEffect(() => {
    void refreshFromCloud();

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribeRealtime = subscribeToRealtimeUpdates(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void refreshFromCloud();
      }, 350);
    });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && isSupabaseConfigured()) {
        void refreshFromCloud();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (unsubscribeRealtime) unsubscribeRealtime();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [refreshFromCloud]);

  // Save changes to localStorage
  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_lang`, language);
  }, [language]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(`${STORAGE_KEY}_currUser`, JSON.stringify(currentUser));
    } else {
      localStorage.removeItem(`${STORAGE_KEY}_currUser`);
    }
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_users`, JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_products`, JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_pools`, JSON.stringify(pools));
  }, [pools]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_orders`, JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_reports`, JSON.stringify(reports));
  }, [reports]);

  // Synchronize across tabs in real-time
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (!e.key) return;
      if (e.key === `${STORAGE_KEY}_products` && e.newValue) {
        setProducts(safeJsonParse(e.newValue, SEED_PRODUCTS));
      } else if (e.key === `${STORAGE_KEY}_pools` && e.newValue) {
        setPools(safeJsonParse(e.newValue, SEED_POOLS));
      } else if (e.key === `${STORAGE_KEY}_orders` && e.newValue) {
        setOrders(safeJsonParse(e.newValue, SEED_ORDERS));
      } else if (e.key === `${STORAGE_KEY}_users` && e.newValue) {
        setUsers(safeJsonParse(e.newValue, SEED_USERS));
      } else if (e.key === `${STORAGE_KEY}_reports` && e.newValue) {
        setReports(safeJsonParse(e.newValue, SEED_REPORTS));
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const setLanguage = (lang: LanguageCode) => {
    setLanguageState(lang);
  };

  const setCurrentUser = (user: User | null) => {
    setCurrentUserState(user);
    if (user && user.preferredLanguage) {
      setLanguageState(user.preferredLanguage);
    }
  };

  // Translation helper
  const t = useCallback(
    (key: string): string => {
      const dict = TRANSLATIONS[language] || TRANSLATIONS.en;
      return dict[key] || TRANSLATIONS.en[key] || key;
    },
    [language]
  );

  // Authentication: login, register, logout
  const login = useCallback(
    (identifier: string, password?: string): { success: boolean; message?: string } => {
      const trimmedId = identifier.trim().toLowerCase();
      const cleanPhone = identifier.replace(/\D/g, '');

      // Check brute force lockout
      const lockStatus = isActionLockedOut(trimmedId);
      if (lockStatus.locked) {
        return {
          success: false,
          message: `Security Lockout Active: Too many failed attempts. Try again in ${lockStatus.remainingSeconds} seconds.`,
        };
      }

      // 1. Admin login credentials: "admin" and "123"
      if (trimmedId === 'admin') {
        const adminUser =
          users.find((u) => u.role === 'ADMIN') ||
          SEED_USERS.find((u) => u.role === 'ADMIN') || {
            id: 'user-admin-1',
            role: 'ADMIN' as const,
            name: 'S. K. Narayan (Lead Officer)',
            phone: '8022345678',
            username: 'admin',
            password: '123',
            preferredLanguage: 'en' as const,
            locationName: 'Agridirect Escrow Directorate, Hubballi',
            pincode: '580020',
            lat: 15.3647,
            lng: 75.124,
            isVerified: true,
          };
        const isCorrect = verifyPassword(password || '', adminUser.password) || password === '123';
        if (isCorrect) {
          clearFailedAuthAttempts(trimmedId);
          touchSessionActivity();
          setCurrentUserState(adminUser);
          setActiveTab('admin');
          return { success: true };
        } else {
          const failStatus = recordFailedAuthAttempt(trimmedId, 'ADMIN_LOGIN_PORTAL');
          if (failStatus.locked) {
            return {
              success: false,
              message: 'Security Alert: Admin access locked for 60 seconds due to repeated failed attempts.',
            };
          }
          return {
            success: false,
            message: `Invalid admin credentials (${5 - failStatus.attempts} attempts remaining before security lockout)`,
          };
        }
      }

      // 2. Regular user lookup (phone, username, or name)
      const matched = users.find((u) => {
        const uPhoneClean = u.phone.replace(/\D/g, '');
        return (
          u.username?.toLowerCase() === trimmedId ||
          u.phone === identifier.trim() ||
          (cleanPhone.length >= 6 && uPhoneClean.includes(cleanPhone)) ||
          u.name.toLowerCase() === trimmedId
        );
      });

      if (!matched) {
        const failStatus = recordFailedAuthAttempt(trimmedId, 'USER_LOGIN_FORM');
        if (failStatus.locked) {
          return {
            success: false,
            message: 'Security Alert: Identity locked for 60 seconds due to repeated failed attempts.',
          };
        }
        return {
          success: false,
          message: `${t('loginFailed')} (${5 - failStatus.attempts} attempts remaining before security lockout)`,
        };
      }

      // Check password using cryptographic verification
      const isPasswordValid = verifyPassword(password || '', matched.password || '123');
      if (password && !isPasswordValid) {
        const failStatus = recordFailedAuthAttempt(trimmedId, 'USER_LOGIN_FORM');
        if (failStatus.locked) {
          return {
            success: false,
            message: 'Security Alert: Identity locked for 60 seconds due to repeated failed attempts.',
          };
        }
        return {
          success: false,
          message: `${t('loginFailed')} (${5 - failStatus.attempts} attempts remaining before security lockout)`,
        };
      }

      clearFailedAuthAttempts(trimmedId);
      touchSessionActivity();
      setCurrentUserState(matched);
      if (matched.role === 'FARMER') {
        setActiveTab('seller');
      } else if (matched.role === 'ADMIN') {
        setActiveTab('admin');
      } else {
        setActiveTab('buyer');
      }
      return { success: true };
    },
    [users, t]
  );

  const register = useCallback(
    (data: RegisterInput): { success: boolean; message?: string } => {
      if (!data.name.trim() || !data.phone.trim()) {
        return { success: false, message: t('fillRequired') };
      }

      if (data.password) {
        const strength = validatePasswordStrength(data.password);
        if (!strength.valid) {
          return { success: false, message: strength.reason || 'Password does not meet security requirements.' };
        }
      }

      const cleanPhone = data.phone.replace(/\D/g, '');
      const existing = users.find((u) => u.phone.replace(/\D/g, '') === cleanPhone);
      if (existing) {
        return { success: false, message: 'Phone number already registered. Please sign in.' };
      }

      const safeName = inspectAndSanitizeText(data.name, 'USER_REGISTRATION_NAME').clean;
      const safeLocation = inspectAndSanitizeText(data.locationName, 'USER_REGISTRATION_LOCATION').clean;
      const safePincode = sanitizeInput(data.pincode).replace(/\D/g, '').slice(0, 6) || '580020';
      const safeKyc = data.kycDocumentId ? sanitizeInput(data.kycDocumentId) : undefined;
      const safePhone = sanitizeInput(data.phone).replace(/\s+/g, '');
      const safeUsername =
        (cleanPhone || sanitizeInput(data.phone.trim())).replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 30) ||
        `user_${Date.now()}`;
      const rawPassword = data.password && data.password.trim() ? data.password.trim() : '123456';
      const hashedPassword = hashPasswordSync(rawPassword);

      const newUser: User = {
        id: `user-${Date.now()}`,
        role: data.role,
        name: safeName,
        phone: safePhone || data.phone.trim(),
        username: safeUsername,
        password: hashedPassword,
        preferredLanguage: language,
        locationName: safeLocation || 'Hubballi Rural, Karnataka',
        pincode: safePincode,
        lat: 15.3647,
        lng: 75.1240,
        isVerified: data.role === 'BUYER', // Farmers need admin KYC verification
        kycDocumentId:
          safeKyc ||
          (data.role === 'FARMER' ? 'KA-RTC-PENDING' : undefined),
        authProvider: 'LOCAL',
      };

      setUsers((prev) => [newUser, ...prev]);
      setCurrentUserState(newUser);
      void syncUserToDb(newUser);
      if (newUser.role === 'FARMER') {
        setActiveTab('seller');
      } else {
        setActiveTab('buyer');
      }
      return { success: true };
    },
    [users, language, t]
  );

  const loginWithGoogle = useCallback(
    (data: {
      name: string;
      email: string;
      role?: 'FARMER' | 'BUYER';
      avatarUrl?: string;
    }): { success: boolean; user: User } => {
      const cleanEmail = sanitizeInput(data.email).trim().toLowerCase();

      // Defensive email structure validation
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(cleanEmail)) {
        logSocSecurityEvent({
          category: 'SUSPICIOUS_PAYLOAD',
          severity: 'HIGH',
          source: 'GOOGLE_AUTH_CALLBACK',
          details: `Rejected malformed Google email: "${cleanEmail}".`,
          actionTaken: 'BLOCKED',
        });
        throw new Error('Invalid email format provided by identity provider');
      }

      const safeName = inspectAndSanitizeText(data.name, 'GOOGLE_USER_NAME').clean || 'Google User';
      const safeAvatar = data.avatarUrl ? inspectAndSanitizeUrl(data.avatarUrl, 'GOOGLE_USER_AVATAR').clean : undefined;

      // Check if user already exists with this email or username
      let matched = users.find(
        (u) =>
          u.email?.toLowerCase() === cleanEmail ||
          u.username?.toLowerCase() === cleanEmail.split('@')[0] ||
          u.name.toLowerCase() === safeName.toLowerCase()
      );

      if (matched) {
        // Log in existing user
        setCurrentUserState(matched);
        if (matched.role === 'FARMER') {
          setActiveTab('seller');
        } else if (matched.role === 'ADMIN') {
          setActiveTab('admin');
        } else {
          setActiveTab('buyer');
        }
        return { success: true, user: matched };
      }

      // Automatically register new user via Google
      const targetRole = data.role || 'BUYER';
      const cleanGoogleUsername =
        cleanEmail
          .split('@')[0]
          .replace(/[^a-zA-Z0-9_.-]/g, '')
          .slice(0, 30) || `google_${Date.now()}`;
      const newUser: User = {
        id: `user-google-${Date.now()}`,
        role: targetRole,
        name: safeName,
        email: cleanEmail,
        phone: '+919' + Math.floor(100000000 + Math.random() * 900000000),
        username: cleanGoogleUsername,
        password: hashPasswordSync('google_oauth_authorized_' + Date.now()),
        preferredLanguage: language,
        locationName:
          targetRole === 'FARMER'
            ? 'Hubballi Rural Agricultural Belt, Karnataka'
            : 'Vidyanagar, Hubballi, Karnataka',
        pincode: targetRole === 'FARMER' ? '580024' : '580021',
        lat: 15.3647,
        lng: 75.1240,
        isVerified: targetRole === 'BUYER',
        kycDocumentId: targetRole === 'FARMER' ? 'KA-RTC-GOOGLE-PENDING' : undefined,
        avatarUrl:
          safeAvatar ||
          `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(safeName)}`,
        authProvider: 'GOOGLE',
      };

      setUsers((prev) => [newUser, ...prev]);
      setCurrentUserState(newUser);
      void syncUserToDb(newUser);
      if (newUser.role === 'FARMER') {
        setActiveTab('seller');
      } else {
        setActiveTab('buyer');
      }
      return { success: true, user: newUser };
    },
    [users, language]
  );

  const logout = useCallback(() => {
    setCurrentUserState(null);
    localStorage.removeItem(`${STORAGE_KEY}_currUser`);
  }, []);

  // 1. Add Product
  const addProduct = useCallback(
    (productData: Omit<Product, 'id'>): Product => {
      // Authorization Guard: Only FARMER or ADMIN can add products
      if (currentUser && currentUser.role !== 'FARMER' && currentUser.role !== 'ADMIN') {
        logSocSecurityEvent({
          category: 'UNAUTHORIZED_PRIVILEGE_ESCALATION',
          severity: 'CRITICAL',
          source: 'PRODUCT_CREATION_GATEWAY',
          details: `Unauthorized attempt to publish product by non-farmer user ${currentUser.id} (Role: ${currentUser.role}).`,
          actionTaken: 'BLOCKED',
        });
        throw new Error('Unauthorized: only farmers and administrators can publish product listings');
      }

      const id = `prod-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      // Numeric boundary sanitization
      const safeStock = inspectAndSanitizeNumber(productData.availableStockKg, 1, 1000000, 1, 'PRODUCT_STOCK_KG').value;
      const safeWholesale = inspectAndSanitizeNumber(productData.wholesaleBenchmarkPerKg, 1, 100000, 10, 'PRODUCT_WHOLESALE_BENCHMARK').value;
      const safeRetail = inspectAndSanitizeNumber(productData.marketRetailBenchmarkPerKg, 1, 100000, 20, 'PRODUCT_RETAIL_BENCHMARK').value;
      const safeNormalPrice = inspectAndSanitizeNumber(productData.normalPricePerKg, 1, 100000, 15, 'PRODUCT_NORMAL_PRICE').value;
      const safeBulkPrice = inspectAndSanitizeNumber(productData.bulkPricePerKg, 1, 100000, 12, 'PRODUCT_BULK_PRICE').value;
      const safeBulkMinQty = inspectAndSanitizeNumber(productData.bulkMinQuantityKg, 1, safeStock, 1, 'PRODUCT_BULK_MIN_QTY').value;
      const safeBulkMaxQty = inspectAndSanitizeNumber(productData.bulkMaxQuantityKg, safeBulkMinQty, safeStock, safeStock, 'PRODUCT_BULK_MAX_QTY').value;
      const safeDeliveryBaseFee = inspectAndSanitizeNumber(productData.deliveryBaseFee, 0, 5000, 0, 'PRODUCT_DELIVERY_BASE_FEE').value;
      const safeDeliveryRateKm = inspectAndSanitizeNumber(productData.deliveryRatePerKm, 0, 500, 0, 'PRODUCT_DELIVERY_RATE_KM').value;
      const safeDeliveryRateKg = inspectAndSanitizeNumber(productData.deliveryRatePerKg, 0, 500, 0, 'PRODUCT_DELIVERY_RATE_KG').value;

      const newProduct: Product = {
        ...productData,
        id,
        title: {
          en: inspectAndSanitizeText(productData.title?.en, 'PRODUCT_TITLE_EN').clean,
          hi: inspectAndSanitizeText(productData.title?.hi, 'PRODUCT_TITLE_HI').clean,
          kn: inspectAndSanitizeText(productData.title?.kn, 'PRODUCT_TITLE_KN').clean,
        },
        description: {
          en: inspectAndSanitizeText(productData.description?.en, 'PRODUCT_DESC_EN').clean,
          hi: inspectAndSanitizeText(productData.description?.hi, 'PRODUCT_DESC_HI').clean,
          kn: inspectAndSanitizeText(productData.description?.kn, 'PRODUCT_DESC_KN').clean,
        },
        photoUrl: inspectAndSanitizeUrl(
          productData.photoUrl,
          'PRODUCT_PHOTO_URL',
          '/products/peanuts.jpg'
        ).clean,
        pickupLocationName: inspectAndSanitizeText(productData.pickupLocationName, 'PRODUCT_PICKUP_LOCATION').clean,
        pickupPincode: sanitizeInput(productData.pickupPincode).replace(/\D/g, '').slice(0, 6) || '580020',
        availableStockKg: safeStock,
        wholesaleBenchmarkPerKg: safeWholesale,
        marketRetailBenchmarkPerKg: safeRetail,
        normalPricePerKg: safeNormalPrice,
        bulkPricePerKg: safeBulkPrice,
        bulkMinQuantityKg: safeBulkMinQty,
        bulkMaxQuantityKg: safeBulkMaxQty,
        deliveryBaseFee: safeDeliveryBaseFee,
        deliveryRatePerKm: safeDeliveryRateKm,
        deliveryRatePerKg: safeDeliveryRateKg,
      };

      setProducts((prev) => [newProduct, ...prev]);
      if (currentUser) {
        void syncUserToDb(currentUser);
      }
      void syncProductToDb(newProduct);
      return newProduct;
    },
    [currentUser]
  );

  // 2. Place Normal Order
  const placeNormalOrder = useCallback(
    (input: NormalOrderInput): Order => {
      const product = products.find((p) => p.id === input.productId);
      if (!product) throw new Error('Product not found');

      const safeQty = inspectAndSanitizeNumber(input.quantityKg, 1, product.availableStockKg, 1, 'ORDER_QUANTITY_KG').value;
      const safeDeliveryFee = inspectAndSanitizeNumber(input.deliveryFee, 0, 10000, 0, 'ORDER_DELIVERY_FEE').value;
      const safeDistance = inspectAndSanitizeNumber(input.distanceKm, 0, 1000, 0, 'ORDER_DISTANCE_KM').value;
      const unitPrice = product.normalPricePerKg;
      const subtotal = safeQty * unitPrice;
      const totalAmount = subtotal + safeDeliveryFee;

      const needsFarmerApproval =
        input.fulfillmentType === 'HOME_DELIVERY' && product.homeDeliveryAvailable;

      const orderId = `ord-norm-${Date.now()}`;
      const newOrder: Order = {
        id: orderId,
        buyerId: currentUser ? currentUser.id : 'user-buyer-1',
        buyerName: currentUser ? currentUser.name : 'Registered Buyer',
        farmerId: product.farmerId,
        farmerName: product.farmerName,
        productId: product.id,
        productTitle: product.title,
        orderType: 'NORMAL',
        quantityKg: safeQty,
        unitPriceApplied: unitPrice,
        subtotalAmount: subtotal,
        fulfillmentType: input.fulfillmentType,
        farmerDeliveryApproval: needsFarmerApproval ? 'PENDING' : 'NOT_REQUIRED',
        buyerAddress: inspectAndSanitizeText(input.buyerAddress, 'BUYER_DELIVERY_ADDRESS').clean,
        distanceKm: safeDistance,
        deliveryFee: safeDeliveryFee,
        totalAmount,
        status: 'ESCROW_HELD',
        createdAt: new Date().toISOString(),
      };

      // Deduct stock
      const updatedProduct: Product = {
        ...product,
        availableStockKg: Math.max(0, product.availableStockKg - safeQty),
      };
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? updatedProduct : p))
      );

      setOrders((prev) => [newOrder, ...prev]);
      if (currentUser) {
        void syncUserToDb(currentUser);
      }
      void syncProductToDb(updatedProduct);
      void syncOrderToDb(newOrder);
      return newOrder;
    },
    [products, currentUser]
  );

  // 3. Join Or Create Group Pool
  const joinOrCreateGroupPool = useCallback(
    (input: GroupPoolJoinInput): { pool: GroupBuyPool; order: Order } => {
      const product = products.find((p) => p.id === input.productId);
      if (!product) throw new Error('Product not found');

      const safeQuantity = inspectAndSanitizeNumber(input.quantityKg, 1, product.availableStockKg, 1, 'POOL_JOIN_QTY').value;
      const safeLocalityName = inspectAndSanitizeText(input.localityName, 'POOL_LOCALITY_NAME').clean || 'Local Hubballi Community';
      const safeLocalityPincode = sanitizeInput(input.localityPincode).replace(/\D/g, '').slice(0, 6) || '580020';
      const safeDropOff = inspectAndSanitizeText(input.dropOffAddress, 'POOL_DROPOFF_ADDRESS').clean || 'Central Drop-off Point';

      let targetPool: GroupBuyPool;
      let isNewPool = false;

      if (input.poolId) {
        const found = pools.find((p) => p.id === input.poolId);
        if (!found) throw new Error('Pool not found');
        if (found.status !== 'OPEN') throw new Error('Pool is not open for contributions');
        targetPool = { ...found };
      } else {
        isNewPool = true;
        const targetKg = inspectAndSanitizeNumber(input.targetQuantityKg || product.bulkMinQuantityKg, 1, product.availableStockKg, product.bulkMinQuantityKg, 'POOL_TARGET_QTY').value;
        targetPool = {
          id: `pool-${Date.now()}`,
          productId: product.id,
          hostBuyerId: currentUser ? currentUser.id : 'user-buyer-1',
          hostBuyerName: currentUser ? currentUser.name : 'Registered Buyer',
          localityName: safeLocalityName,
          localityPincode: safeLocalityPincode,
          dropOffAddress: safeDropOff,
          targetQuantityKg: targetKg,
          maxQuantityKg: product.bulkMaxQuantityKg,
          currentQuantityKg: 0,
          unitBulkPrice: product.bulkPricePerKg,
          fulfillmentType: input.fulfillmentType,
          estimatedDeliveryFeeTotal: input.fulfillmentType === 'HOME_DELIVERY' ? 65 : 0,
          status: 'OPEN',
          expiresAt: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
          participants: [],
        };
      }

      // Proportional delivery share
      const deliveryShare =
        targetPool.fulfillmentType === 'HOME_DELIVERY' && targetPool.targetQuantityKg > 0
          ? Math.round(
              targetPool.estimatedDeliveryFeeTotal *
                (safeQuantity / targetPool.targetQuantityKg)
            )
          : 0;

      const subtotal = safeQuantity * targetPool.unitBulkPrice;
      const totalEscrow = subtotal + deliveryShare;

      const participant: PoolParticipant = {
        buyerId: currentUser ? currentUser.id : 'user-buyer-1',
        buyerName: currentUser ? currentUser.name : 'Registered Buyer',
        quantityKg: safeQuantity,
        amountPaidEscrow: totalEscrow,
        joinedAt: new Date().toISOString(),
      };

      const updatedParticipants = [...targetPool.participants, participant];
      const updatedTotalKg = targetPool.currentQuantityKg + safeQuantity;
      const isThresholdMet = updatedTotalKg >= targetPool.targetQuantityKg;

      const finalPoolStatus = isThresholdMet ? 'LOCKED_CONFIRMED' : 'OPEN';

      const updatedPool: GroupBuyPool = {
        ...targetPool,
        currentQuantityKg: updatedTotalKg,
        status: finalPoolStatus,
        participants: updatedParticipants,
      };

      // Order created for this participant
      const orderId = `ord-pool-${Date.now()}`;
      const newOrder: Order = {
        id: orderId,
        buyerId: currentUser ? currentUser.id : 'user-buyer-1',
        buyerName: currentUser ? currentUser.name : 'Registered Buyer',
        farmerId: product.farmerId,
        farmerName: product.farmerName,
        productId: product.id,
        productTitle: product.title,
        orderType: 'GROUP_BULK',
        poolId: updatedPool.id,
        quantityKg: safeQuantity,
        unitPriceApplied: targetPool.unitBulkPrice,
        subtotalAmount: subtotal,
        fulfillmentType: targetPool.fulfillmentType,
        farmerDeliveryApproval: 'APPROVED',
        buyerAddress: `${safeDropOff} (${safeLocalityName})`,
        distanceKm: 8.5,
        deliveryFee: deliveryShare,
        totalAmount: totalEscrow,
        status: isThresholdMet ? 'CONFIRMED_PREPARING' : 'AWAITING_POOL_COMPLETION',
        createdAt: new Date().toISOString(),
      };

      // If threshold is reached, automatically deduct stock from product and update all linked orders
      if (isThresholdMet) {
        const updatedProduct: Product = {
          ...product,
          availableStockKg: Math.max(0, product.availableStockKg - updatedTotalKg),
        };
        setProducts((prev) =>
          prev.map((p) => (p.id === product.id ? updatedProduct : p))
        );
        void syncProductToDb(updatedProduct);

        setOrders((prev) =>
          prev.map((o) => {
            if (o.poolId !== updatedPool.id) return o;
            const confirmedOrder = { ...o, status: 'CONFIRMED_PREPARING' as const };
            void syncOrderToDb(confirmedOrder);
            return confirmedOrder;
          })
        );
      }

      // Update pools list
      setPools((prev) => {
        if (isNewPool) {
          return [updatedPool, ...prev];
        }
        return prev.map((p) => (p.id === updatedPool.id ? updatedPool : p));
      });

      setOrders((prev) => [newOrder, ...prev]);
      if (currentUser) {
        void syncUserToDb(currentUser);
      }
      void syncPoolToDb(updatedPool);
      void syncOrderToDb(newOrder);

      return { pool: updatedPool, order: newOrder };
    },
    [products, pools, currentUser]
  );

  // 4. Respond To Delivery Request (Farmer Action)
  const respondToDeliveryRequest = useCallback(
    (orderId: string, decision: 'APPROVED' | 'REJECTED') => {
      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;

          // Authorization: Only farmer or admin
          if (currentUser && currentUser.id !== order.farmerId && currentUser.role !== 'ADMIN') {
            logSocSecurityEvent({
              category: 'UNAUTHORIZED_PRIVILEGE_ESCALATION',
              severity: 'HIGH',
              source: 'FARMER_DELIVERY_RESPONSE',
              details: `User ${currentUser.id} attempted to respond to delivery request for farmer ${order.farmerId}`,
              actionTaken: 'BLOCKED',
            });
            return order;
          }

          if (decision === 'APPROVED') {
            const updated: Order = {
              ...order,
              farmerDeliveryApproval: 'APPROVED',
              status: 'OUT_FOR_DELIVERY',
            };
            void syncOrderToDb(updated);
            return updated;
          } else {
            // Decline Home Delivery -> converts to Self-Pickup and credits back delivery fee
            const updated: Order = {
              ...order,
              farmerDeliveryApproval: 'REJECTED',
              fulfillmentType: 'SELF_PICKUP',
              totalAmount: order.subtotalAmount, // refund delivery fee
              deliveryFee: 0,
              status: 'READY_FOR_PICKUP',
            };
            void syncOrderToDb(updated);
            return updated;
          }
        })
      );
    },
    [currentUser]
  );

  // 5. Confirm Order Receipt (Buyer Action -> Releases Escrow to Farmer)
  const confirmOrderReceipt = useCallback((orderId: string) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;

        // Authorization Guard: Only the buyer or admin can release escrow upon receiving goods
        if (currentUser && currentUser.id !== order.buyerId && currentUser.role !== 'ADMIN') {
          logSocSecurityEvent({
            category: 'UNAUTHORIZED_PRIVILEGE_ESCALATION',
            severity: 'HIGH',
            source: 'CONFIRM_ORDER_RECEIPT',
            details: `Unauthorized user ${currentUser.id} tried to confirm receipt for buyer ${order.buyerId}`,
            actionTaken: 'BLOCKED',
          });
          return order;
        }

        // State Machine Guard: Cannot confirm receipt if already disputed or refunded
        if (order.status === 'DISPUTED_FROZEN' || order.status === 'REFUNDED_TO_BUYER') {
          return order;
        }

        const updated: Order = {
          ...order,
          status: 'COMPLETED_RELEASED_TO_FARMER',
          deliveredAt: order.deliveredAt || new Date().toISOString(),
        };
        void syncOrderToDb(updated);
        return updated;
      })
    );
  }, [currentUser]);

  // 6. Raise Dispute (Buyer Action -> Freezes Escrow)
  const raiseOrderDispute = useCallback(
    (orderId: string, reason: string, photoUrl?: string) => {
      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;

          // State Machine Guard: Can only dispute while escrow is active / in transit
          const validDisputeStatuses = [
            'ESCROW_HELD',
            'CONFIRMED_PREPARING',
            'OUT_FOR_DELIVERY',
            'READY_FOR_PICKUP',
          ];
          if (!validDisputeStatuses.includes(order.status)) {
            logSocSecurityEvent({
              category: 'SUSPICIOUS_PAYLOAD',
              severity: 'MEDIUM',
              source: 'DISPUTE_STATE_MACHINE',
              details: `Attempted invalid dispute on order in finalized status "${order.status}".`,
              actionTaken: 'BLOCKED',
            });
            return order;
          }

          // Authorization: Only buyer or admin can dispute
          if (currentUser && currentUser.id !== order.buyerId && currentUser.role !== 'ADMIN') {
            logSocSecurityEvent({
              category: 'UNAUTHORIZED_PRIVILEGE_ESCALATION',
              severity: 'HIGH',
              source: 'ORDER_DISPUTE_GATEWAY',
              details: `Unauthorized user ${currentUser.id} attempted dispute on order of buyer ${order.buyerId}.`,
              actionTaken: 'BLOCKED',
            });
            return order;
          }

          const updated: Order = {
            ...order,
            status: 'DISPUTED_FROZEN',
            disputeReason: inspectAndSanitizeText(reason, 'ORDER_DISPUTE_REASON').clean,
            disputePhotoUrl: photoUrl ? inspectAndSanitizeUrl(photoUrl, 'DISPUTE_PHOTO').clean : undefined,
          };
          void syncOrderToDb(updated);
          return updated;
        })
      );
    },
    [currentUser]
  );

  // 7. Resolve Escrow Dispute (Admin Action - Strictly RBAC guarded)
  const resolveEscrowAdmin = useCallback(
    (orderId: string, resolution: 'RELEASE_TO_FARMER' | 'REFUND_BUYER') => {
      if (currentUser?.role !== 'ADMIN') {
        logSocSecurityEvent({
          category: 'UNAUTHORIZED_PRIVILEGE_ESCALATION',
          severity: 'CRITICAL',
          source: 'RESOLVE_ESCROW_ADMIN',
          details: `Non-admin user ${currentUser?.id || 'ANON'} attempted to execute escrow resolution!`,
          actionTaken: 'BLOCKED',
        });
        return;
      }

      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          const updated: Order = {
            ...order,
            status:
              resolution === 'RELEASE_TO_FARMER'
                ? 'COMPLETED_RELEASED_TO_FARMER'
                : 'REFUNDED_TO_BUYER',
          };
          void syncOrderToDb(updated);
          return updated;
        })
      );
    },
    [currentUser]
  );

  // 8. Toggle Farmer KYC (Admin Action - Strictly RBAC guarded)
  const toggleFarmerKyc = useCallback((farmerId: string) => {
    if (currentUser?.role !== 'ADMIN') {
      logSocSecurityEvent({
        category: 'UNAUTHORIZED_PRIVILEGE_ESCALATION',
        severity: 'CRITICAL',
        source: 'TOGGLE_FARMER_KYC',
        details: `Non-admin user ${currentUser?.id || 'ANON'} attempted to modify farmer KYC status!`,
        actionTaken: 'BLOCKED',
      });
      return;
    }

    let nextVerified: boolean | undefined;
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== farmerId) return u;
        nextVerified = !u.isVerified;
        return { ...u, isVerified: nextVerified };
      })
    );
    setProducts((prev) =>
      prev.map((p) => {
        if (p.farmerId !== farmerId) return p;
        const verifiedVal = nextVerified !== undefined ? nextVerified : !p.farmerVerified;
        return { ...p, farmerVerified: verifiedVal };
      })
    );
    if (nextVerified !== undefined) {
      void syncFarmerKycToDb(farmerId, nextVerified);
    } else {
      const targetUser = users.find((u) => u.id === farmerId);
      if (targetUser) {
        void syncFarmerKycToDb(farmerId, !targetUser.isVerified);
      }
    }
  }, [currentUser, users]);

  // 9. Admin Force Lock Pool (Strictly RBAC guarded)
  const lockAndConfirmPool = useCallback((poolId: string) => {
    if (currentUser?.role !== 'ADMIN') {
      logSocSecurityEvent({
        category: 'UNAUTHORIZED_PRIVILEGE_ESCALATION',
        severity: 'CRITICAL',
        source: 'LOCK_CONFIRM_POOL',
        details: `Non-admin user attempted to force lock pool ${poolId}`,
        actionTaken: 'BLOCKED',
      });
      return;
    }

    setPools((prev) =>
      prev.map((pool) => {
        if (pool.id !== poolId) return pool;
        const updated: GroupBuyPool = { ...pool, status: 'LOCKED_CONFIRMED' };
        void syncPoolToDb(updated);
        return updated;
      })
    );
    setOrders((prev) =>
      prev.map((order) => {
        if (order.poolId !== poolId) return order;
        const updated: Order = { ...order, status: 'CONFIRMED_PREPARING' };
        void syncOrderToDb(updated);
        return updated;
      })
    );
  }, [currentUser]);

  // 10. Admin Expire & Refund Pool (Strictly RBAC guarded)
  const expireAndRefundPool = useCallback((poolId: string) => {
    if (currentUser?.role !== 'ADMIN') {
      logSocSecurityEvent({
        category: 'UNAUTHORIZED_PRIVILEGE_ESCALATION',
        severity: 'CRITICAL',
        source: 'EXPIRE_REFUND_POOL',
        details: `Non-admin user attempted to expire & refund pool ${poolId}`,
        actionTaken: 'BLOCKED',
      });
      return;
    }

    setPools((prev) =>
      prev.map((pool) => {
        if (pool.id !== poolId) return pool;
        const updated: GroupBuyPool = { ...pool, status: 'EXPIRED_REFUNDED' };
        void syncPoolToDb(updated);
        return updated;
      })
    );
    setOrders((prev) =>
      prev.map((order) => {
        if (order.poolId !== poolId) return order;
        const updated: Order = { ...order, status: 'REFUNDED_TO_BUYER' };
        void syncOrderToDb(updated);
        return updated;
      })
    );
  }, [currentUser]);

  // 11. Reset to seed data
  const resetToSeedData = useCallback(() => {
    localStorage.removeItem(`${STORAGE_KEY}_products`);
    localStorage.removeItem(`${STORAGE_KEY}_pools`);
    localStorage.removeItem(`${STORAGE_KEY}_orders`);
    localStorage.removeItem(`${STORAGE_KEY}_users`);
    localStorage.removeItem(`${STORAGE_KEY}_reports`);
    setProducts(SEED_PRODUCTS);
    setPools(SEED_POOLS);
    setOrders(SEED_ORDERS);
    setUsers(SEED_USERS);
    setReports(SEED_REPORTS);
  }, []);

  // 12. Submit Platform Incident Report (Buyer or Farmer)
  const submitReport = useCallback(
    (input: Omit<PlatformReport, 'id' | 'status' | 'createdAt'>): PlatformReport => {
      const id = `rep-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const newReport: PlatformReport = {
        ...input,
        id,
        reporterName: inspectAndSanitizeText(input.reporterName, 'REPORT_REPORTER_NAME').clean,
        title: inspectAndSanitizeText(input.title, 'REPORT_TITLE').clean,
        description: inspectAndSanitizeText(input.description, 'REPORT_DESCRIPTION').clean,
        evidencePhotoUrl: input.evidencePhotoUrl ? inspectAndSanitizeUrl(input.evidencePhotoUrl, 'REPORT_EVIDENCE_PHOTO').clean : undefined,
        status: 'OPEN_PENDING',
        createdAt: new Date().toISOString(),
      };
      setReports((prev) => [newReport, ...prev]);
      if (currentUser) {
        void syncUserToDb(currentUser);
      }
      void syncReportToDb(newReport);
      return newReport;
    },
    [currentUser]
  );

  // 13. Admin Resolve Platform Report (Strictly RBAC guarded)
  const resolveReportAdmin = useCallback(
    (reportId: string, status: ReportStatus, notes?: string) => {
      if (currentUser?.role !== 'ADMIN') {
        logSocSecurityEvent({
          category: 'UNAUTHORIZED_PRIVILEGE_ESCALATION',
          severity: 'CRITICAL',
          source: 'RESOLVE_REPORT_ADMIN',
          details: `Non-admin user attempted to resolve platform incident report ${reportId}`,
          actionTaken: 'BLOCKED',
        });
        return;
      }

      const safeNotes = notes ? inspectAndSanitizeText(notes, 'ADMIN_REPORT_NOTES').clean : undefined;

      setReports((prev) =>
        prev.map((r) => {
          if (r.id !== reportId) return r;
          const updated: PlatformReport = {
            ...r,
            status,
            adminNotes: safeNotes || r.adminNotes,
            resolvedAt:
              status === 'RESOLVED' || status === 'DISMISSED'
                ? new Date().toISOString()
                : undefined,
          };
          void syncReportToDb(updated);
          return updated;
        })
      );
    },
    [currentUser]
  );

  // Notification Counts
  const pendingDeliveryCount = orders.filter(
    (o) => o.farmerDeliveryApproval === 'PENDING'
  ).length;

  const activePoolsCount = pools.filter((p) => p.status === 'OPEN').length;

  const openReportsCount = reports.filter(
    (r) => r.status === 'OPEN_PENDING' || r.status === 'UNDER_INVESTIGATION'
  ).length;

  const pendingAdminActionCount =
    users.filter((u) => u.role === 'FARMER' && !u.isVerified).length +
    orders.filter((o) => o.status === 'DISPUTED_FROZEN').length +
    openReportsCount;

  return (
    <AgridirectContext.Provider
      value={{
        language,
        setLanguage,
        t,
        currentUser,
        setCurrentUser,
        users,
        products,
        pools,
        orders,
        reports,
        submitReport,
        resolveReportAdmin,
        openReportsCount,
        activeTab,
        setActiveTab,
        login,
        register,
        loginWithGoogle,
        logout,
        addProduct,
        placeNormalOrder,
        joinOrCreateGroupPool,
        respondToDeliveryRequest,
        confirmOrderReceipt,
        raiseOrderDispute,
        resolveEscrowAdmin,
        toggleFarmerKyc,
        lockAndConfirmPool,
        expireAndRefundPool,
        resetToSeedData,
        cloudStatus,
        cloudError,
        isSyncingCloud,
        lastCloudSyncAt,
        refreshFromCloud,
        pendingDeliveryCount,
        activePoolsCount,
        pendingAdminActionCount,
      }}
    >
      {children}
    </AgridirectContext.Provider>
  );
};

export const useAgridirect = (): AgridirectContextType => {
  const context = useContext(AgridirectContext);
  if (!context) {
    throw new Error('useAgridirect must be used within an AgridirectProvider');
  }
  return context;
};

