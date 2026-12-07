import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const STATUT_BADGE = {
  EN_ATTENTE: "badge-warning",
  ACCEPTEE: "badge-success",
  REFUSEE: "badge-danger",
};

const INITIAL_STATS = {
  totalProjets: 0,
  projetsPublies: 0,
  candidaturesEnAttente: 0,
  conventionsGenerees: 0,
};

export default function RhDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("projets");
  const [stats, setStats] = useState(INITIAL_STATS);
  const [projets, setProjets] = useState([]);
  const [candidatures, setCandidatures] = useState([]);
  const [conventions, setConventions] = useState([]);
  const [filterProjetId, setFilterProjetId] = useState("");
  const [selectedConvention, setSelectedConvention] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchStats = async () => {
    try {
      const { data } = await api.get("/rh/stats");
      setStats(data);
    } catch {
      // Keep existing stats if refresh fails
    }
  };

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

  const fetchConventions = async () => {
    try {
      const { data } = await api.get("/rh/conventions");
      setConventions(data);
    } catch {
      setError("Impossible de charger les conventions.");
    }
  };

  useEffect(() => {
    let ignore = false;

    const loadInitial = async () => {
      try {
        const [statsRes, projetsRes, candRes, convRes] = await Promise.all([
          api.get("/rh/stats"),
          api.get("/rh/projets"),
          api.get("/rh/candidatures"),
          api.get("/rh/conventions"),
        ]);
        if (!ignore) {
          setStats(statsRes.data);
          setProjets(projetsRes.data);
          setCandidatures(candRes.data);
          setConventions(convRes.data);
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

  const conventionByCandidatureId = Object.fromEntries(
    conventions.map((conv) => [conv.candidatureId, conv])
  );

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
      fetchStats();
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
      fetchStats();
    } catch (err) {
      setError(err.response?.data?.message || "Impossible de mettre à jour le statut.");
    }
  };

  const handleGenerateConvention = async (candidatureId) => {
    setError("");
    setMessage("");
    try {
      const { data } = await api.post(`/rh/conventions/candidature/${candidatureId}`);
      setMessage(`Convention ${data.numero} générée avec succès.`);
      await Promise.all([fetchConventions(), fetchStats()]);
      setSelectedConvention(data);
    } catch (err) {
      setError(err.response?.data?.message || "Impossible de générer la convention.");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="app-shell">
      <header className="topbar no-print">
        <div className="topbar-inner">
          <div className="topbar-brand">
            <h1 className="topbar-title">Espace Agent RH</h1>
            <p className="topbar-subtitle">
              Publication des offres, sélection des candidats et conventions de stage.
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

      <main className="page-container">
        <div className="no-print">
          <section className="kpi-grid" aria-label="Indicateurs RH">
            <button
              type="button"
              className="kpi-card"
              onClick={() => setActiveTab("projets")}
            >
              <span className="kpi-label">Total projets</span>
              <span className="kpi-value">{stats.totalProjets}</span>
            </button>

            <button
              type="button"
              className="kpi-card kpi-card-success"
              onClick={() => setActiveTab("projets")}
            >
              <span className="kpi-label">Offres publiées</span>
              <span className="kpi-value">{stats.projetsPublies}</span>
            </button>

            <button
              type="button"
              className="kpi-card kpi-card-warning"
              onClick={() => setActiveTab("candidatures")}
            >
              <span className="kpi-label">Candidatures en attente</span>
              <span className="kpi-value">{stats.candidaturesEnAttente}</span>
            </button>

            <button
              type="button"
              className="kpi-card"
              onClick={() => setActiveTab("conventions")}
            >
              <span className="kpi-label">Conventions générées</span>
              <span className="kpi-value">{stats.conventionsGenerees}</span>
            </button>
          </section>

          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${activeTab === "projets" ? "active" : ""}`}
              onClick={() => setActiveTab("projets")}
            >
              Projets ({projets.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === "candidatures" ? "active" : ""}`}
              onClick={() => setActiveTab("candidatures")}
            >
              Candidatures ({candidatures.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === "conventions" ? "active" : ""}`}
              onClick={() => setActiveTab("conventions")}
            >
              Conventions ({conventions.length})
            </button>
          </div>

          {message && <div className="alert alert-success">{message}</div>}
          {error && <div className="alert alert-error">{error}</div>}
        </div>

        {selectedConvention && (
          <section className="convention-sheet">
            <div className="no-print" style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginBottom: 16 }}>
              <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm">
                Imprimer / PDF
              </button>
              <button type="button" onClick={() => setSelectedConvention(null)} className="btn btn-sm">
                Fermer
              </button>
            </div>

            <div className="convention-header">
              <h2 style={{ margin: 0 }}>DEVTEC — CONVENTION DE STAGE</h2>
              <p style={{ margin: "6px 0 0" }}>
                N° <strong>{selectedConvention.numero}</strong> — Établie le{" "}
                <strong>{selectedConvention.dateCreation}</strong>
              </p>
            </div>

            <div className="convention-grid">
              <div>
                <h4 style={{ margin: "0 0 8px" }}>Informations du Stagiaire</h4>
                <p style={{ margin: "4px 0" }}>
                  <strong>Nom &amp; Prénom :</strong> {selectedConvention.stagiairePrenom}{" "}
                  {selectedConvention.stagiaireNom}
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Email :</strong> {selectedConvention.stagiaireEmail}
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Téléphone :</strong> {selectedConvention.stagiaireTelephone || "—"}
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Adresse :</strong> {selectedConvention.stagiaireAdresse || "—"}
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Niveau d&apos;études :</strong> {selectedConvention.niveau}
                </p>
              </div>

              <div>
                <h4 style={{ margin: "0 0 8px" }}>Encadrement &amp; Entreprise</h4>
                <p style={{ margin: "4px 0" }}>
                  <strong>Entreprise d&apos;accueil :</strong> DevTec
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Encadrant (Mentor) :</strong> {selectedConvention.mentorNom}
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Spécialité :</strong> {selectedConvention.mentorSpecialite || "—"}
                </p>
                <p style={{ margin: "4px 0" }}>
                  <strong>Période :</strong> Du {selectedConvention.dateDebut} au{" "}
                  {selectedConvention.dateFin}
                </p>
              </div>
            </div>

            <div>
              <h4 style={{ margin: "0 0 8px" }}>Sujet &amp; Objectifs du Stage</h4>
              <p style={{ margin: "4px 0" }}>
                <strong>Projet :</strong> {selectedConvention.projetTitre}
              </p>
              <p style={{ margin: "6px 0" }}>{selectedConvention.objectifs}</p>
            </div>

            <div className="signature-grid">
              <div>
                <strong>Le Stagiaire</strong>
                <div className="signature-line" />
              </div>
              <div>
                <strong>L&apos;Encadrant (Mentor)</strong>
                <div className="signature-line" />
              </div>
              <div>
                <strong>Direction RH — DevTec</strong>
                <div className="signature-line" />
              </div>
            </div>
          </section>
        )}

        <div className="no-print">
          {activeTab === "projets" && (
            <>
              <div className="section-header">
                <h2 className="section-title">Tous les projets proposés</h2>
              </div>

              {projets.length === 0 ? (
                <div className="empty-state">Aucun projet proposé par les mentors pour le moment.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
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
                          <td><strong>{p.titre}</strong></td>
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
                            <span className={`badge ${p.publie ? "badge-success" : "badge-warning"}`}>
                              {p.publie ? "Publié" : "Brouillon"}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => handleTogglePublie(p.id)}
                              className={`btn btn-sm ${p.publie ? "" : "btn-primary"}`}
                            >
                              {p.publie ? "Dépublier" : "Publier"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {activeTab === "candidatures" && (
            <>
              <div className="section-header">
                <h2 className="section-title">Candidatures reçues (triées par score)</h2>
                <select
                  className="select"
                  value={filterProjetId}
                  onChange={handleFilterChange}
                  style={{ width: 260 }}
                >
                  <option value="">Tous les projets</option>
                  {projets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.titre}
                    </option>
                  ))}
                </select>
              </div>

              {candidatures.length === 0 ? (
                <div className="empty-state">Aucune candidature trouvée.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Score</th>
                        <th>Candidat</th>
                        <th>Email / Tél</th>
                        <th>Projet</th>
                        <th>Niveau</th>
                        <th>Compétences</th>
                        <th>Statut</th>
                        <th>Décision / Convention</th>
                      </tr>
                    </thead>
                    <tbody>
                      {candidatures.map((c) => {
                        const existingConv = conventionByCandidatureId[c.id];
                        return (
                          <tr key={c.id}>
                            <td>
                              <span className="badge badge-info">{c.score}%</span>
                            </td>
                            <td><strong>{c.prenom} {c.nomCandidate}</strong></td>
                            <td>
                              {c.email}
                              {c.telephone && <div className="muted">{c.telephone}</div>}
                            </td>
                            <td>{c.projetTitre}</td>
                            <td>{c.niveau}</td>
                            <td>{c.competences.length > 0 ? c.competences.join(", ") : "—"}</td>
                            <td>
                              <span className={`badge ${STATUT_BADGE[c.statut] || ""}`}>
                                {c.statut}
                              </span>
                            </td>
                            <td>
                              <div className="action-group">
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  disabled={c.statut === "ACCEPTEE" || Boolean(existingConv)}
                                  onClick={() => handleCandidatureStatut(c.id, "ACCEPTEE")}
                                >
                                  Accepter
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  disabled={c.statut === "REFUSEE" || Boolean(existingConv)}
                                  onClick={() => handleCandidatureStatut(c.id, "REFUSEE")}
                                >
                                  Refuser
                                </button>
                                {c.statut === "ACCEPTEE" && !existingConv && (
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() => handleGenerateConvention(c.id)}
                                  >
                                    Générer convention
                                  </button>
                                )}
                                {existingConv && (
                                  <button
                                    type="button"
                                    className="btn btn-link btn-sm"
                                    onClick={() => setSelectedConvention(existingConv)}
                                  >
                                    {existingConv.numero}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {activeTab === "conventions" && (
            <>
              <div className="section-header">
                <h2 className="section-title">Conventions de stage générées ({conventions.length})</h2>
              </div>

              {conventions.length === 0 ? (
                <div className="empty-state">Aucune convention générée pour le moment.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Numéro</th>
                        <th>Date création</th>
                        <th>Stagiaire</th>
                        <th>Niveau</th>
                        <th>Projet</th>
                        <th>Période</th>
                        <th>Mentor</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {conventions.map((conv) => (
                        <tr key={conv.id}>
                          <td><strong>{conv.numero}</strong></td>
                          <td>{conv.dateCreation}</td>
                          <td>{conv.stagiairePrenom} {conv.stagiaireNom}</td>
                          <td>{conv.niveau}</td>
                          <td>{conv.projetTitre}</td>
                          <td>{conv.dateDebut} → {conv.dateFin}</td>
                          <td>{conv.mentorNom}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-link btn-sm"
                              onClick={() => setSelectedConvention(conv)}
                            >
                              Voir / Imprimer
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}