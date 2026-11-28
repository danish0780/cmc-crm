import { Router, Response } from 'express';
import multer from 'multer';
import * as xlsx from 'xlsx';
import { parse as csvParse } from 'csv-parse/sync';
import { queryOne, execute, withTransaction } from '../db';
import { normalizePhoneNumber } from '../utils/phone';
import { authenticateUser, requireEmployeeOrAdmin, AuthenticatedRequest, logAudit } from '../middleware/auth';

const router = Router();
const upload = multer({ limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB limit

// GET /api/contacts/template - Download CSV sample template
router.get('/template', (_req, res) => {
  const csvContent = `Name,Phone,AltPhone,Address,Email,Notes\nRahul Sharma,9826012345,9425012345,"Station Road, Ratlam",rahul@gmail.com,"Prefers WhatsApp updates"\nPriya Patel,7000417142,,"Near Shaheed Chowk, Ratlam",,`;
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="CMC_Contact_Import_Template.csv"');
  return res.send(csvContent);
});

// POST /api/contacts/import-file - Upload CSV/XLSX for preview & column parsing
router.post('/import-file', authenticateUser, requireEmployeeOrAdmin, upload.single('file'), async (req: AuthenticatedRequest, res: Response) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded.' });
  }

  const fileName = req.file.originalname.toLowerCase();
  let rawRows: any[] = [];

  try {
    if (fileName.endsWith('.csv') || fileName.endsWith('.txt')) {
      const content = req.file.buffer.toString('utf-8');
      rawRows = csvParse(content, { columns: true, skip_empty_lines: true, trim: true });
    } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
      const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
      const firstSheet = workbook.SheetNames[0];
      rawRows = xlsx.utils.sheet_to_json(workbook.Sheets[firstSheet]);
    } else if (fileName.endsWith('.vcf')) {
      // Basic vCard parsing
      const vcfStr = req.file.buffer.toString('utf-8');
      const cards = vcfStr.split('END:VCARD');
      for (const card of cards) {
        const fnMatch = card.match(/FN:(.+)/i);
        const telMatch = card.match(/TEL.*:(.+)/i);
        if (fnMatch && telMatch) {
          rawRows.push({
            Name: fnMatch[1].trim(),
            Phone: telMatch[1].trim(),
          });
        }
      }
    } else {
      return res.status(400).json({ error: 'Unsupported file format. Please upload CSV, XLSX, or VCF.' });
    }
  } catch (err: any) {
    return res.status(400).json({ error: 'Failed to parse file: ' + err.message });
  }

  // Parse and preview first 100 rows
  const parsedPreview: any[] = [];
  let validCount = 0;
  let duplicateCount = 0;

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i];
    const name = row.Name || row.name || row['Full Name'] || row.FN || '';
    const phone = row.Phone || row.phone || row['Mobile'] || row.TEL || '';
    const altPhone = row.AltPhone || row['Alt Phone'] || row.alt_phone || '';
    const address = row.Address || row.address || '';
    const email = row.Email || row.email || '';
    const notes = row.Notes || row.notes || '';

    const normalized = normalizePhoneNumber(String(phone));
    let status = 'VALID';
    let errorMessage = '';

    if (!name || !phone) {
      status = 'INVALID';
      errorMessage = 'Missing Name or Phone';
    } else if (!normalized || normalized.length < 10) {
      status = 'INVALID';
      errorMessage = 'Invalid Indian phone number';
    } else {
      // Check existing in DB
      const existing = await queryOne(`SELECT id, name FROM customers WHERE phone = ?`, [normalized]);
      if (existing) {
        status = 'DUPLICATE';
        duplicateCount++;
      } else {
        validCount++;
      }
    }

    if (i < 100) {
      parsedPreview.push({
        rowIndex: i + 1,
        name,
        phone,
        normalizedPhone: normalized,
        altPhone,
        address,
        email,
        notes,
        status,
        errorMessage,
      });
    }
  }

  return res.json({
    totalRows: rawRows.length,
    validCount,
    duplicateCount,
    invalidCount: rawRows.length - validCount - duplicateCount,
    preview: parsedPreview,
    rawRows,
  });
});

