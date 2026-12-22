# Livraison du domaine B · Ikbel et Balsem

## 1. Vérifier la branche dans PowerShell

Depuis la racine du projet, exécuter les commandes une par une. S’arrêter en cas d’erreur ou de modification inattendue.

```powershell
git branch --show-current
git fetch origin
git status -sb
git log --oneline origin/main..HEAD
git diff --stat
git diff --cached --stat
git ls-files --others --exclude-standard
```

Branche attendue — `feature/crm-commercial-ikbel`. Si la branche distante a avancé, comparer les deux historiques avant de poursuivre. Ne pas forcer la publication. Le 22 décembre, la copie locale contenait les travaux B15 à B18 en plus du commit 7815081.

**Confidentialité.** Vérifier avec le propriétaire du dépôt sa visibilité et les personnes qui y ont accès. Onze fichiers des dossiers de références sont déjà suivis. Les exclusions ne retirent aucune copie de l’historique. Convenez du stockage privé et du traitement des anciennes copies avant toute diffusion élargie. Ne pas joindre les documents sources aux demandes de fusion.

## 2. Préparer le commit local

Contrôler les changements de code, les tests et chaque nouveau fichier. Cette sélection correspond au travail local recensé le 22 décembre. Vérifier aussi les modifications de fichiers déjà suivis dans les répertoires de code.

```powershell
git add -u -- backend frontend infra/acceptance/agenda.py
git add -- backend/clients/case_batches.py backend/clients/case_publication.py backend/clients/case_review.py backend/clients/tests_case_review.py backend/commercial/audience.py backend/commercial_service/tests_audience.py backend/core/create_retry.py frontend/src/features/intelligence/AssistantGuide.tsx
git add -- .dockerignore .gitattributes .gitignore AGENTS.md
git add -- docs/AICED_REQUIREMENTS.md docs/API_CONTRACTS.md docs/DECISIONS.md docs/IMPLEMENTATION_STATUS.md docs/TEAM_WORKPLAN.md docs/open-questions.md docs/DOMAIN_B_ACCEPTANCE.md docs/TEAM_PROPOSALS.md docs/Contributions_Ikbel.md docs/Contributions_Ikbel.pdf docs/IKBEL_LIVRAISON.md
git diff --cached --check
git diff --cached --name-status
git diff --cached --exit-code -- docs/AICED docs/Compléments_de_données
git diff --cached
```

La vérification des deux dossiers doit être vide et renvoyer 0. Si un fichier inattendu apparaît, le retirer de la sélection avec `git restore --staged -- "chemin-du-fichier"`. Relire les nouveaux fichiers et ouvrir le PDF. Si la sélection est correcte, créer le commit.

```powershell
git commit -m "Complete CRM follow-ups, campaign checks and offline register rehearsal (B15-B18)"
git status -sb
git diff --name-status origin/main...HEAD
git diff --exit-code origin/main...HEAD -- docs/AICED docs/Compléments_de_données
```

## 3. Publier pour revue

Après vérification du périmètre de diffusion, lancer `git push origin feature/crm-commercial-ikbel`. Sur GitHub, ouvrir **Pull requests → New pull request**. Choisir **base** `main` et **compare** `feature/crm-commercial-ikbel`. Si une demande existe déjà pour cette branche, la mettre à jour. Sinon, choisir **Create draft pull request**. Inviter Balsem à relire les contrats. Garder la demande en brouillon pendant l’intégration.

### Texte proposé pour GitHub

**Titre** — Domaine B · CRM, agenda, campagnes et service client

**Périmètre** — Navigation, qualification des prospects, pipeline, relances, visites, renouvellements, campagnes personnelles et suivi des dossiers. Les travaux B15 à B18 ajoutent des raccourcis, des contrôles de reprise, des simulations hors ligne et un guide local en développement.

**Vérifications du 22 décembre 2026** — 150 tests PostgreSQL et contrats, 32 tests commerciaux et classeurs dont 5 communs, 24 tests de navigation avec API simulée et 24 parcours intégrés avec jalons activés. Compilation et contrôles TypeScript réussis. Données fictives uniquement.

**Revue demandée** — Vérifier Q27 et les contrats C1 à C5 avec le domaine A. La publication réelle, les audiences réelles et le traitement par IA restent hors du périmètre validé. Voir [la grille de recette](DOMAIN_B_ACCEPTANCE.md) et [les propositions de l’équipe](TEAM_PROPOSALS.md).

## 4. Travailler à deux sans changer la branche de Balsem

Balsem publie ses changements sur sa branche. Après `git fetch origin`, consulter sa contribution avec `git log --oneline "origin/main..origin/feature/scope-baseline(balsem)"`. Confirmer ensemble les commits à tester. Pour tester les deux branches avant fusion, partir d’une copie de travail propre après le commit d’Ikbel.

```powershell
git worktree add -b integration/ikbel-balsem ../aiced-integration origin/main
Set-Location ../aiced-integration
git merge --no-edit feature/crm-commercial-ikbel
git merge --no-edit "origin/feature/scope-baseline(balsem)"
```

Si une fusion rencontre un conflit, arrêter la séquence et examiner `git status` avec l’autre domaine. Pour abandonner uniquement la fusion en cours dans cette copie, utiliser `git merge --abort`. Garder les changements communs dans une petite demande de fusion distincte. Ne pas réutiliser les secrets ou la base de l’application courante.

| Point | Apport de Balsem | Vérification commune sur données fictives |
|---|---|---|
| Q27 | Droits, affectations et supervision | Révoquer un accès et vérifier le refus sur lien direct, API et calendrier. Contrôler qu’IT ne voit aucun montant sans droit financier. |
| C1 | Identité de référence et rapprochement | Convertir un prospect ambigu sans fusion automatique. |
| C2 | Preuve de réalisation | Refuser une preuve liée à une autre opportunité et vérifier le rejeu. |
| C3 | Tableaux de bord | Comparer les totaux des visites, renouvellements et retours avec les mêmes dates et droits. |
| C4 | Agenda partagé et rappels restreints | Vérifier les accès du titulaire, du responsable et d’une autre organisation. |
| C5 | Segments et préférences à jour | Retirer un consentement après sélection et contrôler la réduction de l’audience sans envoi. |

Pour chaque ligne, consigner les deux commits, le résultat, la preuve et les écarts. Marquer « en attente » si la source manque. Relancer les tests sur la combinaison des branches. Les résultats d’Ikbel seule ne valident pas cette combinaison. Après revue et contrôles réussis, passer la demande en **Ready for review** et suivre les règles de fusion du dépôt.

## 5. Démonstration de cinq minutes

1. **Prospect** — Filtrer la liste, ouvrir une fiche fictive et préparer un appel. Revenir à la liste et retrouver le filtre.
2. **Visite** — Planifier un rendez-vous, utiliser une visite réalisée pour saisir le compte rendu, puis créer une opportunité.
3. **Pipeline** — Déclarer une perte et montrer que seule la relance associée est annulée.
4. **Service client** — Clôturer séparément une réclamation et un renouvellement à la même date. Montrer les deux historiques.
5. **Campagne et droits** — Montrer une action de campagne, puis vérifier le refus avec un compte IT sans droit métier. Présenter les simulations et le guide comme propositions de développement.

Pendant l’attente, Ikbel peut documenter les parcours, renforcer les tests et préparer les exemples fictifs. Consulter les réponses d’AMEN Invest avant toute nouvelle proposition. Inscrire les choix internes dans le registre de l’équipe.
