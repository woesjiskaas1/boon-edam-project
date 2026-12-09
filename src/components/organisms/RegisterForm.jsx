import { useState } from "react";
import Button from "../atoms/Button";
import FormField from "../molecules/FormField";
import { minPortalPasswordLength } from "../../services/portalAccounts";
import { isPortalEmail, normalizePortalEmail } from "../../utils/portalAccess";

const emptyForm = {
  name: "",
  email: "",
  password: "",
  repeatPassword: "",
};

function RegisterForm({ portalUsers, invitations, onRegister }) {
  const [formData, setFormData] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  };

  // Controleert alle velden. Een leeg object betekent: alles klopt.
  const validate = () => {
    const newErrors = {};
    const email = normalizePortalEmail(formData.email);

    const hasAccount = portalUsers.some(
      (user) => normalizePortalEmail(user.email) === email
    );
    const isInvited = invitations.some(
      (invitation) => normalizePortalEmail(invitation.email) === email
    );

    if (formData.name.trim() === "") {
      newErrors.name = "Vul je naam in.";
    }

    if (!isPortalEmail(email)) {
      newErrors.email = "Vul een geldig e-mailadres in.";
    } else if (hasAccount) {
      newErrors.email = "Er is al een account met dit e-mailadres. Log in.";
    } else if (!isInvited) {
      newErrors.email = "Dit e-mailadres is niet uitgenodigd. Vraag een beheerder om een uitnodiging.";
    }

    if (formData.password.length < minPortalPasswordLength) {
      newErrors.password = `Je wachtwoord moet minstens ${minPortalPasswordLength} tekens hebben.`;
    }

    if (formData.repeatPassword !== formData.password) {
      newErrors.repeatPassword = "De wachtwoorden zijn niet hetzelfde.";
    }

    return newErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const newErrors = validate();
    setErrors(newErrors);

    // Zijn er fouten? Dan stoppen we hier en wordt er geen account gemaakt.
    if (Object.keys(newErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onRegister(formData);
    } catch (failure) {
      setErrors({ submit: failure.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <FormField
        label="Naam"
        name="name"
        value={formData.name}
        onChange={handleChange}
        autoComplete="name"
        error={errors.name}
      />
      <FormField
        label="E-mailadres"
        type="email"
        name="email"
        value={formData.email}
        onChange={handleChange}
        autoComplete="email"
        error={errors.email}
      />
      <FormField
        label="Wachtwoord"
        type="password"
        name="password"
        value={formData.password}
        onChange={handleChange}
        autoComplete="new-password"
        error={errors.password}
      />
      <FormField
        label="Herhaal wachtwoord"
        type="password"
        name="repeatPassword"
        value={formData.repeatPassword}
        onChange={handleChange}
        autoComplete="new-password"
        error={errors.repeatPassword}
      />
      {errors.submit && <p className="auth-error" role="alert">{errors.submit}</p>}
      <Button type="submit" variant="primary" className="auth-submit" disabled={isSubmitting}>Account aanmaken</Button>
    </form>
  );
}

export default RegisterForm;
