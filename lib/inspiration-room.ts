export const inspirationRooms={
 "dnevni-boravak":"Dnevni boravak",
 "kuhinja":"Kuhinja",
 "kupaonica":"Kupaonica",
 "spavaca-soba":"Spavaća soba",
} as const;
export type InspirationRoomKey=keyof typeof inspirationRooms;
export type InspirationRoom="Sve"|(typeof inspirationRooms)[InspirationRoomKey];
export const inspirationRoomFilters:InspirationRoom[]=["Sve",...Object.values(inspirationRooms)];

export function readInspirationRoom(value: string|string[]|undefined):InspirationRoom{
 return typeof value==="string"&&Object.hasOwn(inspirationRooms,value)
  ?inspirationRooms[value as InspirationRoomKey]:"Sve";
}

export function inspirationRoomHref(key?:InspirationRoomKey){
 return key?"/inspiracija?prostor="+encodeURIComponent(key):"/inspiracija";
}
