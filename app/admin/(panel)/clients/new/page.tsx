import ClientForm from "../ClientForm";
import { PageTitle } from "../../ui";

export default function NewClient() {
  return (
    <>
      <PageTitle title="Add client" back={{ href: "/admin/clients/", label: "All clients" }} />
      <ClientForm />
    </>
  );
}
