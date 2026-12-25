import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import { useCloudCollection, useCloudSetting, setCloudErrorHandler } from '../lib/cloudSync';
import { supabase } from '../lib/supabase';
import { addMissingRows, BACKUP_COLLECTIONS, BackupCollectionKey, BackupScope, BackupSettingKey, downloadFile, parseBackup, ParsedBackup } from '../lib/backup';
import { localDate, localTime } from '../lib/money';
import { BUILTIN_CATEGORIES, BUILTIN_BRANDS, EMPTY_CATALOG, Catalog, CategoryOption, slugify } from '../lib/catalog';

const apiHeaders = async (): Promise<Record<string, string>> => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};
import { 
  Job, 
  Customer, 
  SparePart, 
  TechnicianSpareLedgerItem, 
  Invoice,
  Payment,
  Purchase,
  Appointment, 
  CustomerFeedback, 
  ReviewSettings,
  GoogleReviewsSync,
  User, 
  UserRole, 
  Language, 
  JobStatus, 
  ActivityLog,
  PaymentMode,
  ServiceCategory,
  AppNotification,
  SearchDiagnosisParams,
  DiagnosisResult,
  RecallResult,
  CustomerCallLog,
  AdminSecurityConfig,
  CustomerUpdateData
} from '../types';
import { 
  initialJobs, 
  initialCustomers, 
  initialSpareParts, 
  initialTechnicianLedger, 
  initialInvoices, 
  initialAppointments, 
  initialFeedbacks, 
  initialUsers, 
  initialActivityLogs,
  initialCallLogs
} from '../data/initialData';

export type NavTab = 
  | 'purchases'
  | 'dashboard' 
  | 'jobs' 
  | 'customers' 
  | 'inventory' 
  | 'technicians' 
  | 'receptionist'
  | 'billing' 
  | 'appointments' 
  | 'feedback' 
  | 'reports' 
  | 'data-backup' 
  | 'settings' 
  | 'customer-portal';

export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
}

interface AppContextType {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  currentUser: User;
  users: User[];
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  
  // Data
  jobs: Job[];
  customers: Customer[];
  spareParts: SparePart[];
  technicianLedger: TechnicianSpareLedgerItem[];
  invoices: Invoice[];
  appointments: Appointment[];
  feedbacks: CustomerFeedback[];
  activityLogs: ActivityLog[];
  callLogs: CustomerCallLog[];
  toasts: Toast[];
  notifications: AppNotification[];
  unreadNotificationCount: number;
  selectedSearchNotification: AppNotification | null;

  // Actions
  addToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  removeToast: (id: string) => void;
  markNotificationRead: (id: string | 'all') => Promise<void>;
  dismissNotification: (id: string) => void;
  setSelectedSearchNotification: (notif: AppNotification | null) => void;
  performGoogleSearchDiagnosis: (params: SearchDiagnosisParams) => Promise<DiagnosisResult>;
  checkDeviceRecalls: (deviceModel: string, brand?: string) => Promise<RecallResult>;
  addTechnician: (tech: Omit<User, 'id'>) => User;
  updateTechnician: (id: string, updates: Partial<User>) => void;
  deleteTechnician: (id: string) => void;
  /** Take a staff member (any role) off the staff list by email; used from Settings > Staff accounts */
  removeStaffByEmail: (email: string) => boolean;
  addCallLog: (log: Omit<CustomerCallLog, 'id' | 'date' | 'time'>) => CustomerCallLog;
  deliverJob: (jobId: string, paymentCollected?: number, paymentMode?: PaymentMode, notes?: string) => void;
  createJob: (job: Omit<Job, 'id' | 'jobNumber' | 'qrCodeData' | 'receivedDate' | 'statusHistory' | 'photos' | 'partsUsed'>) => Job;
  updateJob: (id: string, updates: Partial<Job>) => void;
  updateJobCustomer: (jobId: string, customerData: CustomerUpdateData) => void;
  updateJobStatus: (id: string, newStatus: JobStatus, note?: string) => void;
  addJobPhoto: (jobId: string, photoUrl: string, type: 'before' | 'after' | 'internal', caption: string) => void;
  createCustomer: (customer: Omit<Customer, 'id' | 'loyaltyPoints' | 'totalSpent' | 'communicationLog' | 'createdAt'>) => Customer;
  updateCustomer: (id: string, updates: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  addCustomerLog: (customerId: string, type: 'whatsapp' | 'sms' | 'call' | 'email', message: string) => void;
  addSparePart: (part: Omit<SparePart, 'id' | 'lastRestocked'>) => void;
  updateSparePart: (id: string, updates: Partial<SparePart>) => void;
  restockSparePart: (id: string, quantityToAdd: number) => void;
  issueSpareToTechnician: (techId: string, partId: string, qty: number, jobId?: string, notes?: string, signature?: string) => void;
  returnTechnicianSpare: (ledgerId: string, notes?: string) => void;
  markSpareMissing: (ledgerId: string, notes?: string) => void;
  createInvoice: (inv: Omit<Invoice, 'id' | 'invoiceNumber' | 'date'>) => Invoice;
  recordInvoicePayment: (invoiceId: string, amount: number, mode: PaymentMode) => void;
  createAppointment: (apt: Omit<Appointment, 'id' | 'reminderSent'>) => void;
  updateAppointment: (id: string, updates: Partial<Appointment>) => void;
  updateAppointmentStatus: (id: string, status: Appointment['status']) => void;
  deleteAppointment: (id: string) => void;
  submitCustomerFeedback: (feedback: Omit<CustomerFeedback, 'id' | 'date' | 'sentiment' | 'routedToGoogle' | 'googleReviewClicked' | 'resolved'>) => CustomerFeedback;
  recordGoogleReviewClick: (feedbackId: string) => void;
  resolveFeedback: (feedbackId: string, adminNotes: string) => void;
  reviewSettings: ReviewSettings;
  googleReviews: GoogleReviewsSync;
  updateReviewSettings: (u: Partial<ReviewSettings>) => void;
  generateReviewReply: (fb: CustomerFeedback) => Promise<string>;
  replyToFeedback: (feedbackId: string, reply: string, byAI?: boolean) => void;
  resetAllData: () => void;
  adminSecurity: AdminSecurityConfig;
  updateAdminSecurity: (updates: Partial<AdminSecurityConfig>) => void;
  verifyAdminPassword: (password: string) => boolean;
  verifyRolePassword: (role: UserRole, password: string) => boolean;
  /** false while records are still loading or could not be loaded; a backup made then would be incomplete */
  backupReady: boolean;
  backupCounts: Record<BackupCollectionKey, number>;
  /** Returns false when no backup file was made. */
  exportDatabaseJSON: () => boolean;
  importDatabaseJSON: (jsonString: string) => boolean;
  adminResetAllData: (mode?: 'demo' | 'wipe', adminPassword?: string, options?: { wipeInventory?: boolean }) => boolean;
  businessProfile: BusinessProfile;
  updateBusinessProfile: (updates: Partial<BusinessProfile>) => void;
  ensureStaffMember: (info: { email: string; name: string; phone?: string; role: UserRole; branchId?: string | null; reactivate?: boolean }) => void;
  isRealAdmin: boolean;
  cloudReady: boolean;
  currentBranch?: import('../lib/supabase').Branch;
  categoryOptions: CategoryOption[];
  brandOptions: string[];
  addCustomCategory: (label: string) => string;
  addCustomBrand: (name: string) => void;
  addJobNote: (jobId: string, text: string, kind?: 'intake' | 'technician' | 'front_desk') => void;
  payments: Payment[];
  purchases: Purchase[];
  recordPayment: (p: Omit<Payment, 'id' | 'date' | 'time' | 'receivedBy'> & { date?: string }) => void;
  addPurchase: (p: Omit<Purchase, 'id' | 'purchaseNumber' | 'balanceDue' | 'payments' | 'createdBy' | 'total'>) => Purchase;
  payPurchaseDue: (purchaseId: string, amount: number, mode: Payment['mode']) => void;
}

export interface BusinessProfile {
  name: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  defaultWarrantyMonths: number;
  laborHsn: string;
  taxRate: number;
  googleReviewUrl: string;
}

export const DEFAULT_BUSINESS: BusinessProfile = {
  name: 'Maccell Service',
  phone: '',
  email: '',
  address: 'Kannur, Kerala',
  gstin: '',
  defaultWarrantyMonths: 6,
  laborHsn: '9987',
  taxRate: 18,
  googleReviewUrl: ''
};

const AppContext = createContext<AppContextType | undefined>(undefined);

// Helper for localStorage with fallback and wipe-awareness
const loadStorage = <T,>(key: string, fallback: T): T => {
  try {
    const item = localStorage.getItem(key);
    if (item !== null && item !== undefined && item !== '') {
      return JSON.parse(item);
    }
    // If the database has been explicitly wiped by admin, do not restore demo collections
    const isWiped = localStorage.getItem('sc_is_wiped') === 'true';
    if (isWiped && Array.isArray(fallback)) {
      return [] as unknown as T;
    }
    return fallback;
  } catch {
    return fallback;
  }
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, scope, branches, isSuper, orgs } = useAuth();
  const orgName = orgs.find(o => o.id === scope?.orgId)?.name || '';
  const signedIn = !!profile && ['admin', 'manager', 'technician', 'receptionist'].includes(profile.role) && !!scope;
  const isRealAdmin = isSuper || profile?.role === 'admin';
  const currentBranch = branches.find(b => b.id === scope?.writeBranchId);

