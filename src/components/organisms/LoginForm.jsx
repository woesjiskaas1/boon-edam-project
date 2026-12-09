import { useState } from "react";
import Button from "../atoms/Button";
import FormField from "../molecules/FormField";

function LoginForm({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (email.trim() === "" || password === "") {
      setError("Vul je e-mailadres en wachtwoord in.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      await onLogin({ email, password });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <FormField
        label="E-mailadres"
        type="email"
        name="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        autoComplete="email"
      />
      <FormField
        label="Wachtwoord"
        type="password"
        name="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        autoComplete="current-password"
      />
      {error && <p className="auth-error" role="alert">{error}</p>}
      <Button type="submit" variant="primary" className="auth-submit" disabled={isSubmitting}>Inloggen</Button>
    </form>
  );
}

export default LoginForm;
