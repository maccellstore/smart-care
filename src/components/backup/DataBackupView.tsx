import React from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/translations';
import { BACKUP_COLLECTIONS, downloadFile } from '../../lib/backup';
import { ArrowRight, Database, Download, FileSpreadsheet, Info, Loader2 } from 'lucide-react';

type CsvTable = 'jobs' | 'customers' | 'inventory';

const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export const DataBackupView: React.FC = () => {
  const { 
    jobs, 
    spareParts, 
    customers, 
    backupReady,
    backupCounts,
    exportDatabaseJSON,
    setActiveTab,
    language,
    addToast 
  } = useApp();
  const { scope, branches } = useAuth();
  const t = useI18n(language);

  const branchName = scope?.branchId ? branches.find(b => b.id === scope.branchId)?.name || 'this branch' : 'All branches';

  const handleExportCSV = (table: CsvTable) => {
    let headers: string[] = [];
    let rows: unknown[][] = [];

    if (table === 'jobs') {
      headers = ['Job Number', 'Customer Name', 'Phone', 'Device', 'Serial/IMEI', 'Status', 'Cost', 'Due Date'];
      rows = jobs.map(j => [j.jobNumber, j.customerName, j.customerPhone, `${j.deviceBrand} ${j.deviceModel}`, j.serialOrImei, j.status, j.finalCost || j.estimatedCost, j.dueDate]);
    } else if (table === 'customers') {
      headers = ['ID', 'Name', 'Phone', 'Email', 'Address', 'Total Spent', 'Points'];
      rows = customers.map(c => [c.id, c.name, c.phone, c.email, c.address, c.totalSpent, c.loyaltyPoints]);
    } else {
      headers = ['Part Number', 'Name', 'Category', 'Quantity', 'Purchase Price', 'Selling Price', 'Rack'];
      rows = spareParts.map(p => [p.partNumber, p.name, p.category, p.quantity, p.purchasePrice, p.sellingPrice, p.locationRack]);
    }

    const csv = [headers.join(','), ...rows.map(row => row.map(csvCell).join(','))].join('\n');
    // The BOM makes Excel show Malayalam text correctly
    downloadFile('\uFEFF' + csv, 'text/csv;charset=utf-8', `SmartCare_${table}_export_${Date.now()}.csv`);
    addToast(`${rows.length} ${table} rows exported to CSV`, 'success');
  };

  const csvTables: { table: CsvTable; label: string; count: number }[] = [
    { table: 'jobs', label: 'Repair jobs', count: jobs.length },
    { table: 'customers', label: 'Customers', count: customers.length },
    { table: 'inventory', label: 'Spare parts & inventory', count: spareParts.length }
  ];

  const card = 'rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4';

  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
          {t('navDataBackup')}
        </h1>
        <p className="text-xs text-slate-500">
          Download a copy of your shop records to this device
        </p>
      </div>

      <div className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/30 p-4 flex items-start gap-3 text-xs text-slate-700 dark:text-slate-300">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <p>
          Backups are made only when you press a download button here. Nothing is sent to Google Sheets or Google Drive.
          Keep the downloaded file somewhere safe, away from this device.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Full JSON backup */}
        <div className={card}>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Full backup (JSON)</h3>
              <p className="text-xs text-slate-500">
                Can be restored later. Covers: <strong>{branchName}</strong>
              </p>
            </div>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
            {BACKUP_COLLECTIONS.map(({ key, label }) => (
              <li key={key} className="flex items-center justify-between gap-3">
                <span className="text-slate-600 dark:text-slate-300">{label}</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">{backupReady ? backupCounts[key] : '…'}</span>
              </li>
            ))}
          </ul>

          <p className="text-[11px] text-slate-500">
            Also includes the business profile, custom brands and categories, and review reply settings.
            Photos are not inside the file, only links to them.
          </p>

          <button
            type="button"
            onClick={exportDatabaseJSON}
            disabled={!backupReady}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition active:scale-95 disabled:opacity-50"
          >
            {backupReady ? <Download className="w-4 h-4" /> : <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{backupReady ? 'Download full backup' : 'Loading records...'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className="flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline text-left"
          >
            <span>To restore a backup, open Settings, then Data Backup & Wipe</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>

        {/* CSV exports */}
        <div className={card}>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Spreadsheet files (CSV)</h3>
              <p className="text-xs text-slate-500">
                Open in Excel or Google Sheets. These have the main columns only and cannot be restored.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {csvTables.map(({ table, label, count }) => (
              <div key={table} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">{label}</div>
                  <div className="font-mono text-slate-500">{backupReady ? `${count} records` : '…'}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleExportCSV(table)}
                  disabled={!backupReady}
                  aria-label={`Download ${label} CSV`}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition active:scale-95 disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
