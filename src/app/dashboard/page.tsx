"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabaseClient";
import type { Invoice } from "@/lib/supabaseClient";
import { useRouter } from "next/navigation";
import { getStripe } from "@/lib/stripeClient";

type User = {
  id: string;
  email: string;
  user_metadata?: { name?: string };
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        const u = data.user;
        setUser({
          id: u.id,
          email: u.email || "",
          user_metadata: u.user_metadata,
        });
      }
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("invoices")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (data) setInvoices(data as Invoice[]);
    })();
  }, [user]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const handlePay = async (invoice: Invoice) => {
    setPayingId(invoice.id);
    try {
      const origin = window.location.origin;
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoice_id: invoice.id,
          success_url: `${origin}/dashboard`,
          cancel_url: `${origin}/dashboard`,
        }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.error || "Failed to create checkout session");
      }
    } catch {
      alert("Error initiating payment");
    } finally {
      setPayingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">
        Loading...
      </div>
    );
  }

  const totalOwed = invoices
    .filter((i) => i.status === "pending" || i.status === "overdue")
    .reduce((acc, i) => acc + i.amount, 0);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
              CP
            </div>
            <h1 className="text-lg font-bold text-slate-800">Client Portal</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-slate-600 sm:inline">
              {user?.email}
            </span>
            <button
              onClick={handleLogout}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600 transition hover:bg-slate-50"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/50 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Total Invoices</p>
            <p className="mt-1 text-3xl font-bold text-slate-800">
              {invoices.length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/50 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Pending</p>
            <p className="mt-1 text-3xl font-bold text-amber-600">
              {invoices.filter((i) => i.status === "pending").length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/50 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Total Owed</p>
            <p className="mt-1 text-3xl font-bold text-red-500">
              ${totalOwed.toFixed(2)}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/50 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-slate-800">Your Invoices</h2>
          {invoices.length === 0 ? (
            <p className="text-sm text-slate-500">No invoices found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <th className="pb-3 pr-4">Invoice</th>
                    <th className="pb-3 pr-4">Amount</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 pr-4">Due Date</th>
                    <th className="pb-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr
                      key={inv.id}
                      className="border-b border-slate-50 last:border-none"
                    >
                      <td className="py-4 pr-4 text-slate-700">
                        #{inv.id.slice(0, 8)}…
                        <div className="text-xs text-slate-400">
                          {inv.description || "Invoice"}
                        </div>
                      </td>
                      <td className="py-4 pr-4 font-medium text-slate-800">
                        ${inv.amount.toFixed(2)}
                      </td>
                      <td className="py-4 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            inv.status === "paid"
                              ? "bg-emerald-50 text-emerald-700"
                              : inv.status === "overdue"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-4 pr-4 text-slate-500">
                        {formatDate(inv.due_date)}
                      </td>
                      <td className="py-4">
                        {inv.status !== "paid" && (
                          <button
                            onClick={() => handlePay(inv)}
                            disabled={payingId === inv.id}
                            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
                          >
                            {payingId === inv.id ? "Redirecting…" : "Pay with Stripe"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
