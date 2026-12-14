const DEFAULT_ADMIN_PATH = '/shop-owner-access';

export function getAdminPathFromDocument(): string {
  const path = document.documentElement.dataset.adminPath;
  if (path && /^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(path) && !path.startsWith('/api/')) {
    return path;
  }
  return DEFAULT_ADMIN_PATH;
}

export function redirectToAdminLogin(): void {
  window.location.assign(getAdminPathFromDocument());
}
