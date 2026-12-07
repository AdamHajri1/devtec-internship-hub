import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import loginHero from "../assets/login-hero.jpg";

export default function LoginPage() {
  const [login, setLogin] = useState("");
  const [mdp, setMdp] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
      setError(
        err.response?.data?.message || "Identifiants invalides ou serveur indisponible."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lp-page">
      {/* Ambient decorative background orbs */}
      <div className="lp-orb lp-orb-1" aria-hidden="true" />
      <div className="lp-orb lp-orb-2" aria-hidden="true" />

      <div className="lp-shell">
        {/* Left Visual Showcase */}
        <aside className="lp-showcase">
          <div className="lp-showcase-glow" aria-hidden="true" />

          <div className="lp-brand lp-anim-1">
            <div className="lp-logo-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2L3 7v10l9 5 9-5V7l-9-5z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 22V12M3 7l9 5 9-5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <span className="lp-brand-name">DevTec</span>
            <span className="lp-brand-tag">Stages &amp; PFE</span>
          </div>

          <div className="lp-hero-visual lp-anim-2">
            <img
              src={loginHero}
              alt="Illustration plateforme de gestion des stages DevTec"
              className="lp-hero-img"
            />
          </div>

          <div className="lp-showcase-copy lp-anim-3">
            <h2 className="lp-showcase-title">
              Gérez vos stages &amp; révélez les meilleurs talents tech.
            </h2>
            <p className="lp-showcase-desc">
              Une plateforme unifiée pour publier vos sujets PFE, évaluer la
              compatibilité des candidats et suivre chaque stagiaire jusqu&apos;à
              la convention.
            </p>

            <div className="lp-feature-pills">
              <span className="lp-pill">
                <span className="lp-pill-dot lp-dot-cyan" />
                Matching intelligent
              </span>
              <span className="lp-pill">
                <span className="lp-pill-dot lp-dot-indigo" />
                Suivi Mentorat
              </span>
              <span className="lp-pill">
                <span className="lp-pill-dot lp-dot-emerald" />
                Conventions RH
              </span>
            </div>
          </div>
        </aside>

        {/* Right Authentication & Candidate Access Panel */}
        <main className="lp-form-pane">
          <div className="lp-form-inner">
            <div className="lp-header lp-anim-1">
              <div className="lp-eyebrow-row">
                <span className="lp-eyebrow">Espace Personnel</span>
                <div className="lp-role-tags">
                  <span>Admin</span>
                  <span>RH</span>
                  <span>Mentor</span>
                </div>
              </div>
              <h1 className="lp-title">Bon retour parmi nous</h1>
              <p className="lp-subtitle">
                Connectez-vous à votre tableau de bord pour gérer vos offres,
                candidatures et encadrements.
              </p>
            </div>

            {error && (
              <div className="lp-error" role="alert">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="lp-form lp-anim-2">
              <div className="lp-field">
                <label htmlFor="lp-login" className="lp-label">
                  Identifiant
                </label>
                <div className="lp-input-wrap">
                  <span className="lp-input-icon" aria-hidden="true">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </span>
                  <input
                    id="lp-login"
                    className="lp-input"
                    type="text"
                    autoComplete="username"
                    placeholder="Ex: admin, rh1, mentor1"
                    value={login}
                    onChange={(e) => setLogin(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="lp-field">
                <label htmlFor="lp-password" className="lp-label">
                  Mot de passe
                </label>
                <div className="lp-input-wrap">
                  <span className="lp-input-icon" aria-hidden="true">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </span>
                  <input
                    id="lp-password"
                    className="lp-input lp-input-has-toggle"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Votre mot de passe"
                    value={mdp}
                    onChange={(e) => setMdp(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="lp-pw-toggle"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? "Masquer le mot de passe"
                        : "Afficher le mot de passe"
                    }
                    title={
                      showPassword
                        ? "Masquer le mot de passe"
                        : "Afficher le mot de passe"
                    }
                  >
                    {showPassword ? (
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="lp-submit-btn"
              >
                {loading ? (
                  <>
                    <span className="lp-spinner" aria-hidden="true" />
                    <span>Connexion en cours...</span>
                  </>
                ) : (
                  <>
                    <span>Se connecter</span>
                    <svg
                      className="lp-btn-arrow"
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </>
                )}
              </button>
            </form>

            <div className="lp-divider lp-anim-3">
              <span>Accès Candidat &amp; Étudiant</span>
            </div>

            <Link to="/stages" className="lp-candidate-card lp-anim-3">
              <div className="lp-candidate-icon" aria-hidden="true">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
              </div>
              <div className="lp-candidate-text">
                <span className="lp-candidate-title">
                  Découvrir les offres de stage
                </span>
                <span className="lp-candidate-sub">
                  Postulez librement en tant que candidat — sans compte requis
                </span>
              </div>
              <span className="lp-candidate-arrow" aria-hidden="true">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </span>
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}
