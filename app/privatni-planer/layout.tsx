import type {Metadata} from "next";

export const metadata:Metadata={
 title:"Privatni planer",
 robots:{index:false,follow:false,googleBot:{index:false,follow:false}},
};

export default function PrivatniPlanerLayout({children}:Readonly<{children:React.ReactNode}>){
 return children;
}
