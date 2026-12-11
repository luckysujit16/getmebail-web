import { notFound } from "next/navigation";
import { getLawyerRow } from "@/lib/adminData";
import { lawyerResults } from "@/lib/caseflow/flow";
import LawyerForm from "../LawyerForm";
import { PageTitle, StatusPill } from "../../ui";

type Props = { params: Promise<{ id: string }> };

export default async function EditLawyer({ params }: Props) {
  const { id } = await params;
  const lawyer = await getLawyerRow(id);
  if (!lawyer) notFound();
  const results = (await lawyerResults(id)).get(id) ?? { wins: 0, losses: 0 };
  return (
    <>
      <PageTitle title={lawyer.name} crumbs={[{ label: "Lawyers", href: "/admin/lawyers/" }]}>
        <div className="flex items-center gap-3">
          <span className="text-sm text-white/60" title="Internal only. Not shown to clients or lawyers.">
            Bail cases: <b className="text-white">{results.wins}</b> won · <b className="text-white">{results.losses}</b> lost
          </span>
          <StatusPill status={lawyer.status} />
        </div>
      </PageTitle>
      <LawyerForm lawyer={lawyer} />
    </>
  );
}
