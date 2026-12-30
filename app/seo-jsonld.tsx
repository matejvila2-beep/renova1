/** Only static, factual on-page entities; never customer-generated script data. */
export default function SeoJsonLd({value}:{value:Record<string,unknown>}){
 return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(value).replace(/</g,"\\u003c")}}/>;
}