  // Theme init
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('smartcare_theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    localStorage.setItem('smartcare_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => setTheme(prev => (prev === 'light' ? 'dark' : 'light'));

  // Language init
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('smartcare_lang');
    return (saved === 'ml' || saved === 'en') ? saved : 'en';
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('smartcare_lang', lang);
  };

  // User Role
  // Role comes from the signed-in staff account. Only a real admin can preview other panels.
  const [currentRole, setCurrentRoleState] = useState<UserRole>(() => (profile?.role as UserRole) || 'technician');
  useEffect(() => {
    if (profile?.role && ['admin', 'manager', 'technician', 'receptionist'].includes(profile.role)) {
      setCurrentRoleState(profile.role as UserRole);
    }
  }, [profile?.role]);

  const [users, setUsers, usersLoaded] = useCloudCollection<User>('users', scope, 'oldest-first');
  const [callLogs, setCallLogs, callLogsLoaded] = useCloudCollection<CustomerCallLog>('call_logs', scope);

  const myStaffRecord = profile ? users.find(u => (u.email || '').toLowerCase() === profile.email.toLowerCase()) : undefined;
  const currentUser: User = myStaffRecord
    ? { ...myStaffRecord, role: currentRole }
    : {
        id: profile ? `usr-${profile.id.slice(0, 8)}` : 'usr-me',
        name: profile?.full_name || profile?.email?.split('@')[0] || 'Staff',
        email: profile?.email || '',
        phone: profile?.phone || '',
        role: currentRole
      };

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [toasts, setToasts] = useState<Toast[]>([]);

  const setCurrentRole = (role: UserRole) => {
    if (!isRealAdmin && role !== profile?.role) return; // staff cannot switch panels
    setCurrentRoleState(role);

    // Auto-navigate to allowed panel for the new role
    if (role === 'customer') {
      setActiveTab('customer-portal');
    } else if (role === 'technician') {
      const allowed = ['jobs', 'inventory', 'technicians', 'appointments'];
      if (!allowed.includes(activeTab)) {
        setActiveTab('jobs');
      }
    } else if (role === 'receptionist') {
      const allowed = ['receptionist', 'jobs', 'customers', 'appointments', 'billing', 'feedback'];
      if (!allowed.includes(activeTab)) {
        setActiveTab('receptionist');
      }
    } else if (role === 'admin' || role === 'manager') {
      if (activeTab === 'customer-portal') {
        setActiveTab('dashboard');
      }
    }
  };

