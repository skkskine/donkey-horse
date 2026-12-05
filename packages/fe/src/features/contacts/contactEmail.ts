// set at build time through VITE_CONTACT_EMAIL, undefined when empty
export const CONTACT_EMAIL: string | undefined =
  import.meta.env.VITE_CONTACT_EMAIL?.trim() || undefined;
