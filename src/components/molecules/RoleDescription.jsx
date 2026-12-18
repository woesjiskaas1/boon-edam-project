import "../../styles/role-description.css";

export default function RoleDescription({ role, full = false, className = "" }) {
  const description = role.description?.trim();
  if (!description) return null;

  const classes = ["role-description", full && "role-description-full", className]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes} title={full ? undefined : description}>
      {description}
    </span>
  );
}
