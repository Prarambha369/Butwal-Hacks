import Navbar from "@/components/sections/Navbar";
import Footer from "@/components/sections/Footer";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 relative pb-24 md:pb-0 scroll-mt-24 outline-none">
        {children}
      </main>
      <Footer />
    </>
  );
}