// POST /api/contacts/confirm-import - Batch save validated contacts
router.post('/confirm-import', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { contacts, duplicateAction = 'SKIP' } = req.body; // 'SKIP' or 'UPDATE'

  if (!Array.isArray(contacts) || contacts.length === 0) {
    return res.status(400).json({ error: 'No contacts provided for import.' });
  }

  let importedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const failedRows: any[] = [];

  try {
    await withTransaction(async (tx) => {
      for (const c of contacts) {
        const name = c.name?.trim();
        const rawPhone = c.phone?.trim();
        const normalizedPhone = normalizePhoneNumber(rawPhone || '');

        if (!name || !normalizedPhone) {
          failedRows.push({ ...c, reason: 'Invalid name or phone number' });
          continue;
        }

        const existing = await tx.queryOne<any>(`SELECT id FROM customers WHERE phone = ?`, [normalizedPhone]);

        if (existing) {
          if (duplicateAction === 'UPDATE') {
            await tx.execute(`
              UPDATE customers 
              SET name = ?, alt_phone = COALESCE(?, alt_phone), address = COALESCE(?, address), updated_at = DATETIME('now')
              WHERE id = ?
            `, [name, c.altPhone || null, c.address || null, existing.id]);
            updatedCount++;
          } else {
            skippedCount++;
          }
        } else {
          await tx.execute(`
            INSERT INTO customers (name, phone, alt_phone, address, email, notes)
            VALUES (?, ?, ?, ?, ?, ?)
          `, [
            name,
            normalizedPhone,
            c.altPhone ? normalizePhoneNumber(c.altPhone) : null,
            c.address || null,
            c.email || null,
            c.notes || 'Imported via contact centre'
          ]);
          importedCount++;
        }
      }
    });

    await logAudit(req, 'IMPORT_CONTACTS', 'CUSTOMER', undefined, `Imported ${importedCount}, updated ${updatedCount}, skipped ${skippedCount}`);

    return res.json({
      importedCount,
      updatedCount,
      skippedCount,
      failedCount: failedRows.length,
      failedRows,
    });
  } catch (err: any) {
    console.error('Confirm import error:', err);
    return res.status(500).json({ error: 'Failed to complete contact import.' });
  }
});

// POST /api/contacts/sync-native - Endpoint for Android native contact import
router.post('/sync-native', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { nativeContacts } = req.body;

  if (!Array.isArray(nativeContacts)) {
    return res.status(400).json({ error: 'Array of native contacts is required.' });
  }

  let imported = 0;
  let skipped = 0;

  try {
    await withTransaction(async (tx) => {
      for (const contact of nativeContacts) {
        const name = contact.displayName || contact.name;
        const phone = contact.phoneNumber || contact.phone;

        if (!name || !phone) continue;

        const normalized = normalizePhoneNumber(phone);
        if (!normalized || normalized.length < 10) continue;

        const existing = await tx.queryOne(`SELECT id FROM customers WHERE phone = ?`, [normalized]);
        if (!existing) {
          await tx.execute(`
            INSERT INTO customers (name, phone, alt_phone, notes)
            VALUES (?, ?, ?, 'Synced from Android device')
          `, [name, normalized, null]);
          imported++;
        } else {
          skipped++;
        }
      }
    });

    await logAudit(req, 'ANDROID_NATIVE_CONTACT_SYNC', 'CUSTOMER', undefined, `Synced ${imported} new contacts from Android device`);

    return res.json({ imported, skipped, total: nativeContacts.length });
  } catch (err: any) {
    console.error('Sync native contacts error:', err);
    return res.status(500).json({ error: 'Failed to sync native contacts.' });
  }
});

export default router;
