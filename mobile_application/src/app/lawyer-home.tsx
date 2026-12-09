import { Redirect } from "expo-router";

// Old lawyer home. Lawyers now have a bottom menu: see app/(lawyer). Safe to delete this file.
export default function LawyerHomeMoved() {
  return <Redirect href="/clients" />;
}
