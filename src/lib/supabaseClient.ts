import { createBrowserClient } from "@supabase/ssr";

export const createClient = () =>
  createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

export type Invoice = {
  id: string;
  user_id: string;
  amount: number;
  status: "pending" | "paid" | "overdue";
  due_date: string;
  created_at: string;
  description?: string;
};
