import Link from "next/link";
import { notFound } from "next/navigation";
import { getLawyerRow } from "@/lib/adminData";
import LawyerForm from "../LawyerForm";
import { PageTitle, StatusPill } from "../../ui";

type Props = { params: Promise<{ id: string }> };

export default async function EditLawyer({ params }: Props) {
  const { id } = await params;
  const lawyer = await getLawyerRow(id);
  if (!lawyer) notFound();
  return (
    <>
      <PageTitle title={lawyer.name} back={{ href: "/admin/lawyers/", label: "All lawyers" }}>
        <div className="flex items-center gap-3">
          <StatusPill status={lawyer.status} />
          {lawyer.status === "active" && (
            <Link href={`/lawyers/${lawyer.id}/`} target="_blank" className="btn-outline !py-2 text-xs">Public profile ↗</Link>
          )}
        </div>
      </PageTitle>
      <LawyerForm lawyer={lawyer} />
    </>
  );
}
