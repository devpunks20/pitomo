import { CTA, Features, Footer, Header, Hero, HowItWorks } from "../components/LandingBlocks";

type LandingPageProps = {
  theme: "light" | "dark";
  onToggleTheme: () => void;
};

export function LandingPage({ theme, onToggleTheme }: LandingPageProps) {
  return (
    <>
      <Header theme={theme} onToggleTheme={onToggleTheme} />
      <main>
        <Hero />
        <Features />
        <HowItWorks />
        <CTA />
      </main>
      <Footer />
    </>
  );
}
