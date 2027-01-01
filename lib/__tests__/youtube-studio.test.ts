import test from "node:test";
import assert from "node:assert/strict";
import {
  YT_LINKS, analyzeYoutubeScript, centralPhrase, buildVideoBlueprint, buildYoutubeDescription, checkDescription, cleanVideoPlan, clipHooks,
  deriveClips, generateTitles, lastWords, openingCuts, scoreTitle, thumbnailIdeas, thumbnailTextOptions, titleKeywords, YT_STRUCTURES, CLIP_CTA, PUBLISH_CHECKLIST, PUBLISH_STEPS, withSiteLinks,
} from "../youtube-studio";

const filler = (n: number, seed = "mot") => Array.from({ length: n }, (_, i) => `${seed}${i % 7}`).join(" ");

function script(): string {
  return [
    "Tu fais des abdos tous les soirs et ton ventre ne part pas. Ce n'est pas un problème de volonté.",
    `Je suis Emmanuel Santamaria Sanchéz, coach en bodybuilding natural. Dans cette vidéo, je te montre trois choses. Si tu pèses 60 kilos, regarde. ${filler(40)}`,
    `Premier point : le gras ne part pas là où tu travailles. ${filler(180)} 2 kilos, 500 calories, 3 séances.`,
    `Et si tu manges 1 800 calories sur 7 jours ? ${filler(150)}`,
    `Deuxième point : le déficit décide. ${filler(180)} 10 000 pas.`,
    `Si tu te demandes combien manger, mon appli te le calcule, le lien est en description. ${filler(120)}`,
    `Moi je pense que tu te compliques la vie. ${filler(160)}`,
    `Troisième point, celui que je t'ai annoncé : ton tour de taille. ${filler(180)}`,
    `Ce soir, mesure ton tour de taille et note le chiffre. ${filler(60)}`,
    "Abonne-toi si tu veux la suite.",
  ].join("\n\n");
}

test("titre : un bon titre dépasse un titre technique coupé par deux-points", () => {
  const good = scoreTitle("Tu fais des abdos tous les soirs, pourquoi ton ventre ne part pas ?");
  const bad = scoreTitle("Hypertrophie : périodisation et catabolisme");
  assert.ok(good.score > bad.score);
  assert.equal(scoreTitle("a".repeat(90)).criteria.find((c) => c.id === "length")!.ok, false);
});

test("titre : pas de tiret cadratin ni d'appât", () => {
  assert.equal(scoreTitle("Le secret incroyable pour ton ventre — garanti").criteria.find((c) => c.id === "no_clickbait")!.ok, false);
  assert.equal(scoreTitle("Le secret — ton ventre").criteria.find((c) => c.id === "clean")!.ok, false);
});

test("générateur : un candidat par angle renseigné, classés par note", () => {
  const t = generateTitles({ subject: "ton ventre", pain: "tu fais des abdos tous les soirs", result: "perdre ton ventre", mistake: "faire des abdos pour perdre du ventre", myth: "manger le soir fait grossir", truth: "ton total de la semaine décide", count: 3 });
  const angles = new Set(t.map((x) => x.angle));
  for (const a of ["curiosite", "resultat", "erreur", "contre_pied", "chiffre"]) assert.ok(angles.has(a as never), a);
  for (let i = 1; i < t.length; i++) assert.ok(t[i - 1].score >= t[i].score);
  assert.ok(t.every((x) => !/[—–]/.test(x.text)));
  assert.deepEqual(generateTitles({}), []);
});

test("miniatures : 3 concepts, texte de 4 mots maximum", () => {
  const ideas = thumbnailIdeas({ title: "Ta balance monte depuis que tu fais de la muscu ?" });
  assert.equal(ideas.concepts.length, 3);
  assert.match(ideas.concepts[0].composition, /balance/);
  for (const o of thumbnailTextOptions("5 séances par semaine, pourquoi pas de résultat ?")) assert.ok(o.split(/\s+/).length <= 4);
});

test("plan : la chronologie couvre toute la vidéo avec des relances espacées", () => {
  const bp = buildVideoBlueprint({ durationMin: 12, parts: 4 });
  assert.equal(bp.segments[0].startSec, 0);
  assert.equal(bp.segments.at(-1)!.endSec, 720);
  const relances = bp.beats.filter((b) => b.kind === "relance");
  for (let i = 1; i < relances.length; i++) assert.ok(relances[i].atSec - relances[i - 1].atSec <= 180);
  assert.equal((bp as unknown as Record<string, unknown>).chapters, undefined);
});

