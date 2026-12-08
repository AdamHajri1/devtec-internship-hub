import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const STATUTS_TACHE = [
  { value: "A_FAIRE", label: "À faire" },
  { value: "EN_COURS", label: "En cours" },
  { value: "TERMINEE", label: "Terminée" },
];

const DEFAULT_TACHES = [
  "Étude de l'existant et analyse des besoins",
  "Conception UML et modélisation de la base de données",
  "Maquettage UI/UX des interfaces",
  "Initialisation de l'architecture Backend & Frontend",
  "Développement des API REST et sécurité JWT",
  "Intégration des interfaces Frontend",
  "Tests unitaires, tests d'intégration et validation",
  "Déploiement et documentation technique",
  "Rédaction du rapport de stage et préparation de la soutenance",
];

const CUSTOM_TASKS_STORAGE_KEY = "devtec_saved_taches";

const STATUT_CAND_BADGE = {
  EN_ATTENTE: "badge-warning",
  ACCEPTEE: "badge-success",
  REFUSEE: "badge-danger",
};

const STATUT_CAND_LABEL = {
  EN_ATTENTE: "En attente",
  ACCEPTEE: "Retenu (Auto)",
  REFUSEE: "Refusé (Auto)",
};

function getLocalTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getDefaultSessionAndYear() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  // Si on est déjà après le 1er Juin -> prochaine session = Janvier année suivante
  if (month >= 6) {
    return { session: "JANVIER", annee: year + 1 };
  }
  // Si on est entre le 2 Janvier et le 31 Mai -> prochaine session = Juin même année
  if (month > 1 || now.getDate() > 1) {
    return { session: "JUIN", annee: year };
  }
  return { session: "JANVIER", annee: year };
}

function computeSessionDates(session, annee) {
  const y = Number(annee);
  if (session === "JUIN") {
    return {
      dateDebut: `${y}-06-01`,
      dateFin: `${y}-08-31`,
      moisRecrutement: 6,
      anneeRecrutement: y,
      label: `Session Juin ${y} (01 Juin → 31 Août)`,
    };
  }
  return {
    dateDebut: `${y}-01-01`,
    dateFin: `${y}-05-31`,
    moisRecrutement: 1,
    anneeRecrutement: y,
    label: `Session Janvier ${y} (01 Janv → 31 Mai)`,
  };
}

function getSessionLabel(p) {
  if (p.moisRecrutement === 6 || (p.dateDebut && p.dateDebut.includes("-06-"))) {
    return `Session Juin ${p.anneeRecrutement || p.dateDebut?.slice(0, 4)}`;
  }
  if (p.moisRecrutement === 1 || (p.dateDebut && p.dateDebut.includes("-01-"))) {
    return `Session Janvier ${p.anneeRecrutement || p.dateDebut?.slice(0, 4)}`;
  }
  return `${p.dateDebut} → ${p.dateFin}`;
}

function buildInitialForm() {
  const { session, annee } = getDefaultSessionAndYear();
  return {
    titre: "",
    session,
    annee,
    dateLimiteCandidature: "",
    nbStagiairesMax: 1,
    scoreMinimal: 50,
    objectifs: "",
    niveauIds: [],
    competences: [],
  };
}

