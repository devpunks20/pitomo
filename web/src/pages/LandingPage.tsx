import { CTA, Features, Footer, Header, Hero, HowItWorks, Trust } from "../components/LandingBlocks";

export function LandingPage() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Features />
        <HowItWorks />
        <Trust />
        <CTA />
      </main>
      <Footer />
    </>
  );
}
