import { Metadata } from "next";
import { AuthLayout } from "@/shared/components/AuthLayout";
import { LoginForm } from "@/features/auth/components/LoginForm";

export const metadata: Metadata = {
  title: "Connexion | WebPlatform",
  description: "Connectez-vous à votre compte WebPlatform.",
};

const LoginPage: React.FC = () => {
  return (
    <AuthLayout
      title="Bon retour"
      subtitle="Connectez-vous pour retrouver vos sites"
    >
      <LoginForm />
    </AuthLayout>
  );
};

export default LoginPage;
