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
    window.scrollTo({ top: 0, behavior: "smooth" });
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
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-brand">
            <h1 className="topbar-title">DevTec — Portail des Stages</h1>
            <p className="topbar-subtitle">
              Découvrez nos sujets PFE & stages ouverts aux candidatures.
            </p>
          </div>
          <div className="topbar-actions">
            <Link to="/login" className="btn btn-primary">
              Espace Personnel
            </Link>
          </div>
        </div>
      </header>

      <main className="page-container page-container-narrow stack-lg">
        {loading && <div className="empty-state">Chargement des offres...</div>}
        {error && <div className="alert alert-error">{error}</div>}
        {submitMessage && <div className="alert alert-success">{submitMessage}</div>}

        {selectedProjet && (
          <section className="card card-highlight">
            <div className="section-header">
              <h2 className="section-title">Postuler : {selectedProjet.titre}</h2>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setSelectedProjet(null)}
              >
                Fermer
              </button>
            </div>

            {submitError && <div className="alert alert-error">{submitError}</div>}

            <form onSubmit={handleSubmitApplication} className="form-grid-2">
              <label className="field">
                Nom
                <input
                  className="input"
                  name="nomCandidate"
                  placeholder="Ex: Ben Ali"
                  value={appForm.nomCandidate}
                  onChange={handleFormChange}
                  required
                />
              </label>

              <label className="field">
                Prénom
                <input
                  className="input"
                  name="prenom"
                  placeholder="Ex: Youssef"
                  value={appForm.prenom}
                  onChange={handleFormChange}
                  required
                />
              </label>

              <label className="field">
                Email
                <input
                  className="input"
                  name="email"
                  type="email"
                  placeholder="prenom.nom@etudiant.tn"
                  value={appForm.email}
                  onChange={handleFormChange}
                  required
                />
              </label>

              <label className="field">
                Téléphone
                <input
                  className="input"
                  name="telephone"
                  placeholder="Ex: 22 111 222"
                  value={appForm.telephone}
                  onChange={handleFormChange}
                />
              </label>

              <label className="field">
                Adresse
                <input
                  className="input"
                  name="adresse"
                  placeholder="Ex: Sfax"
                  value={appForm.adresse}
                  onChange={handleFormChange}
                />
              </label>

              <label className="field">
                Niveau d&apos;études
                <select
                  className="select"
                  name="niveauId"
                  value={appForm.niveauId}
                  onChange={handleFormChange}
                  required
                >
                  <option value="">-- Sélectionner --</option>
                  {niveaux.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.niveau}
                    </option>
                  ))}
                </select>
              </label>

              <div className="form-full">
                <span className="field">Vos compétences</span>
                <div className="checkbox-group">
                  {competences.map((c) => (
                    <label key={c.id} className="checkbox-pill">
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

              <div className="form-full">
                <button type="submit" disabled={submitting} className="btn btn-primary">
                  {submitting ? "Envoi en cours..." : "Envoyer ma candidature"}
                </button>
              </div>
            </form>
          </section>
        )}

        {!loading && !error && projets.length === 0 && (
          <div className="empty-state">Aucune offre de stage ouverte pour le moment.</div>
        )}

        <div className="stack">
          {projets.map((p) => (
            <article key={p.id} className="card">
              <div className="section-header">
                <h2 className="section-title">{p.titre}</h2>
                <span className="badge badge-info">
                  Date limite : {p.dateLimiteCandidature}
                </span>
              </div>

              <p className="muted" style={{ margin: "0 0 10px" }}>
                Encadré par <strong>{p.mentorNom}</strong> &bull; Du{" "}
                <strong>{p.dateDebut}</strong> au <strong>{p.dateFin}</strong>
              </p>

              <p style={{ margin: "0 0 14px" }}>{p.objectifs}</p>

              <div className="chip-list" style={{ marginBottom: 14 }}>
                {p.niveaux.map((n) => (
                  <span key={n.id} className="badge badge-warning">
                    {n.niveau}
                  </span>
                ))}
                {p.competences.map((c) => (
                  <span key={c.competenceId} className="chip">
                    {c.libelle}
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleOpenApply(p)}
                className="btn btn-primary"
              >
                Postuler à cette offre
              </button>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}