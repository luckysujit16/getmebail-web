import Link from "next/link";
import { getStats } from "@/lib/adminData";
import { countNewEnquiries } from "@/lib/enquiries";
import { formatMoney } from "@/lib/commission";
import { PageTitle } from "./ui";

export default async function Dashboard() {
  const [s, e] = await Promise.all([getStats(), countNewEnquiries()]);
  const cards: [string, string, string, string][] = [
    ["Case requests", String(e.total), `${e.fresh} paid and waiting for a call`, "/admin/enquiries/?status=new"],
    ["Consultation fees collected", formatMoney(e.fees), "From paid case requests", "/admin/enquiries/"],
    ["Aggregator fees collected", formatMoney(e.aggregatorFees), `From ${e.aggregatorCount} client${e.aggregatorCount === 1 ? "" : "s"} who unlocked their lawyer`, "/admin/enquiries/?status=lawyer_assigned"],
    ["Lawyers", String(s.lawyers.total), `${s.lawyers.active} active · ${s.lawyers.pending} pending · ${s.lawyers.suspended} suspended`, "/admin/lawyers/"],
    ["Clients", String(s.clients), `${s.clients - s.clientsSuspended} active · ${s.clientsSuspended} suspended`, "/admin/clients/"],
    ["Cases", String(s.cases), "All booked cases", "/admin/cases/"],
    ["Case fees collected", formatMoney(s.fees), "Excluding cancelled cases", "/admin/cases/"],
    ["Aggregator service charge earned", formatMoney(s.serviceCharge), "GetMeBail's share of those fees", "/admin/cases/"],
    ["Pending lawyer payouts", formatMoney(s.pendingPayouts.amount), `${s.pendingPayouts.count} payout(s) waiting`, "/admin/cases/"],
  ];
  return (
    <>
      <PageTitle title="Dashboard" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([label, value, sub, href]) => (
          <Link key={label} href={href} className="card card-glow block px-6 py-4">
            <p className="eyebrow">{label}</p>
            <p className="mt-2 font-display text-3xl font-bold">{value}</p>
            <p className="mt-1 text-xs text-white/50">{sub}</p>
          </Link>
        ))}
      </div>
      {s.lawyers.pending > 0 && (
        <Link href="/admin/lawyers/?status=pending" className="btn-primary mt-6">
          Review {s.lawyers.pending} pending lawyer{s.lawyers.pending === 1 ? "" : "s"}
        </Link>
      )}
    </>
  );
}
