import { FormationDetail } from "@/components/formations/FormationScreens";

export const dynamic = "force-dynamic";

export default function Page({ params }: { params: Promise<{ formationId: string }> }) {
  return <FormationDetail who="coach" params={params} />;
}
