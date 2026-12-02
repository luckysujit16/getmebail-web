import Link from "next/link";
import { CLIENT_STATUSES, type ClientStatus } from "@/lib/adminData";
import { saveClient } from "../../actions";

type Client = { id: number; name: string; phone: string; email: string; city: string; status: ClientStatus };

export default function ClientForm({ client }: { client?: Client }) {
  const c: Client = client ?? { id: 0, name: "", phone: "", email: "", city: "", status: "active" };
  return (
    <form action={saveClient} className="space-y-8">
      <input type="hidden" name="id" value={c.id || ""} />
      <section className="card grid gap-5 p-6 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" name="name" defaultValue={c.name} required className="input" />
        </div>
        <div>
          <label className="label" htmlFor="phone">Mobile number</label>
          <input id="phone" name="phone" defaultValue={c.phone} required className="input" placeholder="+91 98765 43210" />
          <p className="mt-1 text-xs text-white/40">Used to sign in to the app, so it must be unique.</p>
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" defaultValue={c.email} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="city">City</label>
          <input id="city" name="city" defaultValue={c.city} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={c.status} className="input">
            {CLIENT_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </section>
      <div className="flex gap-3">
        <button className="btn-primary">{c.id ? "Save changes" : "Add client"}</button>
        <Link href="/admin/clients/" className="btn-outline">Cancel</Link>
      </div>
    </form>
  );
}
