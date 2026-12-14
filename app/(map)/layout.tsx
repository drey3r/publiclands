import Explorer from "@/components/Explorer";

/**
 * The map is always there. Every address in this group (the map itself, a lease, a species, a county, an agency
 * area, a collection) is the same screen: the header, both panels and the map, with the address's own content
 * (`children`) open over the map as a file or in the widened left panel. Moving between them never leaves the map.
 * The content is rendered on the server, so it is in the page for search engines and readers without JavaScript.
 */
export default function MapLayout({ children }: { children: React.ReactNode }) {
  return <Explorer>{children}</Explorer>;
}
