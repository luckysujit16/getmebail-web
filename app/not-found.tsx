import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <section className="container-x py-32 text-center">
          <p className="eyebrow">404</p>
          <h1 className="mt-3 font-display text-5xl">Page not found</h1>
          <p className="mt-4 text-white/60">The page you are looking for does not exist.</p>
          <Link href="/" className="btn-primary mt-8">Back home</Link>
        </section>
      </main>
      <Footer />
    </>
  );
}
