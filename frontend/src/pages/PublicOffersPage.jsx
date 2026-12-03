import { useEffect, useState } from "react";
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

export default function PublicOffersPage() {
  const [projets, setProjets] = useState([]);
  const [niveaux, setNiveaux] = useState([]);
  const [competences, setCompetences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedProjet, setSelectedProjet] = useState(null);
  const [appForm, setAppForm] = useState(INITIAL_APP_FORM);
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

  const handleOpenApply = (projet) => {
    setSelectedProjet(projet);
    setAppForm(INITIAL_APP_FORM);
    setSubmitMessage("");
    setSubmitError("");
  };

  const handleFormChange = (e) => {
    setAppForm({ ...appForm, [e.target.name]: e.target.value });
  };

  const handleToggleCompetence = (id) => {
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
    setSubmitting(true);

    try {
      const { data } = await api.post("/public/candidatures", {
        ...appForm,
        projetId: selectedProjet.id,
        niveauId: Number(appForm.niveauId),
      });
      setSubmitMessage(
        `Candidature envoyée pour "${data.projetTitre}" ! Score de compatibilité : ${data.score}%.`
      );
      setAppForm(INITIAL_APP_FORM);
      setSelectedProjet(null);
    } catch (err) {
      setSubmitError(err.response?.data?.message || "Erreur lors de l'envoi de la candidature.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 960, margin: "32px auto", padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0 }}>DevTec — Offres de Stages</h2>
          <p style={{ margin: "4px 0 0", color: "#555" }}>
            Consultez nos projets de stage ouverts aux candidatures.
          </p>
        </div>
        <Link
          to="/login"
          style={{ padding: "8px 14px", border: "1px solid #333", borderRadius: 6, textDecoration: "none", color: "#333" }}
        >
          Espace Personnel (Connexion)
        </Link>
      </div>

      {loading && <p>Chargement des offres...</p>}
      {error && <p style={{ color: "crimson" }}>{error}</p>}
      {submitMessage && (
        <p style={{ padding: 12, background: "#d4edda", color: "#155724", borderRadius: 6 }}>
          {submitMessage}
        </p>
      )}

      {selectedProjet && (
        <div style={{ marginBottom: 28, padding: 20, border: "2px solid #333", borderRadius: 8, background: "#fafafa" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Postuler : {selectedProjet.titre}</h3>
            <button type="button" onClick={() => setSelectedProjet(null)} style={{ cursor: "pointer" }}>
              Fermer
            </button>
          </div>

          {submitError && <p style={{ color: "crimson" }}>{submitError}</p>}

          <form
            onSubmit={handleSubmitApplication}
            style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10 }}
          >
            <input
              name="nomCandidate"
              placeholder="Nom"
              value={appForm.nomCandidate}
              onChange={handleFormChange}
              required
              style={{ padding: 8 }}
            />
            <input
              name="prenom"
              placeholder="Prénom"
              value={appForm.prenom}
              onChange={handleFormChange}
              required
              style={{ padding: 8 }}
            />
            <input
              name="email"
              type="email"
              placeholder="Email"
              value={appForm.email}
              onChange={handleFormChange}
              required
              style={{ padding: 8 }}
            />
            <input
              name="telephone"
              placeholder="Téléphone"
              value={appForm.telephone}
              onChange={handleFormChange}
              style={{ padding: 8 }}
            />
            <input
              name="adresse"
              placeholder="Adresse"
              value={appForm.adresse}
              onChange={handleFormChange}
              style={{ padding: 8 }}
            />
            <select
              name="niveauId"
              value={appForm.niveauId}
              onChange={handleFormChange}
              required
              style={{ padding: 8 }}
            >
              <option value="">-- Niveau d&apos;études --</option>
              {niveaux.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.niveau}
                </option>
              ))}
            </select>

            <div style={{ gridColumn: "1 / -1", marginTop: 6 }}>
              <strong>Vos compétences :</strong>
              <div style={{ display: "flex", gap: 14, marginTop: 6, flexWrap: "wrap" }}>
                {competences.map((c) => (
                  <label key={c.id} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <input
                      type="checkbox"
                      checked={appForm.competenceIds.includes(c.id)}
                      onChange={() => handleToggleCompetence(c.id)}
                    />
                    {c.libelle}
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{ gridColumn: "1 / -1", padding: 10, cursor: "pointer", marginTop: 6 }}
            >
              {submitting ? "Envoi en cours..." : "Envoyer ma candidature"}
            </button>
          </form>
        </div>
      )}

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

            <button
              type="button"
              onClick={() => handleOpenApply(p)}
              style={{ marginTop: 10, padding: "8px 16px", cursor: "pointer" }}
            >
              Postuler à cette offre
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}