/** Accepts the short 8-character invite code (case, spaces and hyphens ignored) and the old 64-hex code. Returns '' when neither fits. */
export function normalizeInviteCode(raw:string){const c=raw.replace(/[\s-]/g,'');if(/^[a-fA-F0-9]{64}$/.test(c))return c.toLowerCase();const u=c.toUpperCase();return /^[A-HJKMNP-Z2-9]{8}$/.test(u)?u:'';}
