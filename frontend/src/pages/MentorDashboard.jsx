import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const STATUTS_TACHE = ["A_FAIRE", "EN_COURS", "TERMINE"];

const INITIAL_FORM = {
  titre: "",
  dateDebut: "",
  dateFin: "",
  dateLimiteCandidature: "",
  moisRecrutement: new Date().getMonth() + 1,
  anneeRecrutement: new Date().getFullYear(),
  objectifs: "",
  niveauIds: [],
  competences: [],
};

export default function MentorDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [projets, setProjets] = useState([]);
  const [niveaux, setNiveaux] = useState([]);
  const [competencesRef, setCompetencesRef] = useState([]);

  const [form, setForm] = useState(INITIAL_FORM);
  const [selectedCompId, setSelectedCompId] = useState("");
  const [selectedPoids, setSelectedPoids] = useState(3);
  const [newTaskLabels, setNewTaskLabels] = useState({});

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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
        const [projetsRes, niveauxRes, compRes] = await Promise.all([
          api.get("/mentor/projets"),
          api.get("/public/niveaux"),
          api.get("/public/competences"),
        ]);
        if (!ignore) {
          setProjets(projetsRes.data);
          setNiveaux(niveauxRes.data);
          setCompetencesRef(compRes.data);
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

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleToggleNiveau = (id) => {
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
    const compId = Number(selectedCompId);
    if (form.competences.some((c) => c.competenceId === compId)) return;

    setForm((prev) => ({
      ...prev,
      competences: [
        ...prev.competences,
        { competenceId: compId, poids: Number(selectedPoids) },
      ],
    }));
    setSelectedCompId("");
    setSelectedPoids(3);
  };

  const handleRemoveCompetence = (compId) => {
    setForm((prev) => ({
      ...prev,
      competences: prev.competences.filter((c) => c.competenceId !== compId),
    }));
  };

  const handleCreateProjet = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    const todayStr = new Date().toISOString().slice(0, 10);
    if (form.titre.trim().length < 5) {
      setError("Le titre du projet doit contenir au moins 5 caractères.");
      return;
    }
    if (form.objectifs.trim().length < 10) {
      setError("Les objectifs du stage doivent contenir au moins 10 caractères.");
      return;
    }
    if (!form.dateDebut || !form.dateFin || form.dateFin <= form.dateDebut) {
      setError("La date de fin doit être strictement postérieure à la date de début.");
      return;
    }
    if (!form.dateLimiteCandidature) {
      setError("La date limite de candidature est obligatoire pour publier l'offre.");
      return;
    }
    if (form.dateLimiteCandidature < todayStr) {
      setError("La date limite de candidature ne peut pas être dans le passé.");
      return;
    }
    if (form.dateLimiteCandidature > form.dateFin) {
      setError("La date limite de candidature ne doit pas dépasser la date de fin du stage.");
      return;
    }

    try {
      await api.post("/mentor/projets", {
        ...form,
        titre: form.titre.trim(),
        objectifs: form.objectifs.trim(),
        moisRecrutement: Number(form.moisRecrutement),
        anneeRecrutement: Number(form.anneeRecrutement),
        dateLimiteCandidature: form.dateLimiteCandidature,
      });
      setMessage("Offre de stage publiée directement sur le portail candidats !");
      setForm(INITIAL_FORM);
      fetchProjets();
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de la publication du projet.");
    }
  };

  const handleTogglePublie = async (id) => {
    setError("");
    setMessage("");
    try {
      const { data } = await api.patch(`/mentor/projets/${id}/toggle-publie`);
      setMessage(
        data.publie
          ? `L'offre "${data.titre}" est de nouveau ouverte aux candidatures.`
          : `L'offre "${data.titre}" a été clôturée.`
      );
      fetchProjets();
    } catch (err) {
      setError(err.response?.data?.message || "Impossible de modifier la visibilité de l'offre.");
    }
  };

  const handleDeleteProjet = async (id) => {
    setError("");
    setMessage("");
    try {
      await api.delete(`/mentor/projets/${id}`);
      setMessage("Projet supprimé.");
      fetchProjets();
    } catch (err) {
      setError(err.response?.data?.message || "Impossible de supprimer ce projet.");
    }
  };

  const handleAddTache = async (projetId) => {
    const libelle = (newTaskLabels[projetId] || "").trim();
    if (!libelle) return;

    setError("");
    try {
      await api.post(`/mentor/projets/${projetId}/taches`, { libelle });
      setNewTaskLabels((prev) => ({ ...prev, [projetId]: "" }));
      fetchProjets();
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de l'ajout de la tâche.");
    }
  };

  const handleStatutChange = async (tacheId, statut) => {
    setError("");
    try {
      await api.patch(`/mentor/taches/${tacheId}/statut`, { statut });
      fetchProjets();
    } catch (err) {
      setError(err.response?.data?.message || "Impossible de modifier le statut.");
    }
  };

  const handleDeleteTache = async (tacheId) => {
    setError("");
    try {
      await api.delete(`/mentor/taches/${tacheId}`);
      fetchProjets();
    } catch (err) {
      setError(err.response?.data?.message || "Impossible de supprimer la tâche.");
    }
  };

  const getCompLibelle = (id) =>
    competencesRef.find((c) => c.id === id)?.libelle || `#${id}`;

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-brand">
            <h1 className="topbar-title">Espace Mentor — Projets &amp; Tâches</h1>
            <p className="topbar-subtitle">Proposez des sujets de stage et suivez les tâches.</p>
          </div>
          <div className="topbar-actions">
            <span className="user-pill">{user?.login}</span>
            <button onClick={handleLogout} className="btn btn-sm">
              Déconnexion
            </button>
          </div>
        </div>
      </header>

      <main className="page-container page-container-narrow stack-lg">
        {message && <div className="alert alert-success">{message}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <section className="card">
          <div className="section-header">
            <h2 className="section-title">Proposer un nouveau projet de stage</h2>
          </div>

          <form onSubmit={handleCreateProjet} className="form-grid-3">
            <label className="field form-full">
              Titre du projet
              <input
                className="input"
                name="titre"
                placeholder="Ex: Plateforme de gestion des stages"
                value={form.titre}
                onChange={handleChange}
                required
              />
            </label>

            <label className="field">
              Date début
              <input
                className="input"
                name="dateDebut"
                type="date"
                value={form.dateDebut}
                onChange={handleChange}
                required
              />
            </label>

            <label className="field">
              Date fin
              <input
                className="input"
                name="dateFin"
                type="date"
                value={form.dateFin}
                onChange={handleChange}
                required
              />
            </label>

            <label className="field">
              Date limite candidature *
              <input
                className="input"
                name="dateLimiteCandidature"
                type="date"
                value={form.dateLimiteCandidature}
                onChange={handleChange}
                required
              />
            </label>

            <label className="field">
              Mois recrutement (1–12)
              <input
                className="input"
                name="moisRecrutement"
                type="number"
                min="1"
                max="12"
                value={form.moisRecrutement}
                onChange={handleChange}
                required
              />
            </label>

            <label className="field">
              Année recrutement
              <input
                className="input"
                name="anneeRecrutement"
                type="number"
                min="2025"
                max="2035"
                value={form.anneeRecrutement}
                onChange={handleChange}
                required
              />
            </label>

            <label className="field form-full">
              Objectifs du stage
              <textarea
                className="textarea"
                name="objectifs"
                placeholder="Décrivez les objectifs et livrables attendus..."
                rows="3"
                value={form.objectifs}
                onChange={handleChange}
                required
              />
            </label>

            <div className="form-full">
              <span className="field">Niveaux requis</span>
              <div className="checkbox-group">
                {niveaux.map((n) => (
                  <label key={n.id} className="checkbox-pill">
                    <input
                      type="checkbox"
                      checked={form.niveauIds.includes(n.id)}
                      onChange={() => handleToggleNiveau(n.id)}
                    />
                    {n.niveau}
                  </label>
                ))}
              </div>
            </div>

            <div className="form-full">
              <span className="field">Compétences &amp; Poids</span>
              <div className="inline-row" style={{ marginTop: 6 }}>
                <select
                  className="select"
                  value={selectedCompId}
                  onChange={(e) => setSelectedCompId(e.target.value)}
                >
                  <option value="">-- Choisir une compétence --</option>
                  {competencesRef.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.libelle}
                    </option>
                  ))}
                </select>
                <input
                  className="input"
                  type="number"
                  min="1"
                  max="5"
                  value={selectedPoids}
                  onChange={(e) => setSelectedPoids(e.target.value)}
                  style={{ width: 84 }}
                  title="Poids (1 à 5)"
                />
                <button type="button" onClick={handleAddCompetence} className="btn">
                  + Ajouter
                </button>
              </div>

              {form.competences.length > 0 && (
                <div className="chip-list">
                  {form.competences.map((cp) => (
                    <span key={cp.competenceId} className="chip">
                      {getCompLibelle(cp.competenceId)} (poids {cp.poids})
                      <button
                        type="button"
                        className="chip-remove"
                        onClick={() => handleRemoveCompetence(cp.competenceId)}
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="form-full">
              <button type="submit" className="btn btn-primary">
                Publier l&apos;offre de stage
              </button>
            </div>
          </form>
        </section>

        <section className="stack">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <h2 className="section-title">Mes projets ({projets.length})</h2>
          </div>

          {projets.length === 0 ? (
            <div className="empty-state">Aucun projet créé pour le moment.</div>
          ) : (
            projets.map((p) => (
              <article key={p.id} className="card">
                <div className="section-header">
                  <div className="inline-row">
                    <h3 className="section-title">{p.titre}</h3>
                    <span className={`badge ${p.publie ? "badge-success" : "badge-warning"}`}>
                      {p.publie ? "Publié (Ouvert)" : "Clôturé"}
                    </span>
                  </div>
                  <div className="action-group">
                    <button
                      type="button"
                      onClick={() => handleTogglePublie(p.id)}
                      className="btn btn-sm"
                    >
                      {p.publie ? "Clôturer l'offre" : "Réouvrir l'offre"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProjet(p.id)}
                      className="btn btn-danger btn-sm"
                    >
                      Supprimer
                    </button>
                  </div>
                </div>

                <p className="muted" style={{ margin: "0 0 8px" }}>
                  Du <strong>{p.dateDebut}</strong> au <strong>{p.dateFin}</strong> &bull; Recrutement :{" "}
                  <strong>{p.moisRecrutement}/{p.anneeRecrutement}</strong>
                  {p.dateLimiteCandidature && (
                    <> &bull; Limite : <strong>{p.dateLimiteCandidature}</strong></>
                  )}
                </p>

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

                <div className="task-section">
                  <strong style={{ fontSize: "0.9rem" }}>Tâches ({p.taches.length})</strong>
                  <div className="inline-row" style={{ marginTop: 8 }}>
                    <input
                      className="input"
                      type="text"
                      placeholder="Ajouter une nouvelle tâche..."
                      value={newTaskLabels[p.id] || ""}
                      onChange={(e) =>
                        setNewTaskLabels({ ...newTaskLabels, [p.id]: e.target.value })
                      }
                    />
                    <button
                      type="button"
                      onClick={() => handleAddTache(p.id)}
                      className="btn btn-primary btn-sm"
                    >
                      Ajouter
                    </button>
                  </div>

                  {p.taches.length > 0 && (
                    <ul className="task-list">
                      {p.taches.map((t) => (
                        <li key={t.id} className="task-item">
                          <span style={{ flex: 1 }}>{t.libelle}</span>
                          <select
                            className="select"
                            value={t.statut}
                            onChange={(e) => handleStatutChange(t.id, e.target.value)}
                            style={{ width: 140 }}
                          >
                            {STATUTS_TACHE.map((s) => (
                              <option key={s} value={s}>
                                {s}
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
            ))
          )}
        </section>
      </main>
    </div>
  );
}