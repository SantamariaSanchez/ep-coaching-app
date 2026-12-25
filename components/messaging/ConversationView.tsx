"use client";

import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { intlLocale } from "@/lib/i18n";
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { createClientSupabase } from "@/lib/supabase-client";
import { Send, Mic, MicOff, Clock, Play, Pause, Image as ImageIcon, X, Search, RotateCw, Copy } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import CoachVideoRecorder from "@/components/coach/CoachVideoRecorder";
import { safeExternalUrl } from "@/lib/sanitize";
import { triggerAICoachReply } from "@/app/dashboard/client/messages/actions";
import { formatClock, formatDayLabel, parisDayKey } from "@/components/messaging/message-format";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";

// Taille d'une page d'historique. On charge les PLUS RÉCENTS d'abord : avant,
// la requête triait du plus ancien au plus récent avec une limite de 100,
// donc au-delà de 100 messages les nouveaux n'apparaissaient plus au
// rechargement (seul le temps réel les montrait tant que la page restait ouverte).
const PAGE_SIZE = 150;

const MESSAGE_COLUMNS =
  "id, conversation_id, sender_id, receiver_id, type, content, voice_url, voice_duration_seconds, image_url, video_url, is_read, expires_at, created_at";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  receiver_id: string;
  type: "text" | "voice" | "image" | "video";
  content: string | null;
  voice_url: string | null;
  voice_duration_seconds: number | null;
  image_url: string | null;
  video_url: string | null;
  is_read: boolean;
  expires_at: string | null;
  created_at: string;
}

// Ajoute un message que je viens d'envoyer, sauf s'il est déjà affiché :
// l'événement temps réel de ma propre insertion peut arriver AVANT la
// réponse de l'insert, et le message apparaissait alors deux fois.
function appendUnique(prev: Message[], msg: Message): Message[] {
  return prev.some((m) => m.id === msg.id) ? prev : [...prev, msg];
}

interface Props {
  /** The current logged-in user's ID */
  userId: string;
  /** The other participant's ID */
  peerId: string;
  /** The other participant's display name */
  peerName: string;
  /** The CURRENT user's own display name — used in push notification text sent
   * to the peer ("X t'a envoyé un message"), never the peer's own name. */
  selfName?: string;
  /** conversation_id = clientId always */
  conversationId: string;
  /** Whether the current user is the coach */
  isCoach: boolean;
  /** Push URL for push notification (e.g. /dashboard/coach/messages) */
  pushUrl: string;
  /** false = this user can't send yet (free member waiting on the coach to open the conversation) */
  canSend?: boolean;
  /** true = peerId est un coach IA (lib/ai-coaches.ts) : après un envoi texte, déclenche sa réponse automatique. */
  isPeerAICoach?: boolean;
}

// ── Voice message player ──────────────────────────────────────────────────────

