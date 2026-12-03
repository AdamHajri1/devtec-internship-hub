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
    <div style={{ maxWidth: 960, margin: "32px auto", padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h2>Espace Admin — Gestion des Comptes ({user?.login})</h2>
        <button onClick={handleLogout} style={{ padding: "8px 14px", cursor: "pointer" }}>
          Déconnexion
        </button>
      </div>

      {message && <p style={{ color: "green" }}>{message}</p>}
      {error && <p style={{ color: "crimson" }}>{error}</p>}

      <h3>Créer un compte (RH / Mentor)</h3>
      <form
        onSubmit={handleCreate}
        style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 32 }}
      >
        <input name="login" placeholder="Login" value={form.login} onChange={handleChange} required style={{ padding: 8 }} />
        <input name="mdp" type="password" placeholder="Mot de passe" value={form.mdp} onChange={handleChange} required style={{ padding: 8 }} />
        <select name="role" value={form.role} onChange={handleChange} style={{ padding: 8 }}>
          <option value="RH">RH</option>
          <option value="MENTOR">MENTOR</option>
        </select>

        <input name="nom" placeholder="Nom" value={form.nom} onChange={handleChange} required style={{ padding: 8 }} />
        <input name="prenom" placeholder="Prénom" value={form.prenom} onChange={handleChange} required style={{ padding: 8 }} />
        <input name="email" type="email" placeholder="Email" value={form.email} onChange={handleChange} required style={{ padding: 8 }} />

        <input name="telephone" placeholder="Téléphone" value={form.telephone} onChange={handleChange} style={{ padding: 8 }} />
        <input name="adresse" placeholder="Adresse" value={form.adresse} onChange={handleChange} style={{ padding: 8 }} />

        {form.role === "MENTOR" && (
          <input
            name="specialite"
            placeholder="Spécialité"
            value={form.specialite}
            onChange={handleChange}
            required
            style={{ padding: 8 }}
          />
        )}

        <button type="submit" style={{ gridColumn: "1 / -1", padding: 10, cursor: "pointer" }}>
          Créer le compte
        </button>
      </form>

      <h3>Liste des comptes</h3>
      <table border="1" cellPadding="8" style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th>ID</th>
            <th>Login</th>
            <th>Rôle</th>
            <th>Nom & Prénom</th>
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
              <td>{c.login}</td>
              <td>{c.role}</td>
              <td>{c.nom ? `${c.nom}${c.prenom}` : "—"}</td>
              <td>{c.email || "—"}</td>
              <td>{c.specialite || "—"}</td>
              <td>{c.actif ? "Actif" : "Désactivé"}</td>
              <td>
                {c.role !== "ADMIN" ? (
                  <button onClick={() => handleToggle(c.id)} style={{ cursor: "pointer" }}>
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
  );
}