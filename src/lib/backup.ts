/**
 * Contents of the JSON backup file.
 *
 * Add every new cloud collection to BACKUP_COLLECTIONS: the export, the restore and the
 * Data Backup page all work from this list. AppContext will not compile until the new one is wired in.
 */
export const BACKUP_COLLECTIONS = [
  { key: 'jobs', label: 'Repair jobs' },
  { key: 'customers', label: 'Customers' },
  { key: 'spareParts', label: 'Spare parts' },
  { key: 'technicianLedger', label: 'Technician spares ledger' },
  { key: 'invoices', label: 'Invoices' },
  { key: 'payments', label: 'Payments' },
  { key: 'purchases', label: 'Purchases' },
  { key: 'appointments', label: 'Appointments' },
  { key: 'feedbacks', label: 'Customer feedback' },
  { key: 'callLogs', label: 'Call logs' },
  { key: 'users', label: 'Staff directory' },
  { key: 'activityLogs', label: 'Activity log' },
] as const;

export const BACKUP_SETTINGS = ['businessProfile', 'catalog', 'reviewSettings'] as const;

export type BackupCollectionKey = (typeof BACKUP_COLLECTIONS)[number]['key'];
export type BackupSettingKey = (typeof BACKUP_SETTINGS)[number];

/** The view the backup was taken from. branchId is null for "All branches". */
export interface BackupScope {
  orgId: string;
  branchId: string | null;
  branchName: string;
}

export interface ParsedBackup {
  collections: Partial<Record<BackupCollectionKey, any[]>>;
  settings: Partial<Record<BackupSettingKey, Record<string, any>>>;
  /** labels of the collections this file does not contain (files made by older versions) */
  missing: string[];
  /** absent in files made before version 1.1 */
  scope?: BackupScope;
}

/** Reads a backup file of any version. Throws when the text is not a SmartCare backup. */
export const parseBackup = (jsonString: string): ParsedBackup => {
  const data = JSON.parse(jsonString);
  const parsed: ParsedBackup = { collections: {}, settings: {}, missing: [] };
  BACKUP_COLLECTIONS.forEach(({ key, label }) => {
    if (Array.isArray(data?.[key])) parsed.collections[key] = data[key];
    else parsed.missing.push(label);
  });
  if (Object.keys(parsed.collections).length === 0) throw new Error('Not a SmartCare backup file');
  BACKUP_SETTINGS.forEach((key) => {
    const value = data[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) parsed.settings[key] = value;
  });
  if (data.scope?.orgId) parsed.scope = data.scope;
  return parsed;
};

/** Current rows stay as they are; rows found only in the backup are added back. */
export const addMissingRows = <T extends { id: string }>(current: T[], backup: T[]): T[] => {
  const ids = new Set(current.map((x) => x.id));
  const missing = backup.filter((x) => !ids.has(x.id));
  return missing.length ? [...current, ...missing] : current;
};

export const downloadFile = (content: string, type: string, filename: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
