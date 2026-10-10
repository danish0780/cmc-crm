import { Router, Response } from 'express';
import db from '../db';
import { authenticateUser, requireAdmin, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// ALL REPORT ENDPOINTS ARE STRICTLY ADMIN ONLY!

// GET /api/reports/dashboard-financials
router.get('/dashboard-financials', authenticateUser, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const kolkataDate = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().split('T')[0];

  // 1. Today's Cash/UPI Payment Collection
  const todayCollection = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total
    FROM payments
    WHERE DATE(payment_date, '+05:30') = ?
  `).get(kolkataDate) as any;

  // 2. Today's Invoiced Revenue
  const todayInvoiced = db.prepare(`
    SELECT COALESCE(SUM(total_amount), 0) as total
    FROM invoices
    WHERE DATE(invoice_date, '+05:30') = ?
  `).get(kolkataDate) as any;

  // 3. Current Month Collections & Invoiced
  const currentMonthStr = kolkataDate.substring(0, 7); // YYYY-MM
  const monthCollection = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total
    FROM payments
    WHERE strftime('%Y-%m', payment_date, '+05:30') = ?
  `).get(currentMonthStr) as any;

  const monthInvoiced = db.prepare(`
    SELECT COALESCE(SUM(total_amount), 0) as total
    FROM invoices
    WHERE strftime('%Y-%m', invoice_date, '+05:30') = ?
  `).get(currentMonthStr) as any;

  // 4. Current Year Collections
  const currentYearStr = kolkataDate.substring(0, 4); // YYYY
  const yearCollection = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total
    FROM payments
    WHERE strftime('%Y', payment_date, '+05:30') = ?
  `).get(currentYearStr) as any;

  // 5. Total Expenses (This Month)
  const monthExpenses = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total
    FROM expenses
    WHERE strftime('%Y-%m', expense_date, '+05:30') = ?
  `).get(currentMonthStr) as any;

  // 6. Total Outstanding Receivables
  const totalReceivables = db.prepare(`
    SELECT COALESCE(SUM(balance_due), 0) as total
    FROM invoices
    WHERE balance_due > 0
  `).get() as any;

  // 7. Estimated Profit (Month Collection - Month Expenses)
  const estimatedProfit = Number(monthCollection.total) - Number(monthExpenses.total);

  // 8. Payment Method Breakdown (Cash vs UPI)
  const paymentBreakdown = db.prepare(`
    SELECT payment_method, COALESCE(SUM(amount), 0) as total
    FROM payments
    GROUP BY payment_method
  `).all();

  // 9. Daily Revenue Trend (Last 7 Days)
  const last7DaysTrend = db.prepare(`
    SELECT DATE(payment_date, '+05:30') as date, COALESCE(SUM(amount), 0) as collection
    FROM payments
    WHERE DATE(payment_date, '+05:30') >= DATE('now', '-7 days', '+05:30')
    GROUP BY DATE(payment_date, '+05:30')
    ORDER BY date ASC
  `).all();

  return res.json({
    date: kolkataDate,
    todayCollection: todayCollection.total,
    todayInvoiced: todayInvoiced.total,
    monthCollection: monthCollection.total,
    monthInvoiced: monthInvoiced.total,
    yearCollection: yearCollection.total,
    monthExpenses: monthExpenses.total,
    totalReceivables: totalReceivables.total,
    estimatedProfit,
    paymentBreakdown,
    last7DaysTrend,
  });
});

export default router;
