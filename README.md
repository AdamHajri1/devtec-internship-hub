# DevTec — Plateforme de Gestion des Stages & PFE

![Java](https://img.shields.io/badge/Java-17-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![JUnit 5](https://img.shields.io/badge/JUnit-5-25A162?style=for-the-badge&logo=junit5&logoColor=white)

Application web full-stack (**Spring Boot + React + MySQL**) conçue pour digitaliser et automatiser l'ensemble du cycle de vie des stages et projets de fin d'études (PFE) chez **DevTec** : publication des sujets par session, candidatures publiques sans compte, calcul de compatibilité pondéré, sélection automatique avec résolution des conflits multi-stages, notifications email avec **Pass QR Code**, génération de conventions imprimables et suivi des tâches.

---

## Flux Métier Global

```mermaid
flowchart TD
    A["Mentor : Publie un sujet (Session Janvier / Juin)"] --> B["Portail Public (/stages) : Candidature sans compte"]
    B --> C["Calcul automatique du score pondéré (%)"]
    C --> D["Email de confirmation envoyé au candidat"]
    D --> E["Date limite atteinte : Agent RH clique sur Clôturer"]
    E --> F["Sélection automatique + Résolution des conflits multi-stages"]
    F -->|Accepté| G["Email HTML d'acceptation + Pass QR Code DevTec"]
    F -->|Refusé| H["Email HTML de refus avec motif exact"]
    G --> I["Agent RH : Génération de la Convention PDF (CONV-AAAA-MM-SEQ)"]
    I --> J["Mentor : Suivi des tâches & avancement (%)"]
```

---

## Stack Technique

| Couche | Technologies |
| :--- | :--- |
| **Backend** | Java 17, Spring Boot 4.2, Spring Security (JWT `jjwt 0.12.6`), Spring Data JPA / Hibernate, Jakarta Bean Validation, Spring Mail (`JavaMailSender`), ZXing `3.5.3` (QR Code PNG), Lombok |
| **Frontend** | React 19, Vite 8, React Router 7, Axios, CSS moderne (animations, thèmes dégradés par rôle, graphiques SVG temps réel) |
| **Base de données** | MySQL 8 (`devtec`) |
| **Tests** | JUnit 5, Mockito (`spring-boot-starter-*-test`) |

---

## Fonctionnalités par Rôle

### 1. Portail Candidat (`/stages` — Accès libre sans compte)
- Accessible directement depuis la page de connexion (`/`).
- Recherche instantanée et filtres par **Session** (*Janvier / Juin*), **Niveau d'études** et **Compétence**.
- Mise en évidence des compétences requises par le projet avec une étoile dorée **`★`** (triées en premier dans le formulaire).
- Contrôles de saisie stricts : téléphone obligatoire à **8 chiffres**, noms/prénoms alphabétiques, email valide, anti-doublon par email et téléphone sur un même sujet.
- Envoi automatique d'un **email de confirmation de candidature** dès la soumission.

### 2. Espace Administrateur (`/admin`)
- **CRUD complet sur les comptes** (Agents RH & Mentors) : création, consultation, modification (avec réinitialisation optionnelle du mot de passe), activation/désactivation et suppression sécurisée (bloquée si un Mentor encadre déjà des projets).
- Contrôles métier stricts : unicité globale du *login*, *email* et *téléphone (8 chiffres)*, politique de mot de passe fort avec indicateurs en direct.
- **Liste déroulante de spécialités** pré-enregistrées avec ajout de spécialités personnalisées.
- Cartes **KPI cliquables**, recherche multicritères, compteur de projets encadrés par Mentor et modification du mot de passe Admin.

### 3. Espace Mentor (`/mentor`)
- Publication directe des offres par **Session fixe** :
  - **Session Janvier** (`01 Janvier → 31 Mai`)
  - **Session Juin** (`01 Juin → 31 Août`)
- Paramétrage du **nombre maximal de stagiaires**, du **score minimal requis (%)**, de la **date limite de candidature** (`aujourd'hui <= dateLimite <= dateDebut`), des niveaux requis et des **compétences pondérées (1 à 5)**.
- Ajout de **compétences personnalisées** en base de données (`POST /api/mentor/competences`), immédiatement disponibles pour tous les mentors et candidats.
- Modification d'un projet ouvert (avec **recalcul automatique des scores** si des candidats ont déjà postulé).
- **Suivi des tâches** avec barre de progression (`%`), catalogue de tâches persistant en base (`tache_modele`) et ajout de tâches personnalisées.

### 4. Espace Agent RH (`/rh`)
- Tableau de bord analytique (thème *dark-glass*) avec **graphiques SVG dynamiques** : répartition des candidatures (*Donut*), candidatures par projet (*Barres*), et indicateurs de performance (*Score moyen*, *Taux de conventions*, *Offres clôturées*).
- **Sélection 100 % automatique à la clôture (`Clôturer & lancer la sélection`)** :
  - Bouton débloqué automatiquement à partir du jour de la `dateLimiteCandidature` (modifiable si besoin avant clôture).
  - Tri déterministe sur chaque projet : `score %` décroissant → nombre de compétences matchées → niveau d'études → date de candidature (*premier arrivé, premier servi*).
  - Refus automatique sous le `scoreMinimal` ou hors quota `nbStagiairesMax`.
  - **Résolution globale des conflits multi-stages avec repêchage en cascade** : un même étudiant (identifié par email ou téléphone) retenu dans 2+ stages conserve son meilleur placement (puis meilleur score %, puis 1er choix chronologique) et libère automatiquement la place au candidat suivant.
- **Emails HTML automatiques à la clôture :**
  - **Accepté :** récapitulatif complet du stage, mentor, période, tâches + **Code QR stylisé DevTec** intégré (`cid:qrcode`) contenant la fiche stagiaire.
  - **Refusé :** email professionnel avec le motif exact de la décision (sans code QR).
- **Gestion des Conventions de stage :** numérotation séquentielle (`CONV-AAAA-MM-SEQ`), fiche officielle imprimable / exportable en PDF et annulation sécurisée.
- **Suivi des Mentors :** charge d'encadrement (projets & stagiaires acceptés) et édition du profil/spécialité.

---

## Algorithme de Scoring & Sélection Automatique

### 1. Calcul du score de compatibilité
Chaque compétence requise sur un projet possède un **poids** compris entre `1` et `5`. Lorsqu'un candidat postule, son score est calculé automatiquement :

```text
Score (%) = ( Somme des poids des compétences requises cochées / Somme totale des poids du projet ) × 100
```
*(Les compétences cochées qui ne font pas partie du sujet sont ignorées ; le résultat est arrondi à 2 décimales.)*

### 2. Classement & résolution des conflits multi-stages
À la clôture d'un projet par l'Agent RH :
1. **Tri déterministe** des candidats : `score %` décroissant → nombre de compétences matchées → niveau d'études → date de candidature (*premier arrivé, premier servi*).
2. **Filtrage automatique** : rejet immédiat si `score < scoreMinimal` ou si le quota `nbStagiairesMax` est atteint.
3. **Résolution globale avec repêchage en cascade** : si un même étudiant (identifié par email ou téléphone) est classé parmi les retenus sur plusieurs offres, il conserve automatiquement son meilleur placement (puis meilleur score %, puis 1er choix chronologique) et la place libérée sur l'autre projet est réattribuée en cascade au candidat suivant.

---

## Sécurité

- **Authentification JWT Stateless** (`jjwt 0.12.6`) avec expiration configurée et filtre Spring Security dédié (`JwtAuthenticationFilter`).
- **Hashage des mots de passe** avec `BCryptPasswordEncoder` et politique de complexité contrôlée côté backend et frontend.
- **Contrôle d'accès par rôle (RBAC)** : routes strictement cloisonnées (`/api/public/**`, `/api/admin/**`, `/api/mentor/**`, `/api/rh/**`) + protection côté frontend via `ProtectedRoute`.
- **Protection des secrets** : identifiants SMTP isolés dans `application-local.yml` (exclu de Git via `.gitignore`), aucun mot de passe réel versionné.

---

## Architecture du Projet

```text
devtec-gestion-stages/
├── backend/
│   ├── pom.xml
│   └── src/
│       ├── main/java/tn/devtec/stages/
│       │   ├── config/          # DataSeeder (niveaux, compétences, admin par défaut)
│       │   ├── controller/      # Auth, Public, Admin, Mentor, RH REST controllers
│       │   ├── dto/             # Records de requêtes (Bean Validation) & réponses
│       │   ├── entity/          # Entités JPA (Compte, AgentRH, Mentor, ProjetStage, Candidature, ConventionStage, Tache, TacheModele...)
│       │   ├── exception/       # GlobalExceptionHandler
│       │   ├── repository/      # Repositories Spring Data JPA
│       │   ├── security/        # SecurityConfig, JwtService, JwtAuthenticationFilter
│       │   └── service/         # Logique métier, SelectionAutomatiqueService, EmailService, QrCodeService
│       ├── main/resources/
│       │   └── application.yml
│       └── test/java/tn/devtec/stages/service/
│           ├── CandidatureScoreCalculatorTest.java
│           ├── AdminCompteServiceTest.java
│           └── QrCodeServiceTest.java
└── frontend/
    ├── package.json
    └── src/
        ├── api/axios.js         # Client HTTP avec intercepteur JWT
        ├── components/          # ProtectedRoute
        ├── context/             # AuthContext
        └── pages/               # LoginPage, PublicOffersPage, AdminDashboard, MentorDashboard, RhDashboard
```

---

## Installation & Démarrage

### Prérequis
- **Java 17+**
- **Node.js 18+** et **npm**
- **MySQL 8** (démarré sur `localhost:3306`)

### 1. Configuration de la base de données & SMTP (Backend)
1. Vérifiez les identifiants MySQL dans `backend/src/main/resources/application.yml` (la base `devtec` et les tables sont créées automatiquement au démarrage via `ddl-auto: update`).
2. *(Optionnel — pour l'envoi réel des emails)* Créez le fichier local ignoré par Git `backend/src/main/resources/application-local.yml` :
   ```yaml
   spring:
     mail:
       username: votre.email@gmail.com
       password: votremotdepassedapplication16car
   ```
   > Pour Gmail, utilisez un **Mot de passe d'application** (16 caractères, généré depuis la sécurité de votre compte Google avec la validation en 2 étapes activée).

### 2. Lancer le Backend (Port `8080`)
Depuis **STS / IntelliJ** (exécuter `StagesApplication`) ou en ligne de commande :
```powershell
cd backend
.\mvnw.cmd spring-boot:run
```
> Au premier démarrage, `DataSeeder` crée automatiquement les 3 niveaux (`LICENCE`, `MASTERE`, `INGENIEUR`), les compétences initiales et le compte administrateur par défaut (`admin` / `admin123`).

### 3. Lancer le Frontend (Port `5173`)
```powershell
cd frontend
npm install
npm run dev
```
Ouvrez ensuite **`http://localhost:5173`** dans votre navigateur.

---

## Tests Unitaires (JUnit 5 + Mockito)

Pour exécuter la suite de tests unitaires (9 tests rapides en mémoire sans modifier la base MySQL) :
```powershell
cd backend
.\mvnw.cmd test
```
Ou dans **STS** : clic droit sur `src/test/java/tn/devtec/stages/service` → **Run As → JUnit Test**.

- `CandidatureScoreCalculatorTest` : vérification du calcul du score pondéré (`100%`, partiel `70%`, `0%`, compétences hors projet ignorées).
- `AdminCompteServiceTest` : unicité email/login, rejet du téléphone `00000000`, protection de suppression d'un Mentor encadrant des projets.
- `QrCodeServiceTest` : génération et validation d'un code QR PNG stylisé (`320×320`).

---

## Principaux Endpoints API

| Groupe | Méthode & Route | Description |
| :--- | :--- | :--- |
| **Auth / Public** | `POST /api/auth/login` | Authentification JWT (`ADMIN`, `RH`, `MENTOR`) |
| | `GET /api/public/projets` | Liste des offres ouvertes aux candidats |
| | `POST /api/public/candidatures` | Dépôt d'une candidature + calcul score + email confirmation |
| **Admin** | `GET / POST / PUT / DELETE /api/admin/comptes` | CRUD complet des comptes RH & Mentors |
| | `PATCH /api/admin/comptes/{id}/toggle` | Activer / désactiver un compte |
| | `PATCH /api/admin/comptes/me/password` | Modifier le mot de passe Administrateur |
| **Mentor** | `GET / POST / PUT / DELETE /api/mentor/projets` | Gestion des offres de stage par session |
| | `POST /api/mentor/competences` | Ajouter une nouvelle compétence au référentiel |
| | `GET /api/mentor/taches/catalogue` | Catalogue persistant des tâches modèles |
| | `POST / PATCH / DELETE /api/mentor/.../taches` | Gestion & suivi d'avancement des tâches |
| **Agent RH** | `GET /api/rh/stats` & `GET /api/rh/projets` | Statistiques RH et classement par projet |
| | `PATCH /api/rh/projets/{id}/cloturer` | Clôture + sélection automatique + emails & QR Code |
| | `PATCH /api/rh/projets/{id}/date-limite` | Ajuster la date limite d'une offre ouverte |
| | `GET / PUT / DELETE /api/rh/candidatures` | Suivi, édition et nettoyage des stagiaires |
| | `GET / POST / DELETE /api/rh/conventions` | Génération (`CONV-AAAA-MM-SEQ`), consultation et annulation |
| | `GET / PUT /api/rh/mentors` | Suivi de charge et édition du profil/spécialité des Mentors |

---

## Captures d'Écran

> Placez vos captures d'écran dans le dossier `docs/screenshots/` avec les noms ci-dessous pour les afficher automatiquement sur GitHub.

| Page | Aperçu |
| :--- | :--- |
| **Page de Connexion** (`/`) | ![Page de Connexion](docs/screenshots/login.png) |
| **Portail Candidat** (`/stages`) | ![Portail Candidat](docs/screenshots/stages.png) |
| **Espace Administrateur** (`/admin`) | ![Espace Administrateur](docs/screenshots/admin.png) |
| **Espace Mentor** (`/mentor`) | ![Espace Mentor](docs/screenshots/mentor.png) |
| **Espace Agent RH** (`/rh`) | ![Espace Agent RH](docs/screenshots/rh.png) |
| **Email d'acceptation & QR Code** | ![Email QR Code](docs/screenshots/email-qrcode.png) |

---

## Contexte & Auteur

- **Projet :** Projet de Fin d'Études (PFE) — Gestion des Stages & PFE
- **Entreprise d'accueil :** DevTec
- **Réalisé par :** *[Votre Nom & Prénom]*
- **Établissement :** *[Votre Université / Institut]*
- **Encadrant :** *[Nom de l'encadrant]*
- **Année universitaire :** *2025 / 2026*
