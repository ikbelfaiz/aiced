# Conventions AICED

- Avant de proposer ou d’utiliser un choix d’équipe, vérifier les réponses et propositions d’AMEN Invest dans les sources pertinentes (AICED.docx §2, compléments, échanges). Tracer la source, la section et le résultat par point sans données privées. Respecter les réponses et attribuer les propositions au client avec leur statut. Demander à Ikbel les sources nécessaires manquantes. Réserver les choix d’équipe aux lacunes vérifiées (D-011).

- Pour le travail à deux, lire [le plan par domaine](docs/TEAM_WORKPLAN.md) après la référence obligatoire. Identifier le domaine A ou B et les fichiers partagés avant de coder. Respecter les responsabilités, contrats et règles de migration liés au plan. Isoler les modifications communes dans une petite demande de fusion et prévenir l’autre domaine de tout changement de contrat.

- Tout agent de développement doit lire intégralement [docs/AICED_REQUIREMENTS.md](docs/AICED_REQUIREMENTS.md) avant toute modification. C’est la référence fonctionnelle canonique. Examiner le code et les documents pertinents de `docs/`. En cas de conflit, respecter les contraintes utilisateur et signaler toute divergence avec la référence avant de modifier une règle confirmée.
- Consulter [le suivi](docs/IMPLEMENTATION_STATUS.md) et [le registre](docs/DECISIONS.md). Distinguer SR, DC, PV et PD. Garder les politiques provisoires et propositions hors production sans validation explicite. Tracer toute évolution confirmée dans la référence, le registre, le suivi et les tests concernés.

- React/TypeScript/Vite/Tailwind, Router, Query, RHF/Zod et Recharts ; Django/DRF/PostgreSQL. Préserver la modularité, les frontières déployées décrites dans `docs/architecture.md` et la compatibilité existante. Pas de nouveau microservice sans besoin démontré.
- Pour les sources complémentaires, conserver la priorité cahier des charges > AICED > maquettes > terminologie Carthago.
- Carthago strictement en lecture seule. Aucun endpoint, schéma ni credential inventé. CRM autonome.
- Autorisations serveur explicites, refus par défaut, périmètre organisation/objet appliqué à toute voie d'accès. IT ne reçoit pas implicitement les données financières.
- Identifiants internes indépendants des identifiants source. Finances source séparées du CRM éditable. Jamais de fusion incertaine ni suppression par absence d'export.
- Import via staging, validation, revue et publication transactionnelle idempotente ; conserver provenance et historique. Politique de propriété approuvée avant publication source.
- Ne pas committer références privées, extractions, données client, secrets ou uploads. Données de test synthétiques uniquement.
- Pas de règle de score, KPI ou identité inventée. Inscrire les inconnues dans `docs/open-questions.md`.
- Français visible dans l'interface. Reproduire les maquettes seulement après inspection visuelle ; ne pas prétendre une fidélité non vérifiée.
- Logique métier dans services backend ; React compose les écrans. Tests proportionnés, tests d'isolation obligatoires avant endpoints métier.
- Travailler par phases révisables. Rapporter les vérifications exécutées et limites ; aucune fonctionnalité déclarée opérationnelle sans test.
