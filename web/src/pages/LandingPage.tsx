import { CTA, Features, Footer, Header, Hero, HowItWorks, Trust } from "../components/LandingBlocks";
import { WalkingPets } from "../components/WalkingPets";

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
        <Trust />
        <CTA />
      </main>
      <Footer />
      <WalkingPets />
    </>
  );
}
