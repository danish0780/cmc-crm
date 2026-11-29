export type Role = 'ADMIN' | 'EMPLOYEE';

export interface User {
  id: number;
  username: string;
  name: string;
  role: Role;
  canBackdateRepairs?: boolean;
  requiresPasswordChange?: boolean;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  alt_phone?: string;
  address?: string;
  email?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  total_repairs?: number;
  last_visit?: string;
}

export type RepairStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE';

export interface RepairJob {
  id: string; // CMC-2026-000001
  customer_id: number;
  customer_name?: string;
  customer_phone?: string;
  customer_address?: string;
  received_at: string;
  brand: string;
  model: string;
  color?: string;
  reported_problem: string;
  device_condition: string;
  accessories_received?: string;
  repair_notes?: string;
  estimated_cost: number;
  advance_payment: number;
  expected_delivery_date?: string;
  actual_completion_date?: string;
  actual_delivery_date?: string;
  status: RepairStatus;
  created_by: number;
  created_by_name?: string;
  updated_by: number;
  created_at: string;
  updated_at: string;
}

export interface Part {
  id: number;
  sku?: string;
  name: string;
  category: string;
  compatible_models?: string;
  quantity: number;
  min_threshold: number;
  purchase_price?: number; // ADMIN ONLY
  selling_price: number;
  supplier_name?: string;
  supplier_phone?: string;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string; // INV-2026-000001
  repair_job_id: string;
  customer_id: number;
  customer_name?: string;
  customer_phone?: string;
  brand?: string;
  model?: string;
  invoice_date: string;
  labor_charges: number;
  discount: number;
  tax_amount: number;
  total_amount: number;
  advance_paid: number;
  balance_due: number;
  payment_status: 'UNPAID' | 'PARTIAL' | 'PAID';
  notes?: string;
  created_at: string;
}

export interface Expense {
  id: number;
  category: string;
  amount: number;
  expense_date: string;
  description: string;
  supplier_reference?: string;
  created_by_name?: string;
}

export interface WhatsAppNotification {
  id: number;
  repair_job_id: string;
  customer_id: number;
  customer_name?: string;
  event_type: 'NEW_JOB' | 'REPAIR_DONE';
  phone_number: string;
  message_text: string;
  pdf_path?: string;
  status: 'PENDING' | 'SENDING' | 'SENT' | 'DELIVERED' | 'FAILED' | 'MANUAL_REQUIRED';
  provider_response?: string;
  error_message?: string;
  created_at: string;
}
