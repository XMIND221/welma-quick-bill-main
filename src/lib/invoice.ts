import { createClient } from "@supabase/supabase-js";

export type Product = {
  id: string;
  name: string;
  qty: number;
  price: number;
};

export type InvoiceStatus = "BROUILLON" | "ENVOYEE" | "PAYEE" | "EN_RETARD";

export type Invoice = {
  id: string;
  number: string;
  date: string;
  dueDate?: string;
  status: InvoiceStatus;
  company: {
    name: string;
    phone: string;
    address?: string;
    registration?: string;
    logo?: string;
  };
  client: {
    name: string;
    whatsapp: string;
    phone?: string;
    address?: string;
  };
  products: Product[];
  discount: number;
  currency: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

type InvoiceRow = {
  id: string;
  number: string;
  date: string;
  due_date: string | null;
  status: InvoiceStatus;
  company: Invoice["company"];
  client: Invoice["client"];
  products: Product[];
  discount: number;
  currency: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

const KEY = "welma_invoices_v2";
const COUNTER_KEY = "welma_invoice_counter_v2";
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const loadLocalInvoices = (): Invoice[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
};

const saveLocalInvoices = (list: Invoice[]) => {
  localStorage.setItem(KEY, JSON.stringify(list));
};

const toInvoice = (row: InvoiceRow): Invoice => ({
  id: row.id,
  number: row.number,
  date: row.date,
  dueDate: row.due_date ?? undefined,
  status: row.status ?? "BROUILLON",
  company: row.company,
  client: row.client,
  products: row.products,
  discount: Number(row.discount ?? 0),
  currency: row.currency || "FCFA",
  notes: row.notes ?? "",
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const toRow = (inv: Invoice) => ({
  id: inv.id,
  number: inv.number,
  date: inv.date,
  due_date: inv.dueDate ?? null,
  status: inv.status,
  company: inv.company,
  client: inv.client,
  products: inv.products,
  discount: inv.discount,
  currency: inv.currency,
  notes: inv.notes ?? null,
  created_at: inv.createdAt,
  updated_at: inv.updatedAt,
});

export const listInvoices = async (): Promise<Invoice[]> => {
  if (!supabase) return loadLocalInvoices();
  const { data, error } = await supabase
    .from("invoices")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as InvoiceRow[]).map(toInvoice);
};

export const getInvoice = async (id: string): Promise<Invoice | null> => {
  if (!supabase) return loadLocalInvoices().find((i) => i.id === id) ?? null;
  const { data, error } = await supabase.from("invoices").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toInvoice(data as InvoiceRow) : null;
};

export const saveInvoice = async (inv: Invoice): Promise<void> => {
  const payload = { ...inv, updatedAt: new Date().toISOString() };
  if (!supabase) {
    const list = loadLocalInvoices();
    const idx = list.findIndex((i) => i.id === payload.id);
    if (idx >= 0) list[idx] = payload;
    else list.unshift(payload);
    saveLocalInvoices(list);
    return;
  }
  const { error } = await supabase.from("invoices").upsert(toRow(payload));
  if (error) throw error;
};

export const removeInvoice = async (id: string): Promise<void> => {
  if (!supabase) {
    saveLocalInvoices(loadLocalInvoices().filter((i) => i.id !== id));
    return;
  }
  const { error } = await supabase.from("invoices").delete().eq("id", id);
  if (error) throw error;
};

export const nextInvoiceNumber = async (): Promise<string> => {
  const year = new Date().getFullYear();
  if (!supabase) {
    const current = parseInt(localStorage.getItem(COUNTER_KEY) || "0", 10) + 1;
    localStorage.setItem(COUNTER_KEY, String(current));
    return `FAC-${year}-${String(current).padStart(4, "0")}`;
  }
  const prefix = `FAC-${year}-`;
  const { data, error } = await supabase
    .from("invoices")
    .select("number")
    .like("number", `${prefix}%`)
    .order("number", { ascending: false })
    .limit(1);
  if (error) throw error;
  const latest = data?.[0]?.number;
  const seq = latest ? Number(latest.split("-").pop() || "0") + 1 : 1;
  return `${prefix}${String(seq).padStart(4, "0")}`;
};

export const subTotal = (inv: Invoice) =>
  inv.products.reduce((s, p) => s + p.qty * p.price, 0);

export const grandTotal = (inv: Invoice) =>
  Math.max(0, subTotal(inv) - (inv.discount || 0));

export const formatMoney = (n: number, currency = "FCFA") => {
  const formatted = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  }).format(Math.round(n));
  return `${formatted} ${currency}`;
};

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

export const sanitizePhone = (p: string) => p.replace(/[^\d]/g, "");

export const uid = () => crypto.randomUUID();

export const isSupabaseConfigured = Boolean(supabase);
