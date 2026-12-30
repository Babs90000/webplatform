import type { Metadata } from "next";
import Link from "next/link";
import styles from "./status.module.css";

export const metadata: Metadata = { title: "Page introuvable" };

const NotFound: React.FC = () => (
  <main className={styles.page}>
    <h1>Cette page n&apos;existe pas</h1>
    <p>Le lien est peut-être ancien ou mal recopié.</p>
    <Link href="/" className={styles.action}>
      Retour à l&apos;accueil
    </Link>
  </main>
);

export default NotFound;
