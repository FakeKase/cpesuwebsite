// What the /api/me answer allows (#14, #23).
// Writing and reporting need sign-in to be set up and the site not read-only.
// Read-only also hides the login button and avatar, except on /admin.
export const canWrite = (me) => Boolean(me?.available && !me.readOnly);