function VoicePlayer({
  url,
  durationSeconds,
  expiresAt,
}: {
  url: string;
  durationSeconds: number | null;
  expiresAt: string | null;
}) {
  const tr = useT();
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Calculé une seule fois au montage (initialiseur de useState) : appeler
  // Date.now() à chaque rendu rendait la bulle impure, et quelques minutes
  // d'écart sur un compte à rebours en heures ne changent rien à l'affichage.
  const [hoursLeft] = useState<number | null>(() =>
    expiresAt
      ? Math.max(
          0,
          Math.floor(
            (new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60)
          )
        )
      : null
  );

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  function handleToggle() {
    if (!audioRef.current) {
      audioRef.current = new Audio(url);
      audioRef.current.onended = () => {
        setPlaying(false);
        setElapsed(0);
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }
    if (playing) {
      audioRef.current.pause();
      if (intervalRef.current) clearInterval(intervalRef.current);
      setPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setPlaying(true);
      intervalRef.current = setInterval(() => {
        setElapsed(Math.floor(audioRef.current?.currentTime ?? 0));
      }, 500);
    }
  }

  const duration = durationSeconds ?? 0;
  const pct = duration > 0 ? Math.min((elapsed / duration) * 100, 100) : 0;

  return (
    <div className="flex items-center gap-2.5 min-w-[160px]">
      <button
        onClick={handleToggle}
        aria-label={playing ? tr("Mettre en pause") : tr("Lire")}
        className="w-8 h-8 rounded-full bg-(--ep-hi)/10 hover:bg-(--ep-hi)/20 flex items-center justify-center flex-shrink-0 transition-colors"
      >
        {playing ? (
          <Pause size={13} className="text-(--ep-strong)" />
        ) : (
          <Play size={13} className="text-(--ep-strong) ml-0.5" />
        )}
      </button>
      <div className="flex-1 space-y-1">
        <div className="h-1 bg-(--ep-hi)/20 rounded-full overflow-hidden">
          <div
            className="h-full bg-(--ep-hi)/70 rounded-full transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-(--ep-strong)/60">
            {playing ? `${elapsed}s` : duration > 0 ? `${duration}s` : tr("vocal")}
          </span>
          {hoursLeft !== null && hoursLeft < 24 && (
            <span className="text-[11px] font-semibold text-amber-400 flex items-center gap-0.5">
              <Clock size={8} />
              {hoursLeft}h
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Voice Recorder ────────────────────────────────────────────────────────────

function VoiceRecorderButton({
  onSend,
}: {
  onSend: (blob: Blob, duration: number) => void;
}) {
  const tr = useT();
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : "audio/ogg";

      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;
      chunksRef.current = [];
      startTimeRef.current = Date.now();

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const duration = Math.floor((Date.now() - startTimeRef.current) / 1000);
        stream.getTracks().forEach((t) => t.stop());
        onSend(blob, duration);
      };

      recorder.start(250);
      setRecording(true);
      setElapsed(0);
      intervalRef.current = setInterval(
        () => setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000)),
        500
      );
    } catch {
      // Mic not available
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    if (intervalRef.current) clearInterval(intervalRef.current);
    setRecording(false);
  }

  return (
    <button
      data-no-swipe
      onMouseDown={startRecording}
      onMouseUp={stopRecording}
      onTouchStart={(e) => {
        e.preventDefault();
        startRecording();
      }}
      onTouchEnd={(e) => {
        e.preventDefault();
        stopRecording();
      }}
      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-all select-none ${
        recording
          ? "bg-red-500 scale-110 shadow-lg shadow-red-500/30"
          : "bg-(--ep-line)/30 hover:bg-(--ep-line)/50 text-(--ep-ink)/60"
      }`}
      title={recording ? tr("Relâcher pour envoyer") : tr("Maintenir pour enregistrer")} aria-label={recording ? tr("Relâcher pour envoyer") : tr("Maintenir pour enregistrer")}
    >
      {recording ? (
        <div className="flex items-center gap-1">
          <MicOff size={14} className="text-(--ep-strong)" />
          <span className="text-[11px] font-semibold text-(--ep-strong)">{elapsed}s</span>
        </div>
      ) : (
        <Mic size={16} />
      )}
    </button>
  );
}

// ── Message bubble ────────────────────────────────────────────────────────────

function MessageBubble({
  msg,
  isOwn,
  fromFounder,
  hold,
}: {
  hold?: object;
  msg: Message;
  isOwn: boolean;
  /** true si ce message vient du fondateur alors que l'interlocuteur affiché
   * en tête de conversation est quelqu'un d'autre (le fondateur peut écrire
   * dans n'importe quelle conversation pour le support/la modération) —
   * sans ça le message apparaîtrait à tort comme venant du pair habituel. */
  fromFounder?: boolean;
}) {
  const tr = useT();
  // Heure de Paris explicite : même référence que la liste des conversations
  // (formatée côté serveur), quel que soit le fuseau de l'appareil.
  const time = formatClock(msg.created_at);

  const isExpired = msg.content === "[Vocal expiré]";

  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"} mb-2`}>
      <div className={`max-w-[75%] ${isOwn ? "" : "flex flex-col items-start"}`}>
        {fromFounder && (
          <span
            className="inline-flex items-center rounded-full font-semibold uppercase tracking-wide mb-1 text-[11px] px-1.5 py-0.5"
            style={{ background: "rgba(var(--ep-accent-rgb),0.12)", border: "1px solid rgba(var(--ep-accent-rgb),0.35)", color: "var(--ep-accent)" }}
          >
            {tr("Santamaria · Fondateur")}
          </span>
        )}
      <div
        {...hold}
        className={`rounded-2xl px-3.5 py-2.5 ${
          isOwn
            ? "bg-(--ep-accent) rounded-br-sm [--ep-strong:var(--ep-on-accent)]"
            : "bg-(--ep-s4) border border-(--ep-line)/30 rounded-bl-sm"
        }`}
      >
        {msg.type === "voice" && msg.voice_url && !isExpired ? (
          <VoicePlayer
            url={msg.voice_url}
            durationSeconds={msg.voice_duration_seconds}
            expiresAt={msg.expires_at}
          />
        ) : msg.type === "image" && msg.image_url ? (
          <a href={safeExternalUrl(msg.image_url) ?? "#"} target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={msg.image_url}
              alt={isOwn ? tr("Photo envoyée") : tr("Photo reçue")}
              className="rounded-lg max-w-[220px] max-h-[280px] object-cover"
            />
          </a>
        ) : msg.type === "video" && msg.video_url ? (
          <>
            <video src={msg.video_url} controls playsInline preload="metadata" className="rounded-lg max-w-[240px] max-h-[300px]" />
            {/* Légende d'une vidéo de série envoyée depuis le logbook
                (exercice, série, charge) : sans elle, le coach recevait une
                vidéo sans savoir de quelle série il s'agissait. */}
            {msg.content && (
              <p className="text-xs leading-snug mt-1.5 break-words text-(--ep-strong)" style={{ overflowWrap: "anywhere" }}>
                {msg.content}
              </p>
            )}
          </>
        ) : (
          <p
            className={`text-sm leading-relaxed break-words whitespace-pre-wrap ${
              isExpired ? "text-(--ep-strong)/30 italic" : "text-(--ep-strong)"
            }`}
            style={{ overflowWrap: "anywhere" }}
          >
            {msg.content ?? ""}
          </p>
        )}
        <p className="text-[11px] mt-1 text-(--ep-strong)/40 text-right">{time}</p>
      </div>
      </div>
    </div>
  );
}