export default function MentorDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [projets, setProjets] = useState([]);
  const [niveaux, setNiveaux] = useState([]);
  const [competencesRef, setCompetencesRef] = useState([]);
  const [activeTab, setActiveTab] = useState("projets");

  const [form, setForm] = useState(buildInitialForm);
  const [editingProjet, setEditingProjet] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Skills picker + Custom skill creation
  const [selectedCompId, setSelectedCompId] = useState("");
  const [selectedPoids, setSelectedPoids] = useState(3);
  const [addingCustomComp, setAddingCustomComp] = useState(false);
  const [customCompName, setCustomCompName] = useState("");
  const [creatingComp, setCreatingComp] = useState(false);

  // Tasks & inline deadline edit
  const [newTaskLabels, setNewTaskLabels] = useState({});
  const [customTaskMode, setCustomTaskMode] = useState({});
  const [savedTaches, setSavedTaches] = useState(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_TASKS_STORAGE_KEY);
      const custom = raw ? JSON.parse(raw) : [];
      return Array.from(new Set([...DEFAULT_TACHES, ...custom]));
    } catch {
      return DEFAULT_TACHES;
    }
  });
  const [editingDeadlineId, setEditingDeadlineId] = useState(null);
  const [deadlineDraft, setDeadlineDraft] = useState("");
  const [savingDeadline, setSavingDeadline] = useState(false);

  // Search & filter on "Mes projets"
  const [projectSearch, setProjectSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("ALL");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const todayStr = getLocalTodayIso();
  const currentYear = new Date().getFullYear();
  const yearOptions = [currentYear, currentYear + 1, currentYear + 2, currentYear + 3];

  const sessionDates = useMemo(
    () => computeSessionDates(form.session, form.annee),
    [form.session, form.annee]
  );

  const allSavedTaches = useMemo(() => {
    const map = new Map();
    for (const t of savedTaches) {
      if (t && t.trim()) map.set(t.trim().toLowerCase(), t.trim());
    }
    for (const p of projets) {
      for (const t of p.taches || []) {
        if (t.libelle && t.libelle.trim()) {
          const clean = t.libelle.trim();
          if (!map.has(clean.toLowerCase())) {
            map.set(clean.toLowerCase(), clean);
          }
        }
      }
    }
    return Array.from(map.values());
  }, [savedTaches, projets]);

  const isEditMode = editingProjet !== null;
  const editHasCandidatures = isEditMode && Number(editingProjet.nbCandidatures || 0) > 0;

  const fetchProjets = async () => {
    try {
      const { data } = await api.get("/mentor/projets");
      setProjets(data);
    } catch {
      setError("Impossible de charger vos projets.");
    }
  };

  useEffect(() => {
    let ignore = false;

    const loadInitialData = async () => {
      try {
        const [projetsRes, niveauxRes, compRes, tacheCatRes] = await Promise.all([
          api.get("/mentor/projets"),
          api.get("/public/niveaux"),
          api.get("/public/competences"),
          api.get("/mentor/taches/catalogue").catch(() => ({ data: [] })),
        ]);
        if (!ignore) {
          setProjets(projetsRes.data);
          setNiveaux(niveauxRes.data);
          setCompetencesRef(compRes.data);
          if (Array.isArray(tacheCatRes.data) && tacheCatRes.data.length > 0) {
            setSavedTaches((prev) =>
              Array.from(new Set([...prev, ...tacheCatRes.data]))
            );
          }
        }
      } catch {
        if (!ignore) setError("Erreur lors du chargement des données.");
      }
    };

    loadInitialData();

    return () => {
      ignore = true;
    };
  }, []);

  const filteredProjets = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    return projets.filter((p) => {
      if (projectFilter === "OPEN" && p.cloture) return false;
      if (projectFilter === "CLOSED" && !p.cloture) return false;
      if (!q) return true;
      const hay = [
        p.titre,
        p.objectifs,
        getSessionLabel(p),
        ...(p.competences || []).map((c) => c.libelle),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [projets, projectSearch, projectFilter]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleToggleNiveau = (id) => {
    if (editHasCandidatures) return;
    setForm((prev) => {
      const exists = prev.niveauIds.includes(id);
      return {
        ...prev,
        niveauIds: exists
          ? prev.niveauIds.filter((n) => n !== id)
          : [...prev.niveauIds, id],
      };
    });
  };

  const handleAddCompetence = () => {
    if (!selectedCompId) return;
    if (selectedCompId === "__ADD_CUSTOM__") {
      setAddingCustomComp(true);
      setCustomCompName("");
      return;
    }
    const compId = Number(selectedCompId);
    if (form.competences.some((c) => c.competenceId === compId)) return;

    const poidsNum = Math.min(5, Math.max(1, Number(selectedPoids) || 1));

    setForm((prev) => ({
      ...prev,
      competences: [
        ...prev.competences,
        { competenceId: compId, poids: poidsNum },
      ],
    }));
    setSelectedCompId("");
    setSelectedPoids(3);
  };

  const handleCreateCustomCompetence = async () => {
    const clean = customCompName.trim().replace(/\s+/g, " ");
    if (clean.length < 2 || clean.length > 50 || !/\p{L}/u.test(clean)) {
      setError(
        "La compétence doit contenir entre 2 et 50 caractères avec au moins une lettre."
      );
      return;
    }

    setError("");
    setCreatingComp(true);
    try {
      const { data } = await api.post("/mentor/competences", { libelle: clean });
      setCompetencesRef((prev) =>
        prev.some((c) => c.id === data.id) ? prev : [...prev, data]
      );
      const poidsNum = Math.min(5, Math.max(1, Number(selectedPoids) || 1));
      setForm((prev) =>
        prev.competences.some((c) => c.competenceId === data.id)
          ? prev
          : {
              ...prev,
              competences: [
                ...prev.competences,
                { competenceId: data.id, poids: poidsNum },
              ],
            }
      );
      setCustomCompName("");
      setAddingCustomComp(false);
      setSelectedCompId("");
      setSelectedPoids(3);
      setMessage(`Compétence "${data.libelle}" ajoutée au référentiel et sélectionnée.`);
    } catch (err) {
      const status = err.response?.status;
      const serverMsg = err.response?.data?.message || err.response?.data?.error;
      setError(
        serverMsg
          ? `${serverMsg}${status ? ` (HTTP ${status})` : ""}`
          : status === 404 || status === 405
          ? `Route /api/mentor/competences introuvable (HTTP ${status}) : faites F5 (Refresh) sur le projet backend dans STS puis redémarrez Spring Boot.`
          : status === 401 || status === 403
          ? `Accès refusé (HTTP ${status}) : reconnectez-vous avec votre compte Mentor.`
          : `Impossible de créer cette compétence (${status ? `HTTP ${status}` : err.message || "serveur injoignable"}).`
      );
    } finally {
      setCreatingComp(false);
    }
  };

  const handleRemoveCompetence = (compId) => {
    setForm((prev) => ({
      ...prev,
      competences: prev.competences.filter((c) => c.competenceId !== compId),
    }));
  };

  const startEditProjet = (p) => {
    setError("");
    setMessage("");
    const session =
      p.moisRecrutement === 6 || (p.dateDebut && p.dateDebut.includes("-06-"))
        ? "JUIN"
        : "JANVIER";
    const annee =
      p.anneeRecrutement ||
      Number(p.dateDebut?.slice(0, 4)) ||
      currentYear + 1;

    setEditingProjet(p);
    setActiveTab("form");
    setForm({
      titre: p.titre || "",
      session,
      annee,
      dateLimiteCandidature: p.dateLimiteCandidature || "",
      nbStagiairesMax: p.nbStagiairesMax || 1,
      scoreMinimal: p.scoreMinimal ?? 50,
      objectifs: p.objectifs || "",
      niveauIds: (p.niveaux || []).map((n) => n.id),
      competences: (p.competences || []).map((c) => ({
        competenceId: c.competenceId,
        poids: c.poids,
      })),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEditProjet = () => {
    setEditingProjet(null);
    setForm(buildInitialForm());
    setAddingCustomComp(false);
    setCustomCompName("");
    setError("");
    setActiveTab("projets");
  };

  const handleSubmitProjet = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (form.titre.trim().length < 5) {
      setError("Le titre du projet doit contenir au moins 5 caractères.");
      return;
    }
    if (form.objectifs.trim().length < 10) {
      setError(
        "Les objectifs du stage doivent contenir au moins 10 caractères."
      );
      return;
    }
    if (sessionDates.dateDebut < todayStr) {
      setError(
        `La ${sessionDates.label} a déjà commencé. Veuillez choisir une session à venir.`
      );
      return;
    }
    if (!form.dateLimiteCandidature) {
      setError("La date limite de candidature est obligatoire.");
      return;
    }
    if (form.dateLimiteCandidature < todayStr) {
      setError(
        "La date limite de candidature ne peut pas être avant aujourd'hui."
      );
      return;
    }
    if (form.dateLimiteCandidature > sessionDates.dateDebut) {
      setError(
        `La date limite de candidature ne peut pas dépasser la date de début de la session (${sessionDates.dateDebut}).`
      );
      return;
    }

    const nbMax = Number(form.nbStagiairesMax);
    if (!Number.isInteger(nbMax) || nbMax < 1 || nbMax > 20) {
      setError(
        "Le nombre maximal de stagiaires doit être compris entre 1 et 20."
      );
      return;
    }

    const scoreMin = Number(form.scoreMinimal);
    if (!Number.isInteger(scoreMin) || scoreMin < 1 || scoreMin > 100) {
      setError(
        "Le score minimal de compatibilité doit être compris entre 1% et 100%."
      );
      return;
    }

    if (form.niveauIds.length === 0) {
      setError("Veuillez cocher au moins un niveau d'études requis.");
      return;
    }

    if (form.competences.length === 0) {
      setError(
        "Veuillez ajouter au moins une compétence pondérée pour permettre le tri automatique."
      );
      return;
    }

    const payload = {
      titre: form.titre.trim(),
      dateDebut: sessionDates.dateDebut,
      dateFin: sessionDates.dateFin,
      dateLimiteCandidature: form.dateLimiteCandidature,
      moisRecrutement: sessionDates.moisRecrutement,
      anneeRecrutement: sessionDates.anneeRecrutement,
      nbStagiairesMax: nbMax,
      scoreMinimal: scoreMin,
      objectifs: form.objectifs.trim(),
      niveauIds: form.niveauIds,
      competences: form.competences,
    };

    setSubmitting(true);
    try {
      if (isEditMode) {
        await api.put(`/mentor/projets/${editingProjet.id}`, payload);
        setMessage(`Projet "${payload.titre}" mis à jour avec succès.`);
        setEditingProjet(null);
      } else {
        await api.post("/mentor/projets", payload);
        setMessage(
          `Offre "${payload.titre}" publiée directement pour la ${sessionDates.label} !`
        );
      }
      setForm(buildInitialForm());
      setAddingCustomComp(false);
      setCustomCompName("");
      setActiveTab("projets");
      fetchProjets();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (isEditMode
            ? "Erreur lors de la modification du projet."
            : "Erreur lors de la publication du projet.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProjet = async (id) => {
    setError("");
    setMessage("");
    try {
      await api.delete(`/mentor/projets/${id}`);
      if (editingProjet?.id === id) cancelEditProjet();
      setMessage("Projet supprimé.");
      fetchProjets();
    } catch (err) {
      setError(
        err.response?.data?.message || "Impossible de supprimer ce projet."
      );
    }
  };

  const handleSaveDateLimite = async (projet) => {
    if (!deadlineDraft) return;
    if (deadlineDraft < todayStr) {
      setError("La date limite ne peut pas être avant aujourd'hui.");
      return;
    }
    if (projet.dateDebut && deadlineDraft > projet.dateDebut) {
      setError(
        `La date limite ne doit pas dépasser le début de session (${projet.dateDebut}).`
      );
      return;
    }

    setError("");
    setMessage("");
    setSavingDeadline(true);
    try {
      const { data } = await api.patch(
        `/mentor/projets/${projet.id}/date-limite`,
        { dateLimiteCandidature: deadlineDraft }
      );
      setMessage(
        `Date limite de "${data.titre}" mise à jour au ${data.dateLimiteCandidature}.`
      );
      setEditingDeadlineId(null);
      fetchProjets();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Impossible de modifier la date limite de candidature."
      );
    } finally {
      setSavingDeadline(false);
    }
  };

  const handleAddTache = async (projet) => {
    const libelle = (newTaskLabels[projet.id] || "").trim().replace(/\s+/g, " ");
    if (libelle.length < 3) {
      setError("Le libellé de la tâche doit contenir au moins 3 caractères.");
      return;
    }
    if (
      (projet.taches || []).some(
        (t) => t.libelle.toLowerCase() === libelle.toLowerCase()
      )
    ) {
      setError("Cette tâche existe déjà dans ce projet.");
      return;
    }

    setError("");
    try {
      await api.post(`/mentor/projets/${projet.id}/taches`, { libelle });
      // Enregistrer la tâche personnalisée dans la liste réutilisable
      if (
        !savedTaches.some((t) => t.toLowerCase() === libelle.toLowerCase())
      ) {
        const updated = [...savedTaches, libelle];
        setSavedTaches(updated);
        try {
          const customOnly = updated.filter((t) => !DEFAULT_TACHES.includes(t));
          localStorage.setItem(
            CUSTOM_TASKS_STORAGE_KEY,
            JSON.stringify(customOnly)
          );
        } catch {
          // Ignore storage errors
        }
      }
      setNewTaskLabels((prev) => ({ ...prev, [projet.id]: "" }));
      setCustomTaskMode((prev) => ({ ...prev, [projet.id]: false }));
      fetchProjets();
    } catch (err) {
      setError(
        err.response?.data?.message || "Erreur lors de l'ajout de la tâche."
      );
    }
  };

  const handleStatutChange = async (tacheId, statut) => {
    setError("");
    try {
      await api.patch(`/mentor/taches/${tacheId}/statut`, { statut });
      fetchProjets();
    } catch (err) {
      setError(
        err.response?.data?.message || "Impossible de modifier le statut."
      );
    }
  };

  const handleDeleteTache = async (tacheId) => {
    setError("");
    try {
      await api.delete(`/mentor/taches/${tacheId}`);
      fetchProjets();
    } catch (err) {
      setError(
        err.response?.data?.message || "Impossible de supprimer la tâche."
      );
    }
  };

  const getCompLibelle = (id) =>
    competencesRef.find((c) => c.id === id)?.libelle || `#${id}`;

  const kpis = useMemo(() => {
    const totalProjets = projets.length;
    const openProjets = projets.filter((p) => !p.cloture).length;
    const totalRetenus = projets.reduce(
      (sum, p) =>
        sum +
        (p.candidatures || []).filter((c) => c.statut === "ACCEPTEE").length,
      0
    );
    const allTasksTotal = projets.reduce(
      (sum, p) => sum + (p.taches || []).length,
      0
    );
    const doneTasksTotal = projets.reduce(
      (sum, p) =>
        sum + (p.taches || []).filter((t) => t.statut === "TERMINEE").length,
      0
    );
    const globalTaskPct =
      allTasksTotal > 0 ? Math.round((doneTasksTotal * 100) / allTasksTotal) : 0;
    return {
      totalProjets,
      openProjets,
      totalRetenus,
      allTasksTotal,
      doneTasksTotal,
      globalTaskPct,
    };
  }, [projets]);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="mnt-shell">
      {/* Visible Soft Drifting Violet & Sky Ambient Orbs */}
      <div className="mnt-orb mnt-orb-1" aria-hidden="true" />
      <div className="mnt-orb mnt-orb-2" aria-hidden="true" />
      <div className="mnt-orb mnt-orb-3" aria-hidden="true" />

      {/* Midnight-Violet Glass Topbar */}
      <header className="mnt-topbar">
        <div className="mnt-topbar-inner">
          <div className="adm-brand">
            <div className="mnt-logo" aria-hidden="true">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2L3 7v10l9 5 9-5V7l-9-5z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 22V12M3 7l9 5 9-5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="adm-brand-text">
              <div className="adm-brand-row">
                <h1 className="adm-brand-title">DevTec</h1>
                <span className="mnt-brand-pill">Espace Mentor</span>
              </div>
              <p className="adm-brand-sub">
                Sujets de stage par session, suivi des candidats &amp; tâches
              </p>
            </div>
          </div>

          <div className="adm-topbar-actions">
            <div className="adm-user-chip">
              <span className="adm-online-dot" aria-hidden="true" />
              <span>{user?.login || "mentor"}</span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="adm-top-btn adm-top-btn-logout"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Déconnexion</span>
            </button>
          </div>
        </div>
      </header>

      {/* Animated Violet-Indigo-Cyan Hero Banner + SVG Code/Tasks Graphic */}
      <section className="mnt-hero">
        <div className="mnt-hero-aurora" aria-hidden="true" />
        <div className="mnt-hero-grid" aria-hidden="true" />

        <div className="mnt-hero-inner">
          <div className="adm-fade-1">
            <span className="mnt-hero-tag">
              <span className="mnt-hero-dot" />
              Encadrement Technique &amp; Projets PFE
            </span>
            <h2 className="mnt-hero-title">
              Atelier{" "}
              <span className="mnt-hero-gradient">Mentor &amp; Projets</span>
            </h2>
            <p className="mnt-hero-desc">
              Proposez vos sujets sur les sessions Janvier ou Juin, définissez
              les compétences pondérées et pilotez l&apos;avancement des tâches
              de vos stagiaires en toute simplicité.
            </p>
          </div>

          <div className="mnt-hero-graphic" aria-hidden="true">
            <svg
              className="adm-hero-svg"
              viewBox="0 0 320 150"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <linearGradient id="mntGradViolet" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#c084fc" />
                  <stop offset="100%" stopColor="#38bdf8" />
                </linearGradient>
                <linearGradient id="mntGradCyan" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>

              <ellipse
                cx="162"
                cy="78"
                rx="122"
                ry="50"
                stroke="rgba(196, 181, 253, 0.22)"
                strokeWidth="1.2"
                strokeDasharray="4 6"
              />
              <path
                className="adm-svg-flow"
                d="M54 50 C100 50, 118 76, 160 76 C204 76, 224 44, 268 44"
                stroke="url(#mntGradViolet)"
                strokeWidth="2.2"
                strokeDasharray="6 5"
              />
              <path
                className="adm-svg-flow"
                d="M258 114 C216 114, 200 84, 160 82"
                stroke="url(#mntGradCyan)"
                strokeWidth="2"
                strokeDasharray="5 5"
              />

              {/* Central Code & Tasks Card */}
              <g className="adm-svg-float-main">
                <rect
                  x="114"
                  y="34"
                  width="92"
                  height="80"
                  rx="16"
                  fill="rgba(15, 23, 42, 0.84)"
                  stroke="url(#mntGradViolet)"
                  strokeWidth="1.8"
                />
                <circle cx="129" cy="48" r="3" fill="#f472b6" />
                <circle cx="139" cy="48" r="3" fill="#fbbf24" />
                <circle cx="149" cy="48" r="3" fill="#34d399" />
                <rect x="126" y="62" width="46" height="6" rx="3" fill="#c084fc" />
                <rect x="126" y="75" width="66" height="6" rx="3" fill="#38bdf8" />
                <rect x="126" y="88" width="54" height="6" rx="3" fill="#34d399" />
                <rect x="126" y="100" width="32" height="5" rx="2.5" fill="rgba(226, 232, 240, 0.55)" />
              </g>

              {/* Floating Session Badge */}
              <g className="adm-svg-float-1">
                <rect
                  x="22"
                  y="32"
                  width="64"
                  height="36"
                  rx="11"
                  fill="rgba(15, 23, 42, 0.8)"
                  stroke="rgba(192, 132, 252, 0.5)"
                  strokeWidth="1.4"
                />
                <circle cx="39" cy="50" r="5" fill="#c084fc" />
                <rect x="50" y="47" width="26" height="6" rx="3" fill="rgba(233, 213, 255, 0.82)" />
              </g>

              {/* Floating Checklist Done Node */}
              <g className="adm-svg-float-2">
                <rect
                  x="234"
                  y="26"
                  width="64"
                  height="36"
                  rx="11"
                  fill="rgba(15, 23, 42, 0.8)"
                  stroke="rgba(56, 189, 248, 0.5)"
                  strokeWidth="1.4"
                />
                <path
                  d="M248 44l4 4 8-8"
                  stroke="#34d399"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="264" y="41" width="24" height="6" rx="3" fill="rgba(224, 242, 254, 0.8)" />
              </g>

              {/* Floating Skill Node */}
              <g className="adm-svg-float-1">
                <rect
                  x="228"
                  y="98"
                  width="68"
                  height="32"
                  rx="11"
                  fill="rgba(15, 23, 42, 0.8)"
                  stroke="rgba(52, 211, 153, 0.5)"
                  strokeWidth="1.4"
                />
                <circle cx="244" cy="114" r="4.5" fill="#34d399" />
                <rect x="255" y="111" width="30" height="6" rx="3" fill="rgba(209, 250, 229, 0.82)" />
              </g>
            </svg>
          </div>
        </div>
      </section>

      <main className="mnt-main">
        {/* 4 Overlapping Frosted KPI Cards */}
        <section className="mnt-kpi-grid adm-fade-1" aria-label="Indicateurs Mentor">
          <button
            type="button"
            className="mnt-kpi-card mnt-kpi-1"
            onClick={() => {
              setActiveTab("projets");
              setProjectFilter("ALL");
            }}
          >
            <div className="mnt-kpi-icon mnt-icon-violet" aria-hidden="true">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12 2 2 7 12 12 22 7 12 2" />
                <polyline points="2 17 12 22 22 17" />
                <polyline points="2 12 12 17 22 12" />
              </svg>
            </div>
            <div className="adm-kpi-info">
              <span className="adm-kpi-label">Mes Projets</span>
              <span className="adm-kpi-value">{kpis.totalProjets}</span>
              <span className="adm-kpi-hint">Voir tous</span>
            </div>
          </button>

          <button
            type="button"
            className="mnt-kpi-card mnt-kpi-2"
            onClick={() => {
              setActiveTab("projets");
              setProjectFilter("OPEN");
            }}
          >
            <div className="mnt-kpi-icon mnt-icon-sky" aria-hidden="true">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div className="adm-kpi-info">
              <span className="adm-kpi-label">Offres Ouvertes</span>
              <span className="adm-kpi-value">{kpis.openProjets}</span>
              <span className="adm-kpi-hint">En recrutement</span>
            </div>
          </button>

          <button
            type="button"
            className="mnt-kpi-card mnt-kpi-3"
            onClick={() => {
              setActiveTab("projets");
              setProjectFilter("CLOSED");
            }}
          >
            <div className="mnt-kpi-icon mnt-icon-emerald" aria-hidden="true">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <polyline points="16 11 18 13 22 9" />
              </svg>
            </div>
            <div className="adm-kpi-info">
              <span className="adm-kpi-label">Stagiaires Retenus</span>
              <span className="adm-kpi-value">{kpis.totalRetenus}</span>
              <span className="adm-kpi-hint">Projets clôturés</span>
            </div>
          </button>

          <button
            type="button"
            className="mnt-kpi-card mnt-kpi-4"
            onClick={() => setActiveTab("projets")}
          >
            <div className="mnt-kpi-icon mnt-icon-amber" aria-hidden="true">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 11 12 14 22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            </div>
            <div className="adm-kpi-info">
              <span className="adm-kpi-label">Avancement Tâches</span>
              <span className="adm-kpi-value">{kpis.globalTaskPct}%</span>
              <span className="adm-kpi-hint">
                {kpis.doneTasksTotal}/{kpis.allTasksTotal} terminées
              </span>
            </div>
          </button>
        </section>

        {/* Clean 2-Tab Pill Navigation + Quick Publish Button */}
        <div className="mnt-nav-bar adm-fade-2">
          <div className="mnt-tabs">
            <button
              type="button"
              className={`mnt-tab-btn ${activeTab === "projets" ? "active" : ""}`}
              onClick={() => setActiveTab("projets")}
            >
              Mes Projets &amp; Tâches ({projets.length})
            </button>
            <button
              type="button"
              className={`mnt-tab-btn ${activeTab === "form" ? "active" : ""}`}
              onClick={() => {
                if (activeTab !== "form") {
                  setEditingProjet(null);
                  setForm(buildInitialForm());
                }
                setActiveTab("form");
              }}
            >
              {isEditMode ? "Modifier le projet" : "+ Publier une offre"}
            </button>
          </div>

          {activeTab === "projets" && (
            <button
              type="button"
              className="mnt-btn-gradient"
              onClick={() => {
                setEditingProjet(null);
                setForm(buildInitialForm());
                setActiveTab("form");
              }}
            >
              <span>+ Nouvelle offre de stage</span>
            </button>
          )}
        </div>

        {message && <div className="alert alert-success">{message}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {/* TAB 2: Create / Edit Stage Offer */}
        {activeTab === "form" && (
        <section className={`mnt-card adm-fade-2 ${isEditMode ? "card-highlight" : ""}`}>
          <div className="section-header">
            <div>
              <h2 className="section-title">
                {isEditMode
                  ? `Modifier le projet : ${editingProjet.titre}`
                  : "Publier une nouvelle offre de stage"}
              </h2>
              <span className="muted" style={{ fontSize: "0.82rem" }}>
                {isEditMode && editHasCandidatures
                  ? "Session et niveaux verrouillés (candidats déjà inscrits). Modifier les compétences recalculera automatiquement leurs scores."
                  : "Choisissez la session (Janvier ou Juin) — dates générées automatiquement."}
              </span>
            </div>
            {isEditMode && (
              <button
                type="button"
                onClick={cancelEditProjet}
                className="btn btn-sm"
              >
                Annuler la modification
              </button>
            )}
          </div>

          <form onSubmit={handleSubmitProjet} className="form-grid-3">
            <label className="field form-full">
              <span>
                Titre du projet <span className="req-star">*</span>
              </span>
              <input
                className="input"
                name="titre"
                placeholder="Ex: Plateforme intelligente de gestion des stages"
                value={form.titre}
                onChange={handleChange}
                required
              />
            </label>

            {/* Session Choice (Janvier vs Juin) + Année */}
            <label className="field">
              <span>
                Session de stage <span className="req-star">*</span>
              </span>
              <select
                className="select"
                name="session"
                value={form.session}
                onChange={handleChange}
                disabled={editHasCandidatures}
              >
                <option value="JANVIER">Session Janvier (01 Janv → 31 Mai)</option>
                <option value="JUIN">Session Juin (01 Juin → 31 Août)</option>
              </select>
              <span className="field-hint">
                Période : <strong>{sessionDates.dateDebut}</strong> &rarr;{" "}
                <strong>{sessionDates.dateFin}</strong>
              </span>
            </label>

            <label className="field">
              <span>
                Année de la session <span className="req-star">*</span>
              </span>
              <select
                className="select"
                name="annee"
                value={form.annee}
                onChange={handleChange}
                disabled={editHasCandidatures}
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              {sessionDates.dateDebut < todayStr && (
                <span className="field-error">
                  Session déjà passée, choisissez une année/session à venir.
                </span>
              )}
            </label>

            <label className="field">
              <span>
                Date limite candidature <span className="req-star">*</span>
              </span>
              <input
                className="input"
                name="dateLimiteCandidature"
                type="date"
                min={todayStr}
                max={sessionDates.dateDebut}
                value={form.dateLimiteCandidature}
                onChange={handleChange}
                required
              />
              <span className="field-hint">
                Entre aujourd&apos;hui et le début ({sessionDates.dateDebut}).
              </span>
            </label>

            <label className="field">
              <span>
                Nombre max de stagiaires <span className="req-star">*</span>
              </span>
              <input
                className="input"
                name="nbStagiairesMax"
                type="number"
                min="1"
                max="20"
                value={form.nbStagiairesMax}
                onChange={handleChange}
                required
              />
              <span className="field-hint">Places disponibles (1 à 20).</span>
            </label>

            <label className="field">
              <span>
                Score minimal requis (%) <span className="req-star">*</span>
              </span>
              <input
                className="input"
                name="scoreMinimal"
                type="number"
                min="1"
                max="100"
                value={form.scoreMinimal}
                onChange={handleChange}
                required
              />
              <span className="field-hint">
                En dessous de ce score %, refus automatique.
              </span>
            </label>

            <div className="field">
              <span>Récapitulatif Session</span>
              <div
                className="input"
                style={{
                  background: "var(--surface-muted)",
                  fontWeight: 600,
                  fontSize: "0.84rem",
                }}
              >
                {sessionDates.label}
              </div>
            </div>

            <label className="field form-full">
              <span>
                Objectifs du stage <span className="req-star">*</span>
              </span>
              <textarea
                className="textarea"
                name="objectifs"
                placeholder="Décrivez les objectifs et livrables attendus (min. 10 caractères)..."
                rows="3"
                value={form.objectifs}
                onChange={handleChange}
                required
              />
            </label>

            <div className="form-full">
              <span className="field">
                <span>
                  Niveaux d&apos;études acceptés{" "}
                  <span className="req-star">*</span>
                </span>
              </span>
              <div className="checkbox-group">
                {niveaux.map((n) => (
                  <label key={n.id} className="checkbox-pill">
                    <input
                      type="checkbox"
                      disabled={editHasCandidatures}
                      checked={form.niveauIds.includes(n.id)}
                      onChange={() => handleToggleNiveau(n.id)}
                    />
                    {n.niveau}
                  </label>
                ))}
              </div>
            </div>

            {/* Compétences & Poids + Ajout d'une nouvelle compétence hors liste */}
            <div className="form-full">
              <div className="field-label-row">
                <span className="field">
                  <span>
                    Compétences &amp; Poids (1 à 5){" "}
                    <span className="req-star">*</span>
                  </span>
                </span>
                <button
                  type="button"
                  className="adm-spec-link"
                  onClick={() => {
                    setAddingCustomComp((v) => !v);
                    setCustomCompName("");
                  }}
                >
                  {addingCustomComp
                    ? "← Choisir dans la liste"
                    : "+ Nouvelle compétence"}
                </button>
              </div>

              {addingCustomComp ? (
                  <div className="inline-row" style={{ marginTop: 6 }}>
                    <input
                      className="input"
                      type="text"
                      maxLength={50}
                      placeholder="Ex: Docker, Flutter, Next.js, C#..."
                      value={customCompName}
                      onChange={(e) => setCustomCompName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleCreateCustomCompetence();
                        }
                      }}
                      autoFocus
                    />
                    <input
                      className="input"
                      type="number"
                      min="1"
                      max="5"
                      value={selectedPoids}
                      onChange={(e) => setSelectedPoids(e.target.value)}
                      style={{ width: 88 }}
                      title="Poids d'importance (1 à 5)"
                    />
                    <button
                      type="button"
                      disabled={creatingComp}
                      onClick={handleCreateCustomCompetence}
                      className="btn btn-primary"
                      style={{ whiteSpace: "nowrap" }}
                    >
                      {creatingComp ? "Ajout..." : "Créer & Ajouter"}
                    </button>
                  </div>
                ) : (
                  <div className="inline-row" style={{ marginTop: 6 }}>
                    <select
                      className="select"
                      value={selectedCompId}
                      onChange={(e) => {
                        if (e.target.value === "__ADD_CUSTOM__") {
                          setAddingCustomComp(true);
                          setCustomCompName("");
                          setSelectedCompId("");
                        } else {
                          setSelectedCompId(e.target.value);
                        }
                      }}
                    >
                      <option value="">-- Choisir une compétence --</option>
                      {competencesRef.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.libelle}
                        </option>
                      ))}
                      <option value="__ADD_CUSTOM__">
                        ➕ Ajouter une compétence hors liste...
                      </option>
                    </select>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      max="5"
                      value={selectedPoids}
                      onChange={(e) => setSelectedPoids(e.target.value)}
                      style={{ width: 88 }}
                      title="Poids d'importance (1 à 5)"
                    />
                    <button
                      type="button"
                      onClick={handleAddCompetence}
                      className="btn"
                    >
                      + Ajouter
                    </button>
                  </div>
                )}

              {form.competences.length > 0 && (
                <div className="chip-list">
                  {form.competences.map((cp) => (
                    <span key={cp.competenceId} className="chip">
                      {getCompLibelle(cp.competenceId)} (poids {cp.poids})
                      <button
                        type="button"
                        className="chip-remove"
                        onClick={() =>
                          handleRemoveCompetence(cp.competenceId)
                        }
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="form-full action-group">
              <button
                type="submit"
                disabled={submitting}
                className="mnt-btn-gradient"
              >
                {submitting
                  ? "Enregistrement..."
                  : isEditMode
                  ? "Enregistrer les modifications"
                  : "Publier l'offre de stage"}
              </button>
              {isEditMode && (
                <button
                  type="button"
                  onClick={cancelEditProjet}
                  className="btn"
                >
                  Annuler
                </button>
              )}
            </div>
          </form>
        </section>
        )}

        {/* TAB 1: Mentor's Projects List with Search & Filter */}
        {activeTab === "projets" && (
        <section className="stack adm-fade-3">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <h2 className="section-title">
              Mes projets ({filteredProjets.length}
              {projectSearch || projectFilter !== "ALL"
                ? ` sur ${projets.length}`
                : ""}
              )
            </h2>
          </div>

          <div
            className="filter-bar"
            style={{ gridTemplateColumns: "2fr 1fr auto", marginBottom: 4 }}
          >
            <input
              className="input"
              type="search"
              placeholder="Rechercher par titre, session, objectifs ou compétence..."
              value={projectSearch}
              onChange={(e) => setProjectSearch(e.target.value)}
            />
            <select
              className="select"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
            >
              <option value="ALL">Tous mes projets</option>
              <option value="OPEN">Ouverts aux candidatures</option>
              <option value="CLOSED">Clôturés</option>
            </select>
            {(projectSearch || projectFilter !== "ALL") && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setProjectSearch("");
                  setProjectFilter("ALL");
                }}
              >
                Réinitialiser
              </button>
            )}
          </div>

          {filteredProjets.length === 0 ? (
            <div className="empty-state">
              {projectSearch || projectFilter !== "ALL"
                ? "Aucun projet ne correspond à votre filtre."
                : "Aucun projet créé pour le moment."}
            </div>
          ) : (
            filteredProjets.map((p) => {
              const canDelete =
                !p.cloture && Number(p.nbCandidatures || 0) === 0;
              const cands = p.candidatures || [];
              const acceptedCount = cands.filter(
                (c) => c.statut === "ACCEPTEE"
              ).length;
              const totalTasks = (p.taches || []).length;
              const doneTasks = (p.taches || []).filter(
                (t) => t.statut === "TERMINEE"
              ).length;
              const taskPct =
                totalTasks > 0 ? Math.round((doneTasks * 100) / totalTasks) : 0;

              return (
                <article
                  key={p.id}
                  className={`mnt-card mnt-project-card ${
                    p.cloture ? "mnt-project-card-closed" : ""
                  }`}
                >
                  <div className="section-header">
                    <div className="inline-row" style={{ flexWrap: "wrap" }}>
                      <h3 className="section-title">{p.titre}</h3>
                      <span className="badge badge-warning">
                        {getSessionLabel(p)}
                      </span>
                      {p.cloture ? (
                        <span className="badge badge-info">
                          ✓ Clôturé par RH &bull; {acceptedCount}/
                          {p.nbStagiairesMax} retenu(s)
                        </span>
                      ) : (
                        <span className="badge badge-success">
                          Ouvert ({p.nbCandidatures || 0} candidature(s))
                        </span>
                      )}
                    </div>

                    <div className="action-group">
                      {!p.cloture && (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditProjet(p)}
                            className="btn btn-link btn-sm"
                          >
                            Modifier
                          </button>

                          {editingDeadlineId === p.id ? (
                            <div className="inline-row" style={{ gap: 6 }}>
                              <input
                                className="input"
                                type="date"
                                min={todayStr}
                                max={p.dateDebut || undefined}
                                value={deadlineDraft}
                                onChange={(e) =>
                                  setDeadlineDraft(e.target.value)
                                }
                                style={{
                                  padding: "5px 8px",
                                  fontSize: "0.82rem",
                                  width: 148,
                                }}
                              />
                              <button
                                type="button"
                                disabled={savingDeadline}
                                onClick={() => handleSaveDateLimite(p)}
                                className="btn btn-primary btn-sm"
                              >
                                {savingDeadline ? "..." : "OK"}
                              </button>
                              <button
                                type="button"
                                disabled={savingDeadline}
                                onClick={() => setEditingDeadlineId(null)}
                                className="btn btn-sm"
                              >
                                Annuler
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDeadlineId(p.id);
                                setDeadlineDraft(
                                  p.dateLimiteCandidature || todayStr
                                );
                              }}
                              className="btn btn-sm"
                            >
                              Date limite
                            </button>
                          )}
                        </>
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteProjet(p.id)}
                          className="btn btn-danger btn-sm"
                        >
                          Supprimer
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mnt-meta-pills">
                    <span className="mnt-meta-pill">
                      📅 {p.dateDebut} &rarr; {p.dateFin}
                    </span>
                    <span className="mnt-meta-pill">
                      ⏳ Limite : {p.dateLimiteCandidature || "—"}
                    </span>
                    <span className="mnt-meta-pill">
                      👥 Max {p.nbStagiairesMax} place(s)
                    </span>
                    <span className="mnt-meta-pill">
                      🎯 Score min : {p.scoreMinimal}%
                    </span>
                  </div>

                  <p style={{ margin: "0 0 12px" }}>{p.objectifs}</p>

                  <div className="chip-list">
                    {p.niveaux.map((n) => (
                      <span key={n.id} className="badge badge-info">
                        {n.niveau}
                      </span>
                    ))}
                    {p.competences.map((c) => (
                      <span key={c.competenceId} className="chip">
                        {c.libelle} (poids {c.poids})
                      </span>
                    ))}
                  </div>

                  {/* Automatic Selection / Ranking Preview & Final Results */}
                  <div className="task-section">
                    <strong style={{ fontSize: "0.9rem" }}>
                      {p.cloture
                        ? `Résultat de la sélection automatique (${cands.length} candidat(s))`
                        : `Classement provisoire des candidatures (${cands.length})`}
                    </strong>

                    {cands.length === 0 ? (
                      <p
                        className="muted"
                        style={{ margin: "6px 0 0", fontSize: "0.84rem" }}
                      >
                        Aucune candidature reçue pour ce projet.
                      </p>
                    ) : (
                      <div className="table-wrap" style={{ marginTop: 10 }}>
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Rang</th>
                              <th>Candidat</th>
                              <th>Niveau</th>
                              <th>Score</th>
                              <th>Statut</th>
                              <th>Détail / Motif automatique</th>
                            </tr>
                          </thead>
                          <tbody>
                            {cands.map((c) => (
                              <tr key={c.id}>
                                <td>
                                  <strong>#{c.rang || "—"}</strong>
                                </td>
                                <td>
                                  <strong>{c.nomComplet}</strong>
                                  <div
                                    className="muted"
                                    style={{ fontSize: "0.76rem" }}
                                  >
                                    {c.email}
                                  </div>
                                </td>
                                <td>{c.niveau}</td>
                                <td>
                                  <span
                                    className={`badge ${
                                      c.score >= p.scoreMinimal
                                        ? "badge-info"
                                        : "badge-danger"
                                    }`}
                                  >
                                    {c.score}%
                                  </span>
                                </td>
                                <td>
                                  <span
                                    className={`badge ${
                                      STATUT_CAND_BADGE[c.statut] || ""
                                    }`}
                                  >
                                    {STATUT_CAND_LABEL[c.statut] || c.statut}
                                  </span>
                                </td>
                                <td
                                  className="muted"
                                  style={{ fontSize: "0.8rem" }}
                                >
                                  {c.motifDecision || "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Tasks Tracking Section with Live Progress Bar */}
                  <div className="task-section">
                    <div
                      className="field-label-row"
                      style={{ marginBottom: 8 }}
                    >
                      <strong style={{ fontSize: "0.9rem" }}>
                        Tâches du stage ({doneTasks}/{totalTasks} terminées)
                      </strong>
                      <span
                        className={`badge ${
                          totalTasks > 0 && doneTasks === totalTasks
                            ? "badge-success"
                            : "badge-info"
                        }`}
                      >
                        Avancement : {taskPct}%
                      </span>
                    </div>

                    {totalTasks > 0 && (
                      <div className="mnt-progress-track">
                        <div
                          className={`mnt-progress-fill ${
                            taskPct === 100 ? "mnt-progress-done" : ""
                          }`}
                          style={{ width: `${taskPct}%` }}
                        />
                      </div>
                    )}

                    {(() => {
                      const isCustomTask = Boolean(customTaskMode[p.id]);
                      const existingLower = new Set(
                        (p.taches || []).map((t) => t.libelle.toLowerCase())
                      );
                      const availableSavedTasks = allSavedTaches.filter(
                        (t) => !existingLower.has(t.toLowerCase())
                      );

                      return (
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          <div className="field-label-row">
                            <span className="muted" style={{ fontSize: "0.78rem", fontWeight: 600 }}>
                              Ajouter une tâche
                            </span>
                            <button
                              type="button"
                              className="adm-spec-link"
                              onClick={() => {
                                setCustomTaskMode((prev) => ({
                                  ...prev,
                                  [p.id]: !isCustomTask,
                                }));
                                setNewTaskLabels((prev) => ({
                                  ...prev,
                                  [p.id]: "",
                                }));
                              }}
                            >
                              {isCustomTask
                                ? "← Choisir dans la liste"
                                : "+ Tâche personnalisée"}
                            </button>
                          </div>

                          <div className="inline-row">
                            {isCustomTask ? (
                              <input
                                className="input"
                                type="text"
                                placeholder="Saisir une nouvelle tâche (sera enregistrée dans la liste)..."
                                value={newTaskLabels[p.id] || ""}
                                onChange={(e) =>
                                  setNewTaskLabels({
                                    ...newTaskLabels,
                                    [p.id]: e.target.value,
                                  })
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleAddTache(p);
                                  }
                                }}
                                autoFocus
                              />
                            ) : (
                              <select
                                className="select"
                                value={newTaskLabels[p.id] || ""}
                                onChange={(e) => {
                                  if (e.target.value === "__ADD_CUSTOM__") {
                                    setCustomTaskMode((prev) => ({
                                      ...prev,
                                      [p.id]: true,
                                    }));
                                    setNewTaskLabels((prev) => ({
                                      ...prev,
                                      [p.id]: "",
                                    }));
                                  } else {
                                    setNewTaskLabels({
                                      ...newTaskLabels,
                                      [p.id]: e.target.value,
                                    });
                                  }
                                }}
                              >
                                <option value="">
                                  -- Choisir une tâche enregistrée --
                                </option>
                                {availableSavedTasks.map((tLabel) => (
                                  <option key={tLabel} value={tLabel}>
                                    {tLabel}
                                  </option>
                                ))}
                                <option value="__ADD_CUSTOM__">
                                  ➕ Ajouter une tâche hors liste...
                                </option>
                              </select>
                            )}
                            <button
                              type="button"
                              onClick={() => handleAddTache(p)}
                              className="btn btn-primary btn-sm"
                              style={{ whiteSpace: "nowrap" }}
                            >
                              Ajouter
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                    {totalTasks > 0 && (
                      <ul className="task-list">
                        {p.taches.map((t) => (
                          <li key={t.id} className="task-item">
                            <span
                              style={{
                                flex: 1,
                                textDecoration:
                                  t.statut === "TERMINEE"
                                    ? "line-through"
                                    : "none",
                                opacity: t.statut === "TERMINEE" ? 0.65 : 1,
                              }}
                            >
                              {t.libelle}
                            </span>
                            <select
                              className="select"
                              value={t.statut}
                              onChange={(e) =>
                                handleStatutChange(t.id, e.target.value)
                              }
                              style={{ width: 135 }}
                            >
                              {STATUTS_TACHE.map((s) => (
                                <option key={s.value} value={s.value}>
                                  {s.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleDeleteTache(t.id)}
                              className="btn btn-danger btn-sm"
                            >
                              Supprimer
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
        )}
      </main>
    </div>
  );
}
