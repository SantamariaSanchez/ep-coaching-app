import { redirect } from "next/navigation";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import { getClientPhotoUpdates } from "@/utils/photos";
import { getPersonalPhotos } from "@/utils/personal-photos";
import PhotosView from "@/components/photos/PhotosView";
import { submitPhotoUpdate } from "./actions";
import { uploadPersonalPhoto, deletePersonalPhoto, logClientMeasurement } from "./personal-actions";
import { getClientMeasurements } from "@/utils/measurements";
import { getAppSetup } from "@/lib/app-setup-server";
import { isOn } from "@/lib/app-setup";
import { getClientCheckinPhotos } from "@/utils/checkins";
import { mergePhotoSets, personalSetInfo, photoUpdateSets, setsFromCheckins, setsFromPersonalPhotos, updateSetInfo, videoOnlySets } from "@/lib/photo-sets";

export default async function ClientPhotosPage() {
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  // Retombait sur le dashboard générique au lieu de ses propres photos
  // (app/dashboard/coach/moi/photos existe déjà) — même trou trouvé sur
  // plusieurs pages client en auditant public/manifest.json.
  if (profile?.role === "coach") redirect("/dashboard/coach/moi/photos");

  // Mensurations et masse grasse (2026-09-29) : saisissables par tout le
  // monde, affichées selon "Mon appli" (masquées si ni mensurations ni
  // masse grasse ne sont suivies).
  const [measurements, appSetup] = await Promise.all([getClientMeasurements(user.id), getAppSetup(user.id)]);
  const showCircumferences = isOn(appSetup, "mensurations");
  const showBodyFat = isOn(appSetup, "masse_grasse");
  const measures = showCircumferences || showBodyFat
    ? { rows: measurements, log: logClientMeasurement, circumferences: showCircumferences, bodyFat: showBodyFat }
    : null;
  // Jamais de comparaison chez quelqu'un qui a coupé le suivi photo.
  const compare = isOn(appSetup, "photos");

  // Sans coach, personne à qui les envoyer : ses photos restent à elle.
  if (!isSubscribed(profile)) {
    const photos = await getPersonalPhotos(user.id).catch(() => []);
    return (
      <PhotosView
        sets={mergePhotoSets(setsFromPersonalPhotos(photos))}
        info={personalSetInfo(photos)}
        send={{ kind: "self", upload: uploadPersonalPhoto }}
        remove={deletePersonalPhoto}
        compare={compare}
        measures={measures}
      />
    );
  }

  // Les photos des bilans et celles envoyées d'ici, dans la même grille.
  const [updates, checkins] = await Promise.all([
    getClientPhotoUpdates(user.id, 20).catch(() => []),
    compare ? getClientCheckinPhotos(user.id).catch(() => []) : Promise.resolve([]),
  ]);
  return (
    <PhotosView
      sets={mergePhotoSets(setsFromCheckins(checkins), photoUpdateSets(updates))}
      videos={videoOnlySets(updates)}
      info={updateSetInfo(updates)}
      send={{ kind: "coach", submit: submitPhotoUpdate }}
      compare={compare}
      measures={measures}
      posingCategory={profile?.competition_category}
      competitionDate={profile?.competition_date}
    />
  );
}
