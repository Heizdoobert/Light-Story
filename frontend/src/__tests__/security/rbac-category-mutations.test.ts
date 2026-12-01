import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { updateCategory, deleteCategory } from '@/lib/actions/categories.actions';

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), fetchApi: vi.fn(), revalidateTag: vi.fn() }));
vi.mock('@/lib/api/server', () => ({ createClient: vi.fn(async () => ({ auth: { getUser: mocks.getUser } })) }));
vi.mock('@/actions/http', () => ({ fetchApi: mocks.fetchApi }));
vi.mock('next/cache', () => ({ revalidateTag: mocks.revalidateTag }));

const session = (role: string) => ({ id: 'policy-user', app_metadata: { role } });
const identities: Array<{ name: string; user: unknown; error: unknown; expectedError?: string }> = [
  ...['employee', 'admin', 'superadmin'].map((role) => ({ name: role, user: session(role), error: null })),
  ...['user', 'reader', 'root'].map((role) => ({ name: role, user: session(role), error: null, expectedError: 'forbidden: insufficient permissions' })),
  { name: 'missing user', user: null, error: null, expectedError: 'unauthorized' },
  { name: 'missing id', user: { app_metadata: { role: 'admin' } }, error: null, expectedError: 'unauthorized' },
  { name: 'missing role', user: { id: 'policy-user', app_metadata: {} }, error: null, expectedError: 'unauthorized' },
  { name: 'nonstring role', user: { id: 'policy-user', app_metadata: { role: 42 } }, error: null, expectedError: 'unauthorized' },
  { name: 'editable metadata only', user: { id: 'policy-user', user_metadata: { role: 'superadmin' } }, error: null, expectedError: 'unauthorized' },
  { name: 'auth error', user: session('superadmin'), error: new Error('invalid session'), expectedError: 'unauthorized' },
];
const operations = [
  { name: 'update', run: () => updateCategory('category-test', { name: 'RBAC test' }), request: { method: 'PUT', body: JSON.stringify({ name: 'RBAC test' }) } },
  { name: 'delete', run: () => deleteCategory('category-test'), request: { method: 'DELETE' } },
];

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mocks.fetchApi.mockResolvedValue(new Response(JSON.stringify({ id: 'category-test' }), { status: 200 }));
});
afterEach(() => vi.restoreAllMocks());

describe('AC-2 category mutation boundaries', () => {
  for (const operation of operations) {
    for (const identity of identities) {
      it(`FE-CAT-${operation.name}-${identity.name}`, async () => {
        mocks.getUser.mockResolvedValue({ data: { user: identity.user }, error: identity.error });
        const result = await operation.run();
        if (identity.expectedError) {
          expect(result).toEqual({ success: false, error: identity.expectedError });
          expect(mocks.fetchApi).not.toHaveBeenCalled();
          expect(mocks.revalidateTag).not.toHaveBeenCalled();
        } else {
          expect(result).toEqual({ success: true, data: { id: 'category-test' } });
          expect(mocks.fetchApi).toHaveBeenCalledExactlyOnceWith('/api/admin/categories/category-test', operation.request);
          expect(mocks.revalidateTag).toHaveBeenCalledExactlyOnceWith('genres', 'max');
        }
      });
    }
  }
});
