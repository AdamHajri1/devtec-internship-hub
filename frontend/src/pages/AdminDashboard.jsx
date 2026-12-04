import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const INITIAL_FORM = {
  login: "",
  mdp: "",
  role: "RH",
  nom: "",
  prenom: "",
  email: "",
  telephone: "",
  adresse: "",
  specialite: "",
};

const ROLE_BADGE = {
  ADMIN: "badge-danger",
  RH: "badge-info",
  MENTOR: "badge-warning",
};

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [comptes, setComptes] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchComptes = async () => {
    try {
      const { data } = await api.get("/admin/comptes");
      setComptes(data);
    } catch {
      setError("Impossible de charger les comptes.");
    }
  };

  useEffect(() => {
    let ignore = false;

    const loadComptes = async () => {
      try {
        const { data } = await api.get("/admin/comptes");
        if (!ignore) setComptes(data);
      } catch {
        if (!ignore) setError("Impossible de charger les comptes.");
      }
    };

    loadComptes();

    return () => {
      ignore = true;
    };
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      await api.post("/admin/comptes", form);
      setMessage("Compte créé avec succès.");
      setForm(INITIAL_FORM);
      fetchComptes();
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de la création du compte.");
    }
  };

  const handleToggle = async (id) => {
    setError("");
    setMessage("");
    try {
      await api.patch(`/admin/comptes/${id}/toggle`);
      fetchComptes();
    } catch (err) {
      setError(err.response?.data?.message || "Impossible de modifier le statut.");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-brand">
            <h1 className="topbar-title">Espace Admin — Gestion des Comptes</h1>
            <p className="topbar-subtitle">
              Créez et gérez les accès Agents RH et Mentors.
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

      <main className="page-container stack-lg">
        {message && <div className="alert alert-success">{message}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <section className="card">
          <div className="section-header">
            <h2 className="section-title">Créer un compte (RH / Mentor)</h2>
          </div>

          <form onSubmit={handleCreate} className="form-grid-3">
            <label className="field">
              Login
              <input
                className="input"
                name="login"
                placeholder="Ex: mentor2"
                value={form.login}
                onChange={handleChange}
                required
              />
            </label>

            <label className="field">
              Mot de passe
              <input
                className="input"
                name="mdp"
                type="password"
                placeholder="Mot de passe initial"
                value={form.mdp}
                onChange={handleChange}
                required
              />
            </label>

            <label className="field">
              Rôle
              <select className="select" name="role" value={form.role} onChange={handleChange}>
                <option value="RH">RH</option>
                <option value="MENTOR">MENTOR</option>
              </select>
            </label>

            <label className="field">
              Nom
              <input
                className="input"
                name="nom"
                placeholder="Nom"
                value={form.nom}
                onChange={handleChange}
                required
              />
            </label>

            <label className="field">
              Prénom
              <input
                className="input"
                name="prenom"
                placeholder="Prénom"
                value={form.prenom}
                onChange={handleChange}
                required
              />
            </label>

            <label className="field">
              Email
              <input
                className="input"
                name="email"
                type="email"
                placeholder="prenom.nom@devtec.tn"
                value={form.email}
                onChange={handleChange}
                required
              />
            </label>

            <label className="field">
              Téléphone
              <input
                className="input"
                name="telephone"
                placeholder="Téléphone"
                value={form.telephone}
                onChange={handleChange}
              />
            </label>

            <label className="field">
              Adresse
              <input
                className="input"
                name="adresse"
                placeholder="Adresse"
                value={form.adresse}
                onChange={handleChange}
              />
            </label>

            {form.role === "MENTOR" && (
              <label className="field">
                Spécialité
                <input
                  className="input"
                  name="specialite"
                  placeholder="Ex: Développement Full-Stack"
                  value={form.specialite}
                  onChange={handleChange}
                  required
                />
              </label>
            )}

            <div className="form-full">
              <button type="submit" className="btn btn-primary">
                Créer le compte
              </button>
            </div>
          </form>
        </section>

        <section>
          <div className="section-header">
            <h2 className="section-title">Liste des comptes ({comptes.length})</h2>
          </div>

          {comptes.length === 0 ? (
            <div className="empty-state">Aucun compte trouvé.</div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Login</th>
                    <th>Rôle</th>
                    <th>Nom &amp; Prénom</th>
                    <th>Email</th>
                    <th>Spécialité</th>
                    <th>Statut</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {comptes.map((c) => (
                    <tr key={c.id}>
                      <td>{c.id}</td>
                      <td><strong>{c.login}</strong></td>
                      <td>
                        <span className={`badge ${ROLE_BADGE[c.role] || "badge-info"}`}>
                          {c.role}
                        </span>
                      </td>
                      <td>{c.nom ? `${c.nom} ${c.prenom || ""}`.trim() : "—"}</td>
                      <td>{c.email || "—"}</td>
                      <td>{c.specialite || "—"}</td>
                      <td>
                        <span className={`badge ${c.actif ? "badge-success" : "badge-danger"}`}>
                          {c.actif ? "Actif" : "Désactivé"}
                        </span>
                      </td>
                      <td>
                        {c.role !== "ADMIN" ? (
                          <button
                            type="button"
                            onClick={() => handleToggle(c.id)}
                            className={`btn btn-sm ${c.actif ? "btn-danger" : "btn-primary"}`}
                          >
                            {c.actif ? "Désactiver" : "Activer"}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}