import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAdminPathNotFoundResponse,
  resolveAdminPathRequest,
} from '../../src/lib/admin-path-routing.ts';

const adminPath = '/shop-owner-access';

test('direct /admin requests are hidden with a not-found decision', () => {
  const resolution = resolveAdminPathRequest('/admin', adminPath, false);
  assert.deepEqual(resolution, {
    action: 'not-found',
  });
  assert.deepEqual(resolveAdminPathRequest('/admin/talepler', adminPath, false), {
    action: 'not-found',
  });
  if (resolution.action !== 'not-found') return;
  const response = createAdminPathNotFoundResponse();
  assert.equal(response.status, 404);
  assert.equal(response.headers.get('Location'), null);
});

test('custom admin paths rewrite once and allow the internal /admin pass through', () => {
  const firstPass = resolveAdminPathRequest(adminPath, adminPath, false);
  assert.deepEqual(firstPass, { action: 'rewrite', pathname: '/admin' });
  assert.deepEqual(
    resolveAdminPathRequest(firstPass.action === 'rewrite' ? firstPass.pathname : '', adminPath, true),
    { action: 'next' }
  );
});

test('the custom-path login page is allowed through middleware without authentication redirects', () => {
  const loginRewrite = resolveAdminPathRequest(adminPath, adminPath, false);
  assert.equal(loginRewrite.action, 'rewrite');
  if (loginRewrite.action !== 'rewrite') return;

  assert.deepEqual(resolveAdminPathRequest(loginRewrite.pathname, adminPath, true), {
    action: 'next',
  });
});

test('API admin endpoints are not rewritten or hidden by the page path guard', () => {
  assert.deepEqual(resolveAdminPathRequest('/api/admin/login', adminPath, false), {
    action: 'next',
  });
});
