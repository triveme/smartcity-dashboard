'use server';

import { CorporateInfo } from '@/types';
import { DEFAULT_CI } from '@/utils/objectHelper';
import { cookies } from 'next/headers';

export async function getCorporateInfosWithLogos(
  tenant: string | undefined,
): Promise<CorporateInfo> {
  try {
    let ciColors = DEFAULT_CI;
    const cookieStore = await cookies();

    // Check the theme preference from the cookie, default to using light
    const isLightThemeCookie = cookieStore.get('isLightTheme');
    let isLight = false;
    if (isLightThemeCookie?.value === 'true') {
      isLight = true;
    }

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_BACKEND_URL}/corporate-infos/tenant/${tenant}?includeLogos=true`,
    );
    if (!response.ok) {
      throw new Error(
        `Network response was not ok: ${response.status} ${response.statusText}`,
      );
    }

    if (!response.body) {
      throw new Error('Response body is null');
    }

    // Stream the response
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let result = '';
    let done = false;

    while (!done) {
      const { value, done: streamDone } = await reader.read();
      if (value) {
        result += decoder.decode(value, { stream: !streamDone });
      }
      done = streamDone;
    }

    const data = JSON.parse(result);

    if (Array.isArray(data) && data.length > 0 && isLight) {
      ciColors = data[0];
    } else {
      ciColors = data[1] ?? data[0];
    }
    return ciColors ?? DEFAULT_CI;
  } catch (error) {
    console.error('Failed to fetch corporate info:', error);
    return DEFAULT_CI;
  }
}

export async function getTenantExists(
  tenantAbbreviation: string,
): Promise<boolean> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_BACKEND_URL}/tenants/exists/${tenantAbbreviation}`,
      {
        headers: undefined,
        cache: 'no-store',
      },
    );
    return await response.json();
  } catch (err) {
    console.error(err);
    throw err;
  }
}

export async function getDashboardUrlByTenantAbbreviation(
  tenantAbbreviation: string,
): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get('access_token')?.value;
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_BACKEND_URL}/dashboards/tenant/url/${tenantAbbreviation}`,
      {
        headers: accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : undefined,
        cache: 'no-store',
      },
    );

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch dashboard URL: ${response.status}`);
    }

    const urls = await response.json();
    if (!Array.isArray(urls)) {
      throw new Error('Invalid dashboard URL response');
    }

    if (urls.length === 0) {
      return null;
    }

    if (typeof urls[0] !== 'string' || !urls[0].trim()) {
      throw new Error('Invalid dashboard URL');
    }

    return urls[0].replace(/^\/+/, '');
  } catch (err) {
    console.error(err);
    throw err;
  }
}

export async function getFirstDashboardUrl(): Promise<string> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_BACKEND_URL}/dashboards/first/url/`,
      {
        headers: undefined,
      },
    );
    const urls = await response.json(); // Assuming the response is JSON encoded

    if (urls.length > 0) {
      return urls[0]; // Return the first URL from the array
    } else {
      return '/not-found';
    }
  } catch (err) {
    console.error(err);
    throw err;
  }
}
