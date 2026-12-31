import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, P, Ul, Strong, type LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Conditions Générales de Vente · EP Coaching",
  alternates: { canonical: "/legal/cgv" },
  // Pages légales hors des résultats de recherche (2026-10-13) : elles
  // sortaient en premier sur « EP Coaching Annecy » faute de mieux.
  robots: { index: false, follow: true },
};

const sections: LegalSection[] = [
  {
    id: "objet-cgv",
    title: "1. Objet",
    body: (
      <P>
        Les présentes Conditions Générales de Vente (CGV) s&apos;appliquent à toute souscription payante
        proposée sur l&apos;application EP Coaching. Elles complètent nos{" "}
        <Link href="/legal/cgu" style={{ color: "var(--ep-accent)", fontWeight: 700 }}>
          Conditions Générales d&apos;Utilisation
        </Link>
        . Toute souscription à une offre payante implique l&apos;acceptation pleine et entière des présentes
        CGV.
      </P>
    ),
  },
  {
    id: "vendeur",
    title: "2. Identification du prestataire",
    body: (
      <P>
        <Strong>Emmanuel Peccoux</Strong>, entrepreneur individuel (micro-entreprise), SIRET
        10483817200013, code APE 8551Z, dont le siège est situé 8 Rue de la Jonchère, 74600 Annecy,
        France. Contact : peccoux.manu@gmail.com. TVA non applicable, article 293 B du Code Général
        des Impôts.
      </P>
    ),
  },
  {
    id: "offres",
    title: "3. Les deux types d'offres payantes",
    body: (
      <>
        <P>La Plateforme propose deux catégories distinctes d&apos;offres payantes :</P>
        <Ul>
          <li>
            <Strong>Abonnement Plateforme</Strong>, souscrit par un Coach indépendant pour accéder aux
            outils EP Coaching lui permettant de suivre ses propres clients.
          </li>
          <li>
            <Strong>Abonnement de coaching</Strong>, souscrit par un Client directement suivi par le
            Fondateur.
          </li>
        </Ul>
        <P>
          Les tarifs que chaque Coach tiers applique à ses propres clients sont fixés librement par ce
          dernier, en dehors de l&apos;application, et ne relèvent pas des présentes CGV : EP Coaching ne
          perçoit aucune commission sur ces montants.
        </P>
      </>
    ),
  },
  {
    id: "offre-coach",
    title: "4. Abonnement Plateforme (Coachs tiers)",
    body: (
      <>
        <P>Deux formules sont proposées au choix du Coach lors de son inscription :</P>
        <Ul>
          <li>Formule Standard : 20€ TTC par mois.</li>
          <li>Formule Premium : 200€ TTC par mois.</li>
        </Ul>
        <P>
          Ce tarif est fixe et unique, quel que soit le nombre de clients suivis par le Coach sur la
          Plateforme.
        </P>
      </>
    ),
  },
  {
    id: "offre-client",
    title: "5. Abonnement de coaching (Clients du Fondateur)",
    body: (
      <P>
        Les tarifs de l&apos;abonnement de coaching proposé directement par le Fondateur sont communiqués
        au Client à l&apos;issue de l&apos;audit stratégique préalable à toute souscription, et rappelés avant
        tout paiement. Les modalités spécifiques de cet accompagnement (prestations incluses,
        engagements réciproques) sont précisées dans le contrat de coaching signé par le Client au
        moment de son inscription.
      </P>
    ),
  },
  {
    id: "paiement",
    title: "6. Modalités de paiement",
    body: (
      <P>
        Le paiement s&apos;effectue par carte bancaire via Stripe, prestataire de paiement sécurisé. Les
        abonnements sont prélevés automatiquement à échéance régulière (mensuelle ou semestrielle
        selon la formule choisie), jusqu&apos;à résiliation dans les conditions prévues à l&apos;article 9.
      </P>
    ),
  },
  {
    id: "essai",
    title: "7. Absence de période d'essai",
    body: (
      <P>
        L&apos;abonnement Plateforme souscrit par un Coach tiers ne comporte aucune période d&apos;essai
        gratuit. Une carte bancaire est demandée dès l&apos;inscription et le premier prélèvement
        intervient dès la souscription, selon la formule choisie. En acceptant les présentes CGV lors
        de son inscription, le Coach reconnaît avoir été informé de cette facturation immédiate et
        l&apos;accepte expressément.
      </P>
    ),
  },
  {
    id: "retractation",
    title: "8. Droit de rétractation",
    body: (
      <>
        <P>
          <Strong>Coachs tiers</Strong> : l&apos;abonnement Plateforme est souscrit à des fins strictement
          professionnelles, dans le cadre de l&apos;activité indépendante du Coach. Conformément à l&apos;article
          L. 221-3 du Code de la consommation, le droit de rétractation applicable aux consommateurs
          ne s&apos;applique pas à cette souscription. Le Coach conserve néanmoins la possibilité de résilier
          librement, sans frais, avant toute échéance de facturation, dans les conditions de résiliation
          décrites à l&apos;article 9.
        </P>
        <P>
          <Strong>Clients consommateurs</Strong> : le Client dispose de 14 jours à compter de sa
          souscription pour changer d&apos;avis, sans avoir à se justifier, même si l&apos;accompagnement a
          déjà commencé. Il lui suffit de l&apos;écrire depuis la Plateforme ou par email : la somme versée
          lui est intégralement remboursée, au plus tard 14 jours après sa demande, par le moyen de
          paiement utilisé. Un guide acheté à l&apos;unité suit la même règle : 14 jours, même s&apos;il a
          déjà été lu.
        </P>
      </>
    ),
  },
  {
    id: "duree",
    title: "9. Durée, reconduction et résiliation",
    body: (
      <>
      <P>
        Les abonnements sont conclus pour la durée de la formule choisie et se renouvellent
        automatiquement par tacite reconduction pour une durée identique, sauf résiliation. La
        résiliation peut être demandée à tout moment avec un préavis de 7 jours avant la prochaine
        échéance, par message écrit depuis la Plateforme ou par email à peccoux.manu@gmail.com.
      </P>
      <P>
        <Strong>Coachs tiers</Strong> : toute période d&apos;abonnement déjà entamée reste due dans son
        intégralité.
      </P>
      <P>
        <Strong>Clients consommateurs</Strong> : le Client peut arrêter son accompagnement quand il le
        souhaite, sans justification ni frais. Le mois déjà entamé reste dû, les mois suivants ne le sont
        pas. Lorsque plusieurs mois ont été réglés d&apos;avance, les mois non commencés sont remboursés au
        prorata du prix payé. En cas de problème de santé, de blessure ou de grossesse, l&apos;accompagnement
        peut être arrêté ou mis en pause sans préavis, sur simple message et sans justificatif médical.
      </P>
      </>
    ),
  },
  {
    id: "remboursement",
    title: "10. Remboursement et défaut de paiement",
    body: (
      <>
        <P>
          En dehors des cas prévus aux articles 8 et 9, et sauf disposition légale impérative contraire,
          aucun remboursement n&apos;est accordé au titre d&apos;une période déjà entamée : le mois en cours
          pour un Client consommateur, la période d&apos;abonnement en cours pour un Coach tiers.
        </P>
        <P>
          En cas d&apos;échec ou de défaut de paiement répété sur l&apos;abonnement Plateforme, l&apos;accès du Coach
          concerné à son espace peut être suspendu. Cette suspension n&apos;entraîne aucune interruption
          de l&apos;accès de ses Clients à leurs propres données ni à la Plateforme.
        </P>
      </>
    ),
  },
  {
    id: "facturation",
    title: "11. Facturation",
    body: (
      <P>
        Un justificatif de paiement est mis à disposition via l&apos;espace client de notre prestataire de
        paiement Stripe pour chaque transaction.
      </P>
    ),
  },
  {
    id: "responsabilite-cgv",
    title: "12. Responsabilité relative au coaching dispensé par un tiers",
    body: (
      <>
        <P>
          Lorsque le service de coaching est dispensé par un Coach tiers, EP Coaching agit uniquement en
          qualité de fournisseur de la solution technique permettant cette relation. La responsabilité
          professionnelle liée au contenu, à la qualité et au bon déroulement du coaching relève
          exclusivement du Coach tiers concerné.
        </P>
        <P>
          Un Coach IA (voir Conditions Générales d&apos;Utilisation) est directement opéré par EP
          Coaching, jamais par un Coach tiers indépendant. Les contenus qu&apos;il génère restent soumis
          au même principe qu&apos;à l&apos;article 8 des CGU : ils ne se substituent en aucun cas à un avis
          médical, et tout sujet à caractère clinique est explicitement renvoyé vers un Coach humain ou
          un professionnel de santé.
        </P>
      </>
    ),
  },
  {
    id: "mediation",
    title: "13. Réclamation et médiation",
    body: (
      <P>
        Pour toute réclamation, le Client peut contacter peccoux.manu@gmail.com. Conformément aux
        articles L. 616-1 et suivants du Code de la consommation, tout Client consommateur dispose
        également, en cas de litige non résolu à l&apos;amiable, du droit de recourir gratuitement à un
        médiateur de la consommation. Les coordonnées du médiateur compétent sont communiquées sur
        simple demande auprès du Prestataire.
      </P>
    ),
  },
  {
    id: "droit-cgv",
    title: "14. Droit applicable",
    body: (
      <P>
        Les présentes CGV sont soumises au droit français. Tout litige relève, à défaut de résolution
        amiable, du tribunal compétent du domicile du Prestataire, sous réserve des règles impératives
        protégeant les consommateurs.
      </P>
    ),
  },
  {
    id: "modification-cgv",
    title: "15. Modification des CGV",
    body: (
      <P>
        Les présentes CGV peuvent être modifiées à tout moment. Les CGV applicables sont celles en
        vigueur à la date de souscription ou de renouvellement de l&apos;abonnement concerné.
      </P>
    ),
  },
];

export default function CGVPage() {
  return (
    <LegalPage
      title="Conditions Générales de Vente"
      lastUpdated="22 décembre 2026"
      intro={
        <P>
          Ces conditions régissent les souscriptions payantes proposées sur EP Coaching, que vous
          soyez Coach indépendant abonné à la Plateforme, ou Client directement accompagné par
          Emmanuel Peccoux.
        </P>
      }
      sections={sections}
    />
  );
}
