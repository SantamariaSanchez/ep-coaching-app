import "./guide.css";

// Pas de barre commune ici : la page d'un guide n'a qu'une action, laisser son
// email. /ressources pose elle-même la barre retour + logo.
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
