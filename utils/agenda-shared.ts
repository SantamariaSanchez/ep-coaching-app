// Partie sans base de données : la seule que les composants du navigateur importent.
// La lecture en base reste dans le fichier du même nom sans « -shared ».
export interface ScheduleBlock {
  id: string;
  owner_id: string;
  day_of_week: number; // 1 = lundi ... 7 = dimanche
  start_time: string; // "HH:MM:SS"
  end_time: string;
  label: string;
  color: string;
  icon: string | null;
  notes: string | null;
  // Ce qu'il y a à faire une fois dans le bloc : tâche vague, prompt Claude à
  // coller tel quel, objectif du jour ("faire 5 reels"), ou simple suggestion
  // ("écoute un podcast") — un tableau de texte libre plutôt qu'un type dédié
  // par catégorie, un seul champ couvre tous les cas.
  tasks: string[];
  // Notifie par push quand l'heure du jour atteint le début de ce bloc (voir
  // app/api/cron/schedule-block-notify). last_notified_at sert uniquement à
  // ne pas re-notifier plusieurs fois le même jour.
  notify: boolean;
  last_notified_at: string | null;
  created_at: string;
  // NULL = gabarit récurrent chaque semaine (comportement historique).
  // Renseigné = bloc ponctuel (rendez-vous importé de Google Calendar,
  // coiffeur/Calendly/Planity/...) valable uniquement cette date-là, nettoyé
  // automatiquement une fois passé (voir app/api/cron/schedule-block-notify
  // et la routine cloud "Sync Google Calendar").
  specific_date: string | null;
  /** Dates où ce bloc récurrent est remplacé par une copie décalée. */
  skipped_dates?: string[] | null;
  /**
   * Lien vers ce que le bloc représente (migration 20261020) : créneau de
   * diète pour un repas (« lunch »), nom de séance du programme, mode de
   * trajet (« marche »). Absent tant que la migration n'est pas passée.
   */
  link_ref?: string | null;
}

export const DAY_LABELS = ["", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
