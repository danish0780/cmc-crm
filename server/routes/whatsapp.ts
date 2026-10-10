import { Router, Response } from 'express';
import axios from 'axios';
import db from '../db';
import { formatForWhatsApp } from '../utils/phone';
import { authenticateUser, requireEmployeeOrAdmin, requireAdmin, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Helper to queue and send WhatsApp message
export async function queueWhatsAppNotification(repairJobId: string, eventType: 'NEW_JOB' | 'REPAIR_DONE', pdfPath?: string): Promise<number> {
  const job = db.prepare(`
    SELECT r.*, c.name as customer_name, c.phone as customer_phone
    FROM repair_jobs r
    JOIN customers c ON r.customer_id = c.id
    WHERE r.id = ?
  `).get(repairJobId) as any;

  if (!job) {
    throw new Error(`Repair job ${repairJobId} not found for WhatsApp notification`);
  }

  // Idempotency check: prevent duplicate notifications within 5 minutes for same job & event
  const existingNotif = db.prepare(`
    SELECT id FROM whatsapp_notifications
    WHERE repair_job_id = ? AND event_type = ? AND created_at >= DATETIME('now', '-5 minutes')
  `).get(repairJobId, eventType) as any;

  if (existingNotif) {
    console.log(`WhatsApp notification for ${repairJobId} (${eventType}) already queued recently. Skipping duplicate.`);
    return existingNotif.id;
  }

  const formattedPhone = formatForWhatsApp(job.customer_phone);

  // Formulate Bilingual Hindi/English Message
  let messageText = '';
  if (eventType === 'NEW_JOB') {
    messageText = 
`नमस्कार ${job.customer_name} जी!
CMC Complete Mobile Care में आपका स्वागत है।

आपका मोबाइल रिपेयर जॉब सफलतापूर्वक दर्ज कर लिया गया है।
📌 Job ID: ${job.id}
📱 Device: ${job.brand} ${job.model}
🔧 Issue: ${job.reported_problem}
💰 Estimated Amount: ₹${job.estimated_cost}
📍 Address: Wafi Plaza, Near Shaheed Chowk, Ratlam
📞 Contact: 70004 17142

धन्यवाद! COMPLETE MOBILE CARE`;
  } else if (eventType === 'REPAIR_DONE') {
    messageText = 
`नमस्कार ${job.customer_name} जी!
खुशखबरी! आपका मोबाइल रिपेयर कार्य पूरा हो गया है। 🎉

📌 Job ID: ${job.id}
📱 Device: ${job.brand} ${job.model}
✅ Status: DONE (Ready for Pickup)
💰 Balance Amount: ₹${(Number(job.estimated_cost) - Number(job.advance_payment)).toFixed(2)}
📍 Pickup Location: CMC Wafi Plaza, Near Shaheed Chowk, Ratlam
📞 Shop Phone: 70004 17142

कृपया अपनी जॉब कार्ड रसीद साथ लाएं। धन्यवाद!`;
  }

  // Insert into notification outbox
  const result = db.prepare(`
    INSERT INTO whatsapp_notifications (
      repair_job_id, customer_id, event_type, phone_number, message_text, pdf_path, status
    ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING')
  `).run(repairJobId, job.customer_id, eventType, formattedPhone, messageText, pdfPath || null);

  const notificationId = Number(result.lastInsertRowid);

  // Attempt sending via Meta Cloud API if configured
  const cloudApiToken = process.env.WHATSAPP_CLOUD_API_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (cloudApiToken && phoneNumberId) {
    try {
      db.prepare(`UPDATE whatsapp_notifications SET status = 'SENDING' WHERE id = ?`).run(notificationId);

      // Meta Cloud API Payload: send text message with bilingual body & PDF link
      const payload: any = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: formattedPhone,
        type: 'text',
        text: { body: messageText },
      };

      const response = await axios.post(
        `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${cloudApiToken}`,
            'Content-Type': 'application/json',
          },
          timeout: 10000,
        }
      );

      db.prepare(`
        UPDATE whatsapp_notifications 
        SET status = 'SENT', provider_response = ?, updated_at = DATETIME('now')
        WHERE id = ?
      `).run(JSON.stringify(response.data), notificationId);

    } catch (err: any) {
      const errorMsg = err.response?.data ? JSON.stringify(err.response.data) : err.message;
      db.prepare(`
        UPDATE whatsapp_notifications 
        SET status = 'FAILED', error_message = ?, retry_count = retry_count + 1, updated_at = DATETIME('now')
        WHERE id = ?
      `).run(errorMsg, notificationId);
    }
  } else {
    // Free Fallback: Mark as MANUAL_REQUIRED with prefilled click-to-chat URL available
    db.prepare(`
      UPDATE whatsapp_notifications 
      SET status = 'MANUAL_REQUIRED', provider_response = 'Meta Cloud API token not configured. Free WhatsApp Click-to-Chat fallback enabled.', updated_at = DATETIME('now')
      WHERE id = ?
    `).run(notificationId);
  }

  return notificationId;
}

// GET /api/whatsapp/logs (Admin only) - View delivery history & retry states
router.get('/logs', authenticateUser, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const logs = db.prepare(`
    SELECT w.*, c.name as customer_name, r.brand, r.model
    FROM whatsapp_notifications w
    JOIN customers c ON w.customer_id = c.id
    JOIN repair_jobs r ON w.repair_job_id = r.id
    ORDER BY w.created_at DESC LIMIT 100
  `).all();

  return res.json(logs);
});

// GET /api/whatsapp/click-to-chat/:notificationId - Get Click-to-Chat deep link
router.get('/click-to-chat/:notificationId', authenticateUser, requireEmployeeOrAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { notificationId } = req.params;

  const notif = db.prepare(`SELECT * FROM whatsapp_notifications WHERE id = ?`).get(notificationId) as any;
  if (!notif) {
    return res.status(404).json({ error: 'Notification record not found.' });
  }

  const encodedText = encodeURIComponent(notif.message_text);
  const waUrl = `https://wa.me/${notif.phone_number}?text=${encodedText}`;

  return res.json({
    phone: notif.phone_number,
    messageText: notif.message_text,
    waUrl,
  });
});

// POST /api/whatsapp/retry/:notificationId (Admin only)
router.post('/retry/:notificationId', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { notificationId } = req.params;

  const notif = db.prepare(`SELECT * FROM whatsapp_notifications WHERE id = ?`).get(notificationId) as any;
  if (!notif) {
    return res.status(404).json({ error: 'Notification record not found.' });
  }

  try {
    await queueWhatsAppNotification(notif.repair_job_id, notif.event_type, notif.pdf_path);
    return res.json({ message: 'WhatsApp retry queued successfully.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
