// The Vakalatnama, from our pre-defined format filled with the lawyer's and client's details.
// Edit the wording here to match GetMeBail's approved format; the layout helpers are in pdf.ts.
import { buildPdf, type Block } from "./pdf";

export type VakalatnamaDetails = {
  /** Case / FIR / bail application number, if known. */
  caseNumber: string;
  policeStation: string;
  /** How the client appears in the case, e.g. "Applicant / Accused". */
  clientRole: string;
  /** The other side, e.g. "State of Maharashtra". */
  opposingParty: string;
};

export type VakalatnamaInput = VakalatnamaDetails & {
  requestId: number;
  court: string;
  courtName: string;
  city: string;
  practiceArea: string;
  client: { name: string; phone: string };
  lawyer: { name: string; title: string; barCouncilNo: string; phone: string; email: string; city: string };
  date: string; // e.g. 9 December 2026
};

export type Signature = { signerName: string; signedAt: string; reference: string; provider: string };

export function vakalatnamaPdf(v: VakalatnamaInput, signature?: Signature): Buffer {
  const courtLine = v.courtName ? `${v.courtName}, ${v.city}` : `${v.court}, ${v.city}`;
  const blocks: Block[] = [
    { type: "para", text: `GetMeBail request #${v.requestId}`, align: "right", size: 8.5 },
    { type: "title", text: "VAKALATNAMA" },
    { type: "para", text: `IN THE ${courtLine.toUpperCase()}`, align: "center", bold: true },
    { type: "space", height: 6 },
    { type: "para", text: `${v.caseNumber ? `Case / Application No.: ${v.caseNumber}` : "Case / Application No.: ____________________"}`, align: "center" },
    ...(v.policeStation ? [{ type: "para" as const, text: `Police Station: ${v.policeStation}`, align: "center" as const }] : []),
    { type: "space", height: 8 },
    { type: "para", text: `${v.client.name}  ...  ${v.clientRole}`, align: "center", bold: true },
    { type: "para", text: "VERSUS", align: "center" },
    { type: "para", text: `${v.opposingParty}  ...  Respondent`, align: "center", bold: true },
    { type: "space", height: 10 },
    {
      type: "para",
      text:
        `I, ${v.client.name}, the ${v.clientRole} in the above matter, do hereby appoint and retain ` +
        `${v.lawyer.name}, ${v.lawyer.title}, enrolled with the Bar Council under No. ${v.lawyer.barCouncilNo || "__________"}, ` +
        `to appear, act and plead for me in the above matter (${v.practiceArea}) and in all proceedings arising from it, ` +
        `including bail applications, until its final disposal.`,
    },
    { type: "para", text: "I authorise my Advocate:" },
    { type: "para", text: "1. To file applications, petitions, affidavits, replies and all other documents, and to sign and verify them on my behalf where the law allows." },
    { type: "para", text: "2. To appear, plead and argue before the Court, and to seek adjournments, withdraw or compromise proceedings with my instructions." },
    { type: "para", text: "3. To receive copies of documents, orders and judgments, and to deposit and withdraw money, documents and bail bonds as needed." },
    { type: "para", text: "4. To engage another Advocate to appear in the matter if needed." },
    {
      type: "para",
      text:
        "I agree to ratify everything my Advocate lawfully does in the matter. I will pay the agreed fee through GetMeBail, " +
        "and I understand my Advocate is not bound to appear if the agreed fee is not paid.",
    },
    { type: "space", height: 8 },
    { type: "para", text: `Executed on ${v.date} at ${v.city}.` },
    { type: "space", height: 14 },
    { type: "heading", text: "Client" },
    { type: "para", text: `Name: ${v.client.name}` },
    { type: "para", text: `Mobile: ${v.client.phone || "-"}` },
    signature
      ? {
          type: "box",
          lines: [
            `Digitally signed by ${signature.signerName} using Aadhaar eSign`,
            `Date and time: ${signature.signedAt} (IST)`,
            `eSign reference: ${signature.reference} (${signature.provider})`,
          ],
        }
      : { type: "para", text: "Signature: To be signed with Aadhaar eSign" },
    { type: "space", height: 10 },
    { type: "heading", text: "Accepted by Advocate" },
    { type: "para", text: `${v.lawyer.name}, ${v.lawyer.title}` },
    { type: "para", text: `Enrolment No.: ${v.lawyer.barCouncilNo || "-"}` },
    { type: "para", text: `Mobile: ${v.lawyer.phone || "-"}${v.lawyer.email ? `   Email: ${v.lawyer.email}` : ""}` },
    { type: "para", text: `City: ${v.lawyer.city}` },
  ];
  return buildPdf(blocks, `GetMeBail Vakalatnama - request #${v.requestId}`);
}
