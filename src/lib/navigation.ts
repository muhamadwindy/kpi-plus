export const SIDEBAR_COOKIE = "sidebar_collapsed";

export type Roles ={ isAdmin: boolean; isApprover: boolean; isEmployee: boolean };

export type NavIcon =
  | "dashboard"
  | "sheet"
  | "approval"
  | "delegation"
  | "master"
  | "period"
  | "route"
  | "generate"
  | "monitor"
  | "audit"
  | "company";

export type NavItem = { href: string; label: string; icon: NavIcon };
export type NavGroup = { label: string; items: NavItem[] };

/** Menu sidebar sesuai peran. Satu user bisa punya beberapa peran sekaligus. */
export function buildNav(roles: Roles): NavGroup[] {
  const groups: NavGroup[] = [{ label: "Umum", items: [{ href: "/dashboard", label: "Dashboard", icon: "dashboard" }] }];

  const mine: NavItem[] = [];
  if (roles.isEmployee) mine.push({ href: "/sheets", label: "Lembar KPI Saya", icon: "sheet" });
  if (roles.isApprover) mine.push({ href: "/approvals", label: "Persetujuan", icon: "approval" });
  if (roles.isApprover || roles.isAdmin) mine.push({ href: "/delegations", label: "Delegasi", icon: "delegation" });
  if (mine.length) groups.push({ label: "Penilaian", items: mine });

  if (roles.isAdmin) {
    groups.push({
      label: "Administrasi",
      items: [
        { href: "/admin/master", label: "Data Master", icon: "master" },
        { href: "/admin/periods", label: "Periode", icon: "period" },
        { href: "/admin/routes", label: "Rute Approval", icon: "route" },
        { href: "/admin/generate", label: "Generate & Blast", icon: "generate" },
        { href: "/admin/sheets", label: "Monitoring Lembar", icon: "monitor" },
        { href: "/admin/audit", label: "Audit Log", icon: "audit" },
        { href: "/admin/company", label: "Profil Perusahaan", icon: "company" },
      ],
    });
  }
  return groups;
}

export function roleLabel(roles: Roles) {
  const labels = [roles.isAdmin && "Admin", roles.isApprover && "Atasan", roles.isEmployee && "Pegawai"].filter(Boolean);
  return labels.length ? labels.join(" · ") : "Pengguna";
}

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
