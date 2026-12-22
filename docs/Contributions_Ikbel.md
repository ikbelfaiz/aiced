# Contributions d’Ikbel
## CRM et activité commerciale
Cette note présente les travaux du domaine B sur la branche feature/crm-commercial-ikbel. Elle couvre les huit commits depuis la séparation avec main, jusqu’à 7815081, et les changements locaux B15 à B18 du 22 décembre 2026.
### Du prospect à l’opportunité

- Navigation commerciale — Les onglets conservent leurs filtres. Après consultation d’une fiche, le retour à la liste restitue la recherche. Les liens directs respectent les droits de l’utilisateur.

- Fiches et activité — Le conseiller enrichit les données CRM sans modifier les données financières issues de la source. Il consulte les appels, courriels et visites sur une période choisie et suit la répartition de son activité.

- Prospects — Le conseiller qualifie le prospect, précise la prochaine action et sa date, puis conserve l’historique des relances. Il peut abandonner, disqualifier ou convertir le prospect dans le CRM. Le rapprochement avec une identité client officielle reste à intégrer.

- Opportunités — Le pipeline présente les étapes, les dates, les montants estimés et les résultats par issue. Une perte clôture l’objectif lié sans annuler les autres suivis. La confirmation automatique d’une réalisation attend une preuve issue de la source autorisée.
### Du rendez-vous au suivi

- Agenda personnel — Les vues jour, semaine et mois regroupent les rendez-vous et les réunions internes. Les archives conservent les annulations et les absences. Les heures suivent le calendrier de Tunis.

- Visites — Le conseiller enregistre une visite prévue ou spontanée, révise le compte rendu et peut créer une relance ou une opportunité. Seules les visites réalisées entrent dans le décompte.

- Renouvellements — Chaque engagement a une échéance, des rappels et une issue. Le conseiller peut examiner les engagements arrivant à échéance et retrouver les dossiers utilisés dans le calcul du taux.

> Démonstration proposée — Qualifier un prospect fictif, planifier une visite, enregistrer le compte rendu puis créer une opportunité. Revenir à la liste et vérifier que les filtres et l’historique ont été conservés.

---

# Campagnes et service client
## Ce que l’équipe peut démontrer

- Campagnes personnelles — Créer et modifier une campagne, définir son objectif et ses dates, suivre les actions liées et consulter leur historique. Une version périmée ne peut pas écraser une modification plus récente.

- Service client — Les trois registres manuels couvrent les réclamations, demandes et propositions. Le suivi présente les références, l’urgence, les délais, les alertes et les issues. Une demande peut donner lieu à une réclamation liée.

- Satisfaction — Le calcul du CSAT porte sur les réponses reçues. La couverture indique séparément la proportion de dossiers avec retour. Sans preuve d’invitation, cette couverture ne mesure pas le taux de réponse aux invitations.

- Intelligence commerciale — Les entrées Fidélisation, Documents intelligents et Recommandations ouvrent des listes autorisées, des échéances et des rapports de visite. Le conseiller garde la décision et réalise lui-même les actions.

> Exemple de contrôle — Enregistrer une réclamation et un renouvellement pour la même date. Clôturer chaque dossier séparément et vérifier que l’historique conserve les deux résultats.
## Derniers ajouts locaux

- B15 — Depuis une fiche prospect, préparer un appel, un courriel ou une visite. Les jalons de campagne sont optionnels et désactivés par défaut. Ils ne prouvent aucune conversion individuelle.

- B16 — Afficher les alertes par statut et urgence, contrôler la structure des classeurs et tester la sélection d’une audience fictive. Les raccourcis commerciaux tiennent compte des autorisations.

- B17 — Réessayer une création après la perte de la réponse du serveur sans dupliquer le rendez-vous ou l’opportunité. La protection dure jusqu’à la fermeture du formulaire. Un registre local signale les lots rejoués et les références contradictoires.

- B18 — Simuler la publication d’un lot entier avec annulation en cas d’échec. Revérifier le périmètre d’une audience sans l’élargir. Proposer un guide de navigation dans Assistant IA en développement.

> Origine des choix — AMEN Invest nomme Assistant IA sans décrire son fonctionnement. Le guide local, la simulation des lots et les règles d’aperçu sont des propositions de l’équipe, consignées dans TEAM_PROPOSALS.md sous P10, P06 et P05. Aucun appel à un modèle ni envoi à un destinataire.

---

# Bilan des vérifications
## 16 critères vérifiés · 7 partiels · 3 ouverts
Les trois critères ouverts concernent le rapprochement des identités, l’agenda partagé et les autres sources de satisfaction. Les résultats ci-dessous concernent la copie locale et des données fictives. Ils ne constituent pas une validation de mise en production.
### Tests du 22 décembre 2026

- Serveur et PostgreSQL — 150 tests réussis sur les clients, les contrats et les frontières entre services. Django ne détecte aucun changement de modèle nécessitant une migration supplémentaire.

- Service commercial — 32 tests réussis, dont 5 contrôles du classeur déjà inclus dans les 150. Le test d’échec en cours de simulation vérifie qu’aucune écriture partielle ne subsiste.

- Interface — Compilation de production et contrôles TypeScript réussis. Les 24 tests Chromium avec API simulée couvrent notamment les accès directs, les filtres, le mobile et le guide local.

- Parcours intégrés — 24 scénarios réussis sur la version compilée avec la passerelle, les services et PostgreSQL. 10 tests d’agenda, 4 de campagne, 4 parcours commerciaux, 2 relances, 2 renouvellements, 1 dossier de service et 1 visite. Les jalons de campagne étaient activés.
### Décisions et travaux restants

- Avec Balsem — Relier la conversion à l’identité officielle, obtenir les preuves de réalisation et les audiences autorisées, publier les imports validés et rapprocher les indicateurs des tableaux de bord. Tester les droits d’équipe et les rappels restreints.

- Domaine B — Finaliser les affectations, les contacts et l’attribution des conversions. Identifier les autres sources de satisfaction et les invitations traçables. Définir les données et les contrôles permis avant tout traitement par IA.

- Avant diffusion — Examiner les 11 fichiers de référence déjà suivis dans Git et leur historique. Les exclusions d’archive ne retirent pas les copies existantes. Inclure les nouveaux fichiers de code et de test lors de la revue de branche.

> Pour la revue — Consulter DOMAIN_B_ACCEPTANCE.md pour le détail des 26 critères, DECISIONS.md pour les décisions D-010 à D-016 et API_CONTRACTS.md pour les échanges entre services. Les modifications locales restent à intégrer.