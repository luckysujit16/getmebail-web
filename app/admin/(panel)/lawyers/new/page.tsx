import LawyerForm from "../LawyerForm";
import { PageTitle } from "../../ui";

export default function NewLawyer() {
  return (
    <>
      <PageTitle title="Add lawyer" back={{ href: "/admin/lawyers/", label: "All lawyers" }} />
      <LawyerForm />
    </>
  );
}
