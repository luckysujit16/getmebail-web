import { notFound } from "next/navigation";
import { getClient } from "@/lib/adminData";
import ClientForm from "../ClientForm";
import { PageTitle, StatusPill } from "../../ui";

type Props = { params: Promise<{ id: string }> };

export default async function EditClient({ params }: Props) {
  const { id } = await params;
  const client = await getClient(Number(id));
  if (!client) notFound();
  return (
    <>
      <PageTitle title={client.name} back={{ href: "/admin/clients/", label: "All clients" }}>
        <StatusPill status={client.status} />
      </PageTitle>
      <ClientForm client={client} />
    </>
  );
}
