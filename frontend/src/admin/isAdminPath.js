/** The admin page has 2 addresses: /admin/login while signed out, and /admin. */
export const isAdminPath = (pathname) => /^\/admin(\/login)?\/?$/.test(pathname);
