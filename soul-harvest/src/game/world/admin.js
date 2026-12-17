// Admin tools for the owner's testing. The flag is only ever set from the server's answer to
// public.am_i_admin() (a SECURITY DEFINER check of auth.uid() against public.admins) after a real sign-in;
// guests and ordinary accounts never see or reach these tools. Everything here only edits the signed-in
// admin's own character.
export const admin = { on: false };
export function setAdmin(v) { admin.on = v === true; }
