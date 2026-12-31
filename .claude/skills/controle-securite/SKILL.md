---
name: controle-securite
description: Contrôler la sécurité de l'appli en lecture seule. À utiliser après un changement sur la connexion, les paiements, les rôles, les fichiers envoyés ou une nouvelle colonne de profil.
---

Ne modifie rien. Rends un tableau : ce qu'on vérifie, fichier et ligne, OK ou à corriger.

1. Chaque action serveur et chaque route vérifie la personne connectée, et à qui appartient la donnée.
2. Une nouvelle colonne de `profiles` qui donne un droit ne se modifie que côté serveur.
3. Aucun prix, quantité ou rôle ne vient du navigateur. Le webhook Stripe vérifie la signature, puis `payment_status`.
4. Un nom écrit par quelqu'un passe par `escapeHtml` ou `adminLine` avant d'entrer dans un email.
5. Aucun texte libre dans `.or()` ou `.ilike()` sans nettoyage.
6. Aucune clé dans le navigateur ni dans git : le dépôt est public.

Fini veut dire : les tests `client-bundle`, `cron-auth`, `ai-coach-safety`, `untrusted-html` et `oauth` passent, et chaque « à corriger » a un fichier et une ligne. Le dépôt étant public, une faille pas encore corrigée ne s'écrit dans aucun fichier ni message de commit.
