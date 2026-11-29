import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import path from 'path';
import { initDb, isPostgres, queryOne } from './db';

import authRoutes from './routes/auth';
import customerRoutes from './routes/customers';
import repairRoutes from './routes/repairs';
import pdfRoutes from './routes/pdf';
import whatsappRoutes from './routes/whatsapp';
import contactRoutes from './routes/contacts';
import inventoryRoutes from './routes/inventory';
import billingRoutes from './routes/billing';
import expenseRoutes from './routes/expenses';
import reportRoutes from './routes/reports';
import settingRoutes from './routes/settings';
import backupRoutes from './routes/backups';
import auditRoutes from './routes/audit';
import releaseRoutes from './routes/releases';
import deviceRoutes, { initCatalogueStorage } from './routes/devices';

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize Database
initDb();
initCatalogueStorage();

// Middlewares
const allowedOrigins = process.env.CORS_ORIGIN 
  ? process.env.CORS_ORIGIN.split(',').map(o => o.trim())
  : ['*'];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, or same-origin)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('CORS origin blocked by policy.'));
  },
  credentials: true
}));
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Static uploads directory for PDFs
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Register API Routes
app.use('/api/auth', authRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/repairs', repairRoutes);
app.use('/api/pdf', pdfRoutes);
app.use('/api/whatsapp', whatsappRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingRoutes);
app.use('/api/backups', backupRoutes);
app.use('/api/audit-logs', auditRoutes);
app.use('/api/releases', releaseRoutes);
app.use('/api/devices', deviceRoutes);

// Health check endpoint
app.get('/api/health', async (_req, res) => {
  let dbInfo: any = { driver: isPostgres ? 'postgresql' : 'sqlite' };
  try {
    if (isPostgres) {
      const dbRes = await queryOne(`SELECT current_database(), current_user, version()`);
      const hostRes = await queryOne(`SELECT inet_server_addr(), inet_server_port()`);
      dbInfo = {
        ...dbInfo,
        database: dbRes?.current_database,
        user: dbRes?.current_user,
        engine: dbRes?.version?.split(' ')[0],
        serverIp: hostRes?.inet_server_addr
      };
    } else {
      const countRes = await queryOne(`SELECT count(*) as count FROM users`);
      dbInfo = {
        ...dbInfo,
        userCount: countRes?.count
      };
    }
  } catch (err: any) {
    dbInfo.error = err.message;
  }

  res.json({
    status: 'OK',
    brand: 'CMC Complete Mobile Care',
    time: new Date().toISOString(),
    database: dbInfo
  });
});

// Serve frontend in production mode
if (process.env.NODE_ENV === 'production' || process.env.SERVE_STATIC === 'true') {
  const distPath = path.join(process.cwd(), 'dist');
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Global Error Handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('API Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'An internal server error occurred.',
  });
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`===================================================`);
    console.log(`  CMC Repair CRM Backend Server Running`);
    console.log(`  Port: ${PORT}`);
    console.log(`  Brand: CMC Complete Mobile Care (Ratlam)`);
    console.log(`  Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`===================================================`);
  });
}

export default app;
