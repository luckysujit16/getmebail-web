import LawyerForm from "../LawyerForm";
import { PageTitle } from "../../ui";

export default function NewLawyer() {
  return (
    <>
      <PageTitle title="Add lawyer" crumbs={[{ label: "Lawyers", href: "/admin/lawyers/" }]} />
      <LawyerForm />
    </>
  );
}
