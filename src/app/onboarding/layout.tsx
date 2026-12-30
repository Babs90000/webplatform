import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Créer un projet | WebPlatform",
  description:
    "Répondez à quelques questions et obtenez un site complet, à votre image.",
};

const OnboardingLayout: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => children;

export default OnboardingLayout;
