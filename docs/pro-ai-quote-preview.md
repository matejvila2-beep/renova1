# RENOVA Pro · nacrt napomene uz ponudu

Ovo je probni nastavak integrirane Pro grane #132, ne produkcijski release. Besplatne ručne ponude ostaju kakve jesu. Klijentski Premium planer je zaseban (#240/#241).

- U Radionici ponuda aktivni izvođač s provjerenim Pro pristupom unese svoje stavke. Dvije vlastite odabirne kategorije pomažu odabrati što treba razjasniti. Izvođač vidi prijedlog i sam ga dodaje i uređuje. Nakon toga može otvoriti postojeći ispis. Nijedan od tih koraka ne šalje ponudu.
- Prema modelu idu samo fiksne oznake kategorije i statusa nabave; nikad nazivi, količine, cijene, identitet računa, adrese, napomene ni podaci klijenta. Model odabire dvije dopuštene oznake. Tekst i iznosi nastaju u aplikaciji. Netočni odgovori, prekoračeni rok i doseg limita ne sprečavaju ručnu ponudu.
- UI i HTTP POST provjeravaju stvaran Supabase Auth i server-side, mode-bound aktivan Pro. Namjenski RPC atomarno ograničava najviše osam pokušaja dnevno po računu u UTC-u. Limit ne utječe na ispis. Nema automatskih ponavljanja ni kad pružatelj vrati grešku.
- CI koristi loopback lažni model uz stvarni izolirani Auth/RLS. U Previewu se može ručno dopustiti isključivo točan host, odvojena baza, jedan sintetički testni račun i zaseban Gateway ključ s provjerenim malim budžetom. Produkcija je namjerno onemogućena. Nema upisa u produkciju, nikakav poziv pravom modelu nije proveden i ne koristiti opći ključ.
- Preview varijable: RENOVA_PRO_AI_READY=true, RENOVA_PRO_AI_TRANSPORT=gateway-sandbox, RENOVA_PRO_AI_ORIGIN, RENOVA_PRO_AI_DB_URL, RENOVA_PRO_AI_TEST_USER_ID, RENOVA_PRO_AI_BUDGET_CONFIGURED=true, RENOVA_PRO_AI_TEST_GATEWAY_KEY. Uključiti samo nakon provjere izolirane baze, Pro prava u Stripe sandboxu i stvarnog ograničenja ključa. Definicija varijabli nije potvrda da su postavljene.
- Prije javne objave: Stripeov sandbox checkout, otkazivanje, povrat/risk hold i pristup istom računu; potvrda kataloga, naplate/isplata; stvarni čovjekov pregled uzoraka Gateway izlaza i limita; rebase/usklađivanje s aktualnom javnom Renova stranicom i zasebno odobrenje objave. Ne deployati ili primjenjivati ove migracije na javni projekt.

Referencije: [Vercel Gateway, kompatibilni API](https://vercel.com/docs/ai-gateway/ecosystem/framework-integrations), [model GPT-4.1 mini](https://vercel.com/ai-gateway/models/openai/gpt-4.1-mini).
