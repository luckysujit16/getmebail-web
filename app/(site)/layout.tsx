import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BootScreen from "@/components/BootScreen";
import RevealObserver from "@/components/RevealObserver";

/** Public website chrome. The admin panel (/admin) has its own layout without these. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BootScreen />
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <RevealObserver />
    </>
  );
}