// ── Main ConversationView ─────────────────────────────────────────────────────

export default function ConversationView({
  userId,
  peerId,
  peerName,
  selfName,
  conversationId,
  isCoach,
  pushUrl,
  canSend = true,
  isPeerAICoach = false,
}: Props) {
  const tr = useT();
  const lang = intlLocale(useLocale());
  // Nom à afficher dans les notifications push envoyées au pair — c'est
  // TOUJOURS mon propre nom (l'expéditeur), jamais celui du destinataire.
  const senderFirstName =
    selfName?.split(" ")[0] || (isCoach ? "Ton coach" : "Un membre");
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  // Chargement initial : tant qu'il n'est pas terminé, on n'affiche pas
  // "Aucun message" (faux vide), et un échec de lecture est dit clairement
  // au lieu de ressembler à une conversation vide.
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Renseigné juste avant d'ajouter des messages plus anciens EN HAUT de la
  // liste : l'effet de défilement restaure alors la position de lecture au
  // lieu de sauter tout en bas.
  const prependAnchorRef = useRef<{ height: number; top: number } | null>(null);
  const hasScrolledOnceRef = useRef(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const supabase = createClientSupabase();

  // Item 28 : historique facile à retrouver — filtre côté client sur les
  // messages déjà chargés (pas de nouvelle requête réseau à chaque frappe).
  // Ne s'applique qu'aux messages texte : chercher un mot dans une note
  // vocale ou une image n'aurait pas de sens.
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchTerm = searchQuery.trim().toLowerCase();
  const [hold, holdMenu] = useHoldMenu<Message>((m) => ({
    title: m.content ?? "",
    actions: [{ label: tr("Copier"), icon: Copy, run: () => void navigator.clipboard.writeText(m.content ?? "").catch(() => {}) }],
  }));
  const visibleMessages = searchTerm
    ? messages.filter((m) => fuzzyMatchAny([m.content], searchTerm))
    : messages;

  // Load messages and mark as read
  useEffect(() => {
    let cancelled = false;

    async function load() {
      // Audit egress 2026-09-16 : select("*") ramenait des colonnes jamais
      // lues ici (sender_id/receiver_id mis à part, tout le reste sert déjà
      // à l'affichage, voir l'interface Message ci-dessus) — liste explicite
      // pour ne plus dépendre d'un futur ALTER TABLE messages qui ajouterait
      // une colonne lourde et la ferait remonter ici sans raison.
      // Les PAGE_SIZE plus récents (tri décroissant), remis ensuite dans
      // l'ordre chronologique pour l'affichage.
      const { data, error } = await supabase
        .from("messages")
        .select(MESSAGE_COLUMNS)
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE);

      if (cancelled) return;
      if (error) {
        setLoadError(true);
        setLoaded(true);
        return;
      }

      const latest = ((data as Message[]) ?? []).slice().reverse();
      // Fusion plutôt que remplacement : un message arrivé en temps réel
      // pendant la requête ne doit pas disparaître.
      setMessages((prev) => {
        const ids = new Set(latest.map((m) => m.id));
        // Filtre sur la conversation : la fusion ne doit jamais faire
        // remonter un message d'une autre conversation encore en mémoire.
        const extra = prev.filter((m) => !ids.has(m.id) && m.conversation_id === conversationId);
        // Tri sur la date parsée, pas sur la chaîne : le temps réel ne
        // renvoie pas forcément created_at au même format que PostgREST.
        return [...latest, ...extra].sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
      });
      setHasOlder(latest.length === PAGE_SIZE);
      setLoadError(false);
      setLoaded(true);

      // Mark unread messages as read
      await supabase
        .from("messages")
        .update({ is_read: true })
        .eq("conversation_id", conversationId)
        .eq("receiver_id", userId)
        .eq("is_read", false);
    }

    load();

    // Realtime subscription. Le nom inclut reloadKey : supabase.channel()
    // renvoie le canal existant s'il porte le même nom, et l'ancien est
    // encore en cours de fermeture quand "Réessayer" relance cet effet. Sans
    // nom distinct, la conversation rechargée restait sans temps réel.
    const channel = supabase
      .channel(`conv-${conversationId}-${reloadKey}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) => {
            if (prev.find((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
          // Mark as read if we're the receiver
          if (newMsg.receiver_id === userId) {
            supabase
              .from("messages")
              .update({ is_read: true })
              .eq("id", newMsg.id)
              .then(() => {});
          }
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, userId, reloadKey]);

  // Défilement : en bas à chaque nouveau message (instantané la première
  // fois, fluide ensuite), sauf quand on vient d'ajouter l'historique plus
  // ancien en haut, où l'on garde le même message sous les yeux.
  useLayoutEffect(() => {
    const anchor = prependAnchorRef.current;
    const container = scrollRef.current;
    if (anchor && container) {
      prependAnchorRef.current = null;
      container.scrollTop = container.scrollHeight - anchor.height + anchor.top;
      return;
    }
    if (messages.length === 0) return;
    bottomRef.current?.scrollIntoView({ behavior: hasScrolledOnceRef.current ? "smooth" : "auto" });
    hasScrolledOnceRef.current = true;
  }, [messages]);

  async function loadOlder() {
    const oldest = messages[0];
    if (!oldest || loadingOlder) return;
    setLoadingOlder(true);
    setOlderError(false);
    const { data, error } = await supabase
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("conversation_id", conversationId)
      .lt("created_at", oldest.created_at)
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE);
    setLoadingOlder(false);
    if (error) {
      setOlderError(true);
      return;
    }
    const older = ((data as Message[]) ?? []).slice().reverse();
    setHasOlder(older.length === PAGE_SIZE);
    if (older.length === 0) return;
    const container = scrollRef.current;
    if (container) {
      prependAnchorRef.current = { height: container.scrollHeight, top: container.scrollTop };
    }
    // Dédoublonnage par id : un message déjà présent (arrivé en temps réel
    // ou chargé avant) n'est jamais affiché deux fois.
    setMessages((prev) => {
      const ids = new Set(prev.map((m) => m.id));
      return [...older.filter((m) => !ids.has(m.id)), ...prev];
    });
  }

  async function sendPushNotification(body: string) {
    try {
      const senderName = senderFirstName;
      await fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: peerId,
          title: tr("EP Coaching : Nouveau message"),
          body: `${senderName} : ${body.slice(0, 60)}`,
          url: pushUrl,
        }),
      });
    } catch {
      // non-blocking
    }
  }

  const sendText = useCallback(async () => {
    const content = text.trim();
    if (!content || sending || !canSend) return;
    setSending(true);
    setSendError(null);

    const { data, error } = await supabase
      .from("messages")
      .insert({
        conversation_id: conversationId,
        sender_id: userId,
        receiver_id: peerId,
        type: "text",
        content,
        is_read: false,
      })
      .select()
      .single();

    if (!error && data) {
      setMessages((prev) => appendUnique(prev, data as Message));
      setText("");
      await sendPushNotification(content);
      // Coach IA : déclenche sa réponse automatique après coup, jamais dans
      // le chemin qui détermine si LE message du client a réussi ci-dessus.
      if (isPeerAICoach) {
        triggerAICoachReply(peerId).catch(() => {});
      }
    } else {
      setSendError("Message non envoyé, réessaie.");
    }
    setSending(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, sending, canSend, conversationId, userId, peerId, isPeerAICoach]);

  const sendVoice = useCallback(
    async (blob: Blob, duration: number) => {
      if (!canSend) return;
      setSending(true);
      setSendError(null);
      try {
        // Upload to Supabase Storage
        const fileName = `${conversationId}/${userId}-${Date.now()}.webm`;
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("voice-messages")
          .upload(fileName, blob, {
            contentType: blob.type || "audio/webm",
            upsert: false,
          });

        if (uploadError) throw uploadError;

        // Get signed URL (24h expiry)
        const { data: signedData, error: signError } = await supabase.storage
          .from("voice-messages")
          .createSignedUrl(uploadData.path, 24 * 60 * 60);

        if (signError || !signedData) throw signError ?? new Error("Signed URL failed");

        const voiceUrl = signedData.signedUrl;
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

        const { data: msgData, error: insertError } = await supabase
          .from("messages")
          .insert({
            conversation_id: conversationId,
            sender_id: userId,
            receiver_id: peerId,
            type: "voice",
            content: null,
            voice_url: voiceUrl,
            voice_duration_seconds: duration,
            is_read: false,
            expires_at: expiresAt,
          })
          .select()
          .single();

        if (insertError) throw insertError;

        if (msgData) {
          setMessages((prev) => appendUnique(prev, msgData as Message));
          await sendPushNotification(`${senderFirstName} t'a envoyé un vocal`);
        }
      } catch {
        setSendError("Échec de l'envoi du vocal, réessaie.");
      }
      setSending(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conversationId, userId, peerId, isCoach, peerName, canSend]
  );

  const sendImage = useCallback(
    async (file: File) => {
      if (!canSend) return;
      // MASTERCLASS.md Axe O : le bucket message-images rejette déjà les
      // fichiers trop lourds ou au mauvais type côté serveur, mais sans ce
      // contrôle l'utilisateur attend l'échec de l'upload réseau d'une image
      // de plusieurs dizaines de Mo avant de voir l'erreur.
      if (file.size > 8 * 1024 * 1024) {
        setSendError("Image trop lourde (8 Mo maximum).");
        return;
      }
      setSending(true);
      setSendError(null);
      try {
        const ext = file.name.split(".").pop() || "jpg";
        const fileName = `${conversationId}/${userId}-${Date.now()}.${ext}`;
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("message-images")
          .upload(fileName, file, {
            contentType: file.type || "image/jpeg",
            upsert: false,
          });

        if (uploadError) throw uploadError;

        // message-images est un bucket prive (photos privees entre un client et
        // son coach) : getPublicUrl servait un lien permanent et non authentifie,
        // exactement l'inverse de ce qu'il fallait. createSignedUrl respecte la
        // RLS du bucket (proprietaire ou son coach uniquement), meme pattern que
        // voice_url/video_url plus haut dans ce fichier.
        const { data: signed, error: signError } = await supabase.storage
          .from("message-images")
          .createSignedUrl(uploadData.path, 365 * 24 * 60 * 60);
        if (signError || !signed) throw signError ?? new Error("signed url failed");

        const { data: msgData, error: insertError } = await supabase
          .from("messages")
          .insert({
            conversation_id: conversationId,
            sender_id: userId,
            receiver_id: peerId,
            type: "image",
            content: null,
            image_url: signed.signedUrl,
            is_read: false,
          })
          .select()
          .single();

        if (insertError) throw insertError;

        if (msgData) {
          setMessages((prev) => appendUnique(prev, msgData as Message));
          await sendPushNotification(`${senderFirstName} t'a envoyé une photo`);
        }
      } catch {
        setSendError("Échec de l'envoi de la photo, réessaie.");
      }
      setSending(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conversationId, userId, peerId, isCoach, peerName, canSend]
  );

  // Retour vidéo type Loom (coach uniquement) — voir components/coach/CoachVideoRecorder.tsx.
  const sendVideoMessage = useCallback(
    async (blob: Blob) => {
      setSendError(null);
      const fileName = `${conversationId}/${userId}-${Date.now()}.webm`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("coach-videos")
        .upload(fileName, blob, { contentType: blob.type || "video/webm", upsert: false });
      if (uploadError) throw uploadError;

      const { data: signedData, error: signError } = await supabase.storage
        .from("coach-videos")
        .createSignedUrl(uploadData.path, 30 * 24 * 60 * 60);
      if (signError || !signedData) throw signError ?? new Error("Signed URL failed");

      const { data: msgData, error: insertError } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversationId,
          sender_id: userId,
          receiver_id: peerId,
          type: "video",
          content: null,
          video_url: signedData.signedUrl,
          is_read: false,
        })
        .select()
        .single();
      if (insertError) throw insertError;

      if (msgData) {
        setMessages((prev) => appendUnique(prev, msgData as Message));
        await sendPushNotification(`${senderFirstName} t'a envoyé une vidéo`);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conversationId, userId, peerId]
  );

  // La conversation occupe exactement l'espace entre son haut et la barre
  // du bas (téléphone) : la zone d'écriture reste toujours visible, sans
  // défiler (bug vu sur iPhone : elle passait sous la barre d'onglets).
  const rootRef = useRef<HTMLDivElement>(null);
  const [fitHeight, setFitHeight] = useState<number | null>(null);
  useEffect(() => {
    const fit = () => {
      const el = rootRef.current;
      if (!el) return;
      const nav = document.querySelector(".ep-bottom-nav") as HTMLElement | null;
      const navH = nav && getComputedStyle(nav).display !== "none" ? nav.offsetHeight : 0;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setFitHeight(Math.max(320, window.innerHeight - top - navH));
    };
    fit();
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      window.visualViewport?.removeEventListener("resize", fit);
    };
  }, []);

  return (
    <div ref={rootRef} className="flex flex-col" style={{ height: fitHeight ?? "calc(100dvh - 56px)", maxHeight: 800 }}>
      {/* Barre de recherche — repliée par défaut pour ne rien changer à
          l'usage courant, juste un bouton discret pour l'ouvrir. */}
      {messages.length > 0 && (
        <div className="flex-shrink-0 border-b border-(--ep-line)/15">
          {searchOpen ? (
            <div className="flex items-center gap-2 px-3 py-2">
              <Search size={14} className="text-(--ep-muted) flex-shrink-0" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr("Chercher dans la conversation…")} aria-label={tr("Chercher dans la conversation…")}
                className="flex-1 bg-transparent text-sm text-(--ep-strong) placeholder:text-(--ep-muted) outline-none"
              />
              {searchTerm && (
                <span className="text-[11px] text-(--ep-muted) flex-shrink-0">
                  {visibleMessages.length}{" "}{tr("résultat")}{visibleMessages.length !== 1 ? "s" : ""}
                </span>
              )}
              <button
                onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                aria-label={tr("Fermer la recherche")}
                className="text-(--ep-muted) hover:text-(--ep-strong) flex-shrink-0"
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-(--ep-muted) hover:text-(--ep-ink)/55 transition-colors"
            >
              <Search size={11} />{" "}{tr("Chercher dans la conversation")}
            </button>
          )}
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
        {!loaded && (
          <div className="flex items-center justify-center h-full">
            <div
              role="status"
              aria-label={tr("Chargement des messages")}
              className="w-5 h-5 border-2 border-(--ep-line)/40 border-t-(--ep-accent) rounded-full animate-spin"
            />
          </div>
        )}
        {loaded && loadError && messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center" role="alert">
            <p className="text-sm text-(--ep-ink)/60">
              {tr("Impossible de charger la conversation.")}
            </p>
            <button
              onClick={() => { setLoaded(false); setLoadError(false); setReloadKey((k) => k + 1); }}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-3 py-1.5 rounded-lg border border-(--ep-line)/40 text-(--ep-ink)/70 hover:text-(--ep-strong) hover:border-(--ep-accent)/60 transition-colors"
            >
              <RotateCw size={12} />{" "}{tr("Réessayer")}
            </button>
          </div>
        )}
        {/* Échec du chargement alors que des messages sont affichés (reçus en
            temps réel ou envoyés depuis) : sans ce bandeau, l'erreur
            disparaissait dès le premier message et la conversation semblait
            n'avoir aucun historique. */}
        {loaded && loadError && messages.length > 0 && (
          <div className="flex items-center justify-center gap-2 pb-2" role="alert">
            <p className="text-[11px] text-(--ep-muted)">
              {tr("L'historique n'a pas pu être chargé.")}
            </p>
            <button
              onClick={() => { setLoadError(false); setReloadKey((k) => k + 1); }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-(--ep-ink)/60 hover:text-(--ep-strong) transition-colors"
            >
              <RotateCw size={10} />{" "}{tr("Réessayer")}
            </button>
          </div>
        )}
        {loaded && !loadError && messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <p className="text-sm text-(--ep-muted) text-center">
              {tr("Aucun message pour l'instant.")}
              <br />
              {tr("Démarre la conversation")}
            </p>
          </div>
        )}
        {/* Historique plus ancien : chargé à la demande, par pages, pour
            garder l'ouverture d'une conversation rapide. Masqué pendant une
            recherche, qui ne porte que sur les messages déjà affichés. */}
        {loaded && hasOlder && !searchTerm && (
          <div className="flex flex-col items-center gap-1 pb-2">
            <button
              onClick={loadOlder}
              disabled={loadingOlder}
              className="text-[11px] font-semibold uppercase tracking-wider px-3 py-1.5 rounded-full border border-(--ep-line)/30 text-(--ep-muted) hover:text-(--ep-ink)/75 hover:border-(--ep-line)/60 disabled:opacity-50 transition-colors"
            >
              {loadingOlder ? tr("Chargement…") : tr("Voir les messages plus anciens")}
            </button>
            {olderError && (
              <p className="text-[11px] text-red-400" role="alert">
                {tr("Chargement impossible, réessaie.")}
              </p>
            )}
          </div>
        )}
        {messages.length > 0 && visibleMessages.length === 0 && (
          <p className="text-xs text-(--ep-muted) text-center py-8">
            {tr("Aucun message ne correspond à ta recherche.")}
          </p>
        )}
        {holdMenu}
        {visibleMessages.map((msg, i) => {
          // Séparateur de jour (heure de Paris) dès que le jour change : sans
          // lui, un message de juin et un de septembre étaient indiscernables,
          // la bulle n'affichant que l'heure.
          const dayKey = parisDayKey(msg.created_at);
          const prev = visibleMessages[i - 1];
          const showDay = !prev || parisDayKey(prev.created_at) !== dayKey;
          return (
            <Fragment key={msg.id}>
              {showDay && (
                <div className="flex justify-center py-2">
                  <span className="text-[11px] font-semibold text-(--ep-muted) bg-(--ep-s1) border border-(--ep-line)/25 rounded-full px-2.5 py-0.5">
                    {tr(formatDayLabel(msg.created_at, undefined, lang))}
                  </span>
                </div>
              )}
              <MessageBubble
                msg={msg}
                hold={msg.content && msg.content !== "[Vocal expiré]" ? hold(msg) : undefined}
                isOwn={msg.sender_id === userId}
                fromFounder={msg.sender_id !== userId && msg.sender_id !== peerId}
              />
            </Fragment>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {sendError && (
        <div className="px-3 pb-1 flex items-center justify-between gap-2">
          <p className="text-[11px] text-red-400">{sendError}</p>
          <button onClick={() => setSendError(null)} aria-label={tr("Fermer le message d'erreur")} className="text-red-400 hover:text-red-400">
            <X size={12} />
          </button>
        </div>
      )}

      {/* Input zone */}
      {!canSend ? (
        <div className="border-t border-(--ep-line)/20 bg-(--ep-s2) px-4 py-4 text-center">
          <p className="text-[11px] text-(--ep-muted) leading-relaxed">
            {tr("Ton coach n'a pas encore ouvert cette conversation.")}
            <br />
            {tr("Tu pourras lui répondre dès qu'il t'aura écrit.")}
          </p>
        </div>
      ) : (
      <div className="border-t border-(--ep-line)/20 bg-(--ep-s2) px-3 pt-1.5 pb-3 flex flex-col gap-1">
      <p className="text-[11px] text-(--ep-muted) pl-1">{tr("Maintiens l'icône micro pour enregistrer un message vocal.")}</p>
      <div className="flex items-center gap-2">
        <VoiceRecorderButton onSend={sendVoice} />

        <button
          onClick={() => imageInputRef.current?.click()}
          disabled={sending}
          className="w-10 h-10 rounded-xl bg-(--ep-line)/30 hover:bg-(--ep-line)/50 text-(--ep-ink)/60 flex items-center justify-center flex-shrink-0 transition-[background-color,transform] duration-150 active:scale-90"
          title={tr("Envoyer une photo")} aria-label={tr("Envoyer une photo")}
        >
          <ImageIcon size={16} />
        </button>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          aria-label={tr("Envoyer une photo")}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) sendImage(file);
            e.target.value = "";
          }}
        />

        {isCoach && (
          <CoachVideoRecorder
            onSend={sendVideoMessage}
            triggerLabel=""
            triggerClassName="w-10 h-10 rounded-xl bg-(--ep-line)/30 hover:bg-(--ep-line)/50 text-(--ep-ink)/60 flex items-center justify-center flex-shrink-0 transition-colors"
          />
        )}

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              sendText();
            }
          }}
          placeholder={tr("Message à {name}", { name: peerName.split(" ")[0] })}
          aria-label={tr("Message à {name}", { name: peerName.split(" ")[0] })}
          className="flex-1 min-w-0 bg-(--ep-s1) border border-(--ep-line)/30 rounded-xl px-3.5 py-2.5 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-line)/60"
        />

        <button
          onClick={sendText}
          disabled={!text.trim() || sending}
          aria-label={tr("Envoyer")}
          className="w-10 h-10 rounded-xl bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:bg-(--ep-line)/30 flex items-center justify-center flex-shrink-0 transition-[background-color,transform] duration-150 active:scale-90"
        >
          {sending ? (
            <div className="w-4 h-4 border-2 border-(--ep-hi)/50 border-t-white rounded-full animate-spin" />
          ) : (
            <Send size={15} className="text-(--ep-strong)" />
          )}
        </button>
      </div>
      </div>
      )}
    </div>
  );
}
