type Idea = { id: string; title: string; room: string; style: string; note: string; image: string; imageAlt?: string; illustration?: true; };
export const ideas: readonly Idea[] = [
  { id: "warm-minimal", title: "Toplina prirodnih materijala", room: "Dnevni boravak", style: "Japandi", note: "Svijetlo drvo, mekane teksture i mirna paleta.", image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85" },
  { id: "soft-kitchen", title: "Kuhinja koja okuplja", room: "Kuhinja", style: "Moderni", note: "Čiste linije, topli tonovi i pametno spremanje.", image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85" },
  { id: "spa-bath", title: "Mali kućni wellness", room: "Kupaonica", style: "Minimalistički", note: "Kamen, prirodno svjetlo i detalji bez viška.", image: "https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=1200&q=85" },
  { id: "earth-bedroom", title: "Mirna zona za odmor", room: "Spavaća soba", style: "Mediteranski", note: "Zemljani tonovi i prozračni prirodni materijali.", image: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=1200&q=85" },
  { id: "living-green", title: "Zelenilo kao dio interijera", room: "Dnevni boravak", style: "Skandinavski", note: "Biljke, jednostavan namještaj i dnevno svjetlo.", image: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=85" },
  { id: "stone-kitchen", title: "Tekstura koja daje karakter", room: "Kuhinja", style: "Industrijski", note: "Kontrast kamena, metala i toplog drveta.", image: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85" },
  { id: "bright-bath", title: "Svježina u svakom detalju", room: "Kupaonica", style: "Mediteranski", note: "Svijetle plohe i prirodni akcenti.", image: "/inspiracija/svijetla-kupaonica.svg", imageAlt: "Skica svijetle kupaonice s plavim pločicama u lučnoj tuš-niši i drvenim ormarićem", illustration: true },
  { id: "quiet-bedroom", title: "Jednostavno, mekano, tvoje", room: "Spavaća soba", style: "Japandi", note: "Uravnotežen prostor za sporiji ritam.", image: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=85" },
];

export const maxSharedIdeas = 8;
const allowedIdeaIds = new Set(ideas.map(idea => idea.id));
export function readIdeaIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => typeof id === "string" && allowedIdeaIds.has(id)))].slice(0,maxSharedIdeas);
}

export function parseSharedIdeaIds(value: string | string[] | undefined): string[] | null {
  if (value === undefined) return null;
  if (typeof value !== "string" || value.length > 256) return [];
  return readIdeaIds(value.split(","));
}
