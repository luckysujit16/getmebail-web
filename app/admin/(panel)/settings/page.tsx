import { formatMoney } from "@/lib/commission";
import { getConsultationFee, getLawyerListFee, MAX_FEE_SETTING } from "@/lib/settings";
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
  const [fee, listFee] = await Promise.all([getConsultationFee(), getLawyerListFee()]);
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
        <FeeField
          id="lawyerListFee"
          label="Lawyer list fee"
          value={listFee}
          help="What a client pays to see the lawyers matching their budget (up to 5). Fixed on a request when you first save its budget. Set 0 to make it free."
        />
        </div>
        <SubmitButton className="btn-primary">Save settings</SubmitButton>
      </ActionForm>
    </>
  );
}
