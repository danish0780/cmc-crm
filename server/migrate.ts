import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

export async function runPostgresMigration(databaseUrl: string): Promise<{ success: boolean; message: string; tableCounts: Record<string, number> }> {
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false },
  });

  const client = await pool.connect();
  try {
    console.log('--- Connecting to PostgreSQL Database ---');
    console.log('Running migration from server/schema-postgres.sql...');

    const schemaPath = path.join(__dirname, 'schema-postgres.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');

    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');

    console.log('PostgreSQL schema applied successfully.');

    // Verify empty state across all business tables
    const tables = [
      'customers',
      'repair_jobs',
      'repair_status_history',
      'parts',
      'stock_movements',
      'invoices',
      'invoice_items',
      'payments',
      'expenses',
      'whatsapp_notifications',
      'audit_logs',
      'users',
    ];

    const tableCounts: Record<string, number> = {};
    for (const table of tables) {
      const res = await client.query(`SELECT COUNT(*) as count FROM ${table}`);
      tableCounts[table] = parseInt(res.rows[0].count, 10);
    }

    console.log('Database Table Record Counts:', tableCounts);

    return {
      success: true,
      message: 'PostgreSQL migration executed successfully.',
      tableCounts,
    };
  } catch (err: any) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

// Standalone execution if run directly via CLI
if (require.main === module) {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error('ERROR: DATABASE_URL environment variable is not defined.');
    process.exit(1);
  }

  runPostgresMigration(dbUrl)
    .then((result) => {
      console.log('SUCCESS:', result.message);
      process.exit(0);
    })
    .catch((err) => {
      console.error('FAILED:', err);
      process.exit(1);
    });
}
