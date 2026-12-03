import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";

export default function PublicOffersPage() {
  const [projets, setProjets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    const loadOffers = async () => {
      try {
        const { data } = await api.get("/public/projets");
        if (!ignore) setProjets(data);
      } catch {
        if (!ignore) setError("Impossible de charger les offres de stage.");
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadOffers();

    return () => {
      ignore = true;
    };
  }, []);

  return (
    <div style={{ maxWidth: 960, margin: "32px auto", padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0 }}>DevTec — Offres de Stages</h2>
          <p style={{ margin: "4px 0 0", color: "#555" }}>
            Consultez nos projets de stage ouverts aux candidatures.
          </p>
        </div>
        <Link to="/login" style={{ padding: "8px 14px", border: "1px solid #333", borderRadius: 6, textDecoration: "none", color: "#333" }}>
          Espace Personnel (Connexion)
        </Link>
      </div>

      {loading && <p>Chargement des offres...</p>}
      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {!loading && !error && projets.length === 0 && (
        <p>Aucune offre de stage ouverte pour le moment.</p>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {projets.map((p) => (
          <div key={p.id} style={{ border: "1px solid #ccc", borderRadius: 8, padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0 }}>{p.titre}</h3>
              <span style={{ fontSize: 13, color: "#555" }}>
                Date limite : <strong>{p.dateLimiteCandidature}</strong>
              </span>
            </div>

            <p style={{ margin: "6px 0", fontSize: 14, color: "#555" }}>
              Encadré par <strong>{p.mentorNom}</strong> | Du <strong>{p.dateDebut}</strong> au <strong>{p.dateFin}</strong>
            </p>

            <p style={{ margin: "10px 0" }}>{p.objectifs}</p>

            <p style={{ margin: "6px 0", fontSize: 14 }}>
              <strong>Niveaux acceptés :</strong>{" "}
              {p.niveaux.length > 0 ? p.niveaux.map((n) => n.niveau).join(", ") : "Tous niveaux"}
            </p>

            <p style={{ margin: "6px 0", fontSize: 14 }}>
              <strong>Compétences recherchées :</strong>{" "}
              {p.competences.length > 0
                ? p.competences.map((c) => c.libelle).join(", ")
                : "Non spécifiées"}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}