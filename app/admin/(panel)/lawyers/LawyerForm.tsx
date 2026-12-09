import Link from "next/link";
import { LAWYER_STATUSES, type LawyerRow } from "@/lib/adminData";
import { MAX_COMMISSION, MIN_COMMISSION } from "@/lib/commission";
import { PRACTICE_AREAS } from "@/lib/lawyers";
import { saveLawyer } from "../../actions";
import FormTabs from "../FormTabs";

const EMPTY: LawyerRow = {
  id: "", name: "", phone: "", email: "", title: "", city: "", practiceAreas: [], experience: 0, rating: 0, reviews: 0,
  casesHandled: 0, fee: 10000, areaFees: {}, serviceCharge: MIN_COMMISSION, languages: ["English", "Hindi"], bio: "", education: "",
  responseTime: "within 4 hours", status: "pending",
};

function Field({ label, name, defaultValue, type = "text", required, step, min, max, hint }: {
  label: string; name: string; defaultValue: string | number; type?: string; required?: boolean;
  step?: string; min?: number; max?: number; hint?: string;
}) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} defaultValue={defaultValue} required={required} step={step} min={min} max={max} className="input" />
      {hint && <p className="mt-1 text-xs text-white/40">{hint}</p>}
    </div>
  );
}

export default function LawyerForm({ lawyer }: { lawyer?: LawyerRow }) {
  const l = lawyer ?? EMPTY;
  return (
    <form action={saveLawyer} className="space-y-6">
      <input type="hidden" name="id" value={l.id} />

      <FormTabs tabs={["Profile", "Fee and ranking"]}>
      <section className="card grid gap-5 p-6 sm:grid-cols-2">
        <Field label="Full name" name="name" defaultValue={l.name} required />
        <Field label="Title" name="title" defaultValue={l.title} required hint="e.g. Criminal Lawyer, Senior Advocate" />
        <Field label="City" name="city" defaultValue={l.city} required />
        <Field label="Mobile number (required)" name="phone" defaultValue={l.phone} hint="Shared with a client only after they pay the aggregator fee for this lawyer." />
        <Field label="Email" name="email" type="email" defaultValue={l.email} />
        <Field label="Education" name="education" defaultValue={l.education} />
        <Field label="Languages" name="languages" defaultValue={l.languages.join(", ")} hint="Comma separated" />
        <Field label="Responds" name="responseTime" defaultValue={l.responseTime} hint="e.g. within 2 hours" />
        <div className="sm:col-span-2">
          <label className="label" htmlFor="bio">Bio</label>
          <textarea id="bio" name="bio" defaultValue={l.bio} rows={4} className="input" />
        </div>
        <div className="sm:col-span-2">
          <p className="label">Practice areas</p>
          <div className="flex flex-wrap gap-2">
            {PRACTICE_AREAS.map((a) => (
              <label key={a} className="flex cursor-pointer items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-sm has-[:checked]:border-white has-[:checked]:bg-white has-[:checked]:text-black">
                <input type="checkbox" name="practiceAreas" value={a} defaultChecked={l.practiceAreas.includes(a)} className="sr-only" />
                {a}
              </label>
            ))}
          </div>
        </div>
      </section>

      <section className="card grid gap-5 p-6 sm:grid-cols-2">
        <Field
          label="Default case fee (₹)"
          name="fee"
          type="number"
          min={1}
          step="1"
          defaultValue={l.fee}
          required
          hint="Used for any area of law that has no fee of its own below."
        />
        <Field
          label="Aggregator service charge (%)"
          name="serviceCharge"
          type="number"
          min={MIN_COMMISSION}
          max={MAX_COMMISSION}
          step="0.5"
          defaultValue={l.serviceCharge}
          required
          hint={`${MIN_COMMISSION}% minimum, up to ${MAX_COMMISSION}%. Higher ranks the lawyer higher.`}
        />
        <Field label="Experience (years)" name="experience" type="number" min={0} defaultValue={l.experience} />
        <div>
          <p className="label">Rating from client reviews</p>
          <p className="input flex items-center !cursor-default text-white/80">
            {l.reviews > 0 ? `★ ${l.rating.toFixed(1)} from ${l.reviews} review${l.reviews === 1 ? "" : "s"}` : "No reviews yet"}
          </p>
          <p className="mt-1 text-xs text-white/40">
            Calculated from client reviews, can&apos;t be edited.{" "}
            {l.id && <a className="underline" href={`/admin/reviews/?lawyer=${encodeURIComponent(l.id)}`}>See reviews</a>}
          </p>
        </div>
        <div className="sm:col-span-2">
          <p className="label">Case fee for each area of law (₹)</p>
          <p className="mb-3 text-xs text-white/40">
            Leave a box empty to use the default fee. Only the areas ticked on the Profile tab are saved. The fee for the
            client&apos;s area is used for the budget filter and the aggregator fee.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {PRACTICE_AREAS.map((a) => (
              <label key={a} className="flex items-center gap-3 text-sm">
                <span className={`w-48 shrink-0 ${l.practiceAreas.includes(a) ? "text-white" : "text-white/40"}`}>{a}</span>
                <input
                  type="number"
                  name={`areaFee:${a}`}
                  min={1}
                  step="1"
                  defaultValue={l.areaFees[a] ?? ""}
                  placeholder={`Default (${l.fee})`}
                  className="input"
                />
              </label>
            ))}
          </div>
        </div>
        <Field label="Cases handled" name="casesHandled" type="number" min={0} defaultValue={l.casesHandled} />
        <div>
          <label className="label" htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={l.status} className="input">
            {LAWYER_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-white/40">Only active lawyers are shown to clients.</p>
        </div>
      </section>
      </FormTabs>

      <div className="flex gap-3">
        <button className="btn-primary">{l.id ? "Save changes" : "Add lawyer"}</button>
        <Link href="/admin/lawyers/" className="btn-outline">Cancel</Link>
      </div>
    </form>
  );
}
