import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config();

export function transformSql(sql: string, params: any[] = []) {
  let paramIdx = 1;
  let pgSql = sql.replace(/\?/g, () => '$' + paramIdx++);

  // Date and timestamp replacements
  pgSql = pgSql.replace(/DATETIME\('now'\)/gi, 'NOW()');
  pgSql = pgSql.replace(/DATETIME\('now',\s*'-5 minutes'\)/gi, "(NOW() - INTERVAL '5 minutes')");
  pgSql = pgSql.replace(/DATE\((\w+(?:\.\w+)?),\s*'\+05:30'\)/gi, "($1 AT TIME ZONE 'Asia/Kolkata')::date");
  pgSql = pgSql.replace(/DATE\('now',\s*'-7 days',\s*'\+05:30'\)/gi, "((NOW() AT TIME ZONE 'Asia/Kolkata')::date - INTERVAL '7 days')");
  pgSql = pgSql.replace(/strftime\('%Y-%m',\s*(\w+(?:\.\w+)?),\s*'\+05:30'\)/gi, "to_char($1 AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM')");
  pgSql = pgSql.replace(/strftime\('%Y',\s*(\w+(?:\.\w+)?),\s*'\+05:30'\)/gi, "to_char($1 AT TIME ZONE 'Asia/Kolkata', 'YYYY')");
  pgSql = pgSql.replace(/DATE\((\w+\.\w+)\)/gi, '($1)::date');

  // Insert ID retrieval for PostgreSQL
  const trimmed = pgSql.trim();
  const isInsert = /^INSERT\s+INTO/i.test(trimmed);
  const hasReturning = /RETURNING/i.test(trimmed);
  if (isInsert && !hasReturning) {
    pgSql = `${trimmed} RETURNING id`;
  }

  return { sql: pgSql, params };
}

async function verify() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  const queries = [
    {
      sql: "SELECT * FROM repair_jobs WHERE DATE(received_at, '+05:30') = ?",
      params: ['2026-11-28'],
    },
    {
      sql: "SELECT strftime('%Y-%m', payment_date, '+05:30') as month, sum(amount) FROM payments GROUP BY to_char(payment_date AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM')",
      params: [],
    },
    {
      sql: "SELECT * FROM sessions WHERE id = ? AND expires_at > DATETIME('now')",
      params: ['dummy-session-id'],
    },
    {
      sql: "SELECT id FROM whatsapp_notifications WHERE repair_job_id = ? AND event_type = ? AND created_at >= DATETIME('now', '-5 minutes')",
      params: ['CMC-2026-000001', 'NEW_JOB'],
    },
    {
      sql: "SELECT DATE(payment_date, '+05:30') as date, COALESCE(SUM(amount), 0) as collection FROM payments WHERE DATE(payment_date, '+05:30') >= DATE('now', '-7 days', '+05:30') GROUP BY (payment_date AT TIME ZONE 'Asia/Kolkata')::date",
      params: [],
    },
  ];

  for (const q of queries) {
    const transformed = transformSql(q.sql, q.params);
    console.log('\n--- Input:', q.sql);
    console.log('--- Transformed:', transformed.sql);
    const res = await pool.query(transformed.sql, transformed.params);
    console.log('--- Result count:', res.rows.length);
  }

  await pool.end();
  console.log('\nALL TEST QUERIES EXECUTED SUCCESSFULLY ON NEON POSTGRESQL!');
}

verify().catch((err) => {
  console.error('VERIFY FAILED:', err);
  process.exit(1);
});