test("aucun chapitre ni timecode dans le module (décision d'Emmanuel)", async () => {
  const mod = (await import("../youtube-studio")) as Record<string, unknown>;
  assert.equal(mod.extractChapters, undefined);
  assert.equal(mod.formatChapters, undefined);
  assert.ok(!YT_STRUCTURES.some((s) => ["Y17", "Y18", "Y19"].includes(s.id)));
  assert.equal(YT_STRUCTURES.length, 16);
});

test("analyse : script conforme sans alerte de rétention", () => {
  const a = analyzeYoutubeScript({ content: script(), durationSec: 720 });
  for (const id of ["hook_open", "promise", "intro_direct", "time_to_value", "resource", "formules", "recap", "end_asks"]) assert.equal(a.checks.find((c) => c.id === id)!.ok, true, id);
  assert.ok(a.passed >= a.total - 3);
});

test("intro : une annonce qui fait attendre est signalée, un plan récité n'est plus demandé", () => {
  const lent = analyzeYoutubeScript({ content: script().replace("Si tu pèses 60 kilos, regarde.", "Reste jusqu'au bout, la sixième va te surprendre."), durationSec: 720 });
  assert.equal(lent.checks.find((c) => c.id === "intro_direct")!.ok, false);
  for (const id of ["plan", "loop_open"]) assert.equal(lent.checks.find((c) => c.id === id), undefined, id);
});

test("analyse : repère ouverture générique, vouvoiement, tiret et chapitre écrit", () => {
  const bad = `Salut, aujourd'hui on va parler de ton ventre — vous allez voir. ${filler(500)}\n\n00:00 Chapitre\n\n${filler(300)}`;
  const a = analyzeYoutubeScript({ content: bad, durationSec: 720 });
  assert.equal(a.checks.find((c) => c.id === "hook_open")!.ok, false);
  const brand = a.checks.find((c) => c.id === "brand")!;
  assert.equal(brand.ok, false);
  assert.match(brand.detail, /Chapitre ou timecode/);
  assert.equal(a.checks.find((c) => c.id === "relances")!.ok, false);
});

test("description : modèle par défaut, conforme au contrôle", () => {
  const d = buildYoutubeDescription({
    falseProblem: "tu as perdu ta motivation", trueProblem: "le problème est en amont : tu n'as aucun repère.",
    promise: "le check-in d'une minute par semaine.", rule: "La motivation, c'est ce qui te lance. C'est pas ce qui te fait progresser.",
    question: "Depuis combien de semaines tu t'entraînes sans te peser ? Écris-moi le chiffre en commentaire !", themes: "la motivation et la progression", hashtags: ["motivation", "#musculation", "bodybuilding"],
  });
  assert.ok(checkDescription(d).every((c) => c.ok), JSON.stringify(checkDescription(d).filter((c) => !c.ok)));
  assert.match(d.split("\n").slice(0, 2).join("\n"), /https:\/\/coachingep\.com/);
  assert.equal(checkDescription(`${d}\nhttps://ep-coaching.vercel.app/ressources/x`).find((c) => c.id === "no_guide")!.ok, false);
  assert.equal(d.match(/https:/g)!.length, 2);
  for (const u of ["https://www.tiktok.com/@x", "https://ep-coaching.vercel.app/s/youtube/audit", "https://coachingep.com.evil.fr"]) assert.equal(checkDescription(`${d}\n${u}`).find((c) => c.id === "only_links")!.ok, false, u);
  assert.ok(!/00:00/.test(d));
  assert.equal(checkDescription(d + "\n\n00:00 Intro\n01:10 Partie 1").find((c) => c.id === "forbidden")!.ok, false);
});

test("description : un autre coach garde ses liens et sa présentation, le contrôle reste vert", () => {
  const d = buildYoutubeDescription({
    falseProblem: "tu as perdu ta motivation", trueProblem: "le problème est en amont : tu n'as aucun repère.",
    promise: "le check-in d'une minute par semaine.", rule: "La motivation, c'est ce qui te lance.",
    question: "Depuis combien de semaines tu t'entraînes sans te peser ? Écris-moi le chiffre en commentaire !", themes: "la motivation", hashtags: ["motivation"],
  }, { who: "Je suis Léa, coach à Lyon.", links: { instagram: "https://www.instagram.com/lea_coach/", site: "  " } });
  assert.ok(d.includes("Je suis Léa, coach à Lyon."));
  assert.ok(!d.includes("Emmanuel"));
  assert.ok(d.includes("https://www.instagram.com/lea_coach/"));
  assert.ok(d.includes(YT_LINKS.site), "un lien vide garde la valeur par défaut");
  assert.ok(checkDescription(d).find((c) => c.id === "who")!.ok);
});

