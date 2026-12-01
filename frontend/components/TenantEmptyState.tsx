'use client';

import { ReactElement } from 'react';
import Link from 'next/link';
import { jwtDecode } from 'jwt-decode';
import { env } from 'next-dynenv';
import { useAuth } from 'react-oidc-context';

import { isUserMatchingTenant } from '@/utils/tenantHelper';

export default function TenantEmptyState({
  tenant,
}: {
  tenant: string;
}): ReactElement {
  const auth = useAuth();
  const accessToken = auth.user?.access_token;
  let canConfigure = false;

  if (accessToken) {
    try {
      const decoded = jwtDecode<{
        roles?: string[];
        realm_access?: { roles?: string[] };
      }>(accessToken);
      const roles = decoded.roles || decoded.realm_access?.roles || [];
      const adminRole = env('NEXT_PUBLIC_ADMIN_ROLE');
      const superAdminRole = env('NEXT_PUBLIC_SUPER_ADMIN_ROLE');
      canConfigure =
        ((!!adminRole && roles.includes(adminRole)) ||
          (!!superAdminRole && roles.includes(superAdminRole))) &&
        isUserMatchingTenant(accessToken, tenant);
    } catch {
      canConfigure = false;
    }
  }

  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-2xl font-bold">
        Noch keine Dashboardseite verfügbar
      </h1>
      <p>Für diesen Mandanten ist noch keine Dashboardseite verfügbar.</p>
      {canConfigure && (
        <Link href={`/${tenant}/admin/menu`} className="underline">
          Dashboardseite und Menü einrichten
        </Link>
      )}
    </div>
  );
}
