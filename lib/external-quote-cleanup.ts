// A network response does not prove that the metadata INSERT failed. Only a
// definite SQL validation/constraint/access rejection allows upload cleanup.
// Storage independently refuses to delete paths linked to saved rows.
export async function externalQuoteRejectionMessage(
  rejection: { code?: string; message: string },
  path: string,
  remove: (paths: string[]) => Promise<{ data: { name: string }[] | null; error: unknown }>
): Promise<string> {
  if (!/^(22|23|42)[0-9A-Z]{3}$/.test(rejection.code || "")) {
    return "Nije potvrđeno je li ponuda spremljena. Dokument je zadržan radi sigurnosti. Osvježi prikaz prije novog pokušaja.";
  }
  try {
    const cleanup = await remove([path]);
    if (!cleanup.error && cleanup.data?.some(item => item.name === path)) {
      return "Ponuda nije spremljena. Privremena datoteka je uklonjena. " + rejection.message;
    }
  } catch {
    // Network exception while deleting does not prove the file went away.
  }
  return "Ponuda nije spremljena. Automatsko uklanjanje privremene datoteke nije potvrđeno; javi se podršci. " + rejection.message;
}
