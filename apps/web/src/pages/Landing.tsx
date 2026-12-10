import { Link } from "react-router-dom";
import { Brand } from "../components/Brand";

export function Landing() {
  return (
    <section className="hero">
      <div className="eyebrow">&gt; Track_</div>
      <div className="hero-brand">
        <Brand className="brand-hero" />
      </div>
      <h1>
        Parcel status. <span className="gradient-text">Helthjem.</span>
      </h1>
      <p>
        Save parcel references, watch status changes, and get alerts when
        something moves — magic-link sign-in, no passwords.
      </p>
      <div className="cta-row">
        <Link className="btn" to="/sign-in">
          Get started
        </Link>
        <Link className="btn btn-ghost" to="/sign-in">
          Log in
        </Link>
      </div>
    </section>
  );
}
