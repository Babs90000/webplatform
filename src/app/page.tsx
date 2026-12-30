import type { Metadata } from "next";
import { LandingPage } from "@/features/marketing/components/LandingPage";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Rendue côté serveur pour Google ; `proxy.ts` envoie un client connecté à ses sites. */
const HomePage: React.FC = () => <LandingPage />;

export default HomePage;
