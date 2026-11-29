import React, { useState } from 'react';
import axios from 'axios';
import { Upload, Download, FileSpreadsheet, Smartphone, CheckCircle, AlertTriangle, RefreshCw } from 'lucide-react';

export const ContactImport: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);
  const [duplicateAction, setDuplicateAction] = useState<'SKIP' | 'UPDATE'>('SKIP');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setPreviewData(null);
      setImportResult(null);
    }
  };

  const handleUploadAndPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setLoading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post('/api/contacts/import-file', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPreviewData(res.data);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to parse file.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!previewData || !previewData.rawRows) return;

    setLoading(true);
    try {
      const contactsToImport = previewData.rawRows.map((r: any) => ({
        name: r.Name || r.name || r['Full Name'] || r.FN,
        phone: String(r.Phone || r.phone || r['Mobile'] || r.TEL || ''),
        altPhone: r.AltPhone || r.alt_phone || '',
        address: r.Address || r.address || '',
        email: r.Email || r.email || '',
        notes: r.Notes || r.notes || '',
      }));

      const res = await axios.post('/api/contacts/confirm-import', {
        contacts: contactsToImport,
        duplicateAction,
      });

      setImportResult(res.data);
      setPreviewData(null);
      setFile(null);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to import contacts.');
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerAndroidSync = async () => {
    try {
      const cap = (window as any).Capacitor;
      if (cap && cap.isNativePlatform()) {
        const Contacts = cap.Plugins?.CapacitorContacts || cap.Plugins?.Contacts;
        if (Contacts) {
          const perm = await Contacts.requestPermissions();
          if (perm.contacts === 'granted') {
            const result = await Contacts.getContacts({ projection: { name: true, phones: true } });
            const nativeContacts = (result.contacts || []).map((c: any) => ({
              name: c.name?.display || 'Unknown',
              phone: c.phones && c.phones[0] ? c.phones[0].number : '',
            })).filter((c: any) => c.phone);

            const syncRes = await axios.post('/api/contacts/sync-native', { nativeContacts });
            alert(`Android native contacts synced! ${syncRes.data.imported} imported, ${syncRes.data.skipped} existing skipped.`);
          } else {
            alert('Android Contact Permission was denied.');
          }
        } else {
          alert('Capacitor Contacts plugin not loaded.');
        }
      } else {
        alert('Android native contact sync requires running inside the Android Capacitor APK app.');
      }
    } catch (err: any) {
      alert('Native contact sync failed: ' + err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-cmc-text flex items-center gap-2">
            <Upload className="w-6 h-6 text-cmc-red" />
            <span>Contact Import & Sync Centre</span>
          </h1>
          <p className="text-xs text-cmc-muted mt-1">
            Import customer contacts from CSV, XLSX, VCF files or sync natively on Android
          </p>
        </div>

        <div className="flex items-center gap-3">
          <a
            href="/api/contacts/template"
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-cmc-card border border-cmc-border text-xs font-semibold text-cmc-text hover:border-cmc-red transition-all shadow-sm"
          >
            <Download className="w-4 h-4 text-cmc-red" />
            <span>Download CSV Template</span>
          </a>

          <button
            onClick={handleTriggerAndroidSync}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white text-xs font-bold transition-all shadow-sm"
          >
            <Smartphone className="w-4 h-4" />
            <span>Android Device Sync</span>
          </button>
        </div>
      </div>

      {/* File Upload Box */}
      <div className="p-6 rounded-2xl bg-cmc-card border border-cmc-border space-y-4 shadow-sm">
        <h3 className="text-sm font-bold text-cmc-text flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-cmc-red" />
          <span>Upload File (CSV, XLSX, or VCF vCard)</span>
        </h3>

        <form onSubmit={handleUploadAndPreview} className="flex flex-col sm:flex-row items-center gap-4">
          <input
            type="file"
            accept=".csv, .xlsx, .xls, .vcf"
            onChange={handleFileChange}
            className="w-full text-xs text-cmc-muted file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-cmc-card file:border file:border-cmc-border file:text-cmc-text hover:file:border-cmc-red cursor-pointer"
          />

          <button
            type="submit"
            disabled={!file || loading}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-cmc-red hover:bg-cmc-red-hover text-white text-xs font-bold shadow-lg shadow-cmc-red/20 disabled:opacity-50 transition-all whitespace-nowrap"
          >
            {loading ? 'Processing...' : 'Upload & Preview'}
          </button>
        </form>
      </div>

      {/* Import Results Summary */}
      {importResult && (
        <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs space-y-2 shadow-sm">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm">
            <CheckCircle className="w-5 h-5" />
            <span>Import Completed Successfully!</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-cmc-text pt-2">
            <div>Imported New: <span className="font-bold text-cmc-text">{importResult.importedCount}</span></div>
            <div>Updated: <span className="font-bold text-cmc-text">{importResult.updatedCount}</span></div>
            <div>Skipped Duplicates: <span className="font-bold text-cmc-text">{importResult.skippedCount}</span></div>
            <div>Failed Rows: <span className="font-bold text-rose-600 dark:text-rose-400">{importResult.failedCount}</span></div>
          </div>
        </div>
      )}

      {/* File Preview Table */}
      {previewData && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-cmc-card border border-cmc-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm">
            <div>
              <span className="font-bold text-cmc-text">Preview Summary:</span> {previewData.totalRows} Total Rows •{' '}
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">{previewData.validCount} Valid</span> •{' '}
              <span className="text-amber-600 dark:text-amber-400 font-bold">{previewData.duplicateCount} Duplicates</span>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={duplicateAction}
                onChange={(e) => setDuplicateAction(e.target.value as any)}
                className="bg-cmc-card border border-cmc-border rounded-xl px-3 py-1.5 text-xs text-cmc-text focus:outline-none focus:border-cmc-red"
              >
                <option value="SKIP">Skip Duplicates</option>
                <option value="UPDATE">Update Existing Customer Info</option>
              </select>

              <button
                onClick={handleConfirmImport}
                disabled={loading}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all whitespace-nowrap"
              >
                Confirm Import Batch
              </button>
            </div>
          </div>

          <div className="bg-cmc-card border border-cmc-border rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-cmc-card border-b border-cmc-border text-cmc-muted uppercase font-bold">
                  <tr>
                    <th className="p-3">#</th>
                    <th className="p-3">Name</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Normalized</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cmc-border/60">
                  {previewData.preview.map((row: any) => (
                    <tr key={row.rowIndex} className="hover:bg-cmc-card-hover transition-colors">
                      <td className="p-3 text-cmc-muted">{row.rowIndex}</td>
                      <td className="p-3 font-semibold text-cmc-text">{row.name}</td>
                      <td className="p-3 font-mono text-cmc-text">{row.phone}</td>
                      <td className="p-3 font-mono text-cmc-muted">{row.normalizedPhone}</td>
                      <td className="p-3 font-semibold">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] border font-bold ${
                          row.status === 'VALID' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' :
                          row.status === 'DUPLICATE' ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30' :
                          'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
                        }`}>
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
