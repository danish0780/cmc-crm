import { Router, Response } from 'express';
import { queryOne, queryAll } from '../db';
import { authenticateUser, requireAdmin, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// ALL REPORT ENDPOINTS ARE STRICTLY ADMIN ONLY!

// GET /api/reports/dashboard-financials
router.get('/dashboard-financials', authenticateUser, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  const kolkataDate = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().split('T')[0];
  const currentMonthStr = kolkataDate.substring(0, 7); // YYYY-MM
  const currentYearStr = kolkataDate.substring(0, 4); // YYYY

  try {
    // 1. Today's Cash/UPI Payment Collection
    const todayCollection = await queryOne<any>(`
      SELECT COALESCE(SUM(amount), 0) as total
      FROM payments
      WHERE DATE(payment_date, '+05:30') = ?
    `, [kolkataDate]);

    // 2. Today's Invoiced Revenue
    const todayInvoiced = await queryOne<any>(`
      SELECT COALESCE(SUM(total_amount), 0) as total
      FROM invoices
      WHERE DATE(invoice_date, '+05:30') = ?
    `, [kolkataDate]);

    // 3. Current Month Collections & Invoiced
    const monthCollection = await queryOne<any>(`
      SELECT COALESCE(SUM(amount), 0) as total
      FROM payments
      WHERE strftime('%Y-%m', payment_date, '+05:30') = ?
    `, [currentMonthStr]);

    const monthInvoiced = await queryOne<any>(`
      SELECT COALESCE(SUM(total_amount), 0) as total
      FROM invoices
      WHERE strftime('%Y-%m', invoice_date, '+05:30') = ?
    `, [currentMonthStr]);

    // 4. Current Year Collections
    const yearCollection = await queryOne<any>(`
      SELECT COALESCE(SUM(amount), 0) as total
      FROM payments
      WHERE strftime('%Y', payment_date, '+05:30') = ?
    `, [currentYearStr]);

    // 5. Total Expenses (This Month)
    const monthExpenses = await queryOne<any>(`
      SELECT COALESCE(SUM(amount), 0) as total
      FROM expenses
      WHERE strftime('%Y-%m', expense_date, '+05:30') = ?
    `, [currentMonthStr]);

    // 6. Total Outstanding Receivables
    const totalReceivables = await queryOne<any>(`
      SELECT COALESCE(SUM(balance_due), 0) as total
      FROM invoices
      WHERE balance_due > 0
    `);

    // 7. Estimated Profit (Month Collection - Month Expenses)
    const estimatedProfit = Number(monthCollection?.total || 0) - Number(monthExpenses?.total || 0);

    // 8. Payment Method Breakdown (Cash vs UPI)
    const paymentBreakdown = await queryAll(`
      SELECT payment_method, COALESCE(SUM(amount), 0) as total
      FROM payments
      GROUP BY payment_method
    `);

    // 9. Daily Revenue Trend (Last 7 Days)
    const last7DaysTrend = await queryAll(`
      SELECT DATE(payment_date, '+05:30') as date, COALESCE(SUM(amount), 0) as collection
      FROM payments
      WHERE DATE(payment_date, '+05:30') >= DATE('now', '-7 days', '+05:30')
      GROUP BY DATE(payment_date, '+05:30')
      ORDER BY date ASC
    `);

    return res.json({
      date: kolkataDate,
      todayCollection: todayCollection?.total || 0,
      todayInvoiced: todayInvoiced?.total || 0,
      monthCollection: monthCollection?.total || 0,
      monthInvoiced: monthInvoiced?.total || 0,
      yearCollection: yearCollection?.total || 0,
      monthExpenses: monthExpenses?.total || 0,
      totalReceivables: totalReceivables?.total || 0,
      estimatedProfit,
      paymentBreakdown,
      last7DaysTrend,
    });
  } catch (err: any) {
    console.error('Failed to get dashboard financials:', err);
    return res.status(500).json({ error: 'Failed to retrieve dashboard financials.' });
  }
});

export default router;
