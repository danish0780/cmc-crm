import { queryAll, queryOne, execute, isPostgres } from './db';
import dotenv from 'dotenv';
dotenv.config();

async function test() {
  console.log('Testing unified DB adapter...');
  console.log('Mode:', isPostgres ? 'POSTGRESQL' : 'SQLITE');

  const admin = await queryOne('SELECT * FROM users WHERE username = ?', ['admin']);
  console.log('Admin user query success:', admin ? admin.username : 'not found');

  const repairs = await queryAll('SELECT * FROM repair_jobs WHERE DATE(received_at, \'+05:30\') = ?', ['2026-11-28']);
  console.log('Repair jobs query success:', repairs.length);

  const customer = await queryOne('SELECT * FROM customers WHERE phone = ?', ['9836585730']);
  console.log('Customer query success:', customer ? customer.name : 'not found');

  console.log('All queries succeeded seamlessly through the unified DB layer!');
  process.exit(0);
}

test().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
