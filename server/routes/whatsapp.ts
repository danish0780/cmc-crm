import { Router, Response } from 'express';
import axios from 'axios';
import { queryOne, queryAll, execute } from '../db';
import { formatForWhatsApp } from '../utils/phone';
import { authenticateUser, requireEmployeeOrAdmin, requireAdmin, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Helper to queue and send WhatsApp message
export async function queueWhatsAppNotification(repairJobId: string, eventType: 'NEW_JOB' | 'REPAIR_DONE', pdfPath?: string): Promise<number> {
  const job = await queryOne<any>(`
    SELECT r.*, c.name as customer_name, c.phone as customer_phone
    FROM repair_jobs r
    JOIN customers c ON r.customer_id = c.id
    WHERE r.id = ?
  `, [repairJobId]);

  if (!job) {
    throw new Error(`Repair job ${repairJobId} not found for WhatsApp notification`);
  }

  // Idempotency check: prevent duplicate notifications within 5 minutes for same job & event
  const existingNotif = await queryOne<any>(`
    SELECT id FROM whatsapp_notifications
    WHERE repair_job_id = ? AND event_type = ? AND created_at >= DATETIME('now', '-5 minutes')
  `, [repairJobId, eventType]);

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
  const result = await execute(`
    INSERT INTO whatsapp_notifications (
      repair_job_id, customer_id, event_type, phone_number, message_text, pdf_path, status
    ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING')
  `, [repairJobId, job.customer_id, eventType, formattedPhone, messageText, pdfPath || null]);

  const notificationId = Number(result.lastInsertRowid);

  // Attempt sending via Meta Cloud API if configured
  const cloudApiToken = process.env.WHATSAPP_CLOUD_API_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  // BLOCK OUTBOUND EXTERNAL NOTIFICATIONS IN NON-PRODUCTION / DEVELOPMENT / TESTING
  const isOutboundBlocked = process.env.NODE_ENV !== 'production' || process.env.BLOCK_OUTBOUND_COMMUNICATION === 'true';

  if (!isOutboundBlocked && cloudApiToken && phoneNumberId) {
    try {
      await execute(`UPDATE whatsapp_notifications SET status = 'SENDING' WHERE id = ?`, [notificationId]);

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

      await execute(`
        UPDATE whatsapp_notifications 
        SET status = 'SENT', provider_response = ?, updated_at = DATETIME('now')
        WHERE id = ?
      `, [JSON.stringify(response.data), notificationId]);

    } catch (err: any) {
      const errorMsg = err.response?.data ? JSON.stringify(err.response.data) : err.message;
      await execute(`
        UPDATE whatsapp_notifications 
        SET status = 'FAILED', error_message = ?, retry_count = retry_count + 1, updated_at = DATETIME('now')
        WHERE id = ?
      `, [errorMsg, notificationId]);
    }
  } else {
    // Free Fallback: Mark as MANUAL_REQUIRED with prefilled click-to-chat URL available
    await execute(`
      UPDATE whatsapp_notifications 
      SET status = 'MANUAL_REQUIRED', provider_response = 'Meta Cloud API token not configured. Free WhatsApp Click-to-Chat fallback enabled.', updated_at = DATETIME('now')
      WHERE id = ?
    `, [notificationId]);
  }

  return notificationId;
}

// GET /api/whatsapp/logs (Admin only) - View delivery history & retry states
router.get('/logs', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const logs = await queryAll(`
      SELECT w.*, c.name as customer_name, r.brand, r.model
      FROM whatsapp_notifications w
      JOIN customers c ON w.customer_id = c.id
      JOIN repair_jobs r ON w.repair_job_id = r.id
      ORDER BY w.created_at DESC LIMIT 100
    `);

    return res.json(logs);
  } catch (err: any) {
    console.error('Failed to get whatsapp logs:', err);
    return res.status(500).json({ error: 'Failed to retrieve notification logs.' });
  }
});

// GET /api/whatsapp/click-to-chat/:notificationId - Get Click-to-Chat deep link
router.get('/click-to-chat/:notificationId', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { notificationId } = req.params;

  try {
    const notif = await queryOne<any>(`SELECT * FROM whatsapp_notifications WHERE id = ?`, [notificationId]);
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
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to generate click-to-chat link.' });
  }
});

// POST /api/whatsapp/retry/:notificationId (Admin only)
router.post('/retry/:notificationId', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { notificationId } = req.params;

  try {
    const notif = await queryOne<any>(`SELECT * FROM whatsapp_notifications WHERE id = ?`, [notificationId]);
    if (!notif) {
      return res.status(404).json({ error: 'Notification record not found.' });
    }

    await queueWhatsAppNotification(notif.repair_job_id, notif.event_type, notif.pdf_path);
    return res.json({ message: 'WhatsApp retry queued successfully.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
