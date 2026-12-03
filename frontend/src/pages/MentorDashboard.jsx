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

    try {
      await api.post("/mentor/projets", {
        ...form,
        moisRecrutement: Number(form.moisRecrutement),
        anneeRecrutement: Number(form.anneeRecrutement),
        dateLimiteCandidature: form.dateLimiteCandidature || null,
      });
      setMessage("Projet créé en brouillon avec succès.");
      setForm(INITIAL_FORM);
      fetchProjets();
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de la création du projet.");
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
    <div style={{ maxWidth: 1000, margin: "32px auto", padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h2>Espace Mentor — Projets & Tâches ({user?.login})</h2>
        <button onClick={handleLogout} style={{ padding: "8px 14px", cursor: "pointer" }}>
          Déconnexion
        </button>
      </div>

      {message && <p style={{ color: "green" }}>{message}</p>}
      {error && <p style={{ color: "crimson" }}>{error}</p>}

      <h3>Proposer un nouveau projet de stage</h3>
      <form
        onSubmit={handleCreateProjet}
        style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 32, padding: 16, border: "1px solid #ddd", borderRadius: 8 }}
      >
        <input
          name="titre"
          placeholder="Titre du projet"
          value={form.titre}
          onChange={handleChange}
          required
          style={{ gridColumn: "1 / -1", padding: 8 }}
        />

        <label style={{ display: "flex", flexDirection: "column", fontSize: 13 }}>
          Date début
          <input name="dateDebut" type="date" value={form.dateDebut} onChange={handleChange} required style={{ padding: 8 }} />
        </label>

        <label style={{ display: "flex", flexDirection: "column", fontSize: 13 }}>
          Date fin
          <input name="dateFin" type="date" value={form.dateFin} onChange={handleChange} required style={{ padding: 8 }} />
        </label>

        <label style={{ display: "flex", flexDirection: "column", fontSize: 13 }}>
          Date limite candidature
          <input name="dateLimiteCandidature" type="date" value={form.dateLimiteCandidature} onChange={handleChange} style={{ padding: 8 }} />
        </label>

        <label style={{ display: "flex", flexDirection: "column", fontSize: 13 }}>
          Mois recrutement (1-12)
          <input name="moisRecrutement" type="number" min="1" max="12" value={form.moisRecrutement} onChange={handleChange} required style={{ padding: 8 }} />
        </label>

        <label style={{ display: "flex", flexDirection: "column", fontSize: 13 }}>
          Année recrutement
          <input name="anneeRecrutement" type="number" min="2025" max="2035" value={form.anneeRecrutement} onChange={handleChange} required style={{ padding: 8 }} />
        </label>

        <textarea
          name="objectifs"
          placeholder="Objectifs du stage..."
          rows="3"
          value={form.objectifs}
          onChange={handleChange}
          required
          style={{ gridColumn: "1 / -1", padding: 8 }}
        />

        <div style={{ gridColumn: "1 / -1" }}>
          <strong>Niveaux requis :</strong>
          <div style={{ display: "flex", gap: 16, marginTop: 6, flexWrap: "wrap" }}>
            {niveaux.map((n) => (
              <label key={n.id} style={{ display: "flex", alignItems: "center", gap: 4 }}>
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

        <div style={{ gridColumn: "1 / -1" }}>
          <strong>Compétences & Poids :</strong>
          <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
            <select
              value={selectedCompId}
              onChange={(e) => setSelectedCompId(e.target.value)}
              style={{ padding: 8, flex: 1 }}
            >
              <option value="">-- Choisir une compétence --</option>
              {competencesRef.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.libelle}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              max="5"
              value={selectedPoids}
              onChange={(e) => setSelectedPoids(e.target.value)}
              style={{ width: 70, padding: 8 }}
              title="Poids (1 à 5)"
            />
            <button type="button" onClick={handleAddCompetence} style={{ padding: "8px 14px", cursor: "pointer" }}>
              + Ajouter
            </button>
          </div>

          {form.competences.length > 0 && (
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              {form.competences.map((cp) => (
                <span
                  key={cp.competenceId}
                  style={{ padding: "4px 10px", background: "#f0f0f0", borderRadius: 16, fontSize: 13 }}
                >
                  {getCompLibelle(cp.competenceId)} (poids: {cp.poids}){" "}
                  <button
                    type="button"
                    onClick={() => handleRemoveCompetence(cp.competenceId)}
                    style={{ border: "none", background: "transparent", cursor: "pointer", color: "crimson" }}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <button type="submit" style={{ gridColumn: "1 / -1", padding: 10, cursor: "pointer" }}>
          Enregistrer le projet
        </button>
      </form>

      <h3>Mes projets ({projets.length})</h3>
      {projets.length === 0 ? (
        <p>Aucun projet créé pour le moment.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {projets.map((p) => (
            <div key={p.id} style={{ border: "1px solid #ccc", borderRadius: 8, padding: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h4 style={{ margin: 0 }}>
                  {p.titre}{" "}
                  <span style={{ fontSize: 12, padding: "2px 8px", borderRadius: 12, background: p.publie ? "#d4edda" : "#fff3cd" }}>
                    {p.publie ? "Publié" : "Brouillon"}
                  </span>
                </h4>
                {!p.publie && (
                  <button onClick={() => handleDeleteProjet(p.id)} style={{ color: "crimson", cursor: "pointer" }}>
                    Supprimer
                  </button>
                )}
              </div>

              <p style={{ margin: "8px 0", fontSize: 14, color: "#555" }}>
                Du <strong>{p.dateDebut}</strong> au <strong>{p.dateFin}</strong> | Recrutement :{" "}
                <strong>{p.moisRecrutement}/{p.anneeRecrutement}</strong>
                {p.dateLimiteCandidature && <> | Limite : <strong>{p.dateLimiteCandidature}</strong></>}
              </p>

              <p style={{ margin: "8px 0" }}>{p.objectifs}</p>

              <p style={{ margin: "6px 0", fontSize: 14 }}>
                <strong>Niveaux :</strong>{" "}
                {p.niveaux.length > 0 ? p.niveaux.map((n) => n.niveau).join(", ") : "—"}
              </p>

              <p style={{ margin: "6px 0", fontSize: 14 }}>
                <strong>Compétences :</strong>{" "}
                {p.competences.length > 0
                  ? p.competences.map((c) => `${c.libelle} (poids ${c.poids})`).join(", ")
                  : "—"}
              </p>

              <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid #eee" }}>
                <strong>Tâches ({p.taches.length})</strong>
                <div style={{ display: "flex", gap: 8, margin: "8px 0" }}>
                  <input
                    type="text"
                    placeholder="Nouvelle tâche..."
                    value={newTaskLabels[p.id] || ""}
                    onChange={(e) => setNewTaskLabels({ ...newTaskLabels, [p.id]: e.target.value })}
                    style={{ flex: 1, padding: 6 }}
                  />
                  <button type="button" onClick={() => handleAddTache(p.id)} style={{ padding: "6px 12px", cursor: "pointer" }}>
                    Ajouter tâche
                  </button>
                </div>

                {p.taches.length > 0 && (
                  <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                    {p.taches.map((t) => (
                      <li key={t.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ flex: 1 }}>{t.libelle}</span>
                        <select
                          value={t.statut}
                          onChange={(e) => handleStatutChange(t.id, e.target.value)}
                          style={{ padding: 4 }}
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
                          style={{ color: "crimson", cursor: "pointer" }}
                        >
                          Supprimer
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}