test("clips : passages de 1 à 2 minutes, 4 titres hook, une seule demande", () => {
  const clips = deriveClips(script(), 720);
  assert.ok(clips.length >= 1);
  for (const c of clips) {
    assert.ok(c.seconds >= 60, `${c.seconds} s`);
    assert.ok(c.description.startsWith(CLIP_CTA));
    assert.equal(c.description.match(/commente/gi)!.length, 1);
    for (const h of c.hooks) assert.ok(h.split(/\s+/).length <= 7 && !/[.,:;!?]/.test(h));
  }
  assert.deepEqual(clipHooks("Ton corps ne compte pas en jours. Ce n'est pas la volonté, mais le total de la semaine.").length > 0, true);
});

test("clips : le premier est le début de la vidéo, sans le reste", () => {
  const content = script();
  const [first, ...others] = deriveClips(content, 720);
  assert.equal(first.intro, true);
  assert.equal(first.atSec, 0);
  assert.ok(content.startsWith(first.text.split("\n\n")[0]));
  assert.ok(first.words < content.split(/\s+/).length / 2, "la réponse reste dans la vidéo");
  for (const c of others) {
    assert.equal(c.intro, undefined);
    assert.ok(!first.text.includes(c.text.split("\n\n")[0]), "aucun passage donné 2 fois");
  }
});

test("clips : l'endroit où couper se lit dans les derniers mots", () => {
  assert.equal(lastWords("Je cherche. Et si après ça ton physique bouge toujours pas, je te dirai où chercher."), "pas, je te dirai où chercher");
  assert.equal(lastWords("Ils appellent ça « la théorie de la pilule magique »."), "la théorie de la pilule magique");
});

test("plan enregistré : valeurs inconnues écartées", () => {
  const p = cleanVideoPlan({ structure: "Y03", hookType: "ZZ", hookId: "H12", titles: ["a", 3], checklist: { titre_choisi: true, inconnu: true } });
  assert.deepEqual(p, { structure: "Y03", hookId: "H12", titles: ["a"], checklist: { titre_choisi: true } });
  assert.equal(YT_STRUCTURES.length, 16);
});

test("titre : les titres de référence d'Emmanuel tiennent le moule", () => {
  for (const t of [
    "Tu tiens toute la journée mais tu craques le soir ? Tout part de là…",
    "Tu es en déficit mais ton poids ne bouge plus ? Voici ce qui te bloque",
    "Tu fais tous les exercices fessiers mais rien ne bouge ? Voici ce qui te manque",
  ]) {
    const s = scoreTitle(t);
    assert.ok(s.criteria.find((c) => c.id === "mould")!.ok, t);
    assert.ok(s.criteria.find((c) => c.id === "length")!.ok, t);
  }
  assert.ok(scoreTitle("Tu as peur de perdre tes muscles en sèche ? Voici ce qui les protège VRAIMENT").criteria.find((c) => c.id === "clean")!.ok);
  assert.equal(scoreTitle("Tu VEUX perdre du gras VRAIMENT ?").criteria.find((c) => c.id === "clean")!.ok, false);
  const gen = generateTitles({ pain: "tu es en déficit", mistake: "la surcharge progressive" });
  assert.ok(gen.some((x) => /^Tu es en déficit mais ton physique ne change pas \?$/.test(x.text)));
  assert.ok(gen.every((x) => !/\b(lien en bio|bio|profil|balance|carnet|plateau)\b/i.test(x.text)));
});

test("analyse : l'ouverture doit confirmer le sujet du titre", () => {
  const ok = analyzeYoutubeScript({ content: script(), durationSec: 720, title: "Tes abdos tous les soirs ne font pas partir ton ventre" });
  assert.equal(ok.checks.find((c) => c.id === "title_opening")!.ok, true);
  const ko = analyzeYoutubeScript({ content: script(), durationSec: 720, title: "Le sommeil et ta récupération musculaire" });
  const c = ko.checks.find((x) => x.id === "title_opening")!;
  assert.equal(c.ok, false);
  assert.match(c.detail, /sommeil|recuperation/);
  assert.equal(analyzeYoutubeScript({ content: script(), durationSec: 720 }).checks.some((x) => x.id === "title_opening"), false);
});

test("analyse : valeur rapide et exemples dans chaque tiers", () => {
  const a = analyzeYoutubeScript({ content: script(), durationSec: 720 });
  assert.equal(a.checks.find((c) => c.id === "time_to_value")!.ok, true);
  const words = (n: number) => Array.from({ length: n }, () => "blabla").join(" ");
  const flat = `Tu te poses une question. ${words(400)}\n\n${words(400)}\n\n${words(400)}`;
  const b = analyzeYoutubeScript({ content: flat, durationSec: 720 });
  assert.equal(b.checks.find((c) => c.id === "time_to_value")!.ok, false);
  assert.equal(b.checks.find((c) => c.id === "examples")!.ok, false);
});

