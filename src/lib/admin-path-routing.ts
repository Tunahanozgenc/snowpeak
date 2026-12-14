export type AdminPathResolution =
  | { action: 'next' }
  | { action: 'not-found' }
  | { action: 'rewrite'; pathname: string };

export function createAdminPathNotFoundResponse(): Response {
  return new Response('Not Found', { status: 404 });
}

function isWithinPath(pathname: string, basePath: string): boolean {
  return pathname === basePath || pathname.startsWith(`${basePath}/`);
}

export function resolveAdminPathRequest(
  pathname: string,
  adminPath: string,
  isInternalAdminRewrite: boolean
): AdminPathResolution {
  if (pathname.startsWith('/api/')) return { action: 'next' };
  if (adminPath === '/admin') return { action: 'next' };
  if (isInternalAdminRewrite && isWithinPath(pathname, '/admin')) {
    return { action: 'next' };
  }

  if (isWithinPath(pathname, '/admin')) return { action: 'not-found' };

  if (isWithinPath(pathname, adminPath)) {
    return {
      action: 'rewrite',
      pathname: `/admin${pathname.slice(adminPath.length)}`,
    };
  }

  return { action: 'next' };
}
