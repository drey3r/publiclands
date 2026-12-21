// Every word on the cover (the front panel over the map). To change what it says, change this file and nothing
// else; docs/skinning.md, "The cover", says how to swap its art or switch it off.
//
// Numbers are never typed here: {leases}, {animals}, {plants} and {kinds} are filled in from the map's own data.
import type { Module } from "@/layers/types";

export const COVER = {
  /** The wordmark is the theme's app name (themes/<name>/theme.json "brand"); a ".xyz" ending is drawn in the accent colour. */
  tagline: "An open map of California's public lands, and the code behind it.",
  footnote: "Open source · built from public records",
  /** The four pages, in order. */
  pages: [
    { key: "explore", label: "Explore the map", icon: "mountain" },
    { key: "aspirations", label: "Our aspirations", icon: "poppy" },
    { key: "elements", label: "Elements", icon: "layers" },
    { key: "build", label: "Build your own", icon: "arrange" },
  ],

  explore: {
    eyebrow: "Build your map",
    line: "Choose what you want to see, then step in. You can change all of it once you're there.",
    /** The short line under each module's name. A module not listed here shows its own line from the layers panel. */
    tiles: {
      leases: "State lease sites",
      infrastructure: "What was built there",
      lands: "Who holds the land",
      oversight: "Who has jurisdiction",
      nature: "Listed species",
      water: "High and low water lines",
    } as Partial<Record<Module, string>>,
    quickView: "Quick view",
    /** Shown in the Quick view menu when the switches match none of the saved views. */
    quickViewOwn: "Your own mix",
    button: "Explore the map",
  },

  aspirations: {
    eyebrow: "Our aspirations",
    headline: "A public platform for people who want to build public lands projects.",
    body: [
      "Public lands belong to everyone, and the records about them should be just as easy to reach. publiclands.dev puts the leases, the land, the agencies and the living things on one map, built from open data, with every source shown and all of the code open for anyone to check or reuse.",
      "It is an open source side project. Take it somewhere we haven't.",
    ],
    tahoe: {
      /** The picture is themes/<name>/cover/tahoe-lead.png; without it these words stand in. */
      logoAlt: "Tahoe Lead Removal Project",
      title: "Built on what we learned at Lake Tahoe",
      body: "The Tahoe Lead Removal Project spent years in the public record before more than six miles of abandoned lead-sheathed cable came out of the lake. This map is that approach, made reusable.",
      link: { label: "tahoelead.com", href: "https://tahoelead.com" },
    },
  },

  elements: {
    eyebrow: "Elements",
    line: "What the map is made of today. Every layer is a public record with its source attached.",
    /** One or two lines for each module. A module not listed here shows its own line from the layers panel. */
    cards: {
      leases: "{leases} State Lands Commission lease sites, each one a file you can open, plus the State's offshore oil and gas leases, wells and marine oil terminals.",
      infrastructure: "What each lease is for, in {kinds} kinds: cable and telecom, pipelines, water intakes and outfalls, power, roads and bridges, shoreline protection and more.",
      lands: "Federal, state, local and nonprofit public land in shades of green, and the State's own tide and submerged lands.",
      oversight: "The agencies with a say over a place: counties, Regional Water Boards, the coastal zone, Army Corps districts, national marine sanctuaries and the Tahoe Regional Planning Agency.",
      nature: "{animals} listed animals and {plants} listed plants, where they occur, and federal critical habitat.",
      water: "The State's high and low water lines, where public trust land begins. The newest element, with more to come.",
    } as Partial<Record<Module, string>>,
    /** "3 layers", "1 layer"; Infrastructure counts kinds of lease. */
    count: { one: "{n} layer", many: "{n} layers", kinds: "{n} kinds" },
  },

  build: {
    eyebrow: "Build your own",
    headline: "The whole map is yours to fork.",
    body: "The map, the data pipeline and the look are in one public repository. Swap the theme, switch modules off, add your own layers, make it about your watershed or your county.",
    repo: { text: "github.com/drey3r/publiclands", link: "Open the repository" },
    skin: { label: "How to skin it", href: "https://github.com/drey3r/publiclands/blob/main/docs/skinning.md" },
    contributions: "Found a better source, a missing layer or a mistake? Contributions and corrections are welcome.",
    form: {
      title: "Working on public lands? Reach out.",
      name: "Your name",
      email: "Email",
      message: "What are you working on, or what would you like to see here?",
      button: "Send",
      sending: "Sending…",
      sent: "Thanks. That went to Evan, and he'll write back.",
      failed: "That didn't go through. You can write to evan@tahoelead.com directly.",
      /** Until the form's key is set (docs/skinning.md), Send opens the visitor's own mail app instead. */
      mailto: "Your mail app should have opened with this message, addressed to evan@tahoelead.com.",
      /** Where messages go, and the subject line they arrive under. */
      to: "evan@tahoelead.com",
      subject: "publiclands.dev: a note from {name}",
    },
  },

  /** Words for buttons that have no visible label. */
  aria: {
    panel: "publiclands.dev: the front panel",
    pages: "Pages",
    previous: "Previous page",
    next: "Next page",
    position: "Page {n} of {of}",
    newTab: "opens in a new tab",
  },
} as const;

/** The animals that move about the cover, by their id in the creature studio (lib/creatures/studio/animals.js). */
export const COVER_ANIMALS = {
  /** Glides across the whole screen above the panel. */
  bird: "california-condor",
  /** Hops along the ground line of the header art. */
  hopper: "riparian-brush-rabbit",
  /** Drifts about the poppies. */
  butterfly: "mission-blue-butterfly",
  /** Breaks the water now and then. */
  fish: "coho-salmon-central-california-coast",
} as const;
