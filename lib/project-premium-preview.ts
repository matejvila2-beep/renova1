export function canSeeBathroomPremiumPreview(build:unknown,role:unknown,ownsProject:boolean,kind:unknown){
 return build==="preview"&&role==="client"&&ownsProject&&typeof kind==="string"&&kind.trim().toLocaleLowerCase("hr-HR")==="kupaonica";
}
