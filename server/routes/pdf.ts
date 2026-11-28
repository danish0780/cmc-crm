import { Router, Response } from 'express';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { queryOne } from '../db';
import { authenticateUser, requireEmployeeOrAdmin, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

const pdfDir = path.join(process.cwd(), 'uploads', 'pdfs');
if (!fs.existsSync(pdfDir)) {
  fs.mkdirSync(pdfDir, { recursive: true });
}

// Helper to generate A4 Job Card PDF using PDFKit
export async function generateJobCardPdf(jobId: string): Promise<string> {
  const job = await queryOne<any>(`
    SELECT r.*, c.name as customer_name, c.phone as customer_phone, c.address as customer_address, c.email as customer_email
    FROM repair_jobs r
    JOIN customers c ON r.customer_id = c.id
    WHERE r.id = ?
  `, [jobId]);

  if (!job) {
    throw new Error(`Repair job ${jobId} not found`);
  }

  return new Promise((resolve, reject) => {
    const filename = `JobCard_${jobId.replace(/[^a-zA-Z0-9-]/g, '_')}.pdf`;
    const filePath = path.join(pdfDir, filename);

    const doc = new PDFDocument({ size: 'A4', margin: 35 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Color Palette
    const redColor = '#E30613';
    const charcoalColor = '#17191D';
    const textColor = '#222222';
    const greyColor = '#666666';

    // 1. Header Banner
    doc.rect(0, 0, doc.page.width, 95).fill(charcoalColor);

    // Red Accent Swoosh Bar
    doc.rect(0, 90, doc.page.width, 5).fill(redColor);

    // Header Title
    doc.fillColor('#FFFFFF')
       .fontSize(22)
       .font('Helvetica-Bold')
       .text('CMC — COMPLETE MOBILE CARE', 40, 20);

    doc.fontSize(10)
       .font('Helvetica')
       .fillColor('#E0E0E0')
       .text('Wafi Plaza, Near Shaheed Chowk, Ratlam, Madhya Pradesh', 40, 48)
       .text('Phone: +91 70004 17142   |   Hours: 11:00 AM – 9:00 PM IST', 40, 64);

    // Document Title & Job ID Pill
    doc.fillColor(redColor)
       .fontSize(16)
       .font('Helvetica-Bold')
       .text('REPAIR JOB CARD', 400, 25, { align: 'right' });

    doc.fillColor('#FFFFFF')
       .fontSize(11)
       .font('Helvetica-Bold')
       .text(`JOB ID: ${job.id}`, 400, 48, { align: 'right' });

    doc.fontSize(9)
       .font('Helvetica')
       .fillColor('#CCCCCC')
       .text(`Received: ${new Date(job.received_at).toLocaleString('en-IN')}`, 400, 64, { align: 'right' });

    // 2. Customer & Device Summary Box
    doc.y = 115;
    
    // Left Box: Customer Info
    doc.rect(35, 115, 255, 110).strokeColor('#DDDDDD').lineWidth(1).stroke();
    doc.rect(35, 115, 255, 22).fill(charcoalColor);
    doc.fillColor('#FFFFFF').fontSize(10).font('Helvetica-Bold').text('CUSTOMER DETAILS', 45, 122);

    doc.fillColor(textColor).fontSize(9.5).font('Helvetica-Bold');
    doc.text(`Name: `, 45, 148);
    doc.font('Helvetica').text(job.customer_name, 100, 148);

    doc.font('Helvetica-Bold').text(`Phone: `, 45, 166);
    doc.font('Helvetica').text(job.customer_phone, 100, 166);

    doc.font('Helvetica-Bold').text(`Address: `, 45, 184);
    doc.font('Helvetica').text(job.customer_address || 'Not Provided', 100, 184, { width: 180 });

    // Right Box: Device Info (NO IMEI!)
    doc.rect(305, 115, 255, 110).strokeColor('#DDDDDD').lineWidth(1).stroke();
    doc.rect(305, 115, 255, 22).fill(charcoalColor);
    doc.fillColor('#FFFFFF').fontSize(10).font('Helvetica-Bold').text('DEVICE DETAILS', 315, 122);

    doc.fillColor(textColor).fontSize(9.5).font('Helvetica-Bold');
    doc.text(`Model: `, 315, 148);
    doc.font('Helvetica').text(`${job.brand} ${job.model} ${job.color ? `(${job.color})` : ''}`, 400, 148);

    doc.font('Helvetica-Bold').text(`Condition: `, 315, 166);
    doc.font('Helvetica').text(job.device_condition, 400, 166, { width: 150 });

    doc.font('Helvetica-Bold').text(`Accessories: `, 315, 184);
    doc.font('Helvetica').text(job.accessories_received || 'None', 400, 184, { width: 150 });

    // 3. Problem & Estimates Table
    let currentY = 240;
    doc.rect(35, currentY, 525, 120).strokeColor('#DDDDDD').lineWidth(1).stroke();
    doc.rect(35, currentY, 525, 24).fill(charcoalColor);
    doc.fillColor('#FFFFFF').fontSize(10).font('Helvetica-Bold').text('REPAIR REQUIREMENTS & ESTIMATES', 45, currentY + 7);

    currentY += 32;
    doc.fillColor(textColor).fontSize(10).font('Helvetica-Bold').text(`Reported Problem:`, 45, currentY);
    doc.font('Helvetica').text(job.reported_problem, 160, currentY, { width: 380 });

    currentY += 24;
    doc.font('Helvetica-Bold').text(`Repair Notes:`, 45, currentY);
    doc.font('Helvetica').text(job.repair_notes || 'Standard inspection', 160, currentY, { width: 380 });

    currentY += 28;
    const estCost = Number(job.estimated_cost).toFixed(2);
    const advPaid = Number(job.advance_payment).toFixed(2);
    const balanceDue = (Number(job.estimated_cost) - Number(job.advance_payment)).toFixed(2);

    doc.rect(35, currentY, 525, 30).fill('#F8F9FA');
    doc.fillColor(textColor).fontSize(10).font('Helvetica-Bold')
       .text(`Estimated Cost: ₹${estCost}`, 55, currentY + 10)
       .text(`Advance Paid: ₹${advPaid}`, 240, currentY + 10)
       .fillColor(redColor)
       .text(`Balance Due: ₹${balanceDue}`, 410, currentY + 10);

    // 4. Terms and Conditions Box (Configurable)
    currentY += 45;
    doc.rect(35, currentY, 525, 180).strokeColor('#DDDDDD').lineWidth(1).stroke();
    doc.rect(35, currentY, 525, 22).fill('#F1F3F5');
    doc.fillColor(charcoalColor).fontSize(9).font('Helvetica-Bold').text('TERMS & CONDITIONS', 45, currentY + 6);

    currentY += 28;
    const terms = [
      '1. Accessories left with the device are specified in this job card above.',
      '2. Complete Mobile Care (CMC) is NOT responsible for data loss during hardware/software repair.',
      '3. Please backup all important data before handing over the device for repair.',
      '4. Devices not collected within 30 days of completion notification may incur storage fees.',
      '5. NO WARRANTY IS PROVIDED FOR REPAIR SERVICES OR REPLACED SPARE PARTS.',
      '6. Deliveries will only be made upon physical presentation of this original job card receipt.',
    ];

    doc.fillColor(greyColor).fontSize(8.5).font('Helvetica');
    for (const term of terms) {
      doc.text(term, 45, currentY);
      currentY += 15;
    }

    // 5. Signature Section
    currentY += 25;
    doc.strokeColor('#CCCCCC').lineWidth(1);
    doc.lineCap('butt').moveTo(45, currentY + 35).lineTo(220, currentY + 35).stroke();
    doc.moveTo(340, currentY + 35).lineTo(525, currentY + 35).stroke();

    doc.fillColor(textColor).fontSize(9).font('Helvetica-Bold')
       .text('Customer Signature & Acknowledgement', 45, currentY + 42)
       .text('Authorized CMC Representative', 340, currentY + 42);

    // Footer
    doc.fillColor(greyColor).fontSize(8).font('Helvetica')
       .text('Thank you for choosing CMC Complete Mobile Care! For status updates, call 70004 17142.', 35, doc.page.height - 30, { align: 'center' });

    doc.end();

    stream.on('finish', () => {
      resolve(filePath);
    });

    stream.on('error', (err) => {
      reject(err);
    });
  });
}

// GET /api/pdf/job-card/:jobId
router.get('/job-card/:jobId', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const jobId = String(req.params.jobId);

  try {
    const filePath = await generateJobCardPdf(jobId);
    return res.sendFile(filePath);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to generate PDF Job Card', details: err.message });
  }
});

// POST /api/pdf/job-card/:jobId/regenerate
router.post('/job-card/:jobId/regenerate', authenticateUser, requireEmployeeOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const jobId = String(req.params.jobId);

  try {
    const filePath = await generateJobCardPdf(jobId);
    return res.json({ message: 'Job Card PDF regenerated successfully', filePath });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to regenerate PDF Job Card', details: err.message });
  }
});

export default router;
