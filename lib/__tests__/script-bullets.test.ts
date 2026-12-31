import test from "node:test";
import assert from "node:assert/strict";
import { BULLETS_MIN_OVERLAP, bulletsDriftRefusal, bulletsOverlap, bulletsToText, openingNote, pinnedAsk, pointsFromText, sanitizeBullets, screensFromText, stripBullet } from "../script-bullets";

test("sanitizeBullets nettoie et retire les puces tapées", () => {
  assert.deepEqual(sanitizeBullets({ main: "  Tu sautes ta séance ?  ", points: ["- Nuit courte", "• ", "2. Flemme"], cta: "Commente 588" }), {
    main: "Tu sautes ta séance ?",
    points: ["Nuit courte", "Flemme"],
    cta: "Commente 588",
  });
});

test("sanitizeBullets renvoie null quand tout est vide ou invalide", () => {
  assert.equal(sanitizeBullets({ main: " ", points: [], cta: "" }), null);
  assert.equal(sanitizeBullets("texte"), null);
  assert.equal(sanitizeBullets(null), null);
});

test("pointsFromText : une ligne par point, au plus 12", () => {
  assert.deepEqual(pointsFromText("- un\n\n* deux\n3) trois"), ["un", "deux", "trois"]);
  assert.equal(pointsFromText(Array.from({ length: 20 }, (_, i) => `p${i}`).join("\n")).length, 12);
});

test("bulletsToText met le CTA à la fin", () => {
  assert.equal(bulletsToText({ main: "Idée", points: ["a", "b"], cta: "Abonne-toi" }), "Idée\n- a\n- b\n→ Abonne-toi");
  assert.equal(bulletsToText({ main: "Idée", points: [], cta: "" }), "Idée");
});

test("points clés : la première seconde est gardée et passe en tête du texte", () => {
  const b = sanitizeBullets({ main: "Idée", points: ["a", "b", "c"], cta: "Commente", opening: "  tu poses l'haltère  " });
  assert.equal(b?.opening, "tu poses l'haltère");
  assert.match(bulletsToText(b!), /^Première seconde : tu poses l'haltère\nIdée/);
  assert.equal(sanitizeBullets({ main: "Idée", points: [], cta: "" })?.opening, undefined);
  assert.deepEqual(sanitizeBullets({ opening: "geste seul" }), { main: "", points: [], cta: "", opening: "geste seul" });
});

test("points clés : à l'écran, aligné sur les points, case vide = face caméra", () => {
  const b = sanitizeBullets({ main: "Idée", points: ["a", "b", "c"], cta: "", screens: ["ton logbook ouvert", "", "l'assiette", "en trop"] });
  assert.deepEqual(b?.screens, ["ton logbook ouvert", "", "l'assiette"]);
  assert.equal(bulletsToText(b!), "Idée\n- a (à l'écran : ton logbook ouvert)\n- b\n- c (à l'écran : l'assiette)");
  assert.equal(sanitizeBullets({ main: "Idée", points: ["a"], cta: "", screens: ["", " "] })?.screens, undefined);
  assert.equal(sanitizeBullets({ main: "Idée", points: [], cta: "", screens: ["x"] })?.screens, undefined);
});

test("screensFromText : la ligne n va au point n", () => {
  assert.deepEqual(screensFromText("logbook\n\n- assiette\nen trop", 3), ["logbook", "", "assiette"]);
  assert.deepEqual(screensFromText("", 2), ["", ""]);
});

test("bulletsOverlap : points d'un autre sujet refusés, points tirés du texte acceptés", () => {
  const content = "Ma journée à 3 900 calories. Les protéines à chaque repas, tu les prends. Les féculents autour de ta séance aussi.";
  const autres = { points: ["Le tour de toutes les machines : tu sors crevée", "Trois machines : tirage vertical, chest press, rowing"] };
  const memes = { points: ["Des protéines à chaque repas", "Les féculents autour de ta séance"] };
  assert.ok(bulletsOverlap(autres, content) < BULLETS_MIN_OVERLAP);
  assert.match(bulletsDriftRefusal(autres, content) ?? "", /^Refusé : les points clés ne suivent pas le texte/);
  assert.equal(bulletsDriftRefusal(memes, content), null);
  assert.equal(bulletsOverlap(null, content), 1);
  assert.equal(bulletsOverlap({ points: ["un deux"] }, content), 1);
});

test("stripBullet : retire puces et numéros, garde les chiffres du point", () => {
  assert.equal(stripBullet("- Nuit courte"), "Nuit courte");
  assert.equal(stripBullet("2. Flemme"), "Flemme");
  assert.equal(stripBullet("3) trois"), "trois");
  assert.equal(stripBullet("5 minutes de vélo tranquille"), "5 minutes de vélo tranquille");
  assert.equal(stripBullet("15 000 pas le samedi"), "15 000 pas le samedi");
  assert.equal(stripBullet("1,5 kg en un mois"), "1,5 kg en un mois");
  assert.equal(stripBullet("- 500 g ne se voient pas"), "500 g ne se voient pas");
});

test("un seul point resté d'une ancienne version est refusé et nommé", () => {
  const content = "Une classe de CP, des vétérinaires et des footballeurs. En soirée, si le métier fait rêver, on pose plein de questions.";
  const b = { points: ["Une classe de CP, vétérinaires et footballeurs", "Tu cherches un gars qui décroche et se déplace", "En soirée, si le métier fait rêver, on pose des questions"] };
  assert.match(bulletsDriftRefusal(b, content) ?? "", /un gars qui décroche/);
});

test("première seconde : « face caméra » seul ne montre rien, un objet ou un geste suffit", () => {
  const note = (opening: string, platform = "reel") => openingNote(platform, sanitizeBullets({ main: "Idée", points: ["a", "b", "c"], cta: "", opening }));
  for (const empty of [
    "Face caméra, tu parles tout de suite, sans dire bonjour",
    "Assis, face caméra, tu fais non de la tête",
    "Tu dis la phrase en regardant la caméra, avec un sourire",
    "Face caméra, agacé, direct",
    "Face caméra, très sérieux, ton de prof",
    "Face caméra, au calme, tu parles doucement",
    "Face caméra à la salle, tu commences sans dire bonjour",
  ]) assert.match(note(empty) ?? "", /Rien à regarder/, empty);
  for (const seen of [
    "Un jean dans les mains, tu le regardes, puis tu regardes la caméra",
    "Face caméra, 3 doigts levés",
    "Tu arrives trempé, une serviette sur l'épaule",
    "Dehors, en train de marcher, baskets aux pieds",
    "Un cookie dans la main",
  ]) assert.equal(note(seen), null, seen);
  assert.equal(note("Face caméra, direct", "youtube"), null);
  assert.equal(note(""), null);
});

test("le numéro à commenter reste à l'écran, seulement quand le reel en donne un", () => {
  assert.equal(pinnedAsk("Commente 947 et je t'envoie tout."), "Commente 947");
  assert.equal(pinnedAsk("Commente APPLI et je t'envoie le lien."), "Commente APPLI");
  assert.equal(pinnedAsk("Et toi, tu fais quoi ? Dis-le en commentaire."), null);
  assert.match(bulletsToText({ main: "Idée", points: [], cta: "Commente 947 et je t'envoie tout." }), /jusqu'à la fin : Commente 947$/);
});
