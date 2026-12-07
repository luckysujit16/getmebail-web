import { formatMoney } from "@/lib/commission";
import { getConsultationFee, MAX_FEE_SETTING } from "@/lib/settings";
import { saveSettings } from "../../actions";
import ActionForm, { SubmitButton } from "../../_state/ActionForm";
import { PageTitle } from "../ui";

export const dynamic = "force-dynamic";

function FeeField({ id, label, help, value }: { id: string; label: string; help: string; value: number }) {
  return (
    <section className="card flex flex-col space-y-4 p-6">
      <div>
        <p className="eyebrow">{label}</p>
        <p className="mt-1 text-sm text-white/60">{help}</p>
      </div>
      <div className="!mt-auto pt-4">
        <label className="label" htmlFor={id}>Fee in rupees (₹)</label>
        <input id={id} name={id} type="number" min={0} max={MAX_FEE_SETTING} step={1} required defaultValue={value} className="input !w-48" />
        <p className="mt-1 text-xs text-white/40">Current: {value === 0 ? "Free" : formatMoney(value)}</p>
      </div>
    </section>
  );
}

export default async function AdminSettings() {
  const fee = await getConsultationFee();
  return (
    <>
      <PageTitle title="Settings" />
      <ActionForm action={saveSettings} className="space-y-6">
        <div className="grid max-w-5xl gap-6 md:grid-cols-2">
        <FeeField
          id="consultationFee"
          label="Consultation fee"
          value={fee}
          help="What a client pays in the app after telling us about their case, before our team calls them. Set 0 to make it free. Changing it only affects new requests."
        />
        <section className="card space-y-3 p-6">
          <p className="eyebrow">Aggregator fee</p>
          <p className="text-sm text-white/60">
            What a client pays to see the lawyer you assign. It&apos;s worked out per lawyer: their case fee × their aggregator
            service charge %, fixed when you assign them.
          </p>
          <ul className="space-y-1 text-sm text-white/80">
            <li>· Handle the case personally: <strong className="text-white">1×</strong> the aggregator fee</li>
            <li>· Complete the case through GetMeBail: <strong className="text-white">2×</strong> the aggregator fee</li>
          </ul>
          <p className="text-xs text-white/40">Change a lawyer&apos;s case fee or aggregator service charge on their page under Lawyers.</p>
        </section>
        </div>
        <SubmitButton className="btn-primary">Save settings</SubmitButton>
      </ActionForm>
    </>
  );
}
