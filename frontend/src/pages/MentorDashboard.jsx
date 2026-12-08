import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const STATUTS_TACHE = ["A_FAIRE", "EN_COURS", "TERMINEE"];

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

const INITIAL_FORM = {
  titre: "",
  dateDebut: "",
  dateFin: "",
  dateLimiteCandidature: "",
  moisRecrutement: new Date().getMonth() + 1,
  anneeRecrutement: new Date().getFullYear(),
  nbStagiairesMax: 1,
  scoreMinimal: 50,
  objectifs: "",
  niveauIds: [],
  competences: [],
};

function getLocalTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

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
  const [editingDeadlineId, setEditingDeadlineId] = useState(null);
  const [deadlineDraft, setDeadlineDraft] = useState("");
  const [savingDeadline, setSavingDeadline] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const todayStr = getLocalTodayIso();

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
    if (!form.dateDebut || !form.dateFin || form.dateFin <= form.dateDebut) {
      setError(
        "La date de fin doit être strictement postérieure à la date de début."
      );
      return;
    }
    if (!form.dateLimiteCandidature) {
      setError("La date limite de candidature est obligatoire.");
      return;
    }
    if (form.dateLimiteCandidature < todayStr) {
      setError("La date limite de candidature ne peut pas être dans le passé.");
      return;
    }
    if (form.dateLimiteCandidature > form.dateFin) {
      setError(
        "La date limite de candidature ne doit pas dépasser la date de fin du stage."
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

    try {
      await api.post("/mentor/projets", {
        ...form,
        titre: form.titre.trim(),
        objectifs: form.objectifs.trim(),
        moisRecrutement: Number(form.moisRecrutement),
        anneeRecrutement: Number(form.anneeRecrutement),
        nbStagiairesMax: nbMax,
        scoreMinimal: scoreMin,
        dateLimiteCandidature: form.dateLimiteCandidature,
      });
      setMessage(
        "Offre de stage publiée directement sur le portail candidats !"
      );
      setForm(INITIAL_FORM);
      fetchProjets();
    } catch (err) {
      setError(
        err.response?.data?.message || "Erreur lors de la publication du projet."
      );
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
      setError(
        err.response?.data?.message || "Impossible de supprimer ce projet."
      );
    }
  };

  const handleSaveDateLimite = async (projetId) => {
    if (!deadlineDraft) return;
    setError("");
    setMessage("");
    setSavingDeadline(true);
    try {
      const { data } = await api.patch(
        `/mentor/projets/${projetId}/date-limite`,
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

  const handleAddTache = async (projetId) => {
    const libelle = (newTaskLabels[projetId] || "").trim();
    if (!libelle) return;

    setError("");
    try {
      await api.post(`/mentor/projets/${projetId}/taches`, { libelle });
      setNewTaskLabels((prev) => ({ ...prev, [projetId]: "" }));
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

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-brand">
            <h1 className="topbar-title">
              Espace Mentor — Projets &amp; Suivi des Tâches
            </h1>
            <p className="topbar-subtitle">
              Publiez vos sujets de stage, suivez les stagiaires retenus et gérez
              leurs tâches.
            </p>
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

        {/* Publish New Stage Offer */}
        <section className="card">
          <div className="section-header">
            <h2 className="section-title">
              Publier une nouvelle offre de stage
            </h2>
            <span className="muted" style={{ fontSize: "0.82rem" }}>
              Publication directe &bull; Sélection 100% automatique à la clôture
            </span>
          </div>

          <form onSubmit={handleCreateProjet} className="form-grid-3">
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

            <label className="field">
              <span>
                Date début <span className="req-star">*</span>
              </span>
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
              <span>
                Date fin <span className="req-star">*</span>
              </span>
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
              <span>
                Date limite candidature <span className="req-star">*</span>
              </span>
              <input
                className="input"
                name="dateLimiteCandidature"
                type="date"
                min={todayStr}
                value={form.dateLimiteCandidature}
                onChange={handleChange}
                required
              />
              <span className="field-hint">
                Clôture &amp; sélection auto par le RH à cette date.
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
              <span>Période recrutement (Mois / Année)</span>
              <div className="inline-row">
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
                      checked={form.niveauIds.includes(n.id)}
                      onChange={() => handleToggleNiveau(n.id)}
                    />
                    {n.niveau}
                  </label>
                ))}
              </div>
            </div>

            <div className="form-full">
              <span className="field">
                <span>
                  Compétences &amp; Poids (1 à 5){" "}
                  <span className="req-star">*</span>
                </span>
              </span>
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

            <div className="form-full">
              <button type="submit" className="btn btn-primary">
                Publier l&apos;offre de stage
              </button>
            </div>
          </form>
        </section>

        {/* Mentor's Projects List */}
        <section className="stack">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <h2 className="section-title">Mes projets ({projets.length})</h2>
          </div>

          {projets.length === 0 ? (
            <div className="empty-state">
              Aucun projet créé pour le moment.
            </div>
          ) : (
            projets.map((p) => {
              const canDelete = !p.cloture && Number(p.nbCandidatures || 0) === 0;
              const cands = p.candidatures || [];
              const acceptedCount = cands.filter(
                (c) => c.statut === "ACCEPTEE"
              ).length;

              return (
                <article key={p.id} className="card">
                  <div className="section-header">
                    <div className="inline-row" style={{ flexWrap: "wrap" }}>
                      <h3 className="section-title">{p.titre}</h3>
                      {p.cloture ? (
                        <span className="badge badge-info">
                          ✓ Clôturé par RH &bull; {acceptedCount}/{p.nbStagiairesMax}{" "}
                          retenu(s)
                        </span>
                      ) : (
                        <span className="badge badge-success">
                          Ouvert ({p.nbCandidatures || 0} candidature(s))
                        </span>
                      )}
                    </div>

                    <div className="action-group">
                      {!p.cloture && (
                        editingDeadlineId === p.id ? (
                          <div className="inline-row" style={{ gap: 6 }}>
                            <input
                              className="input"
                              type="date"
                              min={todayStr}
                              max={p.dateFin || undefined}
                              value={deadlineDraft}
                              onChange={(e) => setDeadlineDraft(e.target.value)}
                              style={{ padding: "5px 8px", fontSize: "0.82rem", width: 148 }}
                            />
                            <button
                              type="button"
                              disabled={savingDeadline}
                              onClick={() => handleSaveDateLimite(p.id)}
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
                              setDeadlineDraft(p.dateLimiteCandidature || todayStr);
                            }}
                            className="btn btn-sm"
                          >
                            Modifier date limite
                          </button>
                        )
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

                  <p className="muted" style={{ margin: "0 0 8px" }}>
                    Du <strong>{p.dateDebut}</strong> au{" "}
                    <strong>{p.dateFin}</strong> &bull; Date limite :{" "}
                    <strong>{p.dateLimiteCandidature || "—"}</strong> &bull; Max
                    places : <strong>{p.nbStagiairesMax}</strong> &bull; Score
                    minimal : <strong>{p.scoreMinimal}%</strong>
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

                  {/* Automatic Selection / Ranking Preview & Final Results */}
                  <div className="task-section">
                    <strong style={{ fontSize: "0.9rem" }}>
                      {p.cloture
                        ? `Résultat de la sélection automatique (${cands.length} candidat(s))`
                        : `Classement provisoire des candidatures (${cands.length})`}
                    </strong>

                    {cands.length === 0 ? (
                      <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.84rem" }}>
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

                  {/* Tasks Tracking Section */}
                  <div className="task-section">
                    <strong style={{ fontSize: "0.9rem" }}>
                      Tâches du stage ({p.taches.length})
                    </strong>
                    <div className="inline-row" style={{ marginTop: 8 }}>
                      <input
                        className="input"
                        type="text"
                        placeholder="Ajouter une nouvelle tâche..."
                        value={newTaskLabels[p.id] || ""}
                        onChange={(e) =>
                          setNewTaskLabels({
                            ...newTaskLabels,
                            [p.id]: e.target.value,
                          })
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
                              onChange={(e) =>
                                handleStatutChange(t.id, e.target.value)
                              }
                              style={{ width: 145 }}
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
              );
            })
          )}
        </section>
      </main>
    </div>
  );
}
