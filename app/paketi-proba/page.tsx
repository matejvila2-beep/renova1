import PackagesPreview from "./packages-preview";

export default async function PackageSample({searchParams}: {searchParams: Promise<{audience?: string|string[]}>}) {
 const profile = (await searchParams).audience === "client" ? "client" : "contractor";
 return <PackagesPreview key={profile} initialProfile={profile} />;
}
