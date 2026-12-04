import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const [login, setLogin] = useState("");
  const [mdp, setMdp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { login: doLogin } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const user = await doLogin(login, mdp);
      if (user.role === "ADMIN") navigate("/admin");
      else if (user.role === "RH") navigate("/rh");
      else if (user.role === "MENTOR") navigate("/mentor");
    } catch (err) {
      setError(err.response?.data?.message || "Erreur de connexion au serveur.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="card auth-card">
        <div style={{ marginBottom: 20 }}>
          <h1 className="topbar-title">DevTec — Connexion</h1>
          <p className="topbar-subtitle">
            Accès réservé au personnel (Admin, Agent RH, Mentor).
          </p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="stack">
          <label className="field">
            Identifiant (Login)
            <input
              className="input"
              type="text"
              placeholder="Ex: rh1, mentor1, admin"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              required
            />
          </label>

          <label className="field">
            Mot de passe
            <input
              className="input"
              type="password"
              placeholder="Votre mot de passe"
              value={mdp}
              onChange={(e) => setMdp(e.target.value)}
              required
            />
          </label>

          <button type="submit" disabled={loading} className="btn btn-primary" style={{ marginTop: 4 }}>
            {loading ? "Connexion..." : "Se connecter"}
          </button>
        </form>

        <div style={{ marginTop: 18, textAlign: "center" }}>
          <Link to="/" className="muted" style={{ textDecoration: "none" }}>
            &larr; Retour aux offres de stage
          </Link>
        </div>
      </div>
    </div>
  );
}