-- Catalogue simple (24/12/2026) : un mouvement = une ligne. Les anciennes lignes
-- officielles sont archivées (jamais effacées) : les programmes déjà écrits
-- gardent leurs photos et accessoires, elles ne sont simplement plus proposées.
alter table public.exercise_library add column if not exists archived_at timestamptz;

update public.exercise_library set archived_at = now()
where created_by is null and archived_at is null;

-- Doublons créés à la main avant le catalogue.
update public.exercise_library set archived_at = now()
where name in ('Machine à Dips - Matrix', 'Extension triceps poulie', 'DC incline smith', 'Hip trust') and archived_at is null;

insert into public.exercise_library (name, muscle_group, muscle_subgroup, equipment, category, difficulty, instructions, is_official)
values
  ('Développé horizontal', 'Pectoraux', 'Milieu', 'Machine', 'compose', 'debutant', 'Poignées à hauteur du milieu de la poitrine, omoplates serrées contre le dossier.', true),
  ('Développé incliné', 'Pectoraux', 'Haut', 'Machine', 'compose', 'debutant', 'Dossier incliné, pousse vers le haut et un peu vers l''intérieur.', true),
  ('Écarté', 'Pectoraux', 'Milieu', 'Machine', 'isolation', 'debutant', 'Bras presque tendus, ouvre jusqu''à sentir l''étirement, referme sans à-coup.', true),
  ('Tirage vertical', 'Dos', 'Grand dorsal', 'Poulie', 'compose', 'debutant', 'Tire les coudes vers les hanches, laisse les bras s''allonger en haut.', true),
  ('Tirage horizontal', 'Dos', 'Grand dorsal', 'Machine', 'compose', 'debutant', 'Buste fixe, coudes près du corps, tire vers la hanche.', true),
  ('Pull-over', 'Dos', 'Grand dorsal', 'Poulie', 'isolation', 'debutant', 'Bras presque tendus, descends la barre jusqu''aux cuisses sans bouger le buste.', true),
  ('Tirage coudes ouverts', 'Dos', 'Trapèzes, rhomboïdes', 'Machine', 'compose', 'debutant', 'Coudes à hauteur d''épaules, serre les omoplates en fin de mouvement.', true),
  ('Shrug', 'Dos', 'Trapèzes, rhomboïdes', 'Machine', 'isolation', 'debutant', 'Monte les épaules vers les oreilles, bras relâchés.', true),
  ('Développé épaules', 'Épaules', 'Avant', 'Machine', 'compose', 'debutant', 'Dos collé au dossier, pousse au-dessus de la tête sans cambrer.', true),
  ('Élévation latérale', 'Épaules', 'Côté', 'Poulie', 'isolation', 'debutant', 'Bras presque tendu, monte sur le côté jusqu''à hauteur d''épaule.', true),
  ('Oiseau', 'Épaules', 'Arrière', 'Machine', 'isolation', 'debutant', 'Bras presque tendus, ouvre vers l''arrière sans serrer les omoplates.', true),
  ('Curl', 'Biceps', null, 'Poulie', 'isolation', 'debutant', 'Coudes fixes le long du corps, descends jusqu''aux bras tendus.', true),
  ('Curl pupitre', 'Biceps', null, 'Machine', 'isolation', 'debutant', 'Aisselles calées sur le pupitre, garde les bras posés jusqu''en bas.', true),
  ('Curl marteau', 'Biceps', null, 'Poulie', 'isolation', 'debutant', 'Pouces vers le haut, coudes fixes.', true),
  ('Extension triceps', 'Triceps', null, 'Poulie', 'isolation', 'debutant', 'Coudes fixes, tends les bras jusqu''au bout.', true),
  ('Extension triceps au-dessus de la tête', 'Triceps', null, 'Poulie', 'isolation', 'debutant', 'Bras près des oreilles, descends derrière la tête puis tends.', true),
  ('Dips machine', 'Triceps', null, 'Machine', 'compose', 'debutant', 'Épaules basses, coudes vers l''arrière, pousse vers le bas.', true),
  ('Flexion du poignet', 'Avant-bras', null, 'Poulie', 'isolation', 'debutant', 'Avant-bras posés, enroule le poignet vers toi.', true),
  ('Extension du poignet', 'Avant-bras', null, 'Poulie', 'isolation', 'debutant', 'Paumes vers le bas, relève le dos de la main.', true),
  ('Presse à cuisses', 'Quadriceps', null, 'Machine', 'compose', 'debutant', 'Pieds au milieu du plateau, descends tant que le bas du dos reste collé.', true),
  ('Hack squat', 'Quadriceps', null, 'Machine', 'compose', 'debutant', 'Dos plaqué, laisse les genoux avancer, descends le plus bas que tu contrôles.', true),
  ('Squat guidé', 'Quadriceps', null, 'Smith machine', 'compose', 'debutant', 'Pieds un peu devant la barre, descends en contrôlant.', true),
  ('Pendulum squat', 'Quadriceps', null, 'Machine', 'compose', 'debutant', 'Dos plaqué, descends jusqu''en bas sans rebondir.', true),
  ('Belt squat', 'Quadriceps', null, 'Machine', 'compose', 'debutant', 'La charge est à la ceinture, garde le buste droit.', true),
  ('Leg extension', 'Quadriceps', null, 'Machine', 'isolation', 'debutant', 'Genoux dans l''axe de la machine, tends jusqu''au bout et retiens la descente.', true),
  ('Leg curl assis', 'Ischio-jambiers', null, 'Machine', 'isolation', 'debutant', 'Cuisses bien bloquées, buste penché en avant, plie jusqu''au bout.', true),
  ('Leg curl allongé', 'Ischio-jambiers', null, 'Machine', 'isolation', 'debutant', 'Hanches collées au banc, ramène les talons vers les fesses.', true),
  ('Soulevé de terre roumain', 'Ischio-jambiers', null, 'Barre', 'compose', 'debutant', 'Recule les fesses, dos plat, descends jusqu''à sentir l''arrière des cuisses.', true),
  ('Hip thrust', 'Fessiers', null, 'Machine', 'compose', 'debutant', 'Menton rentré, monte le bassin et serre les fesses en haut.', true),
  ('Presse à cuisses pieds hauts', 'Fessiers', null, 'Machine', 'compose', 'debutant', 'Pieds en haut du plateau, descends les genoux vers la poitrine.', true),
  ('Fente bulgare', 'Fessiers', null, 'Smith machine', 'compose', 'debutant', 'Pied arrière sur le banc, buste un peu penché, descends droit.', true),
  ('Extension de hanche', 'Fessiers', null, 'Machine', 'isolation', 'debutant', 'Au banc à lombaires, plie à la hanche et remonte en serrant les fesses.', true),
  ('Kickback', 'Fessiers', null, 'Poulie', 'isolation', 'debutant', 'Buste appuyé, pousse le talon vers l''arrière sans cambrer.', true),
  ('Abduction', 'Fessiers', null, 'Machine', 'isolation', 'debutant', 'Ouvre les genoux le plus loin possible, retiens le retour.', true),
  ('Adduction', 'Adducteurs', null, 'Machine', 'isolation', 'debutant', 'Pars bien ouvert, referme sans à-coup.', true),
  ('Mollets assis', 'Mollets', null, 'Machine', 'isolation', 'debutant', 'Descends le talon au maximum, marque un temps en bas.', true),
  ('Mollets debout', 'Mollets', null, 'Machine', 'isolation', 'debutant', 'Jambes tendues, talons le plus bas possible, puis monte sur la pointe.', true),
  ('Crunch', 'Abdominaux', null, 'Poulie', 'isolation', 'debutant', 'Enroule le buste vers le bassin, sans tirer avec les bras.', true),
  ('Rotation du buste', 'Abdominaux', null, 'Poulie', 'isolation', 'debutant', 'Bassin fixe, tourne le buste sans élan.', true),
  ('Tapis', 'Full Body / Cardio', null, 'Machine', 'isolation', 'debutant', 'Marche en pente ou course, à une allure que tu tiens.', true),
  ('Vélo', 'Full Body / Cardio', null, 'Machine', 'isolation', 'debutant', 'Selle à hauteur de hanche, jambe presque tendue en bas.', true),
  ('Escalier', 'Full Body / Cardio', null, 'Machine', 'isolation', 'debutant', 'Pose tout le pied, mains à peine posées.', true),
  ('Rameur', 'Full Body / Cardio', null, 'Machine', 'isolation', 'debutant', 'Pousse d''abord avec les jambes, tire ensuite.', true),
  ('Elliptique', 'Full Body / Cardio', null, 'Machine', 'isolation', 'debutant', 'Dos droit, pousse et tire avec les bras.', true),
  ('Développé haltères au sol', 'Pectoraux', null, 'Haltères', 'compose', 'debutant', 'Dos au sol, descends jusqu''à poser les coudes.', true),
  ('Pompes', 'Pectoraux', null, 'Poids du corps', 'compose', 'debutant', 'Mains sur un meuble ou genoux au sol si besoin, corps bien droit.', true),
  ('Tirage haltère', 'Dos', 'Grand dorsal', 'Haltères', 'compose', 'debutant', 'Main libre en appui, tire le coude vers la hanche.', true),
  ('Tirage élastique', 'Dos', 'Grand dorsal', 'Élastique', 'compose', 'debutant', 'Élastique accroché devant toi, tire les coudes vers l''arrière.', true),
  ('Développé épaules haltères', 'Épaules', null, 'Haltères', 'compose', 'debutant', 'Dos droit, pousse au-dessus de la tête sans cambrer.', true),
  ('Élévation latérale haltères', 'Épaules', null, 'Haltères', 'isolation', 'debutant', 'Bras presque tendus, monte jusqu''à hauteur d''épaule.', true),
  ('Curl haltères', 'Biceps', null, 'Haltères', 'isolation', 'debutant', 'Coudes fixes, descends jusqu''aux bras tendus.', true),
  ('Extension triceps haltère', 'Triceps', null, 'Haltères', 'isolation', 'debutant', 'Bras près de l''oreille, descends derrière la tête puis tends.', true),
  ('Squat gobelet', 'Quadriceps', null, 'Haltères', 'compose', 'debutant', 'Haltère contre la poitrine, buste droit.', true),
  ('Squat sans charge', 'Quadriceps', null, 'Poids du corps', 'compose', 'debutant', 'Descends en 3 secondes, remonte sans verrouiller.', true),
  ('Soulevé de terre roumain haltères', 'Ischio-jambiers', null, 'Haltères', 'compose', 'debutant', 'Recule les fesses, dos plat, haltères le long des jambes.', true),
  ('Leg curl au sol', 'Ischio-jambiers', null, 'Poids du corps', 'isolation', 'debutant', 'Sur le dos, talons sur une serviette qui glisse, ramène-les vers toi.', true),
  ('Fente arrière', 'Fessiers', null, 'Poids du corps', 'compose', 'debutant', 'Grand pas en arrière, buste un peu penché.', true),
  ('Pont fessier', 'Fessiers', null, 'Poids du corps', 'compose', 'debutant', 'Dos au sol, monte le bassin et serre les fesses.', true),
  ('Abduction élastique', 'Fessiers', null, 'Élastique', 'isolation', 'debutant', 'Élastique au-dessus des genoux, ouvre et retiens.', true),
  ('Mollets sur une marche', 'Mollets', null, 'Poids du corps', 'isolation', 'debutant', 'Talon dans le vide, descends au maximum puis monte.', true),
  ('Crunch au sol', 'Abdominaux', null, 'Poids du corps', 'isolation', 'debutant', 'Enroule le haut du dos, sans tirer sur la nuque.', true);

-- Les trapèzes font partie du dos.
update public.exercises set muscle_group = 'Dos', muscle_subgroup = 'Trapèzes, rhomboïdes' where muscle_group = 'Trapèzes';
update public.exercises set muscle_subgroup = 'Trapèzes, rhomboïdes' where muscle_group = 'Dos' and muscle_subgroup in ('Rhomboïdes', 'Trapèze moyen', 'Trapèze inférieur');
update public.workout_logs set muscle_group = 'Dos' where muscle_group = 'Trapèzes';
