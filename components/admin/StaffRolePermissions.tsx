import { permissionLabels, roleLabels } from "../../lib/admin-labels";
import { can, permissions, type StaffRole } from "../../lib/admin-roles";
import { CheckIcon } from "../ui/icons";

export function StaffRolePermissions({ role, headingId, heading: Heading = "h2" }: { role: StaffRole; headingId: string; heading?: "h2" | "h3" }) {
  return (
    <section className="team-role-preview" aria-labelledby={headingId}>
      <Heading id={headingId}>What this role can do</Heading>
      <ul aria-label={`${roleLabels[role]} permissions`}>
        {permissions.filter((permission) => can({ role }, permission)).map((permission) => (
          <li key={permission}><CheckIcon />{permissionLabels[permission]}</li>
        ))}
      </ul>
    </section>
  );
}
