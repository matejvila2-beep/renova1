const drawings = {
  plan: <>
    <path d="M5 10h32v29H5z" fill="#e1e6d6"/>
    <path d="M5 10h32v29H5zM5 27h10m6 0h4V10M5 5h32M7 3 3 7m36-4-4 4M15 27v-6a6 6 0 0 1 6 6" />
    <path fill="#fcfbf5" d="m22 34 1-5L39 13l4 4-16 16zM36 16l4 4"/>
  </>,
  offers: <>
    <path d="M6 4h23v30H6z" fill="#e1e6d6"/>
    <path d="M11 11h12M11 16h6M11 21h5M11 26h3"/>
    <path d="M18 12h23v30H18z" fill="#fcfbf5"/>
    <path d="M23 19h12m-12 5h7m-7 5h6m-6 5h5m2-2 2 2 5-6"/>
  </>,
  diy: <>
    <path d="m5 35 26-26 8 8-26 26z" fill="#e1e6d6"/>
    <path d="m11 29 4 4m0-8 2 2m4-8 2 2m2-6 4 4"/>
    <path d="M6 7h13q5 0 9 6l-7-1-3 3 23 23-5 5-23-23-3 3 1 1-4 4-5-5 4-4 1 1 5-5v-2H6z" fill="#fcfbf5"/>
  </>,
  work: <>
    <path d="M6 30v-3a18 18 0 0 1 36 0v3Z" fill="#e1e6d6"/>
    <path d="M4 30h40v4H4zM11 34q13 10 26 0M11 26v-5m26 5v-5"/>
    <path d="m20 23-2-15 2-2h8l2 2-2 15" fill="#fcfbf5"/>
  </>,
};

export default function EntryIcon({name}:{name:keyof typeof drawings}) {
  return <svg aria-hidden="true" width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" strokeLinecap="round">{drawings[name]}</svg>;
}
