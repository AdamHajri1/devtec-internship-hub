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
  const [conventions, setConventions] = useState([]);
  const [filterProjetId, setFilterProjetId] = useState("");
  const [selectedConvention, setSelectedConvention] = useState(null);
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
        const [projetsRes, candRes, convRes] = await Promise.all([
          api.get("/rh/projets"),
          api.get("/rh/candidatures"),
          api.get("/rh/conventions"),
        ]);
        if (!ignore) {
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

  const handleGenerateConvention = async (candidatureId) => {
    setError("");
    setMessage("");
    try {
      const { data } = await api.post(`/rh/conventions/candidature/${candidatureId}`);
      setMessage(`Convention ${data.numero} générée avec succès.`);
      await fetchConventions();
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
    <div style={{ maxWidth: 1120, margin: "32px auto", padding: 16 }}>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-sheet { border: none !important; margin: 0 !important; padding: 0 !important; }
        }
      `}</style>

      <div className="no-print">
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
          <button
            type="button"
            onClick={() => setActiveTab("conventions")}
            style={{
              padding: "8px 16px",
              cursor: "pointer",
              fontWeight: activeTab === "conventions" ? "bold" : "normal",
              borderBottom: activeTab === "conventions" ? "3px solid #333" : "1px solid #ccc",
            }}
          >
            Conventions ({conventions.length})
          </button>
        </div>

        {message && <p style={{ color: "green" }}>{message}</p>}
        {error && <p style={{ color: "crimson" }}>{error}</p>}
      </div>

      {selectedConvention && (
        <div
          className="print-sheet"
          style={{
            marginBottom: 28,
            padding: 28,
            border: "2px solid #222",
            borderRadius: 8,
            background: "#fff",
          }}
        >
          <div className="no-print" style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginBottom: 16 }}>
            <button type="button" onClick={() => window.print()} style={{ padding: "6px 14px", cursor: "pointer" }}>
              Imprimer / PDF
            </button>
            <button type="button" onClick={() => setSelectedConvention(null)} style={{ padding: "6px 14px", cursor: "pointer" }}>
              Fermer
            </button>
          </div>

          <div style={{ textAlign: "center", borderBottom: "2px solid #222", paddingBottom: 12, marginBottom: 20 }}>
            <h2 style={{ margin: 0 }}>DEVTEC — CONVENTION DE STAGE</h2>
            <p style={{ margin: "6px 0 0", fontSize: 15 }}>
              N° <strong>{selectedConvention.numero}</strong> — Établie le <strong>{selectedConvention.dateCreation}</strong>
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
            <div>
              <h4 style={{ margin: "0 0 8px" }}>Informations du Stagiaire</h4>
              <p style={{ margin: "4px 0" }}><strong>Nom & Prénom :</strong> {selectedConvention.stagiairePrenom} {selectedConvention.stagiaireNom}</p>
              <p style={{ margin: "4px 0" }}><strong>Email :</strong> {selectedConvention.stagiaireEmail}</p>
              <p style={{ margin: "4px 0" }}><strong>Téléphone :</strong> {selectedConvention.stagiaireTelephone || "—"}</p>
              <p style={{ margin: "4px 0" }}><strong>Adresse :</strong> {selectedConvention.stagiaireAdresse || "—"}</p>
              <p style={{ margin: "4px 0" }}><strong>Niveau d&apos;études :</strong> {selectedConvention.niveau}</p>
            </div>

            <div>
              <h4 style={{ margin: "0 0 8px" }}>Encadrement & Entreprise</h4>
              <p style={{ margin: "4px 0" }}><strong>Entreprise d&apos;accueil :</strong> DevTec</p>
              <p style={{ margin: "4px 0" }}><strong>Encadrant (Mentor) :</strong> {selectedConvention.mentorNom}</p>
              <p style={{ margin: "4px 0" }}><strong>Spécialité :</strong> {selectedConvention.mentorSpecialite || "—"}</p>
              <p style={{ margin: "4px 0" }}><strong>Période :</strong> Du {selectedConvention.dateDebut} au {selectedConvention.dateFin}</p>
            </div>
          </div>

          <div style={{ marginBottom: 28 }}>
            <h4 style={{ margin: "0 0 8px" }}>Sujet & Objectifs du Stage</h4>
            <p style={{ margin: "4px 0" }}><strong>Projet :</strong> {selectedConvention.projetTitre}</p>
            <p style={{ margin: "6px 0", lineHeight: 1.5 }}>{selectedConvention.objectifs}</p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginTop: 40, textAlign: "center" }}>
            <div>
              <strong>Le Stagiaire</strong>
              <div style={{ height: 55, borderBottom: "1px dashed #999", margin: "12px 16px 0" }} />
            </div>
            <div>
              <strong>L&apos;Encadrant (Mentor)</strong>
              <div style={{ height: 55, borderBottom: "1px dashed #999", margin: "12px 16px 0" }} />
            </div>
            <div>
              <strong>Direction RH — DevTec</strong>
              <div style={{ height: 55, borderBottom: "1px dashed #999", margin: "12px 16px 0" }} />
            </div>
          </div>
        </div>
      )}

      <div className="no-print">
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
                    <th>Décision / Convention</th>
                  </tr>
                </thead>
                <tbody>
                  {candidatures.map((c) => {
                    const existingConv = conventionByCandidatureId[c.id];
                    return (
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
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              disabled={c.statut === "ACCEPTEE" || Boolean(existingConv)}
                              onClick={() => handleCandidatureStatut(c.id, "ACCEPTEE")}
                              style={{ cursor: "pointer" }}
                            >
                              Accepter
                            </button>
                            <button
                              type="button"
                              disabled={c.statut === "REFUSEE" || Boolean(existingConv)}
                              onClick={() => handleCandidatureStatut(c.id, "REFUSEE")}
                              style={{ cursor: "pointer", color: "crimson" }}
                            >
                              Refuser
                            </button>
                            {c.statut === "ACCEPTEE" && !existingConv && (
                              <button
                                type="button"
                                onClick={() => handleGenerateConvention(c.id)}
                                style={{ cursor: "pointer", fontWeight: "bold" }}
                              >
                                Générer convention
                              </button>
                            )}
                            {existingConv && (
                              <button
                                type="button"
                                onClick={() => setSelectedConvention(existingConv)}
                                style={{ cursor: "pointer", color: "#0b5ed7" }}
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
            )}
          </>
        )}

        {activeTab === "conventions" && (
          <>
            <h3>Conventions de stage générées ({conventions.length})</h3>
            {conventions.length === 0 ? (
              <p>Aucune convention générée pour le moment.</p>
            ) : (
              <table border="1" cellPadding="8" style={{ width: "100%", borderCollapse: "collapse" }}>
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
                          onClick={() => setSelectedConvention(conv)}
                          style={{ cursor: "pointer" }}
                        >
                          Voir / Imprimer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>
    </div>
  );
}