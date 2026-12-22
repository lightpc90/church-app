import { getChurchDetails } from "@/lib/church-details";
import { site, weeklyServices } from "@/lib/site";

/** The church's name, address, phones and service times in the format search engines read (schema.org). */
export default async function ChurchJsonLd() {
  const details = await getChurchDetails();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Church",
    "@id": `${site.url}/#church`,
    name: site.fullName,
    alternateName: site.name,
    description: `${site.tagline} of The Redeemed Christian Church of God, in Lakowe, Lagos.`,
    url: site.url,
    logo: `${site.url}/icons/favicon-192.png`,
    image: `${site.url}/images/church-front.jpg`,
    telephone: details.phones,
    email: details.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: details.address,
      addressLocality: "Lakowe",
      addressRegion: "Lagos",
      addressCountry: "NG",
    },
    geo: { "@type": "GeoCoordinates", latitude: site.coordinates.lat, longitude: site.coordinates.lng },
    openingHoursSpecification: weeklyServices.map((s) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${s.day}`,
      opens: s.hours.opens,
      closes: s.hours.closes,
    })),
    sameAs: [site.socials.facebook, site.socials.instagram, site.socials.youtube],
  };
  // Admins can edit some of these values: escape "<" so none of them can close the script tag.
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
  );
}
