import { formatMoney } from "@/lib/commission";
import { getConsultationFee, MAX_CONSULTATION_FEE } from "@/lib/settings";
import { saveSettings } from "../../actions";
import { PageTitle } from "../ui";

export const dynamic = "force-dynamic";

export default async function AdminSettings() {
  const fee = await getConsultationFee();
  return (
    <>
      <PageTitle title="Settings" />
      <form action={saveSettings} className="space-y-6">
        <section className="card max-w-xl space-y-4 p-6">
          <div>
            <p className="eyebrow">Consultation fee</p>
            <p className="mt-1 text-sm text-white/60">
              What a client pays in the app after telling us about their case, before our team calls them. Set 0 to make the consultation free.
              Changing it only affects new requests.
            </p>
          </div>
          <div>
            <label className="label" htmlFor="consultationFee">Fee in rupees (₹)</label>
            <input
              id="consultationFee"
              name="consultationFee"
              type="number"
              min={0}
              max={MAX_CONSULTATION_FEE}
              step={1}
              required
              defaultValue={fee}
              className="input !w-48"
            />
            <p className="mt-1 text-xs text-white/40">Current: {fee === 0 ? "Free" : formatMoney(fee)}</p>
          </div>
        </section>
        <button className="btn-primary">Save settings</button>
      </form>
    </>
  );
}
