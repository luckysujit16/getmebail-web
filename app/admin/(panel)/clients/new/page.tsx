import ClientForm from "../ClientForm";
import { PageTitle } from "../../ui";

export default function NewClient() {
  return (
    <>
      <PageTitle title="Add client" crumbs={[{ label: "Clients", href: "/admin/clients/" }]} />
      <ClientForm />
    </>
  );
}
