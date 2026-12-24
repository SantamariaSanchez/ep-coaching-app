import type { ScheduleBlock } from "@/utils/agenda";
import type { AgendaOps } from "@/lib/agenda-bulk";
import type { AgendaPrefs, DayTemplate, DayWindow, TemplateBlock } from "@/lib/agenda-engine";

export interface BlockFormData {
  day_of_week: number;
  start_time: string;
  end_time: string;
  label: string;
  color: string;
  icon: string | null;
  notes: string | null;
  tasks: string[];
  notify: boolean;
  link_ref?: string | null;
  /** Renseigné = bloc ponctuel (ce jour-là seulement), la semaine type ne change pas. */
  specific_date?: string | null;
}

export interface ColumnBlockInput extends TemplateBlock {
  col: number;
}

export type PlaceResult = { error?: string; blocks?: ScheduleBlock[]; removedIds?: string[]; skipped?: number };

/** Actions serveur de l'agenda (toutes optionnelles : la fiche client côté coach est en lecture seule). */
export interface AgendaActions {
  addScheduleBlock?: (data: BlockFormData) => Promise<{ error?: string; block?: ScheduleBlock }>;
  addScheduleBlocksBulk?: (data: BlockFormData, days: number[]) => Promise<{ error?: string; blocks?: ScheduleBlock[] }>;
  updateScheduleBlock?: (blockId: string, data: BlockFormData) => Promise<{ error?: string }>;
  deleteScheduleBlock?: (blockId: string) => Promise<{ error?: string }>;
  saveTaskCompletion?: (date: string, completedKeys: string[]) => Promise<{ error?: string }>;
  applyAgendaOps?: (ops: AgendaOps) => Promise<{ error?: string; blocks?: ScheduleBlock[]; at?: number }>;
  saveAgendaWindow?: (start: number, end: number) => Promise<{ error?: string }>;
  saveAgendaPrefs?: (prefs: AgendaPrefs) => Promise<{ error?: string }>;
  saveDayTemplates?: (templates: DayTemplate[]) => Promise<{ error?: string }>;
  setScheduleBlockTasks?: (blockId: string, tasks: string[]) => Promise<{ error?: string }>;
  placeColumnBlocks?: (input: ColumnBlockInput[], mode: "completer" | "remplacer") => Promise<PlaceResult>;
}

export interface AgendaSettingsProp {
  window: DayWindow;
  prefs: AgendaPrefs;
  templates: DayTemplate[];
  ready: boolean;
  readAt?: number;
}