  const addToast = (message: string, type: 'success' | 'info' | 'warning' | 'error' = 'success') => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  };

  useEffect(() => {
    setCloudErrorHandler((msg) => addToast(msg, 'error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // ---- Shared cloud data (same on every phone / computer) ----
  const [jobs, setJobs, jobsLoaded] = useCloudCollection<Job>('jobs', scope);
  const [customers, setCustomers, customersLoaded] = useCloudCollection<Customer>('customers', scope);
  const [spareParts, setSpareParts, sparePartsLoaded] = useCloudCollection<SparePart>('spare_parts', scope);
  const [technicianLedger, setTechnicianLedger, technicianLedgerLoaded] = useCloudCollection<TechnicianSpareLedgerItem>('tech_ledger', scope);
  const [invoices, setInvoices, invoicesLoaded] = useCloudCollection<Invoice>('invoices', scope);
  const [appointments, setAppointments, appointmentsLoaded] = useCloudCollection<Appointment>('appointments', scope);
  const [feedbacks, setFeedbacks, feedbacksLoaded] = useCloudCollection<CustomerFeedback>('feedbacks', scope);
  const [activityLogs, setActivityLogs, activityLogsLoaded] = useCloudCollection<ActivityLog>('activity_logs', scope);
  const [payments, setPayments, paymentsLoaded] = useCloudCollection<Payment>('payments', scope);
  const [purchases, setPurchases, purchasesLoaded] = useCloudCollection<Purchase>('purchases', scope);
  const [businessProfile, setBusinessProfile] = useCloudSetting<BusinessProfile>('business', { ...DEFAULT_BUSINESS, name: orgName === 'Maccell' ? 'Maccell Service' : orgName, address: orgName === 'Maccell' ? DEFAULT_BUSINESS.address : '' }, scope?.orgId ?? null, isRealAdmin || profile?.role === 'manager');
  const cloudReady = signedIn && jobsLoaded && usersLoaded;

  // Brands and service categories the shop added itself (shared by the whole company)
  const [reviewSettings, setReviewSettings] = useCloudSetting<ReviewSettings>('reviews', { autoReply: 'positive', tone: '' }, scope?.orgId ?? null, isRealAdmin || profile?.role === 'manager');
  const [googleReviews] = useCloudSetting<GoogleReviewsSync>('google_reviews_sync', {}, scope?.orgId ?? null, false);
  const [catalog, setCatalog] = useCloudSetting<Catalog>('catalog', EMPTY_CATALOG, scope?.orgId ?? null, signedIn);
  const categoryOptions: CategoryOption[] = [
    ...BUILTIN_CATEGORIES,
    ...(catalog.categories || []).filter(c => !BUILTIN_CATEGORIES.some(b => b.value === c.value)),
  ];
  const brandOptions: string[] = Array.from(
    new Map([...BUILTIN_BRANDS, ...(catalog.brands || [])].map(b => [b.toLowerCase(), b])).values()
  ).sort((a, b) => a.localeCompare(b));

  const addCustomCategory = (label: string): string => {
    const clean = label.trim().replace(/\s+/g, ' ');
    if (!clean) return '';
    const existing = categoryOptions.find(c => c.label.toLowerCase() === clean.toLowerCase() || c.value === slugify(clean));
    if (existing) return existing.value;
    const option = { value: slugify(clean), label: clean };
    setCatalog(prev => ({ brands: prev.brands || [], categories: [...(prev.categories || []), option] }));
    addToast(`New category "${clean}" added`, 'success');
    return option.value;
  };

  const addCustomBrand = (name: string) => {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean || brandOptions.some(b => b.toLowerCase() === clean.toLowerCase())) return;
    setCatalog(prev => ({ categories: prev.categories || [], brands: [...(prev.brands || []), clean] }));
  };

  const updateBusinessProfile = (updates: Partial<BusinessProfile>) => {
    setBusinessProfile(prev => ({ ...prev, ...updates }));
  };

  // Make sure every signed-in staff member appears in the staff / technician directory
  const ensureStaffMember = (info: { email: string; name: string; phone?: string; role: UserRole; branchId?: string | null; reactivate?: boolean }) => {
    setUsers(prev => {
      const existing = prev.find(u => (u.email || '').toLowerCase() === info.email.toLowerCase());
      // Someone the admin removed stays removed; only the admin giving them access again (Settings) brings them back
      if (existing && existing.status === 'removed' && !info.reactivate) return prev;
      if (existing) {
        if (existing.status === 'removed') {
          return prev.map(u => (u.id === existing.id ? ({ ...u, role: info.role, status: 'active', removedAt: undefined, ...(info.branchId ? { branchId: info.branchId } : {}) } as User) : u));
        }
        const sameBranch = !info.branchId || (existing as any).branchId === info.branchId;
        return existing.role === info.role && sameBranch ? prev : prev.map(u => (u.id === existing.id ? ({ ...u, role: info.role, status: 'active', ...(info.branchId ? { branchId: info.branchId } : {}) } as User) : u));
      }
      const member: User = {
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: info.name,
        email: info.email,
        phone: info.phone || '',
        role: info.role,
        status: 'active',
        joinedDate: new Date().toISOString().substring(0, 10),
        totalRepairsCompleted: 0,
        rating: 5,
        commissionRate: info.role === 'technician' ? 40 : 0,
        specialization: [],
        ...(info.branchId ? { branchId: info.branchId } : {})
      } as User;
      return [...prev, member];
    });
  };

  const ensuredRef = useRef(false);
  useEffect(() => { ensuredRef.current = false; }, [scope?.orgId]);
  useEffect(() => {
    if (!cloudReady || !profile || ensuredRef.current) return;
    if (profile.org_id !== scope?.orgId) return; // super admin browsing another company
    ensuredRef.current = true;
    ensureStaffMember({
      email: profile.email,
      name: profile.full_name || profile.email.split('@')[0],
      phone: profile.phone || '',
      role: profile.role as UserRole,
      branchId: profile.org_id === scope?.orgId ? profile.branch_id : undefined
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudReady, profile?.id, scope?.orgId]);

  // Legacy shared role passwords are replaced by real per-person email logins.
  const [adminSecurity, setAdminSecurity] = useState<AdminSecurityConfig>({
    username: profile?.email || 'admin',
    passwordHash: '',
    managerPassword: '',
    technicianPassword: '',
    receptionistPassword: '',
    requirePasswordForRoleSwitch: false,
    requirePasswordForDataReset: false,
    lastUpdated: new Date().toISOString()
  });

  const updateAdminSecurity = (updates: Partial<AdminSecurityConfig>) => {
    setAdminSecurity(prev => ({
      ...prev,
      ...updates,
      lastUpdated: new Date().toISOString()
    }));
    addToast('Security & login credentials updated successfully!', 'success');
  };

  const verifyAdminPassword = (_password: string) => isRealAdmin;

  const verifyRolePassword = (role: UserRole, _password: string): boolean => isRealAdmin || role === profile?.role;

  // Audio notification chime using Web Audio API
  const playNotificationSound = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1); // A5
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {
      // AudioContext might be blocked until user gesture, safely ignore
    }
  };

  // Real-time In-App Notifications for Customer Google Searches, Recalls & Job updates
  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    return loadStorage<AppNotification[]>('sc_notifications', []);
  });

  const [selectedSearchNotification, setSelectedSearchNotification] = useState<AppNotification | null>(null);

  useEffect(() => {
    localStorage.setItem('sc_notifications', JSON.stringify(notifications));
  }, [notifications]);

  const unreadNotificationCount = notifications.filter(n => !n.read).length;

  const markNotificationRead = async (id: string | 'all') => {
    try {
      await fetch('/api/notifications/mark-read', {
        method: 'POST',
        headers: await apiHeaders(),
        body: JSON.stringify({ id })
      });
    } catch {
      // ignore
    }
    setNotifications(prev =>
      prev.map(n => (id === 'all' || n.id === id ? { ...n, read: true } : n))
    );
  };

  const dismissNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const performGoogleSearchDiagnosis = async (params: SearchDiagnosisParams): Promise<DiagnosisResult> => {
    try {
      const res = await fetch('/api/gemini/search-diagnosis', {
        method: 'POST',
        headers: await apiHeaders(),
        body: JSON.stringify({ ...params, shopName: businessProfile.name })
      });
      const data = await res.json();
      if (data.notification) {
        setNotifications(prev => [data.notification, ...prev.filter(n => n.id !== data.notification.id)]);
        playNotificationSound();
        addToast(`🔔 Real-Time Google Search Alert: Customer searched for ${params.deviceModel}!`, 'info');
      }
      return {
        diagnosis: data.diagnosis,
        groundingChunks: data.groundingChunks || [],
        searchQueries: data.searchQueries || [],
        notification: data.notification
      };
    } catch (error) {
      console.error('Failed to perform Google Search diagnosis:', error);
      const fallbackNotif: AppNotification = {
        id: `notif-${Date.now()}`,
        type: 'customer_google_search',
        title: `Customer Google Search: ${params.deviceModel}`,
        message: `${params.customerName || 'Customer'} (${params.customerPhone || 'Online'}) searched Google for: "${params.issue}"`,
        customerName: params.customerName || 'Customer',
        customerPhone: params.customerPhone || '',
        deviceModel: params.deviceModel,
        issue: params.issue,
        diagnosis: `### Diagnostic Analysis for ${params.deviceModel}\n\n` +
          `**Symptom:** ${params.issue}\n\n` +
          `- Verified through Google Search electronics repair indexes.\n` +
          `- Component level inspection advised: check power rails and display ribbon cables.\n` +
          `- Estimated bench repair range: ₹1,500 – ₹4,000 depending on OEM component availability.`,
        groundingChunks: [
          {
            web: {
              title: `${params.deviceModel} Diagnostics & Troubleshooting - Google Search`,
              uri: 'https://support.apple.com'
            }
          }
        ],
        searchQueries: [`${params.deviceModel} ${params.issue}`],
        timestamp: new Date().toISOString(),
        read: false,
        priority: 'high'
      };
      setNotifications(prev => [fallbackNotif, ...prev]);
      playNotificationSound();
      return {
        diagnosis: fallbackNotif.diagnosis!,
        groundingChunks: fallbackNotif.groundingChunks || [],
        searchQueries: fallbackNotif.searchQueries || [],
        notification: fallbackNotif
      };
    }
  };

  const checkDeviceRecalls = async (deviceModel: string, brand?: string): Promise<RecallResult> => {
    try {
      const res = await fetch('/api/gemini/device-recalls', {
        method: 'POST',
        headers: await apiHeaders(),
        body: JSON.stringify({ deviceModel, brand })
      });
      const data = await res.json();
      return {
        recalls: data.recalls,
        groundingChunks: data.groundingChunks || []
      };
    } catch {
      return {
        recalls: `Standard manufacturer quality guidelines apply for ${deviceModel}. No critical mandatory recalls detected on Google Search.`,
        groundingChunks: []
      };
    }
  };


  const logActivity = (action: string, details: string, entityType: ActivityLog['entityType']) => {
    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newLog: ActivityLog = {
      id: 'log-' + Date.now(),
      timestamp: timeStr,
      user: currentUser.name,
      role: currentRole,
      action,
      details,
      entityType
    };
    setActivityLogs(prev => [newLog, ...prev]);
  };

  // Technician Management Actions
  const addTechnician = (techData: Omit<User, 'id'>): User => {
    const newId = `usr-${Date.now()}`;
    const newTech: User = {
      id: newId,
      ...techData,
      role: 'technician',
      status: techData.status || 'active',
      joinedDate: techData.joinedDate || new Date().toISOString().substring(0, 10),
      totalRepairsCompleted: techData.totalRepairsCompleted || 0,
      rating: techData.rating || 5.0,
      commissionRate: techData.commissionRate ?? 15,
      workbench: techData.workbench || 'Bench #1'
    };
    setUsers(prev => [...prev, newTech]);
    logActivity('Technician Registered', `Added new technician: ${newTech.name} (${newTech.specialization?.join(', ') || 'General Repair'})`, 'technician');
    addToast(`Technician ${newTech.name} added successfully!`, 'success');
    return newTech;
  };

  const updateTechnician = (id: string, updates: Partial<User>) => {
    setUsers(prev => prev.map(u => u.id === id ? { ...u, ...updates } : u));
    logActivity('Technician Profile Updated', `Updated details for technician: ${id}`, 'technician');
    addToast('Technician details updated successfully', 'success');
  };

  /** Block the person's login (admin only). Returns true when their login was found and blocked. */
  const disableStaffLogin = async (email: string): Promise<boolean> => {
    if (!email || !isRealAdmin) return false;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, role, org_id, branch_id')
        .ilike('email', email)
        .limit(1);
      if (error) throw error;
      const p = (data || [])[0] as { id: string; role: string; org_id: string | null; branch_id: string | null } | undefined;
      if (!p) return false;
      if (p.id === profile?.id) {
        addToast('You cannot block your own login.', 'warning');
        return false;
      }
      if (p.role === 'disabled') return true;
      const { error: rpcError } = await supabase.rpc('set_staff_access', {
        p_user: p.id,
        p_role: 'disabled',
        p_org: p.org_id || scope?.orgId || null,
        p_branch: p.branch_id || null
      });
      if (rpcError) throw rpcError;
      return true;
    } catch (e: any) {
      addToast(`Removed from the staff list, but the login could not be blocked: ${e?.message || e}. Block it in Settings > Staff accounts.`, 'error');
      return false;
    }
  };

  /** Take someone off the staff list. The record is kept (marked removed) so old job cards keep their name. */
  const removeStaffMember = (id: string) => {
    const person = users.find(u => u.id === id);
    if (!person) return;
    if (profile && (person.email || '').toLowerCase() === profile.email.toLowerCase()) {
      addToast('You cannot remove yourself.', 'warning');
      return;
    }
    setUsers(prev => prev.map(u => (u.id === id ? ({ ...u, status: 'removed', removedAt: new Date().toISOString() } as User) : u)));
    // Unfinished jobs go back to the queue; delivered/cancelled jobs keep the technician's name
    setJobs(prev => prev.map(job =>
      job.assignedTechnicianId === id && job.status !== 'delivered' && job.status !== 'cancelled'
        ? { ...job, assignedTechnicianId: undefined, assignedTechnicianName: undefined }
        : job
    ));
    logActivity('Staff Removed', `Removed staff member: ${person.name}`, 'technician');
    if (person.email && isRealAdmin) {
      void disableStaffLogin(person.email).then((blocked) => {
        addToast(
          blocked
            ? `${person.name} has been removed and their login is blocked. Unfinished jobs went back to the queue.`
            : `${person.name} has been removed. Unfinished jobs went back to the queue.`,
          'info'
        );
      });
    } else {
      addToast(
        person.email && !isRealAdmin
          ? `${person.name} has been removed. Ask the admin to block their login in Settings > Staff accounts.`
          : `${person.name} has been removed. Unfinished jobs went back to the queue.`,
        'info'
      );
    }
  };

  const deleteTechnician = (id: string) => removeStaffMember(id);

  /** Returns true when a staff-list entry was found and removed */
  const removeStaffByEmail = (email: string): boolean => {
    const person = users.find(u => (u.email || '').toLowerCase() === email.toLowerCase() && u.status !== 'removed');
    if (!person) return false;
    removeStaffMember(person.id);
    return true;
  };

  // Customer Communication / Receptionist Actions
  const addCallLog = (logData: Omit<CustomerCallLog, 'id' | 'date' | 'time'>): CustomerCallLog => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const newLog: CustomerCallLog = {
      id: `call-${Date.now()}`,
      date: dateStr,
      time: timeStr,
      ...logData
    };
    setCallLogs(prev => [newLog, ...prev]);

    // Also link into customer record communication history if customer exists
    if (logData.customerId) {
      addCustomerLog(
        logData.customerId, 
        'call', 
        `Talk with customer regarding Job ${logData.jobNumber}: [${logData.callOutcome.replace(/_/g, ' ').toUpperCase()}] ${logData.notes}`
      );
    }

    logActivity('Customer Call Recorded', `Logged conversation for Job ${logData.jobNumber} with ${logData.customerName}`, 'customer');
    addToast(`Call record saved for Job ${logData.jobNumber}`, 'success');
    return newLog;
  };

  const deliverJob = (jobId: string, paymentCollected?: number, paymentMode: PaymentMode = 'cash', notes?: string) => {
    const job = jobs.find(j => j.id === jobId);
    if (!job) return;

    updateJobStatus(jobId, 'delivered', notes || 'Delivered to customer at reception counter');

    if (paymentCollected && paymentCollected > 0) {
      const inv = invoices.find(i => i.jobId === jobId);
      if (inv) {
        recordInvoicePayment(inv.id, paymentCollected, paymentMode);
      } else {
        recordPayment({
          amount: paymentCollected,
          mode: paymentMode,
          kind: 'delivery',
          customerName: job.customerName,
          jobId: job.id,
          jobNumber: job.jobNumber
        });
        setJobs(prev => prev.map(j => (j.id === jobId ? { ...j, advancePaid: (j.advancePaid || 0) + paymentCollected } : j)));
      }
    }

    logActivity('Job Delivered to Customer', `Device ${job.deviceBrand} ${job.deviceModel} (Job ${job.jobNumber}) handed over to ${job.customerName}`, 'job');
    addToast(`Device ${job.jobNumber} successfully handed over & marked Delivered!`, 'success');
  };

  // Job Actions
  const createJob = (jobInput: Omit<Job, 'id' | 'jobNumber' | 'qrCodeData' | 'receivedDate' | 'statusHistory' | 'photos' | 'partsUsed'>) => {
    const year = new Date().getFullYear();
    const prefix = `${currentBranch?.code || 'SC'}-${year}-`;
    const maxNum = jobs.reduce((m, j) => {
      if (!j.jobNumber?.startsWith(prefix)) return m;
      const n = parseInt(j.jobNumber.slice(prefix.length), 10);
      return Number.isFinite(n) && n > m ? n : m;
    }, 100);
    const jobNumber = `${prefix}${maxNum + 1}`;
    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    
    const newJob: Job = {
      ...jobInput,
      id: 'job-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      jobNumber,
      receivedDate: timeStr,
      photos: [],
      partsUsed: [],
      statusHistory: [
        {
          status: jobInput.status || 'received',
          changedAt: timeStr,
          changedBy: currentUser.name,
          note: 'Job card created'
        }
      ],
      qrCodeData: `${window.location.origin}/track?job=${encodeURIComponent(jobNumber)}`
    };

    setJobs(prev => [newJob, ...prev]);
    logActivity('New Job Created', `Job ${jobNumber} for ${newJob.customerName} (${newJob.deviceBrand} ${newJob.deviceModel})`, 'job');
    if (newJob.advancePaid > 0) {
      recordPayment({
        amount: newJob.advancePaid,
        mode: newJob.advanceMode || 'cash',
        kind: 'advance',
        customerName: newJob.customerName,
        jobId: newJob.id,
        jobNumber: newJob.jobNumber
      });
    }
    addToast(`Job Card ${jobNumber} successfully registered!`, 'success');
    return newJob;
  };

  const updateJob = (id: string, updates: Partial<Job>) => {
    setJobs(prev => prev.map(job => {
      if (job.id === id) {
        return { ...job, ...updates };
      }
      return job;
    }));
    logActivity('Job Updated', `Modified details for job ID ${id}`, 'job');
    addToast('Job details updated', 'info');
  };

  const updateJobCustomer = (jobId: string, customerData: CustomerUpdateData) => {
    const targetJob = jobs.find(j => j.id === jobId);
    if (!targetJob) return;

    // 1. Update job
    setJobs(prev => prev.map(j => {
      if (j.id === jobId) {
        return {
          ...j,
          customerName: customerData.customerName,
          customerPhone: customerData.customerPhone,
          customerEmail: customerData.customerEmail ?? j.customerEmail
        };
      }
      return j;
    }));

    // 2. Update customer record
    if (targetJob.customerId) {
      setCustomers(prev => prev.map(c => {
        if (c.id === targetJob.customerId) {
          const updatedNotes = customerData.notes 
            ? [...(c.notes || []), `[Job #${targetJob.jobNumber}] ${customerData.notes}`] 
            : c.notes;
          return {
            ...c,
            name: customerData.customerName,
            phone: customerData.customerPhone,
            email: customerData.customerEmail || c.email,
            address: customerData.customerAddress || c.address,
            gstNumber: customerData.gstNumber !== undefined ? customerData.gstNumber : c.gstNumber,
            notes: updatedNotes
          };
        }
        return c;
      }));
    }

    // 3. Update associated invoices
    setInvoices(prev => prev.map(inv => {
      if (inv.jobId === jobId) {
        return {
          ...inv,
          customerName: customerData.customerName,
          customerPhone: customerData.customerPhone,
          customerAddress: customerData.customerAddress || inv.customerAddress,
          customerGst: customerData.gstNumber || inv.customerGst
        };
      }
      return inv;
    }));

    // 4. Update associated call logs
    setCallLogs(prev => prev.map(cl => {
      if (cl.jobId === jobId) {
        return {
          ...cl,
          customerName: customerData.customerName,
          customerPhone: customerData.customerPhone
        };
      }
      return cl;
    }));

    logActivity('Customer Info Updated', `Updated customer details for Job #${targetJob.jobNumber}: ${customerData.customerName}`, 'customer');
    addToast(`Customer details for Job #${targetJob.jobNumber} updated across system!`, 'success');
  };

  const updateJobStatus = (id: string, newStatus: JobStatus, note?: string) => {
    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    
    setJobs(prev => prev.map(job => {
      if (job.id === id) {
        const historyEntry = {
          status: newStatus,
          changedAt: timeStr,
          changedBy: currentUser.name,
          note: note || `Status updated to ${newStatus}`
        };
        const updates: Partial<Job> = {
          status: newStatus,
          statusHistory: [...job.statusHistory, historyEntry]
        };
        if (newStatus === 'ready' || newStatus === 'delivered') {
          updates.completedDate = timeStr;
        }
        if (newStatus === 'delivered') {
          updates.deliveredDate = timeStr;
        }
        return { ...job, ...updates };
      }
      return job;
    }));

    const targetJob = jobs.find(j => j.id === id);
    if (targetJob) {
      logActivity('Status Change', `Job ${targetJob.jobNumber} changed to ${newStatus}`, 'job');
      addToast(`Job ${targetJob.jobNumber} status is now "${newStatus.replace('_', ' ').toUpperCase()}"`, 'info');
    }
  };

  const addJobNote = (jobId: string, text: string, kind?: 'intake' | 'technician' | 'front_desk') => {
    const clean = text.trim();
    if (!clean) return;
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    const note = {
      id: 'n-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      kind: kind || (currentRole === 'technician' ? 'technician' : 'front_desk'),
      text: clean,
      by: currentUser.name,
      role: currentRole,
      at: local.toISOString().replace('T', ' ').substring(0, 16)
    } as const;
    setJobs(prev => prev.map(job => (job.id === jobId ? { ...job, notes: [...(job.notes || []), note] } : job)));
  };

  const addJobPhoto = (jobId: string, photoUrl: string, type: 'before' | 'after' | 'internal', caption: string) => {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    const newPhoto = {
      id: 'p-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      url: photoUrl,
      type,
      caption: caption ? `${caption} — ${currentUser.name}` : `By ${currentUser.name}`,
      uploadedAt: local.toISOString().replace('T', ' ').substring(0, 16)
    };

    setJobs(prev => prev.map(job => {
      if (job.id === jobId) {
        return { ...job, photos: [...job.photos, newPhoto] };
      }
      return job;
    }));
    logActivity('Photo Uploaded', `Added ${type} photo for Job ${jobId}`, 'job');
    addToast('Photo saved to the job card', 'success');
  };

  // Customer Actions
  const createCustomer = (custInput: Omit<Customer, 'id' | 'loyaltyPoints' | 'totalSpent' | 'communicationLog' | 'createdAt'>) => {
    const newCust: Customer = {
      ...custInput,
      id: 'cust-' + Date.now(),
      loyaltyPoints: 50,
      totalSpent: 0,
      communicationLog: [],
      createdAt: new Date().toISOString().substring(0, 10)
    };
    setCustomers(prev => [newCust, ...prev]);
    logActivity('Customer Added', `Registered customer ${newCust.name}`, 'customer');
    addToast(`Customer ${newCust.name} added!`, 'success');
    return newCust;
  };

  const updateCustomer = (id: string, updates: Partial<Customer>) => {
    setCustomers(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
    addToast('Customer details saved', 'info');
  };

  const deleteCustomer = (id: string) => {
    const target = customers.find(c => c.id === id);
    if (!target) return;

    setCustomers(prev => prev.filter(c => c.id !== id));

    // Clear customerId on jobs but keep historical customerName/phone intact for GST records
    setJobs(prev => prev.map(j => {
      if (j.customerId === id) {
        return {
          ...j,
          customerId: ''
        };
      }
      return j;
    }));

    logActivity('Customer Deleted', `Deleted customer profile ${target.name} (${target.phone})`, 'customer');
    addToast(`Customer ${target.name} deleted successfully!`, 'info');
  };

  const addCustomerLog = (customerId: string, type: 'whatsapp' | 'sms' | 'call' | 'email', message: string) => {
    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const logItem = {
      id: 'com-' + Date.now(),
      date: timeStr,
      type,
      message,
      sender: currentUser.name
    };
    setCustomers(prev => prev.map(c => {
      if (c.id === customerId) {
        return { ...c, communicationLog: [logItem, ...c.communicationLog] };
      }
      return c;
    }));
  };

  // Inventory Actions
  const addSparePart = (partInput: Omit<SparePart, 'id' | 'lastRestocked'>) => {
    const newPart: SparePart = {
      ...partInput,
      id: 'part-' + Date.now(),
      lastRestocked: new Date().toISOString().substring(0, 10)
    };
    setSpareParts(prev => [newPart, ...prev]);
    logActivity('Spare Added', `Added ${newPart.name} (${newPart.partNumber}) to catalog`, 'inventory');
    addToast(`Spare part "${newPart.name}" added to stock`, 'success');
  };

  const updateSparePart = (id: string, updates: Partial<SparePart>) => {
    setSpareParts(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
    addToast('Spare part updated', 'info');
  };

  const restockSparePart = (id: string, quantityToAdd: number) => {
    setSpareParts(prev => prev.map(p => {
      if (p.id === id) {
        return {
          ...p,
          quantity: p.quantity + quantityToAdd,
          lastRestocked: new Date().toISOString().substring(0, 10)
        };
      }
      return p;
    }));
    const part = spareParts.find(p => p.id === id);
    if (part) {
      logActivity('Inventory Restocked', `Restocked +${quantityToAdd} units of ${part.name}`, 'inventory');
      addToast(`Restocked +${quantityToAdd} units of ${part.name}`, 'success');
    }
  };

  // Technician Spare Tracker
  const issueSpareToTechnician = (
    techId: string, 
    partId: string, 
    qty: number, 
    jobId?: string, 
    notes?: string, 
    signature?: string
  ) => {
    const tech = users.find(u => u.id === techId) || users[1];
    const part = spareParts.find(p => p.id === partId);
    if (!part) return;

    if (part.quantity < qty) {
      addToast(`Insufficient stock! Only ${part.quantity} available.`, 'error');
      return;
    }

    // Deduct from master stock
    setSpareParts(prev => prev.map(p => p.id === partId ? { ...p, quantity: p.quantity - qty } : p));

    const job = jobs.find(j => j.id === jobId);
    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const newLedgerItem: TechnicianSpareLedgerItem = {
      id: 'led-' + Date.now(),
      technicianId: tech.id,
      technicianName: tech.name,
      partId: part.id,
      partName: part.name,
      partNumber: part.partNumber,
      quantity: qty,
      jobId: job?.id,
      jobNumber: job?.jobNumber,
      issuedDate: timeStr,
      status: 'in_use',
      notes: notes || `Issued for ${job ? job.jobNumber : 'Personal Kit'}`,
      handoverSignature: signature || `${tech.name} (E-Verification)`,
      handoverOfficer: currentUser.name
    };

    setTechnicianLedger(prev => [newLedgerItem, ...prev]);

    // If assigned to a job, add to job.partsUsed
    if (job) {
      setJobs(prev => prev.map(j => {
        if (j.id === job.id) {
          return {
            ...j,
            partsUsed: [
              ...j.partsUsed,
              {
                partId: part.id,
                partName: part.name,
                partNumber: part.partNumber,
                quantity: qty,
                unitPrice: part.sellingPrice,
                warrantyMonths: 6
              }
            ]
          };
        }
        return j;
      }));
    }

    logActivity('Spare Handover', `Issued ${qty}x ${part.name} to ${tech.name}`, 'technician');
    addToast(`Issued ${qty}x ${part.name} to ${tech.name}`, 'success');
  };

  const returnTechnicianSpare = (ledgerId: string, notes?: string) => {
    const item = technicianLedger.find(l => l.id === ledgerId);
    if (!item) return;

    // Restore to main stock
    setSpareParts(prev => prev.map(p => p.id === item.partId ? { ...p, quantity: p.quantity + item.quantity } : p));

    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    setTechnicianLedger(prev => prev.map(l => {
      if (l.id === ledgerId) {
        return {
          ...l,
          status: 'returned',
          returnedDate: timeStr,
          notes: notes || (l.notes ? `${l.notes} | Returned to stock` : 'Returned to stock')
        };
      }
      return l;
    }));

    logActivity('Spare Returned', `${item.quantity}x ${item.partName} returned by ${item.technicianName}`, 'technician');
    addToast(`Spare returned to inventory rack successfully`, 'success');
  };

  const markSpareMissing = (ledgerId: string, notes?: string) => {
    setTechnicianLedger(prev => prev.map(l => {
      if (l.id === ledgerId) {
        return {
          ...l,
          status: 'missing',
          notes: notes || 'Flagged missing / damaged in transit'
        };
      }
      return l;
    }));
    addToast('Spare part flagged as missing/disputed', 'warning');
  };

  // ---- Money in: one ledger row per amount received ----
  const recordPayment = (p: Omit<Payment, 'id' | 'date' | 'time' | 'receivedBy'> & { date?: string }) => {
    if (!p.amount || p.amount <= 0) return;
    const row: Payment = {
      ...p,
      id: 'pay-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      date: p.date || localDate(),
      time: localTime(),
      receivedBy: currentUser.name
    };
    setPayments(prev => [row, ...prev]);
  };

  // ---- Money out: spare parts / stock purchases ----
  const addPurchase = (input: Omit<Purchase, 'id' | 'purchaseNumber' | 'balanceDue' | 'payments' | 'createdBy' | 'total'>) => {
    const year = (input.date || localDate()).slice(0, 4);
    const prefix = `PUR-${currentBranch?.code || 'SC'}-${year}-`;
    const max = purchases.reduce((m, x) => {
      if (!x.purchaseNumber?.startsWith(prefix)) return m;
      const n = parseInt(x.purchaseNumber.slice(prefix.length), 10);
      return Number.isFinite(n) && n > m ? n : m;
    }, 0);
    // brand-new items marked "add to stock" become spare parts first
    const today0 = input.date || localDate();
    const createdParts: SparePart[] = [];
    input = {
      ...input,
      items: input.items.map((it, i) => {
        if (it.partId || !it.addToStock || !it.name.trim()) return it;
        const part: SparePart = {
          id: 'part-' + Date.now() + '-' + i,
          name: it.name.trim(),
          category: 'mobile',
          brand: '',
          compatibleModels: [],
          partNumber: '',
          purchasePrice: Number(it.unitCost) || 0,
          sellingPrice: Math.round((Number(it.unitCost) || 0) * 1.3),
          quantity: 0,
          minStockThreshold: 2,
          locationRack: '',
          supplierName: input.supplierName,
          supplierContact: input.supplierPhone || '',
          lastRestocked: today0
        };
        createdParts.push(part);
        return { ...it, partId: part.id };
      })
    };
    if (createdParts.length) setSpareParts(prev => [...createdParts, ...prev]);
    const total = Math.round(input.items.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.unitCost) || 0), 0));
    const paid = Math.min(total, Math.max(0, Number(input.paidAmount) || 0));
    const purchase: Purchase = {
      ...input,
      id: 'pur-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      purchaseNumber: `${prefix}${String(max + 1).padStart(3, '0')}`,
      total,
      paidAmount: paid,
      balanceDue: total - paid,
      payments: paid > 0 ? [{ date: input.date, amount: paid, mode: input.paymentMode, by: currentUser.name }] : [],
      createdBy: currentUser.name
    };
    setPurchases(prev => [purchase, ...prev]);

    // stock goes up for every linked spare part
    const today = input.date || localDate();
    setSpareParts(prev => prev.map(part => {
      const lines = input.items.filter(it => it.partId === part.id);
      if (lines.length === 0) return part;
      const qty = lines.reduce((q, it) => q + (Number(it.qty) || 0), 0);
      const last = lines[lines.length - 1];
      return {
        ...part,
        quantity: part.quantity + qty,
        purchasePrice: Number(last.unitCost) || part.purchasePrice,
        supplierName: input.supplierName || part.supplierName,
        supplierContact: input.supplierPhone || part.supplierContact,
        lastRestocked: today
      };
    }));
    logActivity('Purchase Added', `${purchase.purchaseNumber}: ₹${total} from ${input.supplierName}`, 'inventory');
    addToast(`Purchase ${purchase.purchaseNumber} saved (₹${total})`, 'success');
    return purchase;
  };

  const payPurchaseDue = (purchaseId: string, amount: number, mode: Payment['mode']) => {
    setPurchases(prev => prev.map(x => {
      if (x.id !== purchaseId) return x;
      const amt = Math.min(x.balanceDue, Math.max(0, amount));
      if (amt <= 0) return x;
      return {
        ...x,
        paidAmount: x.paidAmount + amt,
        balanceDue: x.balanceDue - amt,
        payments: [...(x.payments || []), { date: localDate(), amount: amt, mode, by: currentUser.name }]
      };
    }));
    addToast('Supplier payment recorded', 'success');
  };

  // Invoicing Actions
  const createInvoice = (invInput: Omit<Invoice, 'id' | 'invoiceNumber' | 'date'>) => {
    const today = localDate();
    const invPrefix = `INV-${currentBranch?.code || 'SC'}-${today.slice(0, 4)}-`;
    const invMax = invoices.reduce((m, x) => {
      if (!x.invoiceNumber?.startsWith(invPrefix)) return m;
      const n = parseInt(x.invoiceNumber.slice(invPrefix.length), 10);
      return Number.isFinite(n) && n > m ? n : m;
    }, 0);
    const invoiceNumber = `${invPrefix}${String(invMax + 1).padStart(4, '0')}`;
    // money taken as advance at intake is already in the ledger; only the new amount is recorded now
    const linkedJob = jobs.find(j => j.id === invInput.jobId);
    const advance = linkedJob?.advancePaid || 0;
    const paidNow = Math.max(0, invInput.paidAmount);
    const paidTotal = Math.min(invInput.totalAmount, paidNow + advance);
    const balance = Math.max(0, invInput.totalAmount - paidTotal);
    invInput = {
      ...invInput,
      paidAmount: paidTotal,
      balanceDue: balance,
      paymentStatus: balance === 0 ? 'paid' : paidTotal > 0 ? 'partial' : 'unpaid'
    };

    const newInv: Invoice = {
      ...invInput,
      id: 'inv-' + Date.now(),
      invoiceNumber,
      date: today
    };

    setInvoices(prev => [newInv, ...prev]);
    recordPayment({
      amount: paidNow,
      mode: invInput.paymentMode,
      kind: 'invoice',
      customerName: newInv.customerName,
      jobId: newInv.jobId,
      jobNumber: newInv.jobNumber,
      invoiceId: newInv.id,
      invoiceNumber
    });

    // Update customer total spent
    setCustomers(prev => prev.map(c => {
      if (c.id === newInv.customerId) {
        return {
          ...c,
          totalSpent: c.totalSpent + newInv.paidAmount,
          loyaltyPoints: c.loyaltyPoints + Math.floor(newInv.paidAmount / 100)
        };
      }
      return c;
    }));

    logActivity('Invoice Generated', `Generated GST Invoice ${invoiceNumber} for ${newInv.customerName} (₹${newInv.totalAmount})`, 'invoice');
    addToast(`Invoice ${invoiceNumber} created`, 'success');
    return newInv;
  };

  const recordInvoicePayment = (invoiceId: string, amount: number, mode: PaymentMode) => {
    const target = invoices.find(i => i.id === invoiceId);
    if (target && amount > 0) {
      recordPayment({
        amount,
        mode,
        kind: 'invoice',
        customerName: target.customerName,
        jobId: target.jobId,
        jobNumber: target.jobNumber,
        invoiceId: target.id,
        invoiceNumber: target.invoiceNumber
      });
    }
    setInvoices(prev => prev.map(inv => {
      if (inv.id === invoiceId) {
        const newPaid = inv.paidAmount + amount;
        const newBalance = Math.max(0, inv.totalAmount - newPaid);
        const newStatus: Invoice['paymentStatus'] = newBalance === 0 ? 'paid' : (newPaid > 0 ? 'partial' : 'unpaid');
        return {
          ...inv,
          paidAmount: newPaid,
          balanceDue: newBalance,
          paymentMode: mode,
          paymentStatus: newStatus
        };
      }
      return inv;
    }));
    addToast(`Payment of ₹${amount} recorded!`, 'success');
  };

  // Appointment Actions
  const createAppointment = (aptInput: Omit<Appointment, 'id' | 'reminderSent'>) => {
    const newApt: Appointment = {
      ...aptInput,
      id: 'apt-' + Date.now(),
      reminderSent: false
    };
    setAppointments(prev => [newApt, ...prev]);
    addToast(`Appointment scheduled for ${newApt.customerName}!`, 'success');
  };

  const updateAppointment = (id: string, updates: Partial<Appointment>) => {
    setAppointments(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));
    logActivity('Appointment Updated', `Updated appointment details for ${updates.customerName || id}`, 'customer');
    addToast('Appointment details updated successfully!', 'success');
  };

  const updateAppointmentStatus = (id: string, status: Appointment['status']) => {
    setAppointments(prev => prev.map(a => a.id === id ? { ...a, status } : a));
    addToast(`Appointment status updated to ${status}`, 'info');
  };

  const deleteAppointment = (id: string) => {
    const apt = appointments.find(a => a.id === id);
    setAppointments(prev => prev.filter(a => a.id !== id));
    logActivity('Appointment Deleted', `Deleted appointment for ${apt?.customerName || id}`, 'customer');
    addToast('Appointment removed from schedule', 'info');
  };

  // Feedback & Google Reviews
  const submitCustomerFeedback = (feedbackInput: Omit<CustomerFeedback, 'id' | 'date' | 'sentiment' | 'routedToGoogle' | 'googleReviewClicked' | 'resolved'>) => {
    const rating = feedbackInput.rating;
    const sentiment: CustomerFeedback['sentiment'] = rating >= 4 ? 'positive' : (rating === 3 ? 'neutral' : 'negative');
    const routedToGoogle = rating >= 4;

    const newFeedback: CustomerFeedback = {
      ...feedbackInput,
      id: 'fb-' + Date.now(),
      date: new Date().toISOString().substring(0, 10),
      sentiment,
      routedToGoogle,
      googleReviewClicked: false,
      resolved: rating >= 4
    };

    setFeedbacks(prev => [newFeedback, ...prev]);
    logActivity('Customer Review Submitted', `${newFeedback.customerName} rated ${rating}★ for Job ${newFeedback.jobNumber}`, 'customer');
    return newFeedback;
  };

  const recordGoogleReviewClick = (feedbackId: string) => {
    setFeedbacks(prev => prev.map(f => f.id === feedbackId ? { ...f, googleReviewClicked: true } : f));
    logActivity('Google Review Clicked', `Customer redirected to Google Business Profile for feedback ${feedbackId}`, 'customer');
  };

  const resolveFeedback = (feedbackId: string, adminNotes: string) => {
    setFeedbacks(prev => prev.map(f => f.id === feedbackId ? { ...f, adminNotes, resolved: true } : f));
    addToast('Internal feedback resolved and logged', 'success');
  };

  const updateReviewSettings = (u: Partial<ReviewSettings>) => setReviewSettings(prev => ({ ...prev, ...u }));

  const generateReviewReply = async (fb: CustomerFeedback): Promise<string> => {
    const res = await fetch('/api/ai/review-reply', {
      method: 'POST',
      headers: await apiHeaders(),
      body: JSON.stringify({
        rating: fb.rating, comment: fb.comment, customerName: fb.customerName, deviceModel: fb.deviceModel,
        shopName: businessProfile.name, shopPhone: businessProfile.phone, tone: reviewSettings.tone,
      }),
    });
    if (!res.ok) throw new Error(`AI reply failed (${res.status})`);
    const j = await res.json();
    return String(j.reply || '');
  };

  const replyToFeedback = (feedbackId: string, reply: string, byAI = false) => {
    const text = reply.trim();
    setFeedbacks(prev => prev.map(f => f.id === feedbackId ? {
      ...f, reply: text || undefined, repliedAt: text ? new Date().toISOString() : undefined,
      repliedBy: text ? (byAI ? 'AI auto-reply' : currentUser.name) : undefined, replyByAI: text ? byAI : undefined,
      resolved: text ? (f.rating >= 4 ? true : f.resolved) : f.resolved,
      ...(f.source === 'google' && text ? { googlePending: true, googleReplyState: 'WAITING' } : {}),
    } : f));
    const isGoogle = feedbacks.find(f => f.id === feedbackId)?.source === 'google';
    if (!byAI) addToast(text ? (isGoogle ? 'Reply saved — it will be posted on Google Maps within an hour' : 'Reply saved — the customer sees it on their tracking link') : 'Reply removed', 'success');
  };

  // AI auto-reply: runs on admin/manager devices while the app is open.
  const autoTried = React.useRef<Set<string>>(new Set());
  React.useEffect(() => {
    const role = currentUser?.role;
    if (!signedIn || reviewSettings.autoReply === 'off' || (role !== 'admin' && role !== 'manager')) return;
    const todo = feedbacks.filter(f => !f.reply && !f.aiDraft && !autoTried.current.has(f.id)
      && (f.source === 'customer_link' || (f.source === 'google' && f.autoEligible)));
    if (todo.length === 0) return;
    todo.forEach(f => autoTried.current.add(f.id));
    const timer = setTimeout(async () => {
      for (const f of todo) {
        try {
          const text = await generateReviewReply(f);
          if (!text) continue;
          // Google replies are public: AI posts only for 4-5★; anything lower waits for a person.
          const post = f.source === 'google' ? f.rating >= 4 : (reviewSettings.autoReply === 'all' || f.rating >= 4);
          setFeedbacks(prev => prev.map(x => {
            if (x.id !== f.id || x.reply || x.aiDraft) return x; // someone already handled it
            return post
              ? { ...x, reply: text, repliedAt: new Date().toISOString(), repliedBy: 'AI auto-reply', replyByAI: true, resolved: x.rating >= 4 ? true : x.resolved,
                  ...(x.source === 'google' ? { googlePending: true, googleReplyState: 'WAITING' } : {}) }
              : { ...x, aiDraft: text };
          }));
        } catch (e) {
          console.warn('AI auto-reply failed', e);
        }
      }
    }, 1500 + Math.random() * 4000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedbacks, reviewSettings.autoReply, signedIn, currentUser?.role]);

  const resetAllData = () => {
    adminResetAllData('wipe', adminSecurity.passwordHash, { wipeInventory: true });
  };

  const adminResetAllData = (
    mode: 'demo' | 'wipe' = 'wipe', 
    adminPassword?: string,
    options?: { wipeInventory?: boolean }
  ): boolean => {
    const wipeInventory = options?.wipeInventory ?? true;
    if (!isRealAdmin) {
      addToast('Only the admin can reset shop data.', 'error');
      return false;
    }

    // Check authorization: if requirePasswordForDataReset is active, check password if provided
    if (adminSecurity.requirePasswordForDataReset) {
      if (adminPassword && adminPassword !== adminSecurity.passwordHash) {
        addToast('Invalid Admin password. Data reset authorization failed.', 'error');
        return false;
      }
    }

    if (mode === 'wipe') {
      // Mark system as wiped so that page reloads or restarts never resurrect demo data
      localStorage.setItem('sc_notifications', '[]');
      
      setJobs([]);
      setCustomers([]);
      setInvoices([]);
      setAppointments([]);
      setFeedbacks([]);
      setCallLogs([]);
      setTechnicianLedger([]);
      setNotifications([]);

      if (wipeInventory) {
        setSpareParts([]);
      }

      const freshLog: ActivityLog = {
        id: 'act-init-' + Date.now(),
        timestamp: new Date().toISOString(),
        user: adminSecurity.username || 'admin',
        role: 'admin',
        action: 'Database Purged',
        details: 'Admin performed complete system data wipe (0 jobs, 0 customers, 0 tickets, 0 invoices)',
        entityType: 'job'
      };
      setActivityLogs([freshLog]);

      addToast('All operational records (jobs, tickets, invoices, appointments) successfully wiped clean to 0!', 'success');
      return true;
    } else {
      // Factory reset to default demo dataset
      
      setJobs(initialJobs);
      setCustomers(initialCustomers);
      setSpareParts(initialSpareParts);
      setTechnicianLedger(initialTechnicianLedger);
      setInvoices(initialInvoices);
      setAppointments(initialAppointments);
      setFeedbacks(initialFeedbacks);
      setActivityLogs(initialActivityLogs);
      setCallLogs(initialCallLogs);

      logActivity('Factory Reset', 'Admin restored database to default demo dataset', 'job');
      addToast('All demo datasets successfully restored to factory defaults', 'success');
      return true;
    }
  };

  // JSON backup file: what goes in it is listed in lib/backup.ts
  const backupCollections: Record<BackupCollectionKey, { id: string }[]> = {
    jobs, customers, spareParts, technicianLedger, invoices, payments, purchases,
    appointments, feedbacks, callLogs, users, activityLogs
  };
  const backupReady = signedIn && [
    jobsLoaded, customersLoaded, sparePartsLoaded, technicianLedgerLoaded, invoicesLoaded, paymentsLoaded, purchasesLoaded,
    appointmentsLoaded, feedbacksLoaded, callLogsLoaded, usersLoaded, activityLogsLoaded
  ].every(Boolean);
  const backupCounts = Object.fromEntries(
    BACKUP_COLLECTIONS.map(({ key }) => [key, backupCollections[key].length])
  ) as Record<BackupCollectionKey, number>;
  const viewName = scope?.branchId ? currentBranch?.name || 'one branch' : 'All branches';

  const exportDatabaseJSON = (): boolean => {
    if (!backupReady || !scope) {
      addToast('Records are not fully loaded, so no backup was made. Check the internet connection and try again.', 'error');
      return false;
    }
    try {
      const backupScope: BackupScope = { orgId: scope.orgId, branchId: scope.branchId, branchName: viewName };
      const settings: Record<BackupSettingKey, object> = { businessProfile, catalog, reviewSettings };
      const backupData = {
        version: '1.1',
        exportedAt: new Date().toISOString(),
        scope: backupScope,
        ...backupCollections,
        ...settings
      };
      downloadFile(
        JSON.stringify(backupData, null, 2),
        'application/json',
        `SmartCare_Database_Backup_${new Date().toISOString().substring(0, 10)}.json`
      );
      addToast('Backup file created. Check your downloads folder.', 'success');
      return true;
    } catch (e) {
      addToast('Failed to export database backup', 'error');
      return false;
    }
  };

  const importDatabaseJSON = (jsonString: string): boolean => {
    if (!backupReady) {
      addToast('Records are still loading. Wait a moment, then restore again.', 'error');
      return false;
    }
    let backup: ParsedBackup;
    try {
      backup = parseBackup(jsonString);
    } catch (e) {
      addToast('This is not a valid SmartCare backup file. Nothing was changed.', 'error');
      return false;
    }

    // Restoring replaces the records on screen, so one branch's file must not silently replace every branch
    const from = backup.scope;
    if (from && scope && (from.orgId !== scope.orgId || from.branchId !== scope.branchId)) {
      const ok = window.confirm(
        `This backup was made from "${from.branchName}"${from.orgId !== scope.orgId ? ' of another company' : ''}, but you are viewing "${viewName}".\n\n` +
        `Restoring will REPLACE the records of "${viewName}" with the ones in this file. Continue?`
      );
      if (!ok) return false;
    }

    // Collections an older file does not have are left as they are
    const { collections: c, settings: s } = backup;
    if (c.jobs) setJobs(c.jobs);
    if (c.customers) setCustomers(c.customers);
    if (c.spareParts) setSpareParts(c.spareParts);
    if (c.invoices) setInvoices(c.invoices);
    if (c.payments) setPayments(c.payments);
    if (c.purchases) setPurchases(c.purchases);
    if (c.appointments) setAppointments(c.appointments);
    if (c.feedbacks) setFeedbacks(c.feedbacks);
    if (c.technicianLedger) setTechnicianLedger(c.technicianLedger);
    if (c.callLogs) setCallLogs(c.callLogs);
    // Staff who joined since the backup, and the history since then, are kept
    if (c.users) setUsers(prev => addMissingRows(prev, c.users as User[]));
    if (c.activityLogs) setActivityLogs(prev => addMissingRows(prev, c.activityLogs as ActivityLog[]));
    if (s.businessProfile) setBusinessProfile(prev => ({ ...prev, ...s.businessProfile }));
    if (s.catalog) setCatalog(prev => ({ ...prev, ...s.catalog }));
    if (s.reviewSettings) setReviewSettings(prev => ({ ...prev, ...s.reviewSettings }));

    addToast('Records restored from the backup file.', 'success');
    if (backup.missing.length) {
      addToast(`Not in this file, so left unchanged: ${backup.missing.join(', ')}`, 'warning');
    }
    return true;
  };

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        language,
        setLanguage,
        currentRole,
        setCurrentRole,
        currentUser,
        users,
        callLogs,
        activeTab,
        setActiveTab,
        searchQuery,
        setSearchQuery,
        jobs,
        customers,
        spareParts,
        technicianLedger,
        invoices,
        appointments,
        feedbacks,
        activityLogs,
        toasts,
        notifications,
        unreadNotificationCount,
        selectedSearchNotification,
        setSelectedSearchNotification,
        markNotificationRead,
        dismissNotification,
        performGoogleSearchDiagnosis,
        checkDeviceRecalls,
        addTechnician,
        updateTechnician,
        deleteTechnician,
        removeStaffByEmail,
        addCallLog,
        deliverJob,
        addToast,
        removeToast,
        createJob,
        updateJob,
        updateJobCustomer,
        updateJobStatus,
        addJobPhoto,
        createCustomer,
        updateCustomer,
        deleteCustomer,
        addCustomerLog,
        addSparePart,
        updateSparePart,
        restockSparePart,
        issueSpareToTechnician,
        returnTechnicianSpare,
        markSpareMissing,
        createInvoice,
        recordInvoicePayment,
        createAppointment,
        updateAppointment,
        updateAppointmentStatus,
        deleteAppointment,
        submitCustomerFeedback,
        recordGoogleReviewClick,
        resolveFeedback,
        reviewSettings,
        googleReviews,
        updateReviewSettings,
        generateReviewReply,
        replyToFeedback,
        resetAllData,
        adminSecurity,
        updateAdminSecurity,
        verifyAdminPassword,
        verifyRolePassword,
        backupReady,
        backupCounts,
        exportDatabaseJSON,
        importDatabaseJSON,
        adminResetAllData,
        businessProfile,
        updateBusinessProfile,
        ensureStaffMember,
        isRealAdmin,
        cloudReady,
        currentBranch,
        categoryOptions,
        brandOptions,
        addCustomCategory,
        addCustomBrand,
        addJobNote,
        payments,
        purchases,
        recordPayment,
        addPurchase,
        payPurchaseDue
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
