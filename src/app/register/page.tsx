import { Metadata } from "next";
import { Suspense } from "react";
import { AuthLayout } from "@/shared/components/AuthLayout";
import { RegisterForm } from "@/features/auth/components/RegisterForm";

export const metadata: Metadata = {
  title: "Créer un compte | WebPlatform",
  description: "Créez votre compte WebPlatform et votre premier site.",
};

const RegisterPage: React.FC = () => {
  return (
    <AuthLayout
      title="Créer un compte"
      subtitle="Votre premier site en quelques minutes"
    >
      <Suspense fallback={<div style={{ textAlign: "center", padding: "1rem" }}>Chargement…</div>}>
        <RegisterForm />
      </Suspense>
    </AuthLayout>
  );
};

export default RegisterPage;
