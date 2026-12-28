export const walkInExamples = [
 {id:"promising",label:"Otvoren prostor uz zid",
  observations:["U oglednom opisu uz zid nema vidljive prepreke.","Na podu je vidljiv postojeći odvod; trasa cijevi nije poznata."],
  unknowns:["Stvarna širina nakon obloge i položaja stakla.","Položaj, visina i izvedivost priključka odvoda."],
  direction:"Walk-in vrijedi razmotriti, ali tek nakon provjere širine i odvoda. Ovo nije potvrda izvedivosti.",
  question:"Možete li na licu mjesta izmjeriti čisti prolaz i provjeriti može li se postojeći odvod iskoristiti?"},
 {id:"door",label:"Uska kupaonica i krilo vrata",
  observations:["U oglednom tlocrtu vrata se otvaraju prema unutra i ulaze u predloženi prostor tuša."],
  unknowns:["Stvarna putanja krila i slobodan prolaz nakon ugradnje.","Ima li mjesta za klizna vrata i gdje je priključak odvoda."],
  direction:"S izvođačem razmotri klizna vrata prostorije ili kompaktniji zatvoreni tuš. Ne biraj rješenje prije provjere prolaza.",
  question:"Možete li provjeriti putanju krila i pokazati koja varijanta ostavlja slobodan ulaz bez sudara s tušem?"},
 {id:"unknown",label:"Jedan kadar bez dimenzija",
  observations:["U oglednom kadru vidi se jedan zid; suprotni zid i odvod nisu u kadru."],
  unknowns:["Širina prostorije i položaj odvoda nisu poznati."],
  direction:"Prvo izmjeri jednu stvar: razmak između dviju završenih površina na planiranom ulazu u tuš. Tek onda odaberi koje rješenje vrijedi skicirati.",
  question:"Možete li potvrditi čist razmak na planiranom ulazu u tuš prije nego odaberemo raspored?"}
] as const;
