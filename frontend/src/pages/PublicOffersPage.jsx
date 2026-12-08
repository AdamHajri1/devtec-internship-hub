import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";

const INITIAL_APP_FORM = {
  nomCandidate: "",
  prenom: "",
  email: "",
  telephone: "",
  adresse: "",
  niveauId: "",
  competenceIds: [],
};

const NAME_REGEX = /^[\p{L}]+([ '-][\p{L}]+)*$/u;
const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_REGEX = /^\d{8}$/;

function getSessionLabel(p) {
  if (p.moisRecrutement === 6 || (p.dateDebut && p.dateDebut.includes("-06-"))) {
    return `Session Juin ${p.anneeRecrutement || p.dateDebut?.slice(0, 4)}`;
  }
  if (p.moisRecrutement === 1 || (p.dateDebut && p.dateDebut.includes("-01-"))) {
    return `Session Janvier ${p.anneeRecrutement || p.dateDebut?.slice(0, 4)}`;
  }
  return `${p.dateDebut} → ${p.dateFin}`;
}

function getDaysRemaining(dateLimiteStr) {
  if (!dateLimiteStr) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parts = String(dateLimiteStr).split("-").map(Number);
  if (parts.length !== 3) return null;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export default function PublicOffersPage() {
  const [projets, setProjets] = useState([]);
  const [niveaux, setNiveaux] = useState([]);
  const [competences, setCompetences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Search & Filters on public offers
  const [searchQuery, setSearchQuery] = useState("");
  const [sessionFilter, setSessionFilter] = useState("ALL");
  const [niveauFilter, setNiveauFilter] = useState("ALL");
  const [compFilter, setCompFilter] = useState("ALL");

  // Application Form state
  const [selectedProjet, setSelectedProjet] = useState(null);
  const [appForm, setAppForm] = useState(INITIAL_APP_FORM);
  const [touched, setTouched] = useState({});
  const [appliedProjetIds, setAppliedProjetIds] = useState([]);
  const [submitMessage, setSubmitMessage] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;

    const loadPublicData = async () => {
      try {
        const [projetsRes, niveauxRes, compRes] = await Promise.all([
          api.get("/public/projets"),
          api.get("/public/niveaux"),
          api.get("/public/competences"),
        ]);
        if (!ignore) {
          setProjets(projetsRes.data);
          setNiveaux(niveauxRes.data);
          setCompetences(compRes.data);
        }
      } catch {
        if (!ignore) setError("Impossible de charger les offres de stage.");
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadPublicData();

    return () => {
      ignore = true;
    };
  }, []);

  // Filtered offers list
  const filteredProjets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projets.filter((p) => {
      if (sessionFilter === "JANVIER" && p.moisRecrutement !== 1) return false;
      if (sessionFilter === "JUIN" && p.moisRecrutement !== 6) return false;

      if (niveauFilter !== "ALL") {
        const hasNiv = (p.niveaux || []).some(
          (n) => String(n.id) === String(niveauFilter)
        );
        if (!hasNiv) return false;
      }

      if (compFilter !== "ALL") {
        const hasComp = (p.competences || []).some(
          (c) => String(c.competenceId) === String(compFilter)
        );
        if (!hasComp) return false;
      }

      if (!q) return true;
      const hay = [
        p.titre,
        p.objectifs,
        p.mentorNom,
        getSessionLabel(p),
        ...(p.competences || []).map((c) => c.libelle),
        ...(p.niveaux || []).map((n) => n.niveau),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [projets, searchQuery, sessionFilter, niveauFilter, compFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    sessionFilter !== "ALL" ||
    niveauFilter !== "ALL" ||
    compFilter !== "ALL";

  // Required competence IDs & weights for the currently selected project
  const requiredCompMap = useMemo(() => {
    const map = new Map();
    if (selectedProjet?.competences) {
      for (const cp of selectedProjet.competences) {
        map.set(cp.competenceId, cp.poids);
      }
    }
    return map;
  }, [selectedProjet]);

  // Sort competences so required (★) competences appear first
  const sortedCompetencesForForm = useMemo(() => {
    return [...competences].sort((a, b) => {
      const aReq = requiredCompMap.has(a.id) ? 1 : 0;
      const bReq = requiredCompMap.has(b.id) ? 1 : 0;
      if (aReq !== bReq) return bReq - aReq;
      if (aReq && bReq) {
        return (requiredCompMap.get(b.id) || 0) - (requiredCompMap.get(a.id) || 0);
      }
      return a.libelle.localeCompare(b.libelle);
    });
  }, [competences, requiredCompMap]);

  // Live per-field validation
  const fieldErrors = useMemo(() => {
    const errs = {};
    const cleanNom = appForm.nomCandidate.trim().replace(/\s+/g, " ");
    const cleanPrenom = appForm.prenom.trim().replace(/\s+/g, " ");
    const cleanEmail = appForm.email.trim().toLowerCase();
    const cleanTel = appForm.telephone.trim();
    const cleanAdr = appForm.adresse.trim().replace(/\s+/g, " ");

    if (!cleanNom) {
      errs.nomCandidate = "Le nom est obligatoire.";
    } else if (cleanNom.length < 2 || cleanNom.length > 50 || !NAME_REGEX.test(cleanNom)) {
      errs.nomCandidate = "2–50 lettres uniquement (espaces, tirets, apostrophes autorisés).";
    }

    if (!cleanPrenom) {
      errs.prenom = "Le prénom est obligatoire.";
    } else if (cleanPrenom.length < 2 || cleanPrenom.length > 50 || !NAME_REGEX.test(cleanPrenom)) {
      errs.prenom = "2–50 lettres uniquement (espaces, tirets, apostrophes autorisés).";
    }

    if (!cleanEmail) {
      errs.email = "L'email est obligatoire.";
    } else if (cleanEmail.length > 100 || !EMAIL_REGEX.test(cleanEmail)) {
      errs.email = "Format d'adresse email invalide (ex: prenom.nom@etudiant.tn).";
    }

    if (!cleanTel) {
      errs.telephone = "Le numéro de téléphone est obligatoire.";
    } else if (!PHONE_REGEX.test(cleanTel) || /^0+$/.test(cleanTel)) {
      errs.telephone = "Le téléphone doit contenir exactement 8 chiffres valides.";
    }

    if (cleanAdr.length > 0 && cleanAdr.length < 3) {
      errs.adresse = "Au moins 3 caractères (ou laisser vide).";
    } else if (cleanAdr.length > 150) {
      errs.adresse = "Maximum 150 caractères.";
    }

    if (!appForm.niveauId) {
      errs.niveauId = "Veuillez sélectionner votre niveau d'études.";
    }

    if (appForm.competenceIds.length === 0) {
      errs.competenceIds = "Veuillez cocher au moins une compétence maîtrisée.";
    }

    return errs;
  }, [appForm]);

  const getErr = (name) => (touched[name] ? fieldErrors[name] : "");

  const getInputClass = (name, base = "input") => {
    if (getErr(name)) return `${base} input-error`;
    if (touched[name] && appForm[name] && !fieldErrors[name]) {
      return `${base} input-valid`;
    }
    return base;
  };

  const handleOpenApply = (projet) => {
    setSelectedProjet(projet);
    setAppForm(INITIAL_APP_FORM);
    setTouched({});
    setSubmitMessage("");
    setSubmitError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBlur = (e) => {
    setTouched((prev) => ({ ...prev, [e.target.name]: true }));
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    if (name === "telephone") {
      const digits = value.replace(/\D/g, "").slice(0, 8);
      setAppForm({ ...appForm, telephone: digits });
      if (digits.length === 8) setTouched((p) => ({ ...p, telephone: true }));
      return;
    }
    if (name === "email") {
      setAppForm({ ...appForm, email: value.replace(/\s+/g, "") });
      return;
    }
    setAppForm({ ...appForm, [name]: value });
  };

  const handleToggleCompetence = (id) => {
    setTouched((prev) => ({ ...prev, competenceIds: true }));
    setAppForm((prev) => {
      const exists = prev.competenceIds.includes(id);
      return {
        ...prev,
        competenceIds: exists
          ? prev.competenceIds.filter((c) => c !== id)
          : [...prev.competenceIds, id],
      };
    });
  };

  const handleSubmitApplication = async (e) => {
    e.preventDefault();
    if (!selectedProjet) return;

    setSubmitError("");
    setSubmitMessage("");
    setTouched({
      nomCandidate: true,
      prenom: true,
      email: true,
      telephone: true,
      adresse: true,
      niveauId: true,
      competenceIds: true,
    });

    if (Object.keys(fieldErrors).length > 0) {
      setSubmitError("Veuillez corriger les champs signalés avant d'envoyer votre candidature.");
      return;
    }

    const cleanNom = appForm.nomCandidate.trim().replace(/\s+/g, " ");
    const cleanPrenom = appForm.prenom.trim().replace(/\s+/g, " ");
    const cleanEmail = appForm.email.trim().toLowerCase();
    const cleanTel = appForm.telephone.trim();
    const cleanAdr = appForm.adresse.trim().replace(/\s+/g, " ");

    setSubmitting(true);

    try {
      const { data } = await api.post("/public/candidatures", {
        ...appForm,
        nomCandidate: cleanNom,
        prenom: cleanPrenom,
        email: cleanEmail,
        telephone: cleanTel,
        adresse: cleanAdr || null,
        projetId: selectedProjet.id,
        niveauId: Number(appForm.niveauId),
      });
      setSubmitMessage(
        `Candidature envoyée pour "${data.projetTitre}" ! Score de compatibilité : ${data.score}% (un email de confirmation vous a été envoyé).`
      );
      setAppliedProjetIds((prev) =>
        prev.includes(selectedProjet.id) ? prev : [...prev, selectedProjet.id]
      );
      setAppForm(INITIAL_APP_FORM);
      setTouched({});
      setSelectedProjet(null);
    } catch (err) {
      setSubmitError(
        err.response?.data?.message || "Erreur lors de l'envoi de la candidature."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="stg-shell">
      {/* Visible Soft Drifting Sky-Teal-Indigo Ambient Orbs */}
      <div className="stg-orb stg-orb-1" aria-hidden="true" />
      <div className="stg-orb stg-orb-2" aria-hidden="true" />
      <div className="stg-orb stg-orb-3" aria-hidden="true" />

      {/* Ocean-Navy Glass Topbar */}
      <header className="stg-topbar">
        <div className="stg-topbar-inner">
          <div className="adm-brand">
            <div className="stg-logo" aria-hidden="true">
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
                <span className="stg-brand-pill">Portail Stages &amp; PFE</span>
              </div>
              <p className="adm-brand-sub">
                Découvrez nos sujets ouverts &amp; postulez librement sans compte
              </p>
            </div>
          </div>

          <div className="adm-topbar-actions">
            {!loading && (
              <div className="adm-user-chip">
                <span className="adm-online-dot" aria-hidden="true" />
                <span>{projets.length} offre(s) ouverte(s)</span>
              </div>
            )}
            <Link to="/" className="stg-top-link">
              <span>&larr; Espace Personnel</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Welcoming Animated Ocean-Teal Hero Banner + SVG Career Graphic */}
      <section className="stg-hero">
        <div className="stg-hero-aurora" aria-hidden="true" />
        <div className="stg-hero-grid" aria-hidden="true" />

        <div className="stg-hero-inner">
          <div className="adm-fade-1">
            <span className="stg-hero-tag">
              <span className="stg-hero-dot" />
              Accès libre Candidat &bull; Aucun compte requis
            </span>
            <h2 className="stg-hero-title">
              Démarrez votre{" "}
              <span className="stg-hero-gradient">Stage PFE chez DevTec</span>
            </h2>
            <p className="stg-hero-desc">
              Explorez nos sujets techniques encadrés par nos mentors, choisissez
              l&apos;offre qui correspond à vos compétences et envoyez votre
              candidature en moins d&apos;une minute.
            </p>
            <div className="stg-trust-row">
              <span className="stg-trust-pill">⚡ Candidature rapide</span>
              <span className="stg-trust-pill">✉️ Confirmation immédiate par email</span>
              <span className="stg-trust-pill">🎟️ Pass QR Code si retenu</span>
            </div>
          </div>

          <div className="stg-hero-graphic" aria-hidden="true">
            <svg
              className="adm-hero-svg"
              viewBox="0 0 320 150"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <linearGradient id="stgGradCyan" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
                <linearGradient id="stgGradBlue" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#60a5fa" />
                  <stop offset="100%" stopColor="#a78bfa" />
                </linearGradient>
              </defs>

              <ellipse
                cx="160"
                cy="78"
                rx="124"
                ry="50"
                stroke="rgba(56, 189, 248, 0.24)"
                strokeWidth="1.2"
                strokeDasharray="4 6"
              />
              <path
                className="adm-svg-flow"
                d="M52 46 C100 46, 118 76, 160 76 C204 76, 224 44, 270 44"
                stroke="url(#stgGradCyan)"
                strokeWidth="2.2"
                strokeDasharray="6 5"
              />
              <path
                className="adm-svg-flow"
                d="M58 112 C102 112, 120 84, 160 82 C202 80, 222 114, 266 114"
                stroke="url(#stgGradBlue)"
                strokeWidth="2"
                strokeDasharray="5 5"
              />

              {/* Central Graduation Cap Hub */}
              <g className="adm-svg-float-main">
                <rect
                  x="130"
                  y="46"
                  width="60"
                  height="60"
                  rx="16"
                  fill="rgba(6, 17, 38, 0.85)"
                  stroke="url(#stgGradCyan)"
                  strokeWidth="2"
                />
                <path
                  d="M174 71v8M146 71l14-7 14 7-14 7-14-7z"
                  stroke="#38bdf8"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M151 74v7c4 3.5 14 3.5 18 0v-7"
                  stroke="#34d399"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>

              {/* Floating Star Skill Node */}
              <g className="adm-svg-float-1">
                <rect
                  x="22"
                  y="28"
                  width="66"
                  height="36"
                  rx="11"
                  fill="rgba(6, 17, 38, 0.82)"
                  stroke="rgba(251, 191, 36, 0.55)"
                  strokeWidth="1.4"
                />
                <circle cx="40" cy="46" r="5.5" fill="#fbbf24" />
                <rect x="52" y="43" width="26" height="6" rx="3" fill="rgba(254, 243, 199, 0.85)" />
              </g>

              {/* Floating Offer Accepted Node */}
              <g className="adm-svg-float-2">
                <rect
                  x="232"
                  y="26"
                  width="68"
                  height="36"
                  rx="11"
                  fill="rgba(6, 17, 38, 0.82)"
                  stroke="rgba(52, 211, 153, 0.55)"
                  strokeWidth="1.4"
                />
                <path
                  d="M248 44l4 4 8-8"
                  stroke="#34d399"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="266" y="41" width="24" height="6" rx="3" fill="rgba(209, 250, 229, 0.85)" />
              </g>

              {/* Floating Session Badge */}
              <g className="adm-svg-float-1">
                <rect
                  x="226"
                  y="98"
                  width="70"
                  height="32"
                  rx="11"
                  fill="rgba(6, 17, 38, 0.82)"
                  stroke="rgba(96, 165, 250, 0.55)"
                  strokeWidth="1.4"
                />
                <circle cx="242" cy="114" r="4.5" fill="#60a5fa" />
                <rect x="253" y="111" width="32" height="6" rx="3" fill="rgba(219, 234, 254, 0.85)" />
              </g>
            </svg>
          </div>
        </div>
      </section>

      <main className="stg-main">
        {/* Overlapping Elevated Search & Multi-Filter Dock */}
        {!loading && !error && projets.length > 0 && (
          <div className="stg-filter-dock adm-fade-1">
            <div className="adm-search-wrap">
              <span className="adm-search-icon" aria-hidden="true">
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </span>
              <input
                className="input adm-search-input"
                type="search"
                placeholder="Rechercher un sujet, une technologie (Java, React...) ou un mentor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              className="select"
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
            >
              <option value="ALL">Toutes les sessions</option>
              <option value="JANVIER">Session Janvier</option>
              <option value="JUIN">Session Juin</option>
            </select>

            <select
              className="select"
              value={niveauFilter}
              onChange={(e) => setNiveauFilter(e.target.value)}
            >
              <option value="ALL">Tous les niveaux</option>
              {niveaux.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.niveau}
                </option>
              ))}
            </select>

            <select
              className="select"
              value={compFilter}
              onChange={(e) => setCompFilter(e.target.value)}
            >
              <option value="ALL">Toutes les compétences</option>
              {competences.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.libelle}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setSearchQuery("");
                  setSessionFilter("ALL");
                  setNiveauFilter("ALL");
                  setCompFilter("ALL");
                }}
              >
                Réinitialiser
              </button>
            )}
          </div>
        )}

        {loading && <div className="empty-state">Chargement des offres...</div>}
        {error && <div className="alert alert-error">{error}</div>}
        {submitMessage && <div className="alert alert-success">{submitMessage}</div>}

        {/* Elevated Application Form Card */}
        {selectedProjet && (
          <section className="stg-apply-card">
            <div className="stg-apply-header">
              <div>
                <h2 className="section-title">
                  Postuler : {selectedProjet.titre}
                </h2>
                <p className="muted" style={{ margin: "2px 0 0", fontSize: "0.83rem" }}>
                  {getSessionLabel(selectedProjet)} &bull; Encadré par{" "}
                  <strong>{selectedProjet.mentorNom}</strong> &bull; Places :{" "}
                  <strong>{selectedProjet.nbStagiairesMax || 1}</strong> &bull;
                  Score min :{" "}
                  <strong>{selectedProjet.scoreMinimal ?? 50}%</strong>
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setSelectedProjet(null)}
              >
                Fermer
              </button>
            </div>

            {submitError && <div className="alert alert-error">{submitError}</div>}

            <form onSubmit={handleSubmitApplication} className="form-grid-2" noValidate>
              <label className="field">
                <span>
                  Nom <span className="req-star">*</span>
                </span>
                <input
                  className={getInputClass("nomCandidate")}
                  name="nomCandidate"
                  placeholder="Ex: Ben Ali"
                  value={appForm.nomCandidate}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  required
                />
                {getErr("nomCandidate") && (
                  <span className="field-error">{getErr("nomCandidate")}</span>
                )}
              </label>

              <label className="field">
                <span>
                  Prénom <span className="req-star">*</span>
                </span>
                <input
                  className={getInputClass("prenom")}
                  name="prenom"
                  placeholder="Ex: Youssef"
                  value={appForm.prenom}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  required
                />
                {getErr("prenom") && (
                  <span className="field-error">{getErr("prenom")}</span>
                )}
              </label>

              <label className="field">
                <span>
                  Email <span className="req-star">*</span>
                </span>
                <input
                  className={getInputClass("email")}
                  name="email"
                  type="email"
                  placeholder="prenom.nom@etudiant.tn"
                  value={appForm.email}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  required
                />
                {getErr("email") ? (
                  <span className="field-error">{getErr("email")}</span>
                ) : (
                  <span className="field-hint">
                    Votre confirmation et votre Pass QR Code seront envoyés à cet email.
                  </span>
                )}
              </label>

              <label className="field">
                <span className="field-label-row">
                  <span>
                    Téléphone <span className="req-star">*</span>
                  </span>
                  <span className="field-counter">
                    {appForm.telephone.length}/8 chiffres
                  </span>
                </span>
                <input
                  className={getInputClass("telephone")}
                  name="telephone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={8}
                  placeholder="Ex: 22111222"
                  value={appForm.telephone}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  required
                />
                {getErr("telephone") && (
                  <span className="field-error">{getErr("telephone")}</span>
                )}
              </label>

              <label className="field">
                <span>Adresse</span>
                <input
                  className={getInputClass("adresse")}
                  name="adresse"
                  maxLength={150}
                  placeholder="Ex: Route de Tunis, Sfax (optionnel)"
                  value={appForm.adresse}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                />
                {getErr("adresse") && (
                  <span className="field-error">{getErr("adresse")}</span>
                )}
              </label>

              <label className="field">
                <span>
                  Niveau d&apos;études <span className="req-star">*</span>
                </span>
                <select
                  className={getInputClass("niveauId", "select")}
                  name="niveauId"
                  value={appForm.niveauId}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  required
                >
                  <option value="">-- Sélectionner --</option>
                  {niveaux.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.niveau}
                    </option>
                  ))}
                </select>
                {getErr("niveauId") && (
                  <span className="field-error">{getErr("niveauId")}</span>
                )}
              </label>

              {/* Competences with ★ indicator on Required Project Skills + Live Score Preview */}
              <div className="form-full">
                <div className="field-label-row" style={{ marginBottom: 4 }}>
                  <span className="field">
                    <span>
                      Vos compétences <span className="req-star">*</span>
                    </span>
                  </span>
                  <span className="muted" style={{ fontSize: "0.78rem" }}>
                    <span className="star-req">★</span> = Compétence requise pour ce stage
                  </span>
                </div>

                <div className="checkbox-group">
                  {sortedCompetencesForForm.map((c) => {
                    const isRequired = requiredCompMap.has(c.id);
                    return (
                      <label
                        key={c.id}
                        className={`checkbox-pill ${
                          isRequired ? "checkbox-pill-required" : ""
                        }`}
                        title={
                          isRequired
                            ? `Compétence requise pour ce stage (poids ${requiredCompMap.get(c.id)}/5)`
                            : "Compétence complémentaire"
                        }
                      >
                        <input
                          type="checkbox"
                          checked={appForm.competenceIds.includes(c.id)}
                          onChange={() => handleToggleCompetence(c.id)}
                        />
                        {isRequired && (
                          <span className="star-req" aria-label="Requise">
                            ★
                          </span>
                        )}
                        <span>{c.libelle}</span>
                      </label>
                    );
                  })}
                </div>

                {getErr("competenceIds") && (
                  <span className="field-error" style={{ display: "block", marginTop: 6 }}>
                    {getErr("competenceIds")}
                  </span>
                )}
              </div>

              <div className="form-full action-group" style={{ marginTop: 6 }}>
                <button
                  type="submit"
                  disabled={submitting}
                  className="stg-btn-gradient"
                >
                  {submitting ? "Envoi en cours..." : "Envoyer ma candidature →"}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSelectedProjet(null)}
                >
                  Annuler
                </button>
              </div>
            </form>
          </section>
        )}

        {!loading && !error && filteredProjets.length === 0 && (
          <div className="empty-state">
            {hasActiveFilters
              ? "Aucune offre ne correspond à vos critères de recherche."
              : "Aucune offre de stage ouverte pour le moment."}
          </div>
        )}

        {/* Offers Directory Header & 2-Column Modern Grid */}
        {!loading && !error && filteredProjets.length > 0 && (
          <section className="stack adm-fade-2">
            <div className="stg-offers-head">
              <h2 className="section-title">
                Offres de stage disponibles ({filteredProjets.length}
                {hasActiveFilters ? ` sur ${projets.length}` : ""})
              </h2>
              <span className="muted" style={{ fontSize: "0.82rem" }}>
                <span className="star-req">★</span> = Compétence recherchée sur le sujet
              </span>
            </div>

            <div className="stg-offers-grid">
              {filteredProjets.map((p) => {
                const daysLeft = getDaysRemaining(p.dateLimiteCandidature);
                const alreadyApplied = appliedProjetIds.includes(p.id);

                return (
                  <article key={p.id} className="stg-offer-card">
                    <div className="stg-offer-top">
                      <span className="badge badge-info">
                        {getSessionLabel(p)}
                      </span>
                      <span
                        className={`badge ${
                          daysLeft !== null && daysLeft <= 3
                            ? "badge-danger"
                            : "badge-info"
                        }`}
                      >
                        {daysLeft === 0
                          ? "Dernier jour !"
                          : daysLeft !== null && daysLeft > 0 && daysLeft <= 7
                          ? `Plus que ${daysLeft} jour(s)`
                          : `Limite : ${p.dateLimiteCandidature}`}
                      </span>
                    </div>

                    <h3 className="stg-offer-title">{p.titre}</h3>

                    <div className="stg-offer-meta">
                      <span>👤 Mentor : <strong>{p.mentorNom}</strong></span>
                      <span>&bull;</span>
                      <span>📅 {p.dateDebut} &rarr; {p.dateFin}</span>
                    </div>

                    <p className="stg-offer-desc">{p.objectifs}</p>

                    <div className="chip-list">
                      {p.niveaux.map((n) => (
                        <span key={n.id} className="badge badge-warning">
                          {n.niveau}
                        </span>
                      ))}
                      {p.competences.map((c) => (
                        <span
                          key={c.competenceId}
                          className="chip"
                          style={{
                            borderColor: "#fcd34d",
                            background: "#fffbeb",
                            fontWeight: 600,
                          }}
                        >
                          <span className="star-req">★</span>
                          {c.libelle}
                        </span>
                      ))}
                    </div>

                    <div className="stg-offer-footer">
                      <div className="action-group">
                        <span className="badge badge-success">
                          👥 {p.nbStagiairesMax || 1} place(s)
                        </span>
                        <span className="badge badge-warning">
                          🎯 Min {p.scoreMinimal ?? 50}%
                        </span>
                      </div>

                      {alreadyApplied ? (
                        <span
                          className="badge badge-success"
                          style={{ padding: "7px 14px" }}
                        >
                          ✓ Candidature envoyée
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenApply(p)}
                          className="stg-btn-gradient"
                        >
                          Postuler &rarr;
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
