export const renovationTools = [
  { id: "calculator", href: "/kalkulator", label: "Kalkulator troškova", menu: "Kalkulator", note: "Procijeni raspon po gradu i radovima, uz izvore cijena.", badge: "Bez prijave", mark: "€" },
  { id: "exterior", href: "/vanjski-radovi", label: "Fasada, krov i dvorište", menu: "Vanjski radovi", note: "Izmjeri površinu i pripremi opis vanjskih radova.", badge: "Bez prijave", mark: "⌂" },
  { id: "quotes", href: "/pilot/osijek-kupaonica/usporedba", label: "Usporedba ponuda", menu: "Usporedba ponuda", note: "Usporedi dvije ponude za kupaonicu: vidi ulaze li PDV, materijal i odvoz u cijenu.", badge: "Isprobaj bez prijave", mark: "≋" },
  { id: "diy", href: "/radim-sam", label: "Radim sam", menu: "Radim sam", note: "Isplaniraj radove bez izvođača i bez objavljivanja upita.", badge: "Sam svoj majstor", mark: "✓" },
  { id: "planner", href: "/privatni-planer", label: "Privatni planer", menu: "Privatni planer", note: "Bilješke, rokovi i dovršeni zadaci vidljivi samo tebi.", badge: "Za spremanje se prijavi", mark: "□" },
  { id: "ideas", href: "/inspiracija", label: "Inspiracija", menu: "Inspiracija", note: "Pregledaj ideje po prostoriji i spremi favorite u ovom pregledniku.", badge: "Ideje po prostoriji", mark: "✦" },
] as const;