test("titleKeywords : garde les mots porteurs sans accents", () => {
  assert.deepEqual(titleKeywords("Pourquoi ta récupération bloque tes progrès"), ["recuperation", "bloque", "progres"]);
});

test("du neuf toutes les 90 secondes : une question ou un chiffre compte, une formule non", () => {
  const block = (n: number) => Array.from({ length: n }, () => "blabla").join(" ");
  const check = (lead: string, id: string) => analyzeYoutubeScript({ content: Array.from({ length: 6 }, () => `${lead} ${block(250)}`).join("\n\n") }).checks.find((c) => c.id === id)!;
  assert.equal(check("Et toi, tu fais quoi le samedi ?", "relances").ok, true);
  assert.equal(check("Retiens bien ça.", "relances").ok, false);
  assert.equal(check("Retiens bien ça.", "formules").ok, false);
});

test("titres et analyse : rien de ce qu'Emmanuel a refusé le 24/12/2026", () => {
  const list = generateTitles({ subject: "la salle", pain: "tu vas à la salle", result: "prendre du muscle", mistake: "changer de programme", myth: "il faut souffrir", truth: "il faut durer", count: 3, audience: "tu débutes", mechanism: "le repos" });
  assert.ok(list.length >= 6);
  for (const t of list) assert.doesNotMatch(t.text, /voici|voilà|vraiment|secret|méthode/i, t.text);
  // Les titres gardés passent le moule.
  for (const t of ["Si tu débutes la muscu, oublie le no pain no gain", "Les questions que t'oses pas poser quand tu débutes à la salle", "Prendre du muscle à la maison quand tu débutes, c'est possible", "Tu vas à la salle mais ton physique ne change pas ?"]) {
    assert.ok(scoreTitle(t).criteria.find((c) => c.id === "mould")!.ok, t);
  }
  const recap = analyzeYoutubeScript({ content: `${script()}\n\nDonc si je devais récapituler, trois choses.` });
  assert.equal(recap.checks.find((c) => c.id === "recap")!.ok, false);
});

