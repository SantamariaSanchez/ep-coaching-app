import { LessonScreen } from "@/components/formations/FormationScreens";

export const dynamic = "force-dynamic";

export default function Page({ params }: { params: Promise<{ formationId: string; lessonId: string }> }) {
  return <LessonScreen who="client" params={params} />;
}
