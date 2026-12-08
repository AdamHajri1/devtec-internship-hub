import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const STATUT_BADGE = {
  EN_ATTENTE: "badge-warning",
  ACCEPTEE: "badge-success",
  REFUSEE: "badge-danger",
};

const STATUT_LABEL = {
  EN_ATTENTE: "En attente (clôture)",
  ACCEPTEE: "Retenu (Auto)",
  REFUSEE: "Refusé (Auto)",
};

const DEFAULT_SPECIALITES = [
  "Développement Full-Stack",
  "Développement Frontend (React / UI)",
  "Développement Backend (Java / Spring)",
  "Développement Mobile",
  "Data Science & Intelligence Artificielle",
  "DevOps & Cloud Computing",
  "Cybersécurité & Réseaux",
  "Design UI/UX",
  "Qualité Logicielle (QA & Tests)",
  "Base de Données & BI",
];

const CUSTOM_SPEC_STORAGE_KEY = "devtec_saved_specialites";

const NAME_REGEX = /^[\p{L}]+([ '-][\p{L}]+)*$/u;
const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_REGEX = /^\d{8}$/;

const INITIAL_STATS = {
  totalProjets: 0,
  projetsPublies: 0,
  candidaturesEnAttente: 0,
  stagiairesAcceptes: 0,
  conventionsGenerees: 0,
  totalMentors: 0,
};

function formatPhone(tel) {
  if (!tel) return "—";
  const d = String(tel).replace(/\D/g, "");
  if (d.length === 8) {
    return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`;
  }
  return tel;
}

export default function RhDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // 3 tabs matching exact RH UML Use Cases: stagiaires, conventions, mentors
  const [activeTab, setActiveTab] = useState("selection");

  // Projets & Sélection (per-project ranking + RH closure)
  const [projetToClose, setProjetToClose] = useState(null);
  const [closing, setClosing] = useState(false);
  const [editingDeadlineProjet, setEditingDeadlineProjet] = useState(null);
  const [newDeadlineDate, setNewDeadlineDate] = useState("");
  const [savingDeadline, setSavingDeadline] = useState(false);
  const [projetStatusFilter, setProjetStatusFilter] = useState("ALL");
  const [expandedProjets, setExpandedProjets] = useState({});
  const [stats, setStats] = useState(INITIAL_STATS);
  const [projets, setProjets] = useState([]);
  const [candidatures, setCandidatures] = useState([]);
  const [conventions, setConventions] = useState([]);
  const [mentors, setMentors] = useState([]);

  const [selectedConvention, setSelectedConvention] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Tab 1 (Stagiaires & Candidatures) filters
  const [stagiaireSearch, setStagiaireSearch] = useState("");
  const [filterStatut, setFilterStatut] = useState("ALL");
  const [filterProjetId, setFilterProjetId] = useState("");

  // Tab 2 (Conventions) search
  const [conventionSearch, setConventionSearch] = useState("");
  const [conventionToDelete, setConventionToDelete] = useState(null);
  const [deletingConv, setDeletingConv] = useState(false);

  // Tab 3 (Mentors) search & filters
  const [mentorSearch, setMentorSearch] = useState("");
  const [mentorSpecFilter, setMentorSpecFilter] = useState("ALL");

  // Edit Stagiaire Modal state
  const [editingStagiaire, setEditingStagiaire] = useState(null);
  const [stagiaireForm, setStagiaireForm] = useState({
    nomCandidate: "",
    prenom: "",
    email: "",
    telephone: "",
    adresse: "",
  });
  const [stagiaireFormErrors, setStagiaireFormErrors] = useState({});
  const [savingStagiaire, setSavingStagiaire] = useState(false);

  // Delete Stagiaire/Candidature confirmation modal
  const [candidatureToDelete, setCandidatureToDelete] = useState(null);
  const [deletingCand, setDeletingCand] = useState(false);

  // Edit Mentor Profile Modal state
  const [editingMentor, setEditingMentor] = useState(null);
  const [mentorForm, setMentorForm] = useState({
    nom: "",
    prenom: "",
    email: "",
    telephone: "",
    adresse: "",
    specialite: "",
  });
  const [mentorFormErrors, setMentorFormErrors] = useState({});
  const [savingMentor, setSavingMentor] = useState(false);

  // Saved Specialties shared with Admin
  const [savedSpecialites, setSavedSpecialites] = useState(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_SPEC_STORAGE_KEY);
      const custom = raw ? JSON.parse(raw) : [];
      return Array.from(new Set([...DEFAULT_SPECIALITES, ...custom]));
    } catch {
      return DEFAULT_SPECIALITES;
    }
  });
  const [addingCustomSpec, setAddingCustomSpec] = useState(false);
  const [customSpecInput, setCustomSpecInput] = useState("");

  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(now.getDate()).padStart(2, "0")}`;
  }, []);

  const allSpecialites = useMemo(() => {
    const map = new Map();
    for (const s of savedSpecialites) {
      if (s && s.trim()) map.set(s.trim().toLowerCase(), s.trim());
    }
    for (const m of mentors) {
      if (m.specialite && m.specialite.trim()) {
        const clean = m.specialite.trim();
        if (!map.has(clean.toLowerCase())) {
          map.set(clean.toLowerCase(), clean);
        }
      }
    }
    if (
      mentorForm.specialite &&
      mentorForm.specialite.trim() &&
      !addingCustomSpec
    ) {
      const clean = mentorForm.specialite.trim();
      if (!map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    }
    return Array.from(map.values());
  }, [savedSpecialites, mentors, mentorForm.specialite, addingCustomSpec]);

  const fetchStats = async () => {
    try {
      const { data } = await api.get("/rh/stats");
      setStats(data);
    } catch {
      // Keep existing stats
    }
  };

  const fetchCandidatures = async () => {
    try {
      const { data } = await api.get("/rh/candidatures");
      setCandidatures(data);
    } catch {
      setError("Impossible de charger les candidatures.");
    }
  };

  const fetchConventions = async () => {
    try {
      const { data } = await api.get("/rh/conventions");
      setConventions(data);
    } catch {
      setError("Impossible de charger les conventions.");
    }
  };

  const fetchProjets = async () => {
    try {
      const { data } = await api.get("/rh/projets");
      setProjets(data);
    } catch {
      setError("Impossible de charger les projets.");
    }
  };

  const confirmCloturerProjet = async () => {
    if (!projetToClose) return;
    setError("");
    setMessage("");
    setClosing(true);
    try {
      const { data } = await api.patch(`/rh/projets/${projetToClose.id}/cloturer`);
      const nbRetenus = (data.candidatures || []).filter(
        (c) => c.statut === "ACCEPTEE"
      ).length;
      setMessage(
        `Projet "${data.titre}" clôturé : ${nbRetenus}/${data.nbStagiairesMax} stagiaire(s) retenu(s) automatiquement.`
      );
      setProjetToClose(null);
      setExpandedProjets((prev) => ({ ...prev, [data.id]: true }));
      await Promise.all([
        fetchProjets(),
        fetchCandidatures(),
        fetchStats(),
        fetchMentors(),
      ]);
    } catch (err) {
      setError(
        err.response?.data?.message || "Impossible de clôturer ce projet."
      );
      setProjetToClose(null);
    } finally {
      setClosing(false);
    }
  };

  const openEditDeadline = (proj) => {
    setError("");
    setMessage("");
    setEditingDeadlineProjet(proj);
    setNewDeadlineDate(proj.dateLimiteCandidature || todayIso);
  };

  const handleSaveDeadline = async (e) => {
    e.preventDefault();
    if (!editingDeadlineProjet || !newDeadlineDate) return;
    setError("");
    setMessage("");
    setSavingDeadline(true);
    try {
      const { data } = await api.patch(
        `/rh/projets/${editingDeadlineProjet.id}/date-limite`,
        { dateLimiteCandidature: newDeadlineDate }
      );
      setMessage(
        `Date limite du projet "${data.titre}" mise à jour au ${data.dateLimiteCandidature}.`
      );
      setEditingDeadlineProjet(null);
      await Promise.all([fetchProjets(), fetchCandidatures()]);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Impossible de modifier la date limite de candidature."
      );
    } finally {
      setSavingDeadline(false);
    }
  };

  const fetchMentors = async () => {
    try {
      const { data } = await api.get("/rh/mentors");
      setMentors(data);
    } catch {
      setError("Impossible de charger la liste des mentors.");
    }
  };

  useEffect(() => {
    let ignore = false;

    const loadInitial = async () => {
      try {
        const [statsRes, projetsRes, candRes, convRes, mentorsRes] =
          await Promise.all([
            api.get("/rh/stats"),
            api.get("/rh/projets"),
            api.get("/rh/candidatures"),
            api.get("/rh/conventions"),
            api.get("/rh/mentors"),
          ]);
        if (!ignore) {
          setStats(statsRes.data);
          setProjets(projetsRes.data);
          setCandidatures(candRes.data);
          setConventions(convRes.data);
          setMentors(mentorsRes.data);
        }
      } catch {
        if (!ignore) {
          setError(
            "Erreur lors du chargement des données RH (vérifiez que le Backend a été redémarré)."
          );
        }
      }
    };

    loadInitial();

    return () => {
      ignore = true;
    };
  }, []);

  const conventionByCandidatureId = useMemo(
    () =>
      Object.fromEntries(conventions.map((conv) => [conv.candidatureId, conv])),
    [conventions]
  );

  const projetById = useMemo(
    () => Object.fromEntries(projets.map((p) => [p.id, p])),
    [projets]
  );

  // Filtered Stagiaires & Candidatures
  const filteredCandidatures = useMemo(() => {
    const q = stagiaireSearch.trim().toLowerCase();
    return candidatures.filter((c) => {
      if (filterStatut !== "ALL" && c.statut !== filterStatut) return false;
      if (filterProjetId && String(c.projetId) !== String(filterProjetId)) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        c.prenom,
        c.nomCandidate,
        `${c.prenom || ""} ${c.nomCandidate || ""}`,
        c.email,
        c.telephone,
        c.projetTitre,
        c.mentorNom,
        c.niveau,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [candidatures, stagiaireSearch, filterStatut, filterProjetId]);

  // Filtered Conventions
  const filteredConventions = useMemo(() => {
    const q = conventionSearch.trim().toLowerCase();
    if (!q) return conventions;
    return conventions.filter((conv) => {
      const haystack = [
        conv.numero,
        conv.stagiairePrenom,
        conv.stagiaireNom,
        `${conv.stagiairePrenom || ""} ${conv.stagiaireNom || ""}`,
        conv.stagiaireEmail,
        conv.projetTitre,
        conv.mentorNom,
        conv.niveau,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [conventions, conventionSearch]);

  // Filtered Mentors
  const filteredMentors = useMemo(() => {
    const q = mentorSearch.trim().toLowerCase();
    return mentors.filter((m) => {
      if (mentorSpecFilter !== "ALL" && m.specialite !== mentorSpecFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        m.login,
        m.prenom,
        m.nom,
        `${m.prenom || ""} ${m.nom || ""}`,
        m.email,
        m.telephone,
        m.specialite,
        ...(m.projetsTitres || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [mentors, mentorSearch, mentorSpecFilter]);

  // --- Stagiaire / Candidature Actions (Selection is 100% automatic upon Mentor closure) ---
  const openEditStagiaire = (cand) => {
    setError("");
    setMessage("");
    setStagiaireFormErrors({});
    setEditingStagiaire(cand);
    setStagiaireForm({
      nomCandidate: cand.nomCandidate || "",
      prenom: cand.prenom || "",
      email: cand.email || "",
      telephone: cand.telephone || "",
      adresse: cand.adresse || "",
    });
  };

  const validatePersonFields = (values, duplicateEmailCheck, duplicateTelCheck) => {
    const errs = {};
    const cleanNom = values.nom.trim().replace(/\s+/g, " ");
    const cleanPrenom = values.prenom.trim().replace(/\s+/g, " ");
    const cleanEmail = values.email.trim().toLowerCase();
    const cleanTel = values.telephone.trim();
    const cleanAdr = (values.adresse || "").trim().replace(/\s+/g, " ");

    if (!cleanNom || cleanNom.length < 2 || cleanNom.length > 50) {
      errs.nom = "Entre 2 et 50 caractères requis.";
    } else if (!NAME_REGEX.test(cleanNom)) {
      errs.nom = "Lettres uniquement (espaces, tirets, apostrophes autorisés).";
    }

    if (!cleanPrenom || cleanPrenom.length < 2 || cleanPrenom.length > 50) {
      errs.prenom = "Entre 2 et 50 caractères requis.";
    } else if (!NAME_REGEX.test(cleanPrenom)) {
      errs.prenom =
        "Lettres uniquement (espaces, tirets, apostrophes autorisés).";
    }

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      errs.email = "Format d'email invalide.";
    } else if (duplicateEmailCheck && duplicateEmailCheck(cleanEmail)) {
      errs.email = "Cet email est déjà utilisé.";
    }

    if (!cleanTel) {
      errs.telephone = "Le numéro de téléphone est obligatoire.";
    } else if (!PHONE_REGEX.test(cleanTel) || /^0+$/.test(cleanTel)) {
      errs.telephone = "Le téléphone doit contenir exactement 8 chiffres valides.";
    } else if (duplicateTelCheck && duplicateTelCheck(cleanTel)) {
      errs.telephone = "Ce numéro de téléphone est déjà associé à un autre mentor.";
    }

    if (cleanAdr.length > 0 && cleanAdr.length < 3) {
      errs.adresse = "Au moins 3 caractères (ou laisser vide).";
    }

    return errs;
  };

  const handleSaveStagiaire = async (e) => {
    e.preventDefault();
    if (!editingStagiaire) return;

    const errs = validatePersonFields(
      {
        nom: stagiaireForm.nomCandidate,
        prenom: stagiaireForm.prenom,
        email: stagiaireForm.email,
        telephone: stagiaireForm.telephone,
        adresse: stagiaireForm.adresse,
      },
      (cleanEmail) =>
        candidatures.some(
          (c) =>
            c.id !== editingStagiaire.id &&
            c.projetId === editingStagiaire.projetId &&
            c.email &&
            c.email.trim().toLowerCase() === cleanEmail
        ),
      null
    );

    if (Object.keys(errs).length > 0) {
      setStagiaireFormErrors(errs);
      return;
    }

    setSavingStagiaire(true);
    setStagiaireFormErrors({});
    try {
      await api.put(`/rh/candidatures/${editingStagiaire.id}`, {
        nomCandidate: stagiaireForm.nomCandidate.trim().replace(/\s+/g, " "),
        prenom: stagiaireForm.prenom.trim().replace(/\s+/g, " "),
        email: stagiaireForm.email.trim().toLowerCase(),
        telephone: stagiaireForm.telephone.trim(),
        adresse: stagiaireForm.adresse.trim().replace(/\s+/g, " ") || null,
      });
      setMessage("Informations du stagiaire mises à jour avec succès.");
      setEditingStagiaire(null);
      await Promise.all([fetchCandidatures(), fetchConventions()]);
    } catch (err) {
      setStagiaireFormErrors({
        global:
          err.response?.data?.message ||
          "Erreur lors de la modification du stagiaire.",
      });
    } finally {
      setSavingStagiaire(false);
    }
  };

  const confirmDeleteCandidature = async () => {
    if (!candidatureToDelete) return;
    setDeletingCand(true);
    setError("");
    setMessage("");
    try {
      await api.delete(`/rh/candidatures/${candidatureToDelete.id}`);
      setMessage(
        `Candidature de ${candidatureToDelete.prenom} ${candidatureToDelete.nomCandidate} supprimée.`
      );
      setCandidatureToDelete(null);
      await Promise.all([
        fetchCandidatures(),
        fetchStats(),
        fetchMentors(),
        fetchProjets(),
      ]);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Impossible de supprimer cette candidature."
      );
      setCandidatureToDelete(null);
    } finally {
      setDeletingCand(false);
    }
  };

  // --- Convention Actions ---
  const handleGenerateConvention = async (candidatureId) => {
    setError("");
    setMessage("");
    try {
      const { data } = await api.post(
        `/rh/conventions/candidature/${candidatureId}`
      );
      setMessage(`Convention ${data.numero} générée avec succès.`);
      await Promise.all([fetchConventions(), fetchStats()]);
      setSelectedConvention(data);
    } catch (err) {
      setError(
        err.response?.data?.message || "Impossible de générer la convention."
      );
    }
  };

  const confirmDeleteConvention = async () => {
    if (!conventionToDelete) return;
    setDeletingConv(true);
    setError("");
    setMessage("");
    try {
      await api.delete(`/rh/conventions/${conventionToDelete.id}`);
      if (selectedConvention?.id === conventionToDelete.id) {
        setSelectedConvention(null);
      }
      setMessage(
        `Convention ${conventionToDelete.numero} annulée et supprimée.`
      );
      setConventionToDelete(null);
      await Promise.all([
        fetchConventions(),
        fetchStats(),
        fetchCandidatures(),
        fetchProjets(),
      ]);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Impossible d'annuler cette convention."
      );
      setConventionToDelete(null);
    } finally {
      setDeletingConv(false);
    }
  };

  // --- Mentor Profile Edit Actions ---
  const openEditMentor = (mentor) => {
    setError("");
    setMessage("");
    setMentorFormErrors({});
    setAddingCustomSpec(false);
    setCustomSpecInput("");
    setEditingMentor(mentor);
    setMentorForm({
      nom: mentor.nom || "",
      prenom: mentor.prenom || "",
      email: mentor.email || "",
      telephone: mentor.telephone || "",
      adresse: mentor.adresse || "",
      specialite: mentor.specialite || "",
    });
  };

  const handleSaveMentor = async (e) => {
    e.preventDefault();
    if (!editingMentor) return;

    const finalSpec = (
      addingCustomSpec ? customSpecInput : mentorForm.specialite
    )
      .trim()
      .replace(/\s+/g, " ");

    const errs = validatePersonFields(
      {
        nom: mentorForm.nom,
        prenom: mentorForm.prenom,
        email: mentorForm.email,
        telephone: mentorForm.telephone,
        adresse: mentorForm.adresse,
      },
      (cleanEmail) =>
        mentors.some(
          (m) =>
            m.id !== editingMentor.id &&
            m.email &&
            m.email.trim().toLowerCase() === cleanEmail
        ),
      (cleanTel) =>
        mentors.some(
          (m) =>
            m.id !== editingMentor.id &&
            m.telephone &&
            m.telephone.trim() === cleanTel
        )
    );

    const specLetters = finalSpec.match(/\p{L}/gu) || [];
    if (!finalSpec || finalSpec.length < 2 || specLetters.length < 2) {
      errs.specialite =
        "Veuillez choisir ou saisir une spécialité valide (au moins 2 lettres).";
    }

    if (Object.keys(errs).length > 0) {
      setMentorFormErrors(errs);
      return;
    }

    // Persist new custom specialty in localStorage if needed
    if (
      !savedSpecialites.some(
        (s) => s.toLowerCase() === finalSpec.toLowerCase()
      )
    ) {
      const updated = [...savedSpecialites, finalSpec];
      setSavedSpecialites(updated);
      try {
        const customOnly = updated.filter(
          (s) => !DEFAULT_SPECIALITES.includes(s)
        );
        localStorage.setItem(
          CUSTOM_SPEC_STORAGE_KEY,
          JSON.stringify(customOnly)
        );
      } catch {
        // Ignore storage errors
      }
    }

    setSavingMentor(true);
    setMentorFormErrors({});
    try {
      await api.put(`/rh/mentors/${editingMentor.id}`, {
        nom: mentorForm.nom.trim().replace(/\s+/g, " "),
        prenom: mentorForm.prenom.trim().replace(/\s+/g, " "),
        email: mentorForm.email.trim().toLowerCase(),
        telephone: mentorForm.telephone.trim(),
        adresse: mentorForm.adresse.trim().replace(/\s+/g, " ") || null,
        specialite: finalSpec,
      });
      setMessage(
        `Profil du mentor ${mentorForm.prenom} ${mentorForm.nom} mis à jour.`
      );
      setEditingMentor(null);
      await Promise.all([
        fetchMentors(),
        fetchCandidatures(),
        fetchConventions(),
      ]);
    } catch (err) {
      setMentorFormErrors({
        global:
          err.response?.data?.message ||
          "Erreur lors de la mise à jour du mentor.",
      });
    } finally {
      setSavingMentor(false);
    }
  };

  const analytics = useMemo(() => {
    const total = candidatures.length;
    const accepted = candidatures.filter((c) => c.statut === "ACCEPTEE").length;
    const pending = candidatures.filter((c) => c.statut === "EN_ATTENTE").length;
    const refused = candidatures.filter((c) => c.statut === "REFUSEE").length;
    const avgScore =
      total > 0
        ? Math.round(
            candidatures.reduce((sum, c) => sum + Number(c.score || 0), 0) /
              total
          )
        : 0;
    const convRate =
      accepted > 0
        ? Math.min(100, Math.round((conventions.length * 100) / accepted))
        : 0;
    const closedProjetsCount = projets.filter((p) => p.cloture).length;
    const closedRate =
      projets.length > 0
        ? Math.round((closedProjetsCount * 100) / projets.length)
        : 0;

    const sortedProjets = [...projets]
      .sort(
        (a, b) => Number(b.nbCandidatures || 0) - Number(a.nbCandidatures || 0)
      )
      .slice(0, 4);
    const maxCand = Math.max(
      1,
      ...sortedProjets.map((p) => Number(p.nbCandidatures || 0))
    );

    const radius = 46;
    const circ = 2 * Math.PI * radius;
    const accLen = total > 0 ? (accepted / total) * circ : 0;
    const pendLen = total > 0 ? (pending / total) * circ : 0;
    const refLen = total > 0 ? (refused / total) * circ : 0;

    return {
      total,
      accepted,
      pending,
      refused,
      avgScore,
      convRate,
      closedProjetsCount,
      closedRate,
      sortedProjets,
      maxCand,
      circ,
      accLen,
      pendLen,
      refLen,
    };
  }, [candidatures, conventions, projets]);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="rh-shell">
      {/* Ambient Drifting Dark-Mode Orbs */}
      <div className="rh-orb rh-orb-1 no-print" aria-hidden="true" />
      <div className="rh-orb rh-orb-2 no-print" aria-hidden="true" />
      <div className="rh-orb rh-orb-3 no-print" aria-hidden="true" />

      {/* Dark-Glass Topbar */}
      <header className="rh-topbar no-print">
        <div className="rh-topbar-inner">
          <div className="rh-brand">
            <div className="rh-logo" aria-hidden="true">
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
                <span className="rh-brand-pill">Espace RH</span>
              </div>
              <p className="adm-brand-sub">
                Recrutement stagiaires, sélection automatique, conventions &amp;
                mentors
              </p>
            </div>
          </div>

          <div className="adm-topbar-actions">
            <div className="adm-user-chip">
              <span className="adm-online-dot" aria-hidden="true" />
              <span>{user?.login || "rh"}</span>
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

      {/* Animated Emerald-Teal-Indigo Hero Banner + SVG Talent Pipeline Graphic */}
      <section className="rh-hero no-print">
        <div className="rh-hero-aurora" aria-hidden="true" />
        <div className="rh-hero-grid" aria-hidden="true" />

        <div className="rh-hero-inner">
          <div className="adm-fade-1">
            <span className="rh-hero-tag">
              <span className="rh-hero-dot" />
              Pilotage Recrutement &amp; Conventions
            </span>
            <h2 className="rh-hero-title">
              Tableau de bord{" "}
              <span className="rh-hero-gradient">Ressources Humaines</span>
            </h2>
            <p className="rh-hero-desc">
              Suivez le classement automatique par projet, clôturez les offres à
              échéance, générez les conventions officielles et supervisez vos
              mentors en un seul espace.
            </p>
          </div>

          <div className="rh-hero-graphic" aria-hidden="true">
            <svg
              className="adm-hero-svg"
              viewBox="0 0 320 150"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <linearGradient id="rhGradTeal" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="100%" stopColor="#06b6d4" />
                </linearGradient>
                <linearGradient id="rhGradIndigo" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#818cf8" />
                </linearGradient>
              </defs>

              <ellipse
                cx="160"
                cy="78"
                rx="124"
                ry="50"
                stroke="rgba(45, 212, 191, 0.2)"
                strokeWidth="1.2"
                strokeDasharray="4 6"
              />
              <path
                className="adm-svg-flow"
                d="M52 108 C98 108, 114 48, 160 56 C206 64, 224 38, 272 42"
                stroke="url(#rhGradTeal)"
                strokeWidth="2.4"
                strokeDasharray="6 5"
              />
              <path
                className="adm-svg-flow"
                d="M56 44 C105 44, 120 96, 160 92 C202 88, 220 116, 268 112"
                stroke="url(#rhGradIndigo)"
                strokeWidth="2"
                strokeDasharray="5 5"
              />

              {/* Central Analytics Card */}
              <g className="adm-svg-float-main">
                <rect
                  x="122"
                  y="36"
                  width="76"
                  height="78"
                  rx="16"
                  fill="rgba(15, 23, 42, 0.85)"
                  stroke="url(#rhGradTeal)"
                  strokeWidth="1.8"
                />
                <rect x="136" y="84" width="10" height="16" rx="3" fill="#34d399" />
                <rect x="153" y="68" width="10" height="32" rx="3" fill="#38bdf8" />
                <rect x="170" y="54" width="10" height="46" rx="3" fill="#a78bfa" />
              </g>

              {/* Floating Stagiaire Badge */}
              <g className="adm-svg-float-1">
                <rect
                  x="22"
                  y="24"
                  width="66"
                  height="38"
                  rx="11"
                  fill="rgba(15, 23, 42, 0.82)"
                  stroke="rgba(52, 211, 153, 0.45)"
                  strokeWidth="1.4"
                />
                <circle cx="40" cy="43" r="6" fill="#34d399" />
                <rect x="52" y="39" width="26" height="8" rx="4" fill="rgba(226, 232, 240, 0.75)" />
              </g>

              {/* Floating Convention Badge */}
              <g className="adm-svg-float-2">
                <rect
                  x="232"
                  y="22"
                  width="68"
                  height="38"
                  rx="11"
                  fill="rgba(15, 23, 42, 0.82)"
                  stroke="rgba(56, 189, 248, 0.45)"
                  strokeWidth="1.4"
                />
                <path
                  d="M248 41l4 4 8-8"
                  stroke="#38bdf8"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="266" y="38" width="24" height="7" rx="3.5" fill="rgba(226, 232, 240, 0.75)" />
              </g>

              {/* Floating Mentor Badge */}
              <g className="adm-svg-float-1">
                <rect
                  x="228"
                  y="96"
                  width="70"
                  height="34"
                  rx="11"
                  fill="rgba(15, 23, 42, 0.82)"
                  stroke="rgba(167, 139, 250, 0.48)"
                  strokeWidth="1.4"
                />
                <circle cx="245" cy="113" r="5" fill="#a78bfa" />
                <rect x="256" y="109" width="30" height="7" rx="3.5" fill="rgba(233, 213, 255, 0.8)" />
              </g>
            </svg>
          </div>
        </div>
      </section>

      <main className="rh-main">
        <div className="no-print stack-lg">
          {/* Overlapping Luminous Dark-Glass KPI Cards */}
          <section className="rh-kpi-grid adm-fade-1" aria-label="Indicateurs RH">
            <button
              type="button"
              className="rh-kpi-card rh-kpi-amber"
              onClick={() => {
                setActiveTab("stagiaires");
                setFilterStatut("EN_ATTENTE");
              }}
            >
              <div className="rh-kpi-icon rh-kpi-icon-amber" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <div>
                <span className="rh-kpi-label">Candidatures en attente</span>
                <span className="rh-kpi-value">{stats.candidaturesEnAttente}</span>
                <span className="rh-kpi-sub">Avant clôture</span>
              </div>
            </button>

            <button
              type="button"
              className="rh-kpi-card rh-kpi-emerald"
              onClick={() => {
                setActiveTab("stagiaires");
                setFilterStatut("ACCEPTEE");
              }}
            >
              <div className="rh-kpi-icon rh-kpi-icon-emerald" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              </div>
              <div>
                <span className="rh-kpi-label">Stagiaires acceptés</span>
                <span className="rh-kpi-value">
                  {stats.stagiairesAcceptes ?? analytics.accepted}
                </span>
                <span className="rh-kpi-sub">Sélection auto</span>
              </div>
            </button>

            <button
              type="button"
              className="rh-kpi-card rh-kpi-cyan"
              onClick={() => setActiveTab("conventions")}
            >
              <div className="rh-kpi-icon rh-kpi-icon-cyan" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              </div>
              <div>
                <span className="rh-kpi-label">Conventions générées</span>
                <span className="rh-kpi-value">{stats.conventionsGenerees}</span>
                <span className="rh-kpi-sub">Contrats officiels</span>
              </div>
            </button>

            <button
              type="button"
              className="rh-kpi-card rh-kpi-violet"
              onClick={() => setActiveTab("mentors")}
            >
              <div className="rh-kpi-icon rh-kpi-icon-violet" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
              </div>
              <div>
                <span className="rh-kpi-label">Mentors suivis</span>
                <span className="rh-kpi-value">
                  {stats.totalMentors ?? mentors.length}
                </span>
                <span className="rh-kpi-sub">Encadrants actifs</span>
              </div>
            </button>
          </section>

          {/* Live Interactive SVG Analytics & Charts Row */}
          <section className="rh-charts-grid adm-fade-2" aria-label="Graphiques analytiques RH">
            {/* Chart 1: Animated SVG Donut Chart */}
            <div className="rh-chart-card">
              <div className="rh-chart-head">
                <h3 className="rh-chart-title">Répartition des Candidatures</h3>
                <span className="rh-chart-tag">Temps réel</span>
              </div>

              <div className="rh-donut-wrap">
                <div className="rh-donut-center">
                  <svg className="rh-donut-svg" viewBox="0 0 120 120">
                    <circle
                      cx="60"
                      cy="60"
                      r="46"
                      fill="none"
                      stroke="rgba(30, 41, 59, 0.9)"
                      strokeWidth="12"
                    />
                    {analytics.total > 0 && (
                      <>
                        <circle
                          className="rh-donut-ring"
                          cx="60"
                          cy="60"
                          r="46"
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="12"
                          strokeLinecap="round"
                          strokeDasharray={`${analytics.accLen} ${analytics.circ}`}
                          strokeDashoffset={0}
                        />
                        <circle
                          className="rh-donut-ring"
                          cx="60"
                          cy="60"
                          r="46"
                          fill="none"
                          stroke="#f59e0b"
                          strokeWidth="12"
                          strokeDasharray={`${analytics.pendLen} ${analytics.circ}`}
                          strokeDashoffset={-analytics.accLen}
                        />
                        <circle
                          className="rh-donut-ring"
                          cx="60"
                          cy="60"
                          r="46"
                          fill="none"
                          stroke="#f43f5e"
                          strokeWidth="12"
                          strokeDasharray={`${analytics.refLen} ${analytics.circ}`}
                          strokeDashoffset={-(analytics.accLen + analytics.pendLen)}
                        />
                      </>
                    )}
                  </svg>
                  <div className="rh-donut-label">
                    <span className="rh-donut-num">{analytics.total}</span>
                    <span className="rh-donut-txt">Total</span>
                  </div>
                </div>

                <div className="rh-legend">
                  <button
                    type="button"
                    className="rh-legend-item"
                    onClick={() => {
                      setActiveTab("stagiaires");
                      setFilterStatut("ACCEPTEE");
                    }}
                  >
                    <span className="rh-legend-left">
                      <span className="rh-dot" style={{ background: "#10b981" }} />
                      Acceptés
                    </span>
                    <strong>{analytics.accepted}</strong>
                  </button>
                  <button
                    type="button"
                    className="rh-legend-item"
                    onClick={() => {
                      setActiveTab("stagiaires");
                      setFilterStatut("EN_ATTENTE");
                    }}
                  >
                    <span className="rh-legend-left">
                      <span className="rh-dot" style={{ background: "#f59e0b" }} />
                      En attente
                    </span>
                    <strong>{analytics.pending}</strong>
                  </button>
                  <button
                    type="button"
                    className="rh-legend-item"
                    onClick={() => {
                      setActiveTab("stagiaires");
                      setFilterStatut("REFUSEE");
                    }}
                  >
                    <span className="rh-legend-left">
                      <span className="rh-dot" style={{ background: "#f43f5e" }} />
                      Refusés
                    </span>
                    <strong>{analytics.refused}</strong>
                  </button>
                </div>
              </div>
            </div>

            {/* Chart 2: Animated Horizontal Bar Chart per Project */}
            <div className="rh-chart-card">
              <div className="rh-chart-head">
                <h3 className="rh-chart-title">Candidatures par Projet</h3>
                <span className="rh-chart-tag">Top {analytics.sortedProjets.length}</span>
              </div>

              {analytics.sortedProjets.length === 0 ? (
                <p className="muted" style={{ margin: "auto 0", fontSize: "0.84rem" }}>
                  Aucun projet publié pour le moment.
                </p>
              ) : (
                <div className="rh-bar-list">
                  {analytics.sortedProjets.map((p) => {
                    const count = Number(p.nbCandidatures || 0);
                    const pct = Math.max(6, Math.round((count * 100) / analytics.maxCand));
                    return (
                      <div key={p.id} className="rh-bar-row">
                        <div className="rh-bar-meta">
                          <span className="rh-bar-name" title={p.titre}>
                            {p.titre}
                          </span>
                          <span className="rh-bar-val">
                            {count} cand. &bull; max {p.nbStagiairesMax}
                          </span>
                        </div>
                        <div className="rh-bar-track">
                          <div
                            className="rh-bar-fill"
                            style={{ width: `${count === 0 ? 3 : pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Chart 3: Quality & Conversion Performance Meters */}
            <div className="rh-chart-card">
              <div className="rh-chart-head">
                <h3 className="rh-chart-title">Performance Recrutement</h3>
                <span className="rh-chart-tag">Synthèse</span>
              </div>

              <div className="rh-metric-list">
                <div className="rh-metric-row">
                  <div className="rh-metric-top">
                    <span>Score moyen des profils</span>
                    <span className="rh-metric-val">{analytics.avgScore}%</span>
                  </div>
                  <div className="rh-bar-track">
                    <div
                      className="rh-bar-fill"
                      style={{
                        width: `${analytics.avgScore}%`,
                        background: "linear-gradient(90deg, #38bdf8, #818cf8)",
                      }}
                    />
                  </div>
                </div>

                <div className="rh-metric-row">
                  <div className="rh-metric-top">
                    <span>Conventions établies</span>
                    <span className="rh-metric-val">{analytics.convRate}%</span>
                  </div>
                  <div className="rh-bar-track">
                    <div
                      className="rh-bar-fill"
                      style={{
                        width: `${analytics.convRate}%`,
                        background: "linear-gradient(90deg, #10b981, #2dd4bf)",
                      }}
                    />
                  </div>
                </div>

                <div className="rh-metric-row">
                  <div className="rh-metric-top">
                    <span>Offres clôturées</span>
                    <span className="rh-metric-val">
                      {analytics.closedProjetsCount}/{projets.length} ({analytics.closedRate}%)
                    </span>
                  </div>
                  <div className="rh-bar-track">
                    <div
                      className="rh-bar-fill"
                      style={{
                        width: `${analytics.closedRate}%`,
                        background: "linear-gradient(90deg, #f59e0b, #ec4899)",
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Sleek Dark-Glass Pill Tabs */}
          <div className="rh-tabs adm-fade-3">
            <button
              type="button"
              className={`rh-tab-btn ${activeTab === "selection" ? "active" : ""}`}
              onClick={() => setActiveTab("selection")}
            >
              Projets &amp; Sélection ({projets.length})
            </button>
            <button
              type="button"
              className={`rh-tab-btn ${
                activeTab === "stagiaires" ? "active" : ""
              }`}
              onClick={() => setActiveTab("stagiaires")}
            >
              Stagiaires &amp; Candidatures ({candidatures.length})
            </button>
            <button
              type="button"
              className={`rh-tab-btn ${
                activeTab === "conventions" ? "active" : ""
              }`}
              onClick={() => setActiveTab("conventions")}
            >
              Conventions de stage ({conventions.length})
            </button>
            <button
              type="button"
              className={`rh-tab-btn ${activeTab === "mentors" ? "active" : ""}`}
              onClick={() => setActiveTab("mentors")}
            >
              Mentors &amp; Encadrement ({mentors.length})
            </button>
          </div>

          {message && <div className="alert alert-success">{message}</div>}
          {error && <div className="alert alert-error">{error}</div>}
        </div>

        {/* Printable Official Convention Sheet */}
        {selectedConvention && (
          <section className="convention-sheet">
            <div
              className="no-print"
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                marginBottom: 16,
              }}
            >
              <button
                type="button"
                onClick={() => window.print()}
                className="btn btn-primary btn-sm"
              >
                Imprimer / Exporter PDF
              </button>
              <button
                type="button"
                onClick={() => setSelectedConvention(null)}
                className="btn btn-sm"
              >
                Fermer
              </button>
            </div>

            <div className="convention-header">
              <h2 style={{ margin: 0 }}>DEVTEC — CONVENTION DE STAGE</h2>
              <p style={{ margin: "6px 0 0" }}>
                N° <strong>{selectedConvention.numero}</strong> — Établie le{" "}
                <strong>{selectedConvention.dateCreation}</strong>
              </p>
            </div>

            <div className="convention-grid">
              <div>
                <h4 style={{ margin: "0 0 8px" }}>Informations du Stagiaire</h4>
                <p style={{ margin: "4px 0" }}>
                  <strong>Nom &amp; Prénom :</strong>{" "}
                  {selectedConvention.stagiairePrenom}{" "}
                  {selectedConvention.stagiaireNom}
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Email :</strong> {selectedConvention.stagiaireEmail}
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Téléphone :</strong>{" "}
                  {formatPhone(selectedConvention.stagiaireTelephone)}
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Adresse :</strong>{" "}
                  {selectedConvention.stagiaireAdresse || "—"}
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Niveau d&apos;études :</strong>{" "}
                  {selectedConvention.niveau}
                </p>
              </div>

              <div>
                <h4 style={{ margin: "0 0 8px" }}>
                  Encadrement &amp; Entreprise
                </h4>
                <p style={{ margin: "4px 0" }}>
                  <strong>Entreprise d&apos;accueil :</strong> DevTec
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Encadrant (Mentor) :</strong>{" "}
                  {selectedConvention.mentorNom}
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Spécialité :</strong>{" "}
                  {selectedConvention.mentorSpecialite || "—"}
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Période :</strong> Du {selectedConvention.dateDebut}{" "}
                  au {selectedConvention.dateFin}
                </p>
              </div>
            </div>

            <div>
              <h4 style={{ margin: "0 0 8px" }}>
                Sujet &amp; Objectifs du Stage
              </h4>
              <p style={{ margin: "4px 0" }}>
                <strong>Projet :</strong> {selectedConvention.projetTitre}
              </p>
              <p style={{ margin: "6px 0" }}>{selectedConvention.objectifs}</p>
            </div>

            <div className="signature-grid">
              <div>
                <strong>Le Stagiaire</strong>
                <div className="signature-line" />
              </div>
              <div>
                <strong>L&apos;Encadrant (Mentor)</strong>
                <div className="signature-line" />
              </div>
              <div>
                <strong>Direction RH — DevTec</strong>
                <div className="signature-line" />
              </div>
            </div>
          </section>
        )}

        <div className="no-print">
          {/* TAB 0: Projets & Sélection automatique (classement + clôture par projet) */}
          {activeTab === "selection" && (
            <>
              <div className="section-header">
                <div>
                  <h2 className="section-title">
                    Classement par projet
                  </h2>
                  <p className="muted" style={{ margin: "2px 0 0", fontSize: "0.83rem" }}>
                    Consultez le tri individuel de chaque projet. La clôture
                    s&apos;effectue dans l&apos;onglet Stagiaires &amp; Candidatures.
                  </p>
                </div>
                <select
                  className="select"
                  value={projetStatusFilter}
                  onChange={(e) => setProjetStatusFilter(e.target.value)}
                  style={{ maxWidth: 240 }}
                >
                  <option value="ALL">Tous les projets</option>
                  <option value="READY">Prêts à clôturer</option>
                  <option value="OPEN">Ouverts (avant date limite)</option>
                  <option value="CLOSED">Clôturés</option>
                </select>
              </div>

              {(() => {
                const list = projets
                  .map((p) => ({
                    ...p,
                    ready:
                      !p.cloture &&
                      (!p.dateLimiteCandidature || todayIso >= p.dateLimiteCandidature),
                  }))
                  .filter((p) => {
                    if (projetStatusFilter === "READY") return p.ready;
                    if (projetStatusFilter === "OPEN") return !p.cloture && !p.ready;
                    if (projetStatusFilter === "CLOSED") return p.cloture;
                    return true;
                  })
                  .sort((a, b) => {
                    const order = (p) => (p.ready ? 0 : !p.cloture ? 1 : 2);
                    if (order(a) !== order(b)) return order(a) - order(b);
                    return String(a.dateLimiteCandidature || "").localeCompare(
                      String(b.dateLimiteCandidature || "")
                    );
                  });

                if (list.length === 0) {
                  return (
                    <div className="empty-state">
                      Aucun projet ne correspond à ce filtre.
                    </div>
                  );
                }

                return (
                  <div className="stack">
                    {list.map((p) => {
                      const cands = p.candidatures || [];
                      const retenus = cands.filter((c) => c.statut === "ACCEPTEE").length;
                      const expanded = expandedProjets[p.id] ?? p.ready;

                      return (
                        <article key={p.id} className="card">
                          <div className="section-header">
                            <div>
                              <div className="inline-row" style={{ flexWrap: "wrap" }}>
                                <h3 className="section-title">{p.titre}</h3>
                                {p.cloture ? (
                                  <span className="badge badge-info">
                                    Clôturé &bull; {retenus}/{p.nbStagiairesMax} retenu(s)
                                  </span>
                                ) : p.ready ? (
                                  <span className="badge badge-warning">
                                    Date limite atteinte &bull; prêt à clôturer
                                  </span>
                                ) : (
                                  <span className="badge badge-success">
                                    Ouvert jusqu&apos;au {p.dateLimiteCandidature}
                                  </span>
                                )}
                              </div>
                              <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.82rem" }}>
                                Mentor : <strong>{p.mentorNom}</strong> &bull;{" "}
                                {p.nbCandidatures} candidature(s) &bull; Places :{" "}
                                <strong>{p.nbStagiairesMax}</strong> &bull; Score min :{" "}
                                <strong>{p.scoreMinimal}%</strong> &bull; Stage du{" "}
                                {p.dateDebut} au {p.dateFin}
                              </p>
                            </div>

                            <div className="action-group">
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() =>
                                  setExpandedProjets((prev) => ({ ...prev, [p.id]: !expanded }))
                                }
                              >
                                {expanded ? "Masquer le classement" : "Voir le classement"}
                              </button>
                              {!p.cloture && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-sm"
                                    onClick={() => openEditDeadline(p)}
                                  >
                                    Modifier date limite
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-link btn-sm"
                                    onClick={() => {
                                      setFilterProjetId(String(p.id));
                                      setFilterStatut("ALL");
                                      setActiveTab("stagiaires");
                                    }}
                                  >
                                    Gérer / Clôturer &rarr;
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {expanded && (
                            cands.length === 0 ? (
                              <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
                                Aucune candidature reçue pour ce projet.
                              </p>
                            ) : (
                              <div className="table-wrap">
                                <table className="data-table">
                                  <thead>
                                    <tr>
                                      <th>Rang</th>
                                      <th>Candidat</th>
                                      <th>Niveau</th>
                                      <th>Score</th>
                                      <th>Statut</th>
                                      <th>Motif</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {cands.map((c) => {
                                      const inQuota =
                                        !p.cloture &&
                                        (c.rang || 99) <= p.nbStagiairesMax &&
                                        c.score >= p.scoreMinimal;
                                      return (
                                        <tr
                                          key={c.id}
                                          className={inQuota ? "rh-row-quota" : undefined}
                                        >
                                          <td><strong>#{c.rang || "—"}</strong></td>
                                          <td>
                                            <strong>{c.nomComplet}</strong>
                                            <div className="muted" style={{ fontSize: "0.76rem" }}>
                                              {c.email}
                                            </div>
                                          </td>
                                          <td>{c.niveau}</td>
                                          <td>
                                            <span
                                              className={`badge ${
                                                c.score >= p.scoreMinimal ? "badge-info" : "badge-danger"
                                              }`}
                                            >
                                              {c.score}%
                                            </span>
                                          </td>
                                          <td>
                                            <span className={`badge ${STATUT_BADGE[c.statut] || ""}`}>
                                              {STATUT_LABEL[c.statut] || c.statut}
                                            </span>
                                          </td>
                                          <td className="muted" style={{ fontSize: "0.8rem" }}>
                                            {c.motifDecision || "—"}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )
                          )}
                        </article>
                      );
                    })}
                  </div>
                );
              })()}
            </>
          )}

          {/* TAB 1: Gérer les Stagiaires & Candidatures */}
          {activeTab === "stagiaires" && (
            <>
              <div className="section-header">
                <h2 className="section-title">
                  Suivi des Stagiaires &amp; Candidatures (
                  {filteredCandidatures.length})
                </h2>
              </div>

              <div className="filter-bar">
                <input
                  className="input"
                  type="search"
                  placeholder="Rechercher un stagiaire, email, téléphone, projet ou mentor..."
                  value={stagiaireSearch}
                  onChange={(e) => setStagiaireSearch(e.target.value)}
                />

                <select
                  className="select"
                  value={filterStatut}
                  onChange={(e) => setFilterStatut(e.target.value)}
                >
                  <option value="ALL">Tous les statuts</option>
                  <option value="EN_ATTENTE">En attente</option>
                  <option value="ACCEPTEE">Stagiaires acceptés</option>
                  <option value="REFUSEE">Refusés</option>
                </select>

                <select
                  className="select"
                  value={filterProjetId}
                  onChange={(e) => setFilterProjetId(e.target.value)}
                >
                  <option value="">Tous les projets</option>
                  {projets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.titre}
                    </option>
                  ))}
                </select>

                {(stagiaireSearch || filterStatut !== "ALL" || filterProjetId) && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setStagiaireSearch("");
                      setFilterStatut("ALL");
                      setFilterProjetId("");
                    }}
                  >
                    Réinitialiser
                  </button>
                )}
              </div>

              {/* Project Closure Bar inside Tab 2 (Stagiaires & Candidatures) */}
              {(() => {
                const selectedProj = filterProjetId
                  ? projetById[Number(filterProjetId)]
                  : null;

                if (selectedProj) {
                  const ready =
                    !selectedProj.cloture &&
                    (!selectedProj.dateLimiteCandidature ||
                      todayIso >= selectedProj.dateLimiteCandidature);
                  return (
                    <div
                      className="card"
                      style={{
                        marginBottom: 14,
                        padding: "14px 18px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        flexWrap: "wrap",
                      }}
                    >
                      <div>
                        <strong>{selectedProj.titre}</strong>
                        <div className="muted" style={{ fontSize: "0.82rem" }}>
                          Mentor : {selectedProj.mentorNom} &bull; Date limite :{" "}
                          <strong>
                            {selectedProj.dateLimiteCandidature || "—"}
                          </strong>{" "}
                          &bull; Places max :{" "}
                          <strong>{selectedProj.nbStagiairesMax}</strong> &bull;
                          Score min :{" "}
                          <strong>{selectedProj.scoreMinimal}%</strong>
                        </div>
                      </div>
                      {selectedProj.cloture ? (
                        <span className="badge badge-info">
                          ✓ Projet clôturé &bull; Sélection effectuée
                        </span>
                      ) : (
                        <div className="action-group">
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => openEditDeadline(selectedProj)}
                          >
                            Modifier date limite
                          </button>
                          <span
                            title={
                              ready
                                ? "Clôturer ce projet et lancer la sélection automatique"
                                : `Disponible à partir du ${selectedProj.dateLimiteCandidature}`
                            }
                          >
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={!ready}
                              onClick={() => setProjetToClose(selectedProj)}
                            >
                              {ready
                                ? "Clôturer & lancer la sélection"
                                : `🔒 Clôturer (le ${selectedProj.dateLimiteCandidature})`}
                            </button>
                          </span>
                        </div>
                      )}
                    </div>
                  );
                }

                const openProjets = projets.filter((p) => !p.cloture);
                if (openProjets.length === 0) return null;

                return (
                  <div
                    className="card"
                    style={{ marginBottom: 14, padding: "12px 16px" }}
                  >
                    <div
                      className="muted"
                      style={{
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        marginBottom: 8,
                      }}
                    >
                      Clôture des offres ouvertes ({openProjets.length}) :
                    </div>
                    <div className="action-group">
                      {openProjets.map((p) => {
                        const ready =
                          !p.dateLimiteCandidature ||
                          todayIso >= p.dateLimiteCandidature;
                        return (
                          <div
                            key={p.id}
                            className="inline-row"
                            style={{ gap: 4 }}
                          >
                            <span
                              title={
                                ready
                                  ? `Clôturer "${p.titre}" et lancer la sélection automatique`
                                  : `Clôture disponible à partir du ${p.dateLimiteCandidature}`
                              }
                            >
                              <button
                                type="button"
                                disabled={!ready}
                                onClick={() => setProjetToClose(p)}
                                className={`btn btn-sm ${
                                  ready ? "btn-primary" : ""
                                }`}
                              >
                                {ready
                                  ? `Clôturer : ${p.titre}`
                                  : `🔒 ${p.titre} (le ${p.dateLimiteCandidature})`}
                              </button>
                            </span>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => openEditDeadline(p)}
                              title={`Modifier la date limite de "${p.titre}"`}
                            >
                              📅
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {filteredCandidatures.length === 0 ? (
                <div className="empty-state">
                  Aucun stagiaire ou candidature ne correspond aux filtres.
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Rang / Score</th>
                        <th>Stagiaire / Candidat</th>
                        <th>Contact</th>
                        <th>Projet &amp; Mentor</th>
                        <th>Décision Auto &amp; Suivi</th>
                        <th>Statut</th>
                        <th>Actions RH</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredCandidatures.map((c) => {
                        const existingConv = conventionByCandidatureId[c.id];
                        const totalT = Number(c.totalTaches || 0);
                        const doneT = Number(c.tachesTerminees || 0);
                        const progressPct =
                          totalT > 0 ? Math.round((doneT * 100) / totalT) : 0;
                        const minReq = c.projetScoreMinimal ?? 50;

                        return (
                          <tr key={c.id}>
                            <td>
                              <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
                                <strong>#{c.rangClassement || "—"}</strong>
                                <span
                                  className={`badge ${
                                    c.score >= minReq
                                      ? "badge-info"
                                      : "badge-danger"
                                  }`}
                                >
                                  {c.score}% (min {minReq}%)
                                </span>
                              </div>
                            </td>
                            <td>
                              <strong>
                                {c.prenom} {c.nomCandidate}
                              </strong>
                              <div className="muted" style={{ fontSize: "0.78rem" }}>
                                Niveau : {c.niveau}
                              </div>
                            </td>
                            <td>
                              <div>{c.email}</div>
                              <div className="muted" style={{ fontSize: "0.8rem" }}>
                                {c.telephone ? formatPhone(c.telephone) : "—"}
                              </div>
                            </td>
                            <td>
                              <strong>{c.projetTitre}</strong>
                              <div className="muted" style={{ fontSize: "0.78rem" }}>
                                {c.mentorNom ? `Mentor : ${c.mentorNom}` : ""}
                                {c.projetNbMax
                                  ? ` • Max ${c.projetNbMax} place(s)`
                                  : ""}
                                {c.projetCloture ? " • Clôturé" : " • Ouvert"}
                              </div>
                              {!c.projetCloture && projetById[c.projetId] && (() => {
                                const proj = projetById[c.projetId];
                                const ready =
                                  !proj.dateLimiteCandidature ||
                                  todayIso >= proj.dateLimiteCandidature;
                                return (
                                  <button
                                    type="button"
                                    disabled={!ready}
                                    onClick={() => setProjetToClose(proj)}
                                    className={`btn btn-sm ${
                                      ready ? "btn-primary" : ""
                                    }`}
                                    style={{ marginTop: 5, padding: "3px 9px", fontSize: "0.75rem" }}
                                    title={
                                      ready
                                        ? "Clôturer ce projet et lancer la sélection automatique"
                                        : `Disponible à partir du ${proj.dateLimiteCandidature}`
                                    }
                                  >
                                    {ready
                                      ? "Clôturer l'offre"
                                      : `🔒 Clôture le ${proj.dateLimiteCandidature}`}
                                  </button>
                                );
                              })()}
                            </td>
                            <td style={{ maxWidth: 270 }}>
                              <div
                                className="muted"
                                style={{ fontSize: "0.8rem", marginBottom: 4 }}
                              >
                                {c.motifDecision ||
                                  (c.projetCloture
                                    ? "Sélection automatique terminée."
                                    : "En attente de clôture par l'Agent RH.")}
                              </div>
                              {c.statut === "ACCEPTEE" && (
                                <span
                                  className={`badge ${
                                    totalT > 0 && doneT === totalT
                                      ? "badge-success"
                                      : "badge-info"
                                  }`}
                                >
                                  Tâches : {doneT}/{totalT} ({progressPct}%)
                                </span>
                              )}
                            </td>
                            <td>
                              <span
                                className={`badge ${
                                  STATUT_BADGE[c.statut] || ""
                                }`}
                              >
                                {STATUT_LABEL[c.statut] || c.statut}
                              </span>
                            </td>
                            <td>
                              <div className="action-group">
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm"
                                  onClick={() => openEditStagiaire(c)}
                                >
                                  Modifier
                                </button>

                                {c.statut === "ACCEPTEE" && !existingConv && (
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() =>
                                      handleGenerateConvention(c.id)
                                    }
                                  >
                                    Générer convention
                                  </button>
                                )}
                                {existingConv && (
                                  <button
                                    type="button"
                                    className="btn btn-link btn-sm"
                                    onClick={() =>
                                      setSelectedConvention(existingConv)
                                    }
                                  >
                                    {existingConv.numero}
                                  </button>
                                )}
                                {!existingConv && (
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() => setCandidatureToDelete(c)}
                                    title="Supprimer cette candidature"
                                  >
                                    ✕
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {/* TAB 2: Gérer les Conventions de Stage */}
          {activeTab === "conventions" && (
            <>
              <div className="section-header">
                <h2 className="section-title">
                  Conventions de stage ({filteredConventions.length})
                </h2>
                <input
                  className="input"
                  type="search"
                  placeholder="Rechercher N° convention, stagiaire, mentor ou projet..."
                  value={conventionSearch}
                  onChange={(e) => setConventionSearch(e.target.value)}
                  style={{ maxWidth: 360 }}
                />
              </div>

              {filteredConventions.length === 0 ? (
                <div className="empty-state">
                  {conventionSearch
                    ? "Aucune convention ne correspond à votre recherche."
                    : "Aucune convention générée pour le moment."}
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Numéro</th>
                        <th>Date création</th>
                        <th>Stagiaire</th>
                        <th>Niveau</th>
                        <th>Projet</th>
                        <th>Période</th>
                        <th>Mentor</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredConventions.map((conv) => (
                        <tr key={conv.id}>
                          <td>
                            <strong>{conv.numero}</strong>
                          </td>
                          <td>{conv.dateCreation}</td>
                          <td>
                            {conv.stagiairePrenom} {conv.stagiaireNom}
                          </td>
                          <td>{conv.niveau}</td>
                          <td>{conv.projetTitre}</td>
                          <td>
                            {conv.dateDebut} &rarr; {conv.dateFin}
                          </td>
                          <td>{conv.mentorNom}</td>
                          <td>
                            <div className="action-group">
                              <button
                                type="button"
                                className="btn btn-link btn-sm"
                                onClick={() => setSelectedConvention(conv)}
                              >
                                Voir / Imprimer
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => setConventionToDelete(conv)}
                              >
                                Annuler
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {/* TAB 3: Gérer les Mentors (Suivi & Modification Profil/Spécialité) */}
          {activeTab === "mentors" && (
            <>
              <div className="section-header">
                <div>
                  <h2 className="section-title">
                    Suivi &amp; Profils des Mentors ({filteredMentors.length})
                  </h2>
                  <p className="muted" style={{ margin: "2px 0 0", fontSize: "0.83rem" }}>
                    Consultez la charge d&apos;encadrement et mettez à jour les
                    coordonnées ou la spécialité des mentors.
                  </p>
                </div>
              </div>

              <div
                className="filter-bar"
                style={{ gridTemplateColumns: "2fr 1.2fr auto" }}
              >
                <input
                  className="input"
                  type="search"
                  placeholder="Rechercher un mentor par nom, login, email, téléphone ou projet..."
                  value={mentorSearch}
                  onChange={(e) => setMentorSearch(e.target.value)}
                />

                <select
                  className="select"
                  value={mentorSpecFilter}
                  onChange={(e) => setMentorSpecFilter(e.target.value)}
                >
                  <option value="ALL">Toutes les spécialités</option>
                  {allSpecialites.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                {(mentorSearch || mentorSpecFilter !== "ALL") && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setMentorSearch("");
                      setMentorSpecFilter("ALL");
                    }}
                  >
                    Réinitialiser
                  </button>
                )}
              </div>

              {filteredMentors.length === 0 ? (
                <div className="empty-state">
                  Aucun mentor trouvé avec ces critères.
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Mentor</th>
                        <th>Contact</th>
                        <th>Spécialité</th>
                        <th>Suivi d&apos;encadrement</th>
                        <th>Compte</th>
                        <th>Action RH</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredMentors.map((m) => (
                        <tr key={m.id}>
                          <td>
                            <strong>
                              {m.prenom} {m.nom}
                            </strong>
                            <div className="muted" style={{ fontSize: "0.78rem" }}>
                              @{m.login}
                            </div>
                          </td>
                          <td>
                            <div>{m.email}</div>
                            <div className="muted" style={{ fontSize: "0.8rem" }}>
                              {m.telephone ? formatPhone(m.telephone) : "—"}
                              {m.adresse ? ` • ${m.adresse}` : ""}
                            </div>
                          </td>
                          <td>
                            <span className="badge badge-warning">
                              {m.specialite || "—"}
                            </span>
                          </td>
                          <td>
                            <div className="action-group" style={{ marginBottom: 4 }}>
                              <span className="badge badge-info">
                                {m.nbProjets} projet(s)
                              </span>
                              <span className="badge badge-success">
                                {m.nbStagiaires} stagiaire(s) accepté(s)
                              </span>
                            </div>
                            {m.projetsTitres?.length > 0 && (
                              <div className="muted" style={{ fontSize: "0.78rem" }}>
                                {m.projetsTitres.join(" • ")}
                              </div>
                            )}
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                m.actif ? "badge-success" : "badge-danger"
                              }`}
                            >
                              {m.actif ? "Actif" : "Désactivé"}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-link btn-sm"
                              onClick={() => openEditMentor(m)}
                            >
                              Modifier infos / spécialité
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Modal: Edit Stagiaire / Candidat Info */}
      {editingStagiaire && (
        <div
          className="modal-backdrop no-print"
          onClick={() => !savingStagiaire && setEditingStagiaire(null)}
        >
          <div
            className="modal-card"
            style={{ maxWidth: 500 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="section-header">
              <h3 className="section-title">
                Modifier les coordonnées du stagiaire
              </h3>
              <button
                type="button"
                className="btn btn-sm"
                disabled={savingStagiaire}
                onClick={() => setEditingStagiaire(null)}
              >
                ✕
              </button>
            </div>

            {stagiaireFormErrors.global && (
              <div className="alert alert-error">
                {stagiaireFormErrors.global}
              </div>
            )}

            <form onSubmit={handleSaveStagiaire} className="form-grid-2" noValidate>
              <label className="field">
                <span>
                  Nom <span className="req-star">*</span>
                </span>
                <input
                  className={`input ${
                    stagiaireFormErrors.nom ? "input-error" : ""
                  }`}
                  value={stagiaireForm.nomCandidate}
                  onChange={(e) =>
                    setStagiaireForm((p) => ({
                      ...p,
                      nomCandidate: e.target.value,
                    }))
                  }
                  required
                />
                {stagiaireFormErrors.nom && (
                  <span className="field-error">{stagiaireFormErrors.nom}</span>
                )}
              </label>

              <label className="field">
                <span>
                  Prénom <span className="req-star">*</span>
                </span>
                <input
                  className={`input ${
                    stagiaireFormErrors.prenom ? "input-error" : ""
                  }`}
                  value={stagiaireForm.prenom}
                  onChange={(e) =>
                    setStagiaireForm((p) => ({ ...p, prenom: e.target.value }))
                  }
                  required
                />
                {stagiaireFormErrors.prenom && (
                  <span className="field-error">
                    {stagiaireFormErrors.prenom}
                  </span>
                )}
              </label>

              <label className="field">
                <span>
                  Email <span className="req-star">*</span>
                </span>
                <input
                  className={`input ${
                    stagiaireFormErrors.email ? "input-error" : ""
                  }`}
                  type="email"
                  value={stagiaireForm.email}
                  onChange={(e) =>
                    setStagiaireForm((p) => ({
                      ...p,
                      email: e.target.value.replace(/\s+/g, ""),
                    }))
                  }
                  required
                />
                {stagiaireFormErrors.email && (
                  <span className="field-error">
                    {stagiaireFormErrors.email}
                  </span>
                )}
              </label>

              <label className="field">
                <span className="field-label-row">
                  <span>
                    Téléphone <span className="req-star">*</span>
                  </span>
                  <span className="field-counter">
                    {stagiaireForm.telephone.length}/8 chiffres
                  </span>
                </span>
                <input
                  className={`input ${
                    stagiaireFormErrors.telephone ? "input-error" : ""
                  }`}
                  type="tel"
                  inputMode="numeric"
                  maxLength={8}
                  value={stagiaireForm.telephone}
                  onChange={(e) =>
                    setStagiaireForm((p) => ({
                      ...p,
                      telephone: e.target.value.replace(/\D/g, "").slice(0, 8),
                    }))
                  }
                  required
                />
                {stagiaireFormErrors.telephone && (
                  <span className="field-error">
                    {stagiaireFormErrors.telephone}
                  </span>
                )}
              </label>

              <label className="field form-full">
                <span>Adresse</span>
                <input
                  className={`input ${
                    stagiaireFormErrors.adresse ? "input-error" : ""
                  }`}
                  maxLength={150}
                  value={stagiaireForm.adresse}
                  onChange={(e) =>
                    setStagiaireForm((p) => ({
                      ...p,
                      adresse: e.target.value,
                    }))
                  }
                />
                {stagiaireFormErrors.adresse && (
                  <span className="field-error">
                    {stagiaireFormErrors.adresse}
                  </span>
                )}
              </label>

              <div
                className="form-full action-group"
                style={{ justifyContent: "flex-end", marginTop: 6 }}
              >
                <button
                  type="button"
                  className="btn"
                  disabled={savingStagiaire}
                  onClick={() => setEditingStagiaire(null)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingStagiaire}
                >
                  {savingStagiaire ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Mentor Profile & Specialty */}
      {editingMentor && (
        <div
          className="modal-backdrop no-print"
          onClick={() => !savingMentor && setEditingMentor(null)}
        >
          <div
            className="modal-card"
            style={{ maxWidth: 520 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="section-header">
              <h3 className="section-title">
                Modifier le profil Mentor (@{editingMentor.login})
              </h3>
              <button
                type="button"
                className="btn btn-sm"
                disabled={savingMentor}
                onClick={() => setEditingMentor(null)}
              >
                ✕
              </button>
            </div>

            {mentorFormErrors.global && (
              <div className="alert alert-error">{mentorFormErrors.global}</div>
            )}

            <form onSubmit={handleSaveMentor} className="form-grid-2" noValidate>
              <label className="field">
                <span>
                  Nom <span className="req-star">*</span>
                </span>
                <input
                  className={`input ${
                    mentorFormErrors.nom ? "input-error" : ""
                  }`}
                  value={mentorForm.nom}
                  onChange={(e) =>
                    setMentorForm((p) => ({ ...p, nom: e.target.value }))
                  }
                  required
                />
                {mentorFormErrors.nom && (
                  <span className="field-error">{mentorFormErrors.nom}</span>
                )}
              </label>

              <label className="field">
                <span>
                  Prénom <span className="req-star">*</span>
                </span>
                <input
                  className={`input ${
                    mentorFormErrors.prenom ? "input-error" : ""
                  }`}
                  value={mentorForm.prenom}
                  onChange={(e) =>
                    setMentorForm((p) => ({ ...p, prenom: e.target.value }))
                  }
                  required
                />
                {mentorFormErrors.prenom && (
                  <span className="field-error">{mentorFormErrors.prenom}</span>
                )}
              </label>

              <label className="field">
                <span>
                  Email <span className="req-star">*</span>
                </span>
                <input
                  className={`input ${
                    mentorFormErrors.email ? "input-error" : ""
                  }`}
                  type="email"
                  value={mentorForm.email}
                  onChange={(e) =>
                    setMentorForm((p) => ({
                      ...p,
                      email: e.target.value.replace(/\s+/g, ""),
                    }))
                  }
                  required
                />
                {mentorFormErrors.email && (
                  <span className="field-error">{mentorFormErrors.email}</span>
                )}
              </label>

              <label className="field">
                <span className="field-label-row">
                  <span>
                    Téléphone <span className="req-star">*</span>
                  </span>
                  <span className="field-counter">
                    {mentorForm.telephone.length}/8 chiffres
                  </span>
                </span>
                <input
                  className={`input ${
                    mentorFormErrors.telephone ? "input-error" : ""
                  }`}
                  type="tel"
                  inputMode="numeric"
                  maxLength={8}
                  value={mentorForm.telephone}
                  onChange={(e) =>
                    setMentorForm((p) => ({
                      ...p,
                      telephone: e.target.value.replace(/\D/g, "").slice(0, 8),
                    }))
                  }
                  required
                />
                {mentorFormErrors.telephone && (
                  <span className="field-error">
                    {mentorFormErrors.telephone}
                  </span>
                )}
              </label>

              <div className="field form-full">
                <div className="field-label-row">
                  <span>
                    Spécialité <span className="req-star">*</span>
                  </span>
                  {addingCustomSpec ? (
                    <button
                      type="button"
                      className="adm-spec-link"
                      onClick={() => setAddingCustomSpec(false)}
                    >
                      &larr; Choisir dans la liste
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="adm-spec-link"
                      onClick={() => {
                        setAddingCustomSpec(true);
                        setCustomSpecInput("");
                      }}
                    >
                      + Nouvelle spécialité
                    </button>
                  )}
                </div>

                {addingCustomSpec ? (
                  <input
                    className={`input ${
                      mentorFormErrors.specialite ? "input-error" : ""
                    }`}
                    placeholder="Ex: Architecture Cloud & Microservices"
                    maxLength={80}
                    value={customSpecInput}
                    onChange={(e) => setCustomSpecInput(e.target.value)}
                    autoFocus
                  />
                ) : (
                  <select
                    className={`select ${
                      mentorFormErrors.specialite ? "input-error" : ""
                    }`}
                    value={mentorForm.specialite}
                    onChange={(e) => {
                      if (e.target.value === "__ADD_CUSTOM__") {
                        setAddingCustomSpec(true);
                        setCustomSpecInput("");
                      } else {
                        setMentorForm((p) => ({
                          ...p,
                          specialite: e.target.value,
                        }));
                      }
                    }}
                    required
                  >
                    <option value="">-- Sélectionner une spécialité --</option>
                    {allSpecialites.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                    <option value="__ADD_CUSTOM__">
                      ➕ Ajouter une autre spécialité...
                    </option>
                  </select>
                )}
                {mentorFormErrors.specialite && (
                  <span className="field-error">
                    {mentorFormErrors.specialite}
                  </span>
                )}
              </div>

              <label className="field form-full">
                <span>Adresse</span>
                <input
                  className={`input ${
                    mentorFormErrors.adresse ? "input-error" : ""
                  }`}
                  maxLength={150}
                  value={mentorForm.adresse}
                  onChange={(e) =>
                    setMentorForm((p) => ({ ...p, adresse: e.target.value }))
                  }
                />
                {mentorFormErrors.adresse && (
                  <span className="field-error">
                    {mentorFormErrors.adresse}
                  </span>
                )}
              </label>

              <div
                className="form-full action-group"
                style={{ justifyContent: "flex-end", marginTop: 6 }}
              >
                <button
                  type="button"
                  className="btn"
                  disabled={savingMentor}
                  onClick={() => setEditingMentor(null)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingMentor}
                >
                  {savingMentor ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Confirm Cancel/Delete Convention */}
      {conventionToDelete && (
        <div
          className="modal-backdrop no-print"
          onClick={() => !deletingConv && setConventionToDelete(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="section-title" style={{ marginBottom: 10 }}>
              Annuler la convention {conventionToDelete.numero} ?
            </h3>
            <p className="muted" style={{ margin: "0 0 18px" }}>
              Cette action supprimera la convention de{" "}
              <strong>
                {conventionToDelete.stagiairePrenom}{" "}
                {conventionToDelete.stagiaireNom}
              </strong>{" "}
              et déverrouillera le statut de sa candidature.
            </p>
            <div
              className="action-group"
              style={{ justifyContent: "flex-end" }}
            >
              <button
                type="button"
                className="btn"
                disabled={deletingConv}
                onClick={() => setConventionToDelete(null)}
              >
                Fermer
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deletingConv}
                onClick={confirmDeleteConvention}
              >
                {deletingConv ? "Annulation..." : "Confirmer l'annulation"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edit Project Deadline (Date limite de clôture) */}
      {editingDeadlineProjet && (
        <div
          className="modal-backdrop no-print"
          onClick={() => !savingDeadline && setEditingDeadlineProjet(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="section-title" style={{ marginBottom: 8 }}>
              Modifier la date limite de clôture
            </h3>
            <p className="muted" style={{ margin: "0 0 14px", fontSize: "0.86rem" }}>
              Projet : <strong>{editingDeadlineProjet.titre}</strong>
              <br />
              Début de session : <strong>{editingDeadlineProjet.dateDebut}</strong>
            </p>
            <form onSubmit={handleSaveDeadline} className="stack">
              <label className="field">
                <span>
                  Nouvelle date limite <span className="req-star">*</span>
                </span>
                <input
                  className="input"
                  type="date"
                  min={todayIso}
                  max={editingDeadlineProjet.dateDebut || undefined}
                  value={newDeadlineDate}
                  onChange={(e) => setNewDeadlineDate(e.target.value)}
                  required
                />
                <span className="field-hint">
                  Choisissez la date d&apos;aujourd&apos;hui ({todayIso}) pour
                  débloquer la clôture immédiatement.
                </span>
              </label>
              <div
                className="action-group"
                style={{ justifyContent: "flex-end" }}
              >
                <button
                  type="button"
                  className="btn"
                  disabled={savingDeadline}
                  onClick={() => setEditingDeadlineProjet(null)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingDeadline}
                >
                  {savingDeadline ? "Enregistrement..." : "Mettre à jour"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Confirm RH Project Closure */}
      {projetToClose && (
        <div
          className="modal-backdrop no-print"
          onClick={() => !closing && setProjetToClose(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="section-title" style={{ marginBottom: 10 }}>
              Clôturer &laquo; {projetToClose.titre} &raquo; ?
            </h3>
            <p className="muted" style={{ margin: "0 0 18px" }}>
              Le projet n&apos;acceptera plus de candidatures. Le système retiendra
              automatiquement jusqu&apos;à{" "}
              <strong>{projetToClose.nbStagiairesMax} stagiaire(s)</strong> avec un
              score &ge; <strong>{projetToClose.scoreMinimal}%</strong>, résoudra les
              conflits avec les autres projets clôturés et refusera les autres.
            </p>
            <div className="action-group" style={{ justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn"
                disabled={closing}
                onClick={() => setProjetToClose(null)}
              >
                Annuler
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={closing}
                onClick={confirmCloturerProjet}
              >
                {closing ? "Sélection en cours..." : "Confirmer la clôture"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirm Delete Candidature */}
      {candidatureToDelete && (
        <div
          className="modal-backdrop no-print"
          onClick={() => !deletingCand && setCandidatureToDelete(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="section-title" style={{ marginBottom: 10 }}>
              Supprimer la candidature ?
            </h3>
            <p className="muted" style={{ margin: "0 0 18px" }}>
              Voulez-vous supprimer la candidature de{" "}
              <strong>
                {candidatureToDelete.prenom} {candidatureToDelete.nomCandidate}
              </strong>{" "}
              sur le projet <strong>{candidatureToDelete.projetTitre}</strong> ?
            </p>
            <div
              className="action-group"
              style={{ justifyContent: "flex-end" }}
            >
              <button
                type="button"
                className="btn"
                disabled={deletingCand}
                onClick={() => setCandidatureToDelete(null)}
              >
                Annuler
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deletingCand}
                onClick={confirmDeleteCandidature}
              >
                {deletingCand ? "Suppression..." : "Supprimer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
