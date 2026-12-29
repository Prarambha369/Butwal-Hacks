/** As gmail_match_key in migration 161: null for any address that is not Gmail. */
function gmailKey(email: string): string | null {
  const [local, domain] = email.toLowerCase().split("@");
  return domain === "gmail.com" || domain === "googlemail.com" ? local.split("+")[0].replaceAll(".", "") : null;
}

/**
 * The rows that could mean this address, by the rule migration 161 claims with:
 * an exact match wins, otherwise every other spelling of the same Gmail mailbox.
 * More than one result means nobody can tell which was meant.
 */
export function matchEmail<T>(email: string, rows: T[], emailOf: (row: T) => string | null | undefined): T[] {
  const wanted = email.trim().toLowerCase();
  const exact = rows.filter((row) => emailOf(row)?.trim().toLowerCase() === wanted);
  const key = gmailKey(wanted);
  if (exact.length || !key) return exact.slice(0, 1);
  return rows.filter((row) => gmailKey(emailOf(row)?.trim() ?? "") === key);
}
