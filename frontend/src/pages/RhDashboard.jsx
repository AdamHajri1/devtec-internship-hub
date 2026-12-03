import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const STATUT_STYLES = {
  EN_ATTENTE: { background: "#fff3cd", color: "#856404" },
  ACCEPTEE: { background: "#d4edda", color: "#155724" },
  REFUSEE: { background: "#f8d7da", color: "#721c24" },
};

export default function RhDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("projets");
  const [projets, setProjets] = useState([]);
  const [candidatures, setCandidatures] = useState([]);
  const [filterProjetId, setFilterProjetId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchProjets = async () => {
    try {
      const { data } = await api.get("/rh/projets");
      setProjets(data);
    } catch {
      setError("Impossible de charger les projets.");
    }
  };

  const fetchCandidatures = async (projetId = filterProjetId) => {
    try {
      const url = projetId ? `/rh/candidatures?projetId=${projetId}` : "/rh/candidatures";
      const { data } = await api.get(url);
      setCandidatures(data);
    } catch {
      setError("Impossible de charger les candidatures.");
    }
  };

  useEffect(() => {
    let ignore = false;

    const loadInitial = async () => {
      try {
        const [projetsRes, candRes] = await Promise.all([
          api.get("/rh/projets"),
          api.get("/rh/candidatures"),
        ]);
        if (!ignore) {
          setProjets(projetsRes.data);
          setCandidatures(candRes.data);
        }
      } catch {
        if (!ignore) setError("Erreur lors du chargement des données RH.");
      }
    };

    loadInitial();

    return () => {
      ignore = true;
    };
  }, []);

  const handleTogglePublie = async (id) => {
    setError("");
    setMessage("");
    try {
      const { data } = await api.patch(`/rh/projets/${id}/toggle-publie`);
      setMessage(
        data.publie
          ? `Le projet "${data.titre}" est maintenant publié.`
          : `Le projet "${data.titre}" a été dépublié (brouillon).`
      );
      fetchProjets();
    } catch (err) {
      setError(err.response?.data?.message || "Impossible de modifier le statut de publication.");
    }
  };

  const handleFilterChange = (e) => {
    const val = e.target.value;
    setFilterProjetId(val);
    fetchCandidatures(val);
  };

  const handleCandidatureStatut = async (id, statut) => {
    setError("");
    setMessage("");
    try {
      const { data } = await api.patch(`/rh/candidatures/${id}/statut`, { statut });
      setMessage(`Candidature de ${data.prenom} ${data.nomCandidate} marquée : ${data.statut}.`);
      fetchCandidatures();
    } catch (err) {
      setError(err.response?.data?.message || "Impossible de mettre à jour le statut.");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div style={{ maxWidth: 1100, margin: "32px auto", padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2>Espace Agent RH ({user?.login})</h2>
        <button onClick={handleLogout} style={{ padding: "8px 14px", cursor: "pointer" }}>
          Déconnexion
        </button>
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        <button
          type="button"
          onClick={() => setActiveTab("projets")}
          style={{
            padding: "8px 16px",
            cursor: "pointer",
            fontWeight: activeTab === "projets" ? "bold" : "normal",
            borderBottom: activeTab === "projets" ? "3px solid #333" : "1px solid #ccc",
          }}
        >
          Projets ({projets.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("candidatures")}
          style={{
            padding: "8px 16px",
            cursor: "pointer",
            fontWeight: activeTab === "candidatures" ? "bold" : "normal",
            borderBottom: activeTab === "candidatures" ? "3px solid #333" : "1px solid #ccc",
          }}
        >
          Candidatures ({candidatures.length})
        </button>
      </div>

      {message && <p style={{ color: "green" }}>{message}</p>}
      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {activeTab === "projets" && (
        <>
          <h3>Tous les projets proposés</h3>
          {projets.length === 0 ? (
            <p>Aucun projet proposé par les mentors pour le moment.</p>
          ) : (
            <table border="1" cellPadding="8" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Titre</th>
                  <th>Mentor</th>
                  <th>Période</th>
                  <th>Date limite</th>
                  <th>Niveaux</th>
                  <th>Compétences</th>
                  <th>Statut</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {projets.map((p) => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>{p.titre}</td>
                    <td>{p.mentorNom}</td>
                    <td>{p.dateDebut} → {p.dateFin}</td>
                    <td>{p.dateLimiteCandidature || "Non définie"}</td>
                    <td>{p.niveaux.length > 0 ? p.niveaux.map((n) => n.niveau).join(", ") : "—"}</td>
                    <td>
                      {p.competences.length > 0
                        ? p.competences.map((c) => `${c.libelle} (${c.poids})`).join(", ")
                        : "—"}
                    </td>
                    <td>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 12,
                          fontSize: 12,
                          background: p.publie ? "#d4edda" : "#fff3cd",
                        }}
                      >
                        {p.publie ? "Publié" : "Brouillon"}
                      </span>
                    </td>
                    <td>
                      <button onClick={() => handleTogglePublie(p.id)} style={{ cursor: "pointer" }}>
                        {p.publie ? "Dépublier" : "Publier"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}

      {activeTab === "candidatures" && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Candidatures reçues (triées par score)</h3>
            <select value={filterProjetId} onChange={handleFilterChange} style={{ padding: 6 }}>
              <option value="">Tous les projets</option>
              {projets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.titre}
                </option>
              ))}
            </select>
          </div>

          {candidatures.length === 0 ? (
            <p>Aucune candidature trouvée.</p>
          ) : (
            <table border="1" cellPadding="8" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th>Score</th>
                  <th>Candidat</th>
                  <th>Email / Tél</th>
                  <th>Projet</th>
                  <th>Niveau</th>
                  <th>Compétences</th>
                  <th>Statut</th>
                  <th>Décision</th>
                </tr>
              </thead>
              <tbody>
                {candidatures.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: "bold", textAlign: "center" }}>{c.score}%</td>
                    <td>{c.prenom} {c.nomCandidate}</td>
                    <td>
                      {c.email}
                      {c.telephone && <div style={{ fontSize: 12, color: "#555" }}>{c.telephone}</div>}
                    </td>
                    <td>{c.projetTitre}</td>
                    <td>{c.niveau}</td>
                    <td>{c.competences.length > 0 ? c.competences.join(", ") : "—"}</td>
                    <td>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 12,
                          fontSize: 12,
                          ...(STATUT_STYLES[c.statut] || {}),
                        }}
                      >
                        {c.statut}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          disabled={c.statut === "ACCEPTEE"}
                          onClick={() => handleCandidatureStatut(c.id, "ACCEPTEE")}
                          style={{ cursor: "pointer" }}
                        >
                          Accepter
                        </button>
                        <button
                          type="button"
                          disabled={c.statut === "REFUSEE"}
                          onClick={() => handleCandidatureStatut(c.id, "REFUSEE")}
                          style={{ cursor: "pointer", color: "crimson" }}
                        >
                          Refuser
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}