test("miniatures : image en plein geste, idée éliminée si pas emballable, brief avant tournage (Paddy Galloway)", async () => {
  // PUBLISH_CHECKLIST importé en tête de fichier
  const ideas = thumbnailIdeas({ title: "Ton ventre ne part pas malgré tes abdos ?" });
  const all = JSON.stringify(ideas);
  assert.match(all, /pas une pose/);
  assert.match(all, /change d'idée avant de tourner/);
  assert.match(all, /attends la vidéo par rapport à tes 10 dernières/);
  assert.ok(PUBLISH_CHECKLIST.some((c) => c.id === "brief_miniature"));
});

test("titres : mécanisme peu connu (Jake Trinder)", () => {
  const list = generateTitles({ result: "faire pousser tes fessiers", mechanism: "la surcharge progressive", subject: "la perte de gras" });
  const texts = list.map((t) => t.text);
  assert.ok(texts.some((t) => t === "Si tu comprends pas la surcharge progressive, tu comprends pas faire pousser tes fessiers" || /^Si tu comprends pas la surcharge progressive/.test(t)));
});

test("la vidéo tient seule et le sujet passe le filtre de l'offre", () => {
  const base = "Tu fais des abdos tous les soirs mais ton ventre ne bouge pas ? Dans cette vidéo je vais te montrer trois erreurs.";
  const seule = analyzeYoutubeScript({ content: `${base}\n\nPremier point, imagine que tu manges 2000 calories.` });
  assert.ok(seule.checks.find((c) => c.id === "standalone")?.ok);
  const dependante = analyzeYoutubeScript({ content: `${base}\n\nComme je disais dans ma dernière vidéo, le déficit compte.\n\nPremier point, imagine que tu manges 2000 calories.\n\nDeuxième point.\n\nTroisième point.\n\nDonc si je devais récapituler, abonne-toi.` });
  const check = dependante.checks.find((c) => c.id === "standalone");
  assert.equal(check?.ok, false);
  assert.match(check?.detail ?? "", /dans ma dernière vidéo/);
  assert.equal(PUBLISH_CHECKLIST[0].id, "filtre_offre");
});

test("fin de vidéo : deux demandes au plus, l'intro dit pour qui", () => {
  const base = script();
  const four = base.replace("Abonne-toi si tu veux la suite.", "Abonne-toi, mon appli est en description, dis-moi en commentaire ce que tu en penses, et tu peux réserver un audit gratuit.");
  const end = (c: string) => analyzeYoutubeScript({ content: c, durationSec: 720 }).checks.find((x) => x.id === "end_asks")!;
  assert.equal(end(base).ok, true);
  assert.equal(end(four).ok, false);
  assert.match(end(four).detail, /4 demandes/);
  const aud = (c: string) => analyzeYoutubeScript({ content: c, durationSec: 720 }).checks.find((x) => x.id === "audience")!.ok;
  assert.equal(aud(base), false);
  assert.equal(aud(base.replace("Dans cette vidéo", "J'accompagne des filles qui débutent la muscu. Dans cette vidéo")), true);
});

test("plan : la ressource est donnée au premier tiers", () => {
  const bp = buildVideoBlueprint({ durationMin: 12, parts: 4 });
  assert.equal(bp.beats.find((b) => b.kind === "rappel_ressource")!.atSec, 240);
});

test("ouverture au montage : des phrases du script, avec le moment où elles sont dites", () => {
  const content = `${filler(300)}\n\nT’as pas à te cacher\u00a0pour autant.\n\n${filler(100, "suite")}`;
  const cuts = openingCuts(["t'as pas à te cacher pour autant.", "Une phrase inventée."], content);
  assert.equal(cuts.length, 1, "une phrase absente du script ne peut pas être coupée");
  assert.ok(cuts[0].atSec > 60, "le moment suit le nombre de mots dits avant");
  assert.deepEqual(cleanVideoPlan({ opening: ["  a ", "", 3, "b", "c", "d", "e"] }).opening, ["a", "b", "c", "d"]);
  assert.equal(cleanVideoPlan({ opening: [] }).opening, undefined);
  assert.deepEqual(openingCuts(undefined, null), []);
});

test("une description d'avant montre le site 1 seule fois et Instagram, sans TikTok ni Threads", () => {
  const before = "Mon appli :\nhttps://ep-coaching.vercel.app/s/youtube/auth/client\n\nLe texte.\n\nAppli : https://ep-coaching.vercel.app\nSite : https://coachingep.com\nInstagram : https://www.instagram.com/x/\nTikTok : https://www.tiktok.com/@x\nThreads : https://www.threads.com/@x\n\n#musculation";
  const after = withSiteLinks(before)!;
  assert.equal(after, `Mon appli :\n${YT_LINKS.site}\n\nLe texte.\n\nInstagram : https://www.instagram.com/x/\n\n#musculation`);
  assert.equal(withSiteLinks(after), after);
  assert.equal(withSiteLinks(null), null);
});

test("la phrase de la vidéo revient mot pour mot au milieu et avant la fin", () => {
  const phrase = "La salle à prendre, c'est une salle banale à 10 minutes de chez toi.";
  const build = (mid: string, end: string) => [phrase, filler(300, "a"), mid, filler(300, "b"), end, filler(20, "c")].join("\n\n");
  assert.match(centralPhrase(build(`Donc ${phrase.toLowerCase()}`, phrase)) ?? "", /salle/);
  assert.equal(centralPhrase(build("Rien.", phrase)), null);
  assert.equal(centralPhrase(build(phrase, "Rien.")), null);
  const check = (c: string) => analyzeYoutubeScript({ content: c }).checks.find((x) => x.id === "refrain")!.ok;
  assert.equal(check(build(phrase, phrase)), true);
  assert.equal(check(build("Rien.", "Rien.")), false);
});

test("l'appli est proposée au milieu de la vidéo, pas seulement à la fin", () => {
  const invite = "Tu peux le noter dans mon appli, le lien est en description.";
  const check = (parts: string[]) => analyzeYoutubeScript({ content: parts.join("\n\n") }).checks.find((x) => x.id === "app_middle");
  assert.equal(check([filler(350, "a"), invite, filler(350, "b")])!.ok, true);
  assert.equal(check([filler(350, "a"), invite, filler(350, "b"), invite])!.ok, true);
  assert.match(check([filler(350, "a"), filler(350, "b"), invite])!.detail, /milieu/);
  assert.match(check([filler(350, "a"), filler(350, "b")])!.detail, /ne propose jamais/);
  assert.equal(check([filler(200, "a"), invite]), undefined, "une vidéo courte n'est pas concernée");
});

test("le jour de la mise en ligne ne renvoie jamais à un guide", () => {
  for (const s of [...PUBLISH_CHECKLIST, ...PUBLISH_STEPS]) assert.doesNotMatch(s.label, /lien du guide|avec le guide/, s.id);
});
