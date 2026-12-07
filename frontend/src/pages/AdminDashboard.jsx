import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const INITIAL_FORM = {
  login: "",
  mdp: "",
  role: "RH",
  nom: "",
  prenom: "",
  email: "",
  telephone: "",
  adresse: "",
  specialite: "",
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

const ROLE_BADGE = {
  ADMIN: "badge-danger",
  RH: "badge-info",
  MENTOR: "badge-warning",
};

const LOGIN_REGEX = /^[a-zA-Z][a-zA-Z0-9._-]{2,29}$/;
const NAME_REGEX = /^[\p{L}]+([ '-][\p{L}]+)*$/u;
const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_REGEX = /^\d{8}$/;

function formatPhone(tel) {
  if (!tel) return "—";
  const d = String(tel).replace(/\D/g, "");
  if (d.length === 8) {
    return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`;
  }
  return tel;
}

function getInitials(c) {
  if (c.prenom || c.nom) {
    const a = (c.prenom || "").trim().charAt(0);
    const b = (c.nom || "").trim().charAt(0);
    return (a + b).toUpperCase() || c.login.slice(0, 2).toUpperCase();
  }
  return (c.login || "AD").slice(0, 2).toUpperCase();
}

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [comptes, setComptes] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Saved Specialties state (Default + LocalStorage + DB)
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
  const [customSpecError, setCustomSpecError] = useState("");

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Delete confirmation modal state
  const [compteToDelete, setCompteToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Admin Change Own Password modal state
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [pwForm, setPwForm] = useState({
    ancienMdp: "",
    nouveauMdp: "",
    confirmMdp: "",
  });
  const [showAdminPws, setShowAdminPws] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  const isEditMode = editingId !== null;

  // Merge any specialties coming from existing Mentor accounts in DB
  const allSpecialites = useMemo(() => {
    const map = new Map();
    for (const s of savedSpecialites) {
      if (s && s.trim()) map.set(s.trim().toLowerCase(), s.trim());
    }
    for (const c of comptes) {
      if (c.specialite && c.specialite.trim()) {
        const clean = c.specialite.trim();
        if (!map.has(clean.toLowerCase())) {
          map.set(clean.toLowerCase(), clean);
        }
      }
    }
    if (form.specialite && form.specialite.trim() && !addingCustomSpec) {
      const clean = form.specialite.trim();
      if (!map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    }
    return Array.from(map.values());
  }, [savedSpecialites, comptes, form.specialite, addingCustomSpec]);

  const fetchComptes = async () => {
    try {
      const { data } = await api.get("/admin/comptes");
      setComptes(data);
    } catch {
      setError("Impossible de charger les comptes.");
    }
  };

  useEffect(() => {
    let ignore = false;

    const loadComptes = async () => {
      try {
        const { data } = await api.get("/admin/comptes");
        if (!ignore) setComptes(data);
      } catch {
        if (!ignore) setError("Impossible de charger les comptes.");
      }
    };

    loadComptes();

    return () => {
      ignore = true;
    };
  }, []);

  // KPI metrics
  const kpis = useMemo(() => {
    const total = comptes.length;
    const rh = comptes.filter((c) => c.role === "RH").length;
    const mentors = comptes.filter((c) => c.role === "MENTOR").length;
    const inactifs = comptes.filter((c) => !c.actif).length;
    return { total, rh, mentors, inactifs };
  }, [comptes]);

  const handleKpiClick = (type) => {
    if (type === "ALL") {
      setRoleFilter("ALL");
      setStatusFilter("ALL");
    } else if (type === "RH") {
      setRoleFilter((prev) => (prev === "RH" ? "ALL" : "RH"));
      setStatusFilter("ALL");
    } else if (type === "MENTOR") {
      setRoleFilter((prev) => (prev === "MENTOR" ? "ALL" : "MENTOR"));
      setStatusFilter("ALL");
    } else if (type === "INACTIF") {
      setRoleFilter("ALL");
      setStatusFilter((prev) => (prev === "INACTIF" ? "ALL" : "INACTIF"));
    }
  };

  // Filtered accounts for Search + Role + Status
  const filteredComptes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return comptes.filter((c) => {
      if (roleFilter !== "ALL" && c.role !== roleFilter) return false;
      if (statusFilter === "ACTIF" && !c.actif) return false;
      if (statusFilter === "INACTIF" && c.actif) return false;

      if (!q) return true;
      const haystack = [
        c.login,
        c.nom,
        c.prenom,
        `${c.nom || ""} ${c.prenom || ""}`,
        c.email,
        c.telephone,
        c.specialite,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [comptes, searchQuery, roleFilter, statusFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== "" || roleFilter !== "ALL" || statusFilter !== "ALL";

  const resetFilters = () => {
    setSearchQuery("");
    setRoleFilter("ALL");
    setStatusFilter("ALL");
  };

  // Save a custom specialty into localStorage & select it in form
  const handleAddCustomSpecialite = () => {
    const clean = customSpecInput.trim().replace(/\s+/g, " ");
    const letterMatches = clean.match(/\p{L}/gu) || [];
    if (!clean || clean.length < 2 || letterMatches.length < 2) {
      setCustomSpecError("Veuillez saisir au moins 2 lettres valides.");
      return;
    }
    if (clean.length > 80) {
      setCustomSpecError("Maximum 80 caractères.");
      return;
    }

    const existing = allSpecialites.find(
      (s) => s.toLowerCase() === clean.toLowerCase()
    );
    const chosen = existing || clean;

    if (!existing) {
      const updated = [...savedSpecialites, chosen];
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
        // Ignore storage quota errors
      }
    }

    setForm((prev) => ({ ...prev, specialite: chosen }));
    setTouched((prev) => ({ ...prev, specialite: true }));
    setCustomSpecInput("");
    setCustomSpecError("");
    setAddingCustomSpec(false);
  };

  // Live password requirement checks (Account form)
  const pwChecks = useMemo(() => {
    const pwd = form.mdp || "";
    const cleanLogin = form.login.trim();
    return {
      length: pwd.length >= 8 && pwd.length <= 64,
      upper: /[A-Z]/.test(pwd),
      lower: /[a-z]/.test(pwd),
      digit: /\d/.test(pwd),
      noSpaceAndNotLogin:
        pwd.length > 0 &&
        !/\s/.test(pwd) &&
        (!cleanLogin || pwd.toLowerCase() !== cleanLogin.toLowerCase()),
    };
  }, [form.mdp, form.login]);

  // Live password checks (Admin own password modal)
  const adminOwnPwChecks = useMemo(() => {
    const pwd = pwForm.nouveauMdp || "";
    return {
      length: pwd.length >= 8 && pwd.length <= 64,
      upper: /[A-Z]/.test(pwd),
      lower: /[a-z]/.test(pwd),
      digit: /\d/.test(pwd),
      noSpace: pwd.length > 0 && !/\s/.test(pwd),
      matchesConfirm:
        pwd.length > 0 && pwForm.confirmMdp === pwForm.nouveauMdp,
    };
  }, [pwForm.nouveauMdp, pwForm.confirmMdp]);

  // Comprehensive validation against rules & existing accounts (excluding editingId)
  const validationErrors = useMemo(() => {
    const errs = {};
    const otherComptes = comptes.filter((c) => c.id !== editingId);

    // 1. Login
    const cleanLogin = form.login.trim();
    if (!cleanLogin) {
      errs.login = "Le login est obligatoire.";
    } else if (cleanLogin.length < 3 || cleanLogin.length > 30) {
      errs.login = "Entre 3 et 30 caractères requis.";
    } else if (!LOGIN_REGEX.test(cleanLogin)) {
      errs.login =
        "Doit commencer par une lettre (lettres, chiffres, '.', '_' ou '-' uniquement).";
    } else if (
      otherComptes.some(
        (c) => c.login && c.login.toLowerCase() === cleanLogin.toLowerCase()
      )
    ) {
      errs.login = "Ce login existe déjà.";
    }

    // 2. Mot de passe (required on create, optional on edit)
    const pwd = form.mdp;
    if (!isEditMode || pwd.length > 0) {
      if (!pwd) {
        errs.mdp = "Le mot de passe est obligatoire.";
      } else if (/\s/.test(pwd)) {
        errs.mdp = "Le mot de passe ne doit pas contenir d'espaces.";
      } else if (pwd.length < 8 || pwd.length > 64) {
        errs.mdp = "Au moins 8 caractères requis (max 64).";
      } else if (!/[A-Z]/.test(pwd) || !/[a-z]/.test(pwd) || !/\d/.test(pwd)) {
        errs.mdp =
          "Doit inclure au moins une majuscule, une minuscule et un chiffre.";
      } else if (cleanLogin && pwd.toLowerCase() === cleanLogin.toLowerCase()) {
        errs.mdp = "Le mot de passe ne doit pas être identique au login.";
      }
    }

    // 3. Nom
    const cleanNom = form.nom.trim().replace(/\s+/g, " ");
    if (!cleanNom) {
      errs.nom = "Le nom est obligatoire.";
    } else if (cleanNom.length < 2 || cleanNom.length > 50) {
      errs.nom = "Entre 2 et 50 caractères requis.";
    } else if (!NAME_REGEX.test(cleanNom)) {
      errs.nom =
        "Lettres uniquement (espaces, tirets et apostrophes autorisés).";
    }

    // 4. Prénom
    const cleanPrenom = form.prenom.trim().replace(/\s+/g, " ");
    if (!cleanPrenom) {
      errs.prenom = "Le prénom est obligatoire.";
    } else if (cleanPrenom.length < 2 || cleanPrenom.length > 50) {
      errs.prenom = "Entre 2 et 50 caractères requis.";
    } else if (!NAME_REGEX.test(cleanPrenom)) {
      errs.prenom =
        "Lettres uniquement (espaces, tirets et apostrophes autorisés).";
    }

    // 5. Email (format + uniqueness across other accounts)
    const cleanEmail = form.email.trim().toLowerCase();
    if (!cleanEmail) {
      errs.email = "L'email est obligatoire.";
    } else if (cleanEmail.length > 100 || !EMAIL_REGEX.test(cleanEmail)) {
      errs.email = "Format d'email invalide (ex: prenom.nom@devtec.tn).";
    } else if (
      otherComptes.some(
        (c) => c.email && c.email.trim().toLowerCase() === cleanEmail
      )
    ) {
      errs.email = "Cet email est déjà utilisé par un autre utilisateur.";
    }

    // 6. Téléphone (strictly 8 digits + uniqueness)
    const cleanTel = form.telephone.trim();
    if (!cleanTel) {
      errs.telephone = "Le numéro de téléphone est obligatoire.";
    } else if (!PHONE_REGEX.test(cleanTel)) {
      errs.telephone = "Le téléphone doit contenir exactement 8 chiffres.";
    } else if (/^0+$/.test(cleanTel)) {
      errs.telephone = "Numéro de téléphone invalide.";
    } else if (
      otherComptes.some((c) => c.telephone && c.telephone.trim() === cleanTel)
    ) {
      errs.telephone =
        "Ce numéro de téléphone est déjà associé à un autre utilisateur.";
    }

    // 7. Adresse (optional, 3–150 chars if filled)
    const cleanAdresse = form.adresse.trim().replace(/\s+/g, " ");
    if (cleanAdresse.length > 0 && cleanAdresse.length < 3) {
      errs.adresse = "L'adresse doit contenir au moins 3 caractères.";
    } else if (cleanAdresse.length > 150) {
      errs.adresse = "L'adresse ne doit pas dépasser 150 caractères.";
    }

    // 8. Spécialité (required for MENTOR)
    if (form.role === "MENTOR") {
      const candidateSpec = addingCustomSpec
        ? customSpecInput.trim().replace(/\s+/g, " ")
        : form.specialite.trim().replace(/\s+/g, " ");
      const letterMatches = candidateSpec.match(/\p{L}/gu) || [];
      if (!candidateSpec) {
        errs.specialite = "Veuillez sélectionner ou ajouter une spécialité.";
      } else if (candidateSpec.length < 2 || letterMatches.length < 2) {
        errs.specialite =
          "Indiquez une spécialité valide (au moins 2 lettres).";
      } else if (candidateSpec.length > 80) {
        errs.specialite = "Maximum 80 caractères.";
      }
    }

    return errs;
  }, [form, comptes, editingId, isEditMode, addingCustomSpec, customSpecInput]);

  const getFieldError = (name) =>
    serverErrors[name] || (touched[name] ? validationErrors[name] : "");

  const getInputClass = (name, base = "input") => {
    const err = getFieldError(name);
    if (err) return `${base} input-error`;
    if (touched[name] && form[name] && !validationErrors[name]) {
      return `${base} input-valid`;
    }
    return base;
  };

  const handleBlur = (e) => {
    const { name } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    let nextValue = value;

    if (name === "telephone") {
      nextValue = value.replace(/\D/g, "").slice(0, 8);
    } else if (name === "login") {
      nextValue = value.replace(/\s+/g, "").slice(0, 30);
    } else if (name === "email") {
      nextValue = value.replace(/\s+/g, "");
    } else if (name === "specialite" && value === "__ADD_CUSTOM__") {
      setAddingCustomSpec(true);
      setCustomSpecInput("");
      setCustomSpecError("");
      return;
    }

    setServerErrors((prev) => {
      if (!prev[name]) return prev;
      const copy = { ...prev };
      delete copy[name];
      return copy;
    });

    if (name === "role" && nextValue === "RH") {
      setForm((prev) => ({ ...prev, role: nextValue, specialite: "" }));
      setTouched((prev) => ({ ...prev, specialite: false }));
      setAddingCustomSpec(false);
      setCustomSpecInput("");
      setCustomSpecError("");
      return;
    }

    setForm((prev) => ({ ...prev, [name]: nextValue }));

    if (
      name === "login" ||
      name === "email" ||
      name === "specialite" ||
      (name === "telephone" && nextValue.length === 8)
    ) {
      setTouched((prev) => ({ ...prev, [name]: true }));
    }
  };

  const startEdit = (compte) => {
    setError("");
    setMessage("");
    setServerErrors({});
    setTouched({});
    setShowPassword(false);
    setAddingCustomSpec(false);
    setCustomSpecInput("");
    setCustomSpecError("");
    setEditingId(compte.id);
    setForm({
      login: compte.login || "",
      mdp: "",
      role: compte.role || "RH",
      nom: compte.nom || "",
      prenom: compte.prenom || "",
      email: compte.email || "",
      telephone: compte.telephone || "",
      adresse: compte.adresse || "",
      specialite: compte.specialite || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setTouched({});
    setServerErrors({});
    setShowPassword(false);
    setAddingCustomSpec(false);
    setCustomSpecInput("");
    setCustomSpecError("");
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setServerErrors({});

    const allTouched = {
      login: true,
      mdp: !isEditMode || form.mdp.length > 0,
      nom: true,
      prenom: true,
      email: true,
      telephone: true,
      adresse: true,
      ...(form.role === "MENTOR" ? { specialite: true } : {}),
    };
    setTouched(allTouched);

    if (Object.keys(validationErrors).length > 0) {
      setError("Veuillez corriger les champs signalés avant d'enregistrer.");
      return;
    }

    // Resolve specialty (if user typed a custom specialty without clicking 'Ajouter', save & use it seamlessly!)
    let finalSpecialite = null;
    if (form.role === "MENTOR") {
      finalSpecialite = (
        addingCustomSpec ? customSpecInput : form.specialite
      )
        .trim()
        .replace(/\s+/g, " ");

      const existsInSaved = savedSpecialites.some(
        (s) => s.toLowerCase() === finalSpecialite.toLowerCase()
      );
      if (!existsInSaved) {
        const updated = [...savedSpecialites, finalSpecialite];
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
    }

    const payload = {
      login: form.login.trim(),
      mdp: form.mdp,
      ...(isEditMode ? {} : { role: form.role }),
      nom: form.nom.trim().replace(/\s+/g, " "),
      prenom: form.prenom.trim().replace(/\s+/g, " "),
      email: form.email.trim().toLowerCase(),
      telephone: form.telephone.trim(),
      adresse: form.adresse.trim().replace(/\s+/g, " ") || null,
      specialite: finalSpecialite,
    };

    setSubmitting(true);
    try {
      if (isEditMode) {
        await api.put(`/admin/comptes/${editingId}`, payload);
        setMessage(`Compte "${payload.login}" mis à jour avec succès.`);
        setEditingId(null);
      } else {
        await api.post("/admin/comptes", payload);
        setMessage(
          `Compte "${payload.login}" (${form.role}) créé avec succès.`
        );
      }
      setForm(INITIAL_FORM);
      setTouched({});
      setShowPassword(false);
      setAddingCustomSpec(false);
      setCustomSpecInput("");
      fetchComptes();
    } catch (err) {
      const status = err.response?.status;
      const apiData = err.response?.data;
      const msg =
        apiData?.message ||
        (status === 405
          ? "Veuillez redémarrer le serveur Backend Spring Boot pour activer la modification (HTTP 405)."
          : isEditMode
          ? "Erreur lors de la modification du compte."
          : "Erreur lors de la création du compte.");
      setError(msg);

      if (apiData?.errors) {
        setServerErrors(apiData.errors);
      } else {
        const lower = msg.toLowerCase();
        if (lower.includes("login")) setServerErrors({ login: msg });
        else if (lower.includes("email")) setServerErrors({ email: msg });
        else if (lower.includes("téléphone") || lower.includes("telephone")) {
          setServerErrors({ telephone: msg });
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (id) => {
    setError("");
    setMessage("");
    try {
      await api.patch(`/admin/comptes/${id}/toggle`);
      fetchComptes();
    } catch (err) {
      setError(
        err.response?.data?.message || "Impossible de modifier le statut."
      );
    }
  };

  const confirmDelete = async () => {
    if (!compteToDelete) return;
    setError("");
    setMessage("");
    setDeleting(true);

    try {
      await api.delete(`/admin/comptes/${compteToDelete.id}`);
      if (editingId === compteToDelete.id) {
        cancelEdit();
      }
      setMessage(`Compte "${compteToDelete.login}" supprimé définitivement.`);
      setCompteToDelete(null);
      fetchComptes();
    } catch (err) {
      const status = err.response?.status;
      const serverMsg = err.response?.data?.message;
      if (status === 405 || status === 404) {
        setError(
          serverMsg ||
            "Endpoint introuvable (HTTP " +
              status +
              ") : veuillez redémarrer le serveur Backend Spring Boot."
        );
      } else {
        setError(serverMsg || "Impossible de supprimer ce compte.");
      }
      setCompteToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleChangeOwnPassword = async (e) => {
    e.preventDefault();
    setPwError("");

    if (!pwForm.ancienMdp) {
      setPwError("Veuillez saisir votre ancien mot de passe.");
      return;
    }
    if (
      !adminOwnPwChecks.length ||
      !adminOwnPwChecks.upper ||
      !adminOwnPwChecks.lower ||
      !adminOwnPwChecks.digit ||
      !adminOwnPwChecks.noSpace
    ) {
      setPwError(
        "Le nouveau mot de passe doit respecter toutes les règles de sécurité."
      );
      return;
    }
    if (pwForm.nouveauMdp !== pwForm.confirmMdp) {
      setPwError("La confirmation du mot de passe ne correspond pas.");
      return;
    }

    setPwSaving(true);
    try {
      const { data } = await api.patch("/admin/comptes/me/password", {
        ancienMdp: pwForm.ancienMdp,
        nouveauMdp: pwForm.nouveauMdp,
      });
      setMessage(
        data?.message ||
          "Votre mot de passe administrateur a été modifié avec succès."
      );
      setPwModalOpen(false);
      setPwForm({ ancienMdp: "", nouveauMdp: "", confirmMdp: "" });
      setShowAdminPws(false);
    } catch (err) {
      const status = err.response?.status;
      setPwError(
        err.response?.data?.message ||
          (status === 404 || status === 405
            ? "Veuillez redémarrer le serveur Backend Spring Boot pour activer cette option."
            : "Erreur lors du changement de mot de passe.")
      );
    } finally {
      setPwSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="adm-shell">
      {/* Soft drifting ambient color orbs in background */}
      <div className="adm-bg-orb adm-bg-orb-1" aria-hidden="true" />
      <div className="adm-bg-orb adm-bg-orb-2" aria-hidden="true" />
      <div className="adm-bg-orb adm-bg-orb-3" aria-hidden="true" />

      {/* Modern Dark/Indigo Topbar */}
      <header className="adm-topbar">
        <div className="adm-topbar-inner">
          <div className="adm-brand">
            <div className="adm-logo" aria-hidden="true">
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
                <span className="adm-brand-pill">Administration</span>
              </div>
              <p className="adm-brand-sub">
                Gestion centralisée des comptes Agents RH &amp; Mentors
              </p>
            </div>
          </div>

          <div className="adm-topbar-actions">
            <div className="adm-user-chip">
              <span className="adm-online-dot" aria-hidden="true" />
              <span>{user?.login || "admin"}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setPwError("");
                setPwForm({ ancienMdp: "", nouveauMdp: "", confirmMdp: "" });
                setPwModalOpen(true);
              }}
              className="adm-top-btn"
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
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <span>Mon mot de passe</span>
            </button>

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

      {/* Animated Gradient Hero Banner with Vector Graphic */}
      <section className="adm-hero">
        <div className="adm-hero-aurora" aria-hidden="true" />
        <div className="adm-hero-grid" aria-hidden="true" />

        <div className="adm-hero-inner">
          <div className="adm-hero-copy adm-fade-1">
            <span className="adm-hero-tag">
              <span className="adm-hero-tag-dot" />
              Portail Sécurisé &bull; Contrôle des Accès
            </span>
            <h2 className="adm-hero-title">
              Bienvenue,{" "}
              <span className="adm-hero-gradient-text">
                {user?.login || "Admin"}
              </span>
            </h2>
            <p className="adm-hero-desc">
              Supervisez les comptes Agents RH et Mentors, gérez les spécialités
              d&apos;encadrement et contrôlez les autorisations de la plateforme
              DevTec en temps réel.
            </p>
          </div>

          {/* Animated Vector Network & Shield Graphic */}
          <div className="adm-hero-graphic" aria-hidden="true">
            <svg
              className="adm-hero-svg"
              viewBox="0 0 320 150"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <linearGradient id="admGradCyan" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#6366f1" />
                </linearGradient>
                <linearGradient id="admGradViolet" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#a78bfa" />
                  <stop offset="100%" stopColor="#ec4899" />
                </linearGradient>
                <linearGradient id="admGradEmerald" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="100%" stopColor="#06b6d4" />
                </linearGradient>
              </defs>

              {/* Soft glowing orbit rings */}
              <ellipse
                cx="165"
                cy="78"
                rx="118"
                ry="52"
                stroke="rgba(148, 163, 184, 0.16)"
                strokeWidth="1.2"
                strokeDasharray="4 5"
              />
              <ellipse
                cx="165"
                cy="78"
                rx="76"
                ry="34"
                stroke="rgba(56, 189, 248, 0.25)"
                strokeWidth="1.2"
              />

              {/* Animated connection paths */}
              <path
                className="adm-svg-flow"
                d="M72 44 C110 44, 125 75, 165 75"
                stroke="url(#admGradCyan)"
                strokeWidth="2"
                strokeDasharray="5 5"
              />
              <path
                className="adm-svg-flow"
                d="M258 42 C220 42, 205 75, 165 75"
                stroke="url(#admGradViolet)"
                strokeWidth="2"
                strokeDasharray="5 5"
              />
              <path
                className="adm-svg-flow"
                d="M242 118 C208 118, 195 82, 165 78"
                stroke="url(#admGradEmerald)"
                strokeWidth="2"
                strokeDasharray="5 5"
              />

              {/* Central Admin Shield Hub */}
              <g className="adm-svg-float-main">
                <rect
                  x="139"
                  y="49"
                  width="52"
                  height="52"
                  rx="15"
                  fill="rgba(15, 23, 42, 0.78)"
                  stroke="url(#admGradCyan)"
                  strokeWidth="2"
                />
                <path
                  d="M165 62L154 67v7c0 6.8 4.7 13.1 11 14.7 6.3-1.6 11-7.9 11-14.7v-7l-11-5z"
                  stroke="#38bdf8"
                  strokeWidth="2"
                  fill="rgba(56, 189, 248, 0.16)"
                />
                <path
                  d="M161 75l3 3 5-6"
                  stroke="#e0f2fe"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>

              {/* Floating RH Node */}
              <g className="adm-svg-float-1">
                <rect
                  x="32"
                  y="26"
                  width="56"
                  height="36"
                  rx="10"
                  fill="rgba(15, 23, 42, 0.72)"
                  stroke="rgba(56, 189, 248, 0.45)"
                  strokeWidth="1.4"
                />
                <circle cx="48" cy="44" r="5" fill="#38bdf8" />
                <rect
                  x="58"
                  y="41"
                  width="20"
                  height="6"
                  rx="3"
                  fill="rgba(226, 232, 240, 0.75)"
                />
              </g>

              {/* Floating Mentor Node */}
              <g className="adm-svg-float-2">
                <rect
                  x="236"
                  y="24"
                  width="58"
                  height="36"
                  rx="10"
                  fill="rgba(15, 23, 42, 0.72)"
                  stroke="rgba(167, 139, 250, 0.5)"
                  strokeWidth="1.4"
                />
                <circle cx="252" cy="42" r="5" fill="#a78bfa" />
                <rect
                  x="262"
                  y="39"
                  width="22"
                  height="6"
                  rx="3"
                  fill="rgba(226, 232, 240, 0.75)"
                />
              </g>

              {/* Floating Active Status Node */}
              <g className="adm-svg-float-1">
                <rect
                  x="224"
                  y="100"
                  width="64"
                  height="32"
                  rx="10"
                  fill="rgba(15, 23, 42, 0.72)"
                  stroke="rgba(52, 211, 153, 0.45)"
                  strokeWidth="1.4"
                />
                <circle cx="240" cy="116" r="4.5" fill="#34d399" />
                <rect
                  x="250"
                  y="113"
                  width="26"
                  height="6"
                  rx="3"
                  fill="rgba(209, 250, 229, 0.8)"
                />
              </g>
            </svg>
          </div>
        </div>
      </section>

      <main className="adm-main">
        {/* Interactive Clickable KPI Summary Cards (Overlapping Hero Banner) */}
        <section className="adm-kpi-grid adm-fade-1" aria-label="Statistiques des comptes">
          <button
            type="button"
            onClick={() => handleKpiClick("ALL")}
            className={`adm-kpi-card ${
              roleFilter === "ALL" && statusFilter === "ALL" ? "active" : ""
            }`}
          >
            <div className="adm-kpi-icon adm-kpi-blue" aria-hidden="true">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <div className="adm-kpi-info">
              <span className="adm-kpi-label">Total Comptes</span>
              <span className="adm-kpi-value">{kpis.total}</span>
              <span className="adm-kpi-hint">Voir tous</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleKpiClick("RH")}
            className={`adm-kpi-card ${roleFilter === "RH" ? "active" : ""}`}
          >
            <div className="adm-kpi-icon adm-kpi-cyan" aria-hidden="true">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
            </div>
            <div className="adm-kpi-info">
              <span className="adm-kpi-label">Agents RH</span>
              <span className="adm-kpi-value">{kpis.rh}</span>
              <span className="adm-kpi-hint">Filtrer RH</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleKpiClick("MENTOR")}
            className={`adm-kpi-card ${
              roleFilter === "MENTOR" ? "active" : ""
            }`}
          >
            <div className="adm-kpi-icon adm-kpi-violet" aria-hidden="true">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
            </div>
            <div className="adm-kpi-info">
              <span className="adm-kpi-label">Mentors</span>
              <span className="adm-kpi-value">{kpis.mentors}</span>
              <span className="adm-kpi-hint">Filtrer Mentors</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleKpiClick("INACTIF")}
            className={`adm-kpi-card ${
              statusFilter === "INACTIF" ? "active" : ""
            }`}
          >
            <div className="adm-kpi-icon adm-kpi-rose" aria-hidden="true">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
              </svg>
            </div>
            <div className="adm-kpi-info">
              <span className="adm-kpi-label">Comptes Désactivés</span>
              <span className="adm-kpi-value">{kpis.inactifs}</span>
              <span className="adm-kpi-hint">Filtrer inactifs</span>
            </div>
          </button>
        </section>

        {message && <div className="alert alert-success">{message}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {/* Create / Edit Account Card */}
        <section
          className={`adm-card adm-fade-2 ${isEditMode ? "adm-card-edit" : ""}`}
        >
          <div className="adm-card-header">
            <div className="adm-card-title-group">
              <div
                className={`adm-card-badge ${
                  isEditMode ? "adm-card-badge-edit" : ""
                }`}
                aria-hidden="true"
              >
                {isEditMode ? (
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                ) : (
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="8.5" cy="7" r="4" />
                    <line x1="20" y1="8" x2="20" y2="14" />
                    <line x1="23" y1="11" x2="17" y2="11" />
                  </svg>
                )}
              </div>
              <div>
                <h2 className="adm-card-title">
                  {isEditMode
                    ? `Modifier le compte #${editingId} (${form.role})`
                    : "Nouveau compte collaborateur"}
                </h2>
                <p className="adm-card-sub">
                  {isEditMode
                    ? "Mettez à jour les coordonnées ou réinitialisez le mot de passe."
                    : "Ajoutez un Agent RH ou un Mentor avec contrôle automatique des doublons."}
                </p>
              </div>
            </div>

            {isEditMode ? (
              <button
                type="button"
                onClick={cancelEdit}
                className="btn btn-sm"
              >
                Annuler la modification
              </button>
            ) : (
              <span className="muted" style={{ fontSize: "0.8rem" }}>
                Champs marqués <span className="req-star">*</span> obligatoires
              </span>
            )}
          </div>

          <form onSubmit={handleSubmit} className="form-grid-3" noValidate>
            {/* Login */}
            <label className="field">
              <span>
                Login <span className="req-star">*</span>
              </span>
              <input
                className={getInputClass("login")}
                name="login"
                placeholder="Ex: mentor2, rh_sfax"
                value={form.login}
                onChange={handleChange}
                onBlur={handleBlur}
                autoComplete="off"
                required
              />
              {getFieldError("login") ? (
                <span className="field-error">{getFieldError("login")}</span>
              ) : (
                <span className="field-hint">
                  3–30 car., commence par une lettre, unique.
                </span>
              )}
            </label>

            {/* Mot de passe */}
            <div className="field">
              <label htmlFor="admin-mdp">
                {isEditMode ? (
                  "Nouveau mot de passe (optionnel)"
                ) : (
                  <>
                    Mot de passe <span className="req-star">*</span>
                  </>
                )}
              </label>
              <div className="pw-input-box">
                <input
                  id="admin-mdp"
                  className={getInputClass("mdp")}
                  name="mdp"
                  type={showPassword ? "text" : "password"}
                  placeholder={
                    isEditMode
                      ? "Laisser vide pour garder l'actuel"
                      : "Min. 8 caractères sécurisés"
                  }
                  value={form.mdp}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  autoComplete="new-password"
                  required={!isEditMode}
                />
                <button
                  type="button"
                  className="pw-toggle-inline"
                  onClick={() => setShowPassword((v) => !v)}
                  title={
                    showPassword
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                >
                  {showPassword ? "🙈" : "👁"}
                </button>
              </div>
              {(!isEditMode || form.mdp.length > 0) && (
                <div className="pw-rules">
                  <span className={`pw-rule ${pwChecks.length ? "met" : ""}`}>
                    {pwChecks.length ? "✓" : "•"} 8+ car.
                  </span>
                  <span className={`pw-rule ${pwChecks.upper ? "met" : ""}`}>
                    {pwChecks.upper ? "✓" : "•"} Majuscule
                  </span>
                  <span className={`pw-rule ${pwChecks.lower ? "met" : ""}`}>
                    {pwChecks.lower ? "✓" : "•"} Minuscule
                  </span>
                  <span className={`pw-rule ${pwChecks.digit ? "met" : ""}`}>
                    {pwChecks.digit ? "✓" : "•"} Chiffre
                  </span>
                </div>
              )}
              {getFieldError("mdp") && (
                <span className="field-error">{getFieldError("mdp")}</span>
              )}
            </div>

            {/* Rôle */}
            <label className="field">
              <span>
                Rôle <span className="req-star">*</span>
              </span>
              <select
                className="select"
                name="role"
                value={form.role}
                onChange={handleChange}
                disabled={isEditMode}
              >
                <option value="RH">Agent RH</option>
                <option value="MENTOR">Mentor</option>
              </select>
              {isEditMode && (
                <span className="field-hint">
                  Le rôle est verrouillé après la création.
                </span>
              )}
            </label>

            {/* Nom */}
            <label className="field">
              <span>
                Nom <span className="req-star">*</span>
              </span>
              <input
                className={getInputClass("nom")}
                name="nom"
                placeholder="Ex: Ben Ali"
                value={form.nom}
                onChange={handleChange}
                onBlur={handleBlur}
                required
              />
              {getFieldError("nom") && (
                <span className="field-error">{getFieldError("nom")}</span>
              )}
            </label>

            {/* Prénom */}
            <label className="field">
              <span>
                Prénom <span className="req-star">*</span>
              </span>
              <input
                className={getInputClass("prenom")}
                name="prenom"
                placeholder="Ex: Amine"
                value={form.prenom}
                onChange={handleChange}
                onBlur={handleBlur}
                required
              />
              {getFieldError("prenom") && (
                <span className="field-error">{getFieldError("prenom")}</span>
              )}
            </label>

            {/* Email */}
            <label className="field">
              <span>
                Email professionnel <span className="req-star">*</span>
              </span>
              <input
                className={getInputClass("email")}
                name="email"
                type="email"
                placeholder="prenom.nom@devtec.tn"
                value={form.email}
                onChange={handleChange}
                onBlur={handleBlur}
                required
              />
              {getFieldError("email") && (
                <span className="field-error">{getFieldError("email")}</span>
              )}
            </label>

            {/* Téléphone */}
            <label className="field">
              <span className="field-label-row">
                <span>
                  Téléphone <span className="req-star">*</span>
                </span>
                <span className="field-counter">
                  {form.telephone.length}/8 chiffres
                </span>
              </span>
              <input
                className={getInputClass("telephone")}
                name="telephone"
                type="tel"
                inputMode="numeric"
                maxLength={8}
                placeholder="Ex: 22334455"
                value={form.telephone}
                onChange={handleChange}
                onBlur={handleBlur}
                required
              />
              {getFieldError("telephone") && (
                <span className="field-error">
                  {getFieldError("telephone")}
                </span>
              )}
            </label>

            {/* Adresse */}
            <label className="field">
              <span>Adresse</span>
              <input
                className={getInputClass("adresse")}
                name="adresse"
                maxLength={150}
                placeholder="Ex: Route de Tunis, Sfax (optionnel)"
                value={form.adresse}
                onChange={handleChange}
                onBlur={handleBlur}
              />
              {getFieldError("adresse") && (
                <span className="field-error">{getFieldError("adresse")}</span>
              )}
            </label>

            {/* Spécialité (Mentor uniquement) — Liste déroulante + Ajout personnalisé */}
            {form.role === "MENTOR" && (
              <div className="field">
                <div className="field-label-row">
                  <span>
                    Spécialité <span className="req-star">*</span>
                  </span>
                  {addingCustomSpec ? (
                    <button
                      type="button"
                      className="adm-spec-link"
                      onClick={() => {
                        setAddingCustomSpec(false);
                        setCustomSpecError("");
                      }}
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
                        setCustomSpecError("");
                      }}
                    >
                      + Nouvelle spécialité
                    </button>
                  )}
                </div>

                {addingCustomSpec ? (
                  <>
                    <div className="adm-spec-custom-row">
                      <input
                        className={`input ${
                          customSpecError || getFieldError("specialite")
                            ? "input-error"
                            : ""
                        }`}
                        type="text"
                        maxLength={80}
                        placeholder="Ex: Architecture Microservices"
                        value={customSpecInput}
                        onChange={(e) => {
                          setCustomSpecInput(e.target.value);
                          setCustomSpecError("");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddCustomSpecialite();
                          }
                        }}
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomSpecialite}
                        className="btn btn-primary btn-sm"
                        style={{ padding: "10px 12px", whiteSpace: "nowrap" }}
                      >
                        Ajouter
                      </button>
                    </div>
                    {customSpecError ? (
                      <span className="field-error">{customSpecError}</span>
                    ) : (
                      <span className="field-hint">
                        Sera enregistrée dans la liste déroulante pour les
                        prochains mentors.
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <select
                      className={getInputClass("specialite", "select")}
                      name="specialite"
                      value={form.specialite}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      required
                    >
                      <option value="">-- Sélectionner une spécialité --</option>
                      {allSpecialites.map((spec) => (
                        <option key={spec} value={spec}>
                          {spec}
                        </option>
                      ))}
                      <option value="__ADD_CUSTOM__">
                        ➕ Ajouter une autre spécialité...
                      </option>
                    </select>
                    {getFieldError("specialite") && (
                      <span className="field-error">
                        {getFieldError("specialite")}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}

            <div className="form-full action-group" style={{ marginTop: 6 }}>
              <button
                type="submit"
                disabled={submitting}
                className="adm-btn-gradient"
              >
                {submitting
                  ? "Enregistrement..."
                  : isEditMode
                  ? "Enregistrer les modifications"
                  : "Créer le compte"}
              </button>

              {isEditMode && (
                <button type="button" onClick={cancelEdit} className="btn">
                  Annuler
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Consultation, Search & Filtering Section */}
        <section className="adm-fade-3">
          <div className="section-header">
            <h2 className="section-title">
              Annuaire des comptes ({filteredComptes.length}
              {hasActiveFilters ? ` sur ${comptes.length}` : ""})
            </h2>
          </div>

          <div className="adm-toolbar">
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
                placeholder="Rechercher par login, nom, email, téléphone ou spécialité..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              className="select"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filtrer par rôle"
            >
              <option value="ALL">Tous les rôles</option>
              <option value="RH">Agents RH</option>
              <option value="MENTOR">Mentors</option>
              <option value="ADMIN">Administrateur</option>
            </select>

            <select
              className="select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filtrer par statut"
            >
              <option value="ALL">Tous les statuts</option>
              <option value="ACTIF">Actifs uniquement</option>
              <option value="INACTIF">Désactivés uniquement</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="btn btn-sm"
              >
                Réinitialiser
              </button>
            )}
          </div>

          {filteredComptes.length === 0 ? (
            <div className="empty-state">
              {hasActiveFilters
                ? "Aucun compte ne correspond à votre recherche ou vos filtres."
                : "Aucun compte trouvé."}
            </div>
          ) : (
            <div className="adm-table-card">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Collaborateur</th>
                    <th>Rôle</th>
                    <th>Contact</th>
                    <th>Spécialité &amp; Projets</th>
                    <th>Statut</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredComptes.map((c) => {
                    const nbProjets = Number(c.nbProjets || 0);
                    const deleteLocked =
                      c.role === "MENTOR" && nbProjets > 0;

                    return (
                      <tr
                        key={c.id}
                        className={
                          editingId === c.id ? "adm-row-editing" : undefined
                        }
                      >
                        <td>
                          <div className="adm-user-cell">
                            <div
                              className={`adm-avatar adm-avatar-${c.role}`}
                              aria-hidden="true"
                            >
                              {getInitials(c)}
                            </div>
                            <div className="adm-user-meta">
                              <span className="adm-user-name">
                                {c.nom
                                  ? `${c.prenom || ""} ${c.nom}`.trim()
                                  : "Administrateur Système"}
                              </span>
                              <span className="adm-user-login">
                                @{c.login} &bull; #{c.id}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td>
                          <span
                            className={`badge ${
                              ROLE_BADGE[c.role] || "badge-info"
                            }`}
                          >
                            {c.role}
                          </span>
                        </td>

                        <td>
                          {c.email || c.telephone ? (
                            <div className="adm-contact-meta">
                              <span className="adm-contact-email">
                                {c.email || "—"}
                              </span>
                              <span className="adm-contact-tel">
                                {c.telephone
                                  ? `📞 ${formatPhone(c.telephone)}`
                                  : ""}
                              </span>
                            </div>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>

                        <td>
                          {c.role === "MENTOR" ? (
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "flex-start",
                              }}
                            >
                              <span style={{ fontWeight: 600 }}>
                                {c.specialite || "—"}
                              </span>
                              <span
                                className={`adm-proj-badge ${
                                  nbProjets > 0
                                    ? "adm-proj-active"
                                    : "adm-proj-zero"
                                }`}
                              >
                                {nbProjets}{" "}
                                {nbProjets > 1
                                  ? "projets encadrés"
                                  : "projet encadré"}
                              </span>
                            </div>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>

                        <td>
                          <span
                            className={`adm-status-pill ${
                              c.actif ? "adm-status-on" : "adm-status-off"
                            }`}
                          >
                            <span className="adm-status-dot" />
                            {c.actif ? "Actif" : "Désactivé"}
                          </span>
                        </td>

                        <td>
                          {c.role !== "ADMIN" ? (
                            <div className="action-group">
                              <button
                                type="button"
                                onClick={() => startEdit(c)}
                                className="btn btn-link btn-sm"
                              >
                                Modifier
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggle(c.id)}
                                className="btn btn-sm"
                              >
                                {c.actif ? "Désactiver" : "Activer"}
                              </button>
                              <span
                                title={
                                  deleteLocked
                                    ? `Suppression bloquée : ce mentor encadre déjà ${nbProjets} projet(s) de stage. Désactivez son compte à la place.`
                                    : "Supprimer ce compte"
                                }
                              >
                                <button
                                  type="button"
                                  disabled={deleteLocked}
                                  onClick={() => setCompteToDelete(c)}
                                  className="btn btn-danger btn-sm"
                                >
                                  {deleteLocked ? "🔒 Supprimer" : "Supprimer"}
                                </button>
                              </span>
                            </div>
                          ) : (
                            <span
                              className="muted"
                              style={{ fontSize: "0.8rem", fontWeight: 600 }}
                            >
                              Compte principal
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Delete Confirmation Modal */}
      {compteToDelete && (
        <div
          className="modal-backdrop"
          onClick={() => !deleting && setCompteToDelete(null)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="section-title" style={{ marginBottom: 10 }}>
              Confirmer la suppression
            </h3>
            <p className="muted" style={{ margin: "0 0 18px" }}>
              Voulez-vous vraiment supprimer définitivement le compte{" "}
              <strong>@{compteToDelete.login}</strong> (
              {compteToDelete.nom
                ? `${compteToDelete.prenom || ""} ${compteToDelete.nom}`.trim()
                : compteToDelete.role}
              ) ? Cette action est irréversible.
            </p>
            <div
              className="action-group"
              style={{ justifyContent: "flex-end" }}
            >
              <button
                type="button"
                className="btn"
                disabled={deleting}
                onClick={() => setCompteToDelete(null)}
              >
                Annuler
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deleting}
                onClick={confirmDelete}
              >
                {deleting ? "Suppression..." : "Oui, supprimer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Change Own Password Modal */}
      {pwModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => !pwSaving && setPwModalOpen(false)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="section-header"
              style={{ marginBottom: 14, paddingBottom: 10, borderBottom: "1px solid var(--border)" }}
            >
              <h3 className="section-title">
                Changer mon mot de passe Admin
              </h3>
              <button
                type="button"
                className="btn btn-sm"
                disabled={pwSaving}
                onClick={() => setPwModalOpen(false)}
              >
                ✕
              </button>
            </div>

            {pwError && <div className="alert alert-error">{pwError}</div>}

            <form onSubmit={handleChangeOwnPassword} className="stack">
              <label className="field">
                <span>
                  Ancien mot de passe <span className="req-star">*</span>
                </span>
                <div className="pw-input-box">
                  <input
                    className="input"
                    type={showAdminPws ? "text" : "password"}
                    placeholder="Votre mot de passe actuel"
                    value={pwForm.ancienMdp}
                    onChange={(e) =>
                      setPwForm((p) => ({ ...p, ancienMdp: e.target.value }))
                    }
                    required
                  />
                  <button
                    type="button"
                    className="pw-toggle-inline"
                    onClick={() => setShowAdminPws((v) => !v)}
                    title={showAdminPws ? "Masquer" : "Afficher"}
                  >
                    {showAdminPws ? "🙈" : "👁"}
                  </button>
                </div>
              </label>

              <div className="field">
                <label htmlFor="adm-new-pw">
                  Nouveau mot de passe <span className="req-star">*</span>
                </label>
                <input
                  id="adm-new-pw"
                  className="input"
                  type={showAdminPws ? "text" : "password"}
                  placeholder="Nouveau mot de passe sécurisé"
                  value={pwForm.nouveauMdp}
                  onChange={(e) =>
                    setPwForm((p) => ({ ...p, nouveauMdp: e.target.value }))
                  }
                  required
                />
                <div className="pw-rules">
                  <span
                    className={`pw-rule ${
                      adminOwnPwChecks.length ? "met" : ""
                    }`}
                  >
                    {adminOwnPwChecks.length ? "✓" : "•"} 8+ car.
                  </span>
                  <span
                    className={`pw-rule ${adminOwnPwChecks.upper ? "met" : ""}`}
                  >
                    {adminOwnPwChecks.upper ? "✓" : "•"} Majuscule
                  </span>
                  <span
                    className={`pw-rule ${adminOwnPwChecks.lower ? "met" : ""}`}
                  >
                    {adminOwnPwChecks.lower ? "✓" : "•"} Minuscule
                  </span>
                  <span
                    className={`pw-rule ${adminOwnPwChecks.digit ? "met" : ""}`}
                  >
                    {adminOwnPwChecks.digit ? "✓" : "•"} Chiffre
                  </span>
                </div>
              </div>

              <label className="field">
                <span>
                  Confirmer le nouveau mot de passe{" "}
                  <span className="req-star">*</span>
                </span>
                <input
                  className={`input ${
                    pwForm.confirmMdp &&
                    pwForm.confirmMdp !== pwForm.nouveauMdp
                      ? "input-error"
                      : pwForm.confirmMdp && adminOwnPwChecks.matchesConfirm
                      ? "input-valid"
                      : ""
                  }`}
                  type={showAdminPws ? "text" : "password"}
                  placeholder="Retapez le nouveau mot de passe"
                  value={pwForm.confirmMdp}
                  onChange={(e) =>
                    setPwForm((p) => ({ ...p, confirmMdp: e.target.value }))
                  }
                  required
                />
                {pwForm.confirmMdp &&
                  pwForm.confirmMdp !== pwForm.nouveauMdp && (
                    <span className="field-error">
                      Les deux mots de passe ne correspondent pas.
                    </span>
                  )}
              </label>

              <div
                className="action-group"
                style={{ justifyContent: "flex-end", marginTop: 6 }}
              >
                <button
                  type="button"
                  className="btn"
                  disabled={pwSaving}
                  onClick={() => setPwModalOpen(false)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="adm-btn-gradient"
                >
                  {pwSaving ? "Mise à jour..." : "Mettre à jour"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
