export const CROATIAN_CITIES=["Zagreb","Split","Rijeka","Osijek","Zadar","Pula","Slavonski Brod","Karlovac","Varaždin","Šibenik","Dubrovnik","Sisak","Bjelovar","Vinkovci","Vukovar","Đakovo","Čakovec","Koprivnica","Požega","Virovitica","Gospić","Samobor","Velika Gorica","Zaprešić","Kaštela","Solin","Trogir","Makarska","Našice","Županja"];
// Keep original labels and data intact; fold aliases only for search.
export function calculatorCityKey(value:string){
 return value.trim().replace(/\s+/g," ").toLocaleLowerCase("hr-HR").normalize("NFD").replace(/\p{Diacritic}/gu,"").replace(/đ/g,"d").replace(/(^|[^\p{L}])dj(?=ako)/gu,"$1d");
}
export function knownCalculatorCity(value:string|null|undefined){
 const key=calculatorCityKey(value??"");
 return CROATIAN_CITIES.find(city=>calculatorCityKey(city)===key)??"";
}
