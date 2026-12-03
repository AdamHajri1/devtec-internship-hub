import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function RhDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [projets, setProjets] = useState([]);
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

  useEffect(() => {
    let ignore = false;

    const loadProjets = async () => {
      try {
        const { data } = await api.get("/rh/projets");
        if (!ignore) setProjets(data);
      } catch {
        if (!ignore) setError("Impossible de charger les projets.");
      }
    };

    loadProjets();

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

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div style={{ maxWidth: 1050, margin: "32px auto", padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h2>Espace Agent RH — Publication des Projets ({user?.login})</h2>
        <button onClick={handleLogout} style={{ padding: "8px 14px", cursor: "pointer" }}>
          Déconnexion
        </button>
      </div>

      {message && <p style={{ color: "green" }}>{message}</p>}
      {error && <p style={{ color: "crimson" }}>{error}</p>}

      <h3>Tous les projets proposés ({projets.length})</h3>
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
    </div>
  );
}