-- Transcript d'un appel de vente collé dans l'onglet Appel de vente (02/12) :
-- un transcript enregistré compte comme un appel fait (show_up), et ses
-- questions alimentent les idées de contenu.
alter table sales_calls add column if not exists transcript text;
