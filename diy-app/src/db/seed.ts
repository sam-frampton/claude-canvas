import { initDB } from "./guides";

const db = initDB();

interface SeedGuide {
  slug: string;
  title: string;
  category: string;
  subcategory: string;
  difficulty: string;
  time_estimate: string;
  tools_required: string[];
  parts_required: string[];
  safety_warnings: string[];
  tags: string[];
  uk_specific: boolean;
  steps: { instruction: string; tip?: string; warning?: string }[];
}

const guides: SeedGuide[] = [
  // ── LIGHTING ──
  {
    slug: "change-gu10-bulb",
    title: "Change a GU10 Spotlight Bulb",
    category: "Lighting",
    subcategory: "Recessed Downlights",
    difficulty: "easy",
    time_estimate: "2 minutes",
    tools_required: [],
    parts_required: ["GU10 LED bulb (5W = 50W equivalent)"],
    safety_warnings: [
      "Switch off the light and wait 5 minutes for halogen bulbs to cool",
      "If the fitting feels loose or wires are exposed, call an electrician",
    ],
    tags: [
      "gu10",
      "spotlight",
      "downlight",
      "recessed",
      "ceiling light",
      "led",
      "halogen",
      "bulb change",
    ],
    uk_specific: true,
    steps: [
      {
        instruction:
          "Switch off the light at the wall switch. If it's a halogen bulb, wait 5 minutes for it to cool down.",
        warning:
          "Halogen bulbs get extremely hot — don't touch if recently on.",
      },
      {
        instruction:
          "Grip the bulb firmly (not the bezel/trim ring) and twist anti-clockwise about a quarter turn.",
        tip: "If the whole fitting rotates with the bulb, hold the outer ring steady with your other hand.",
      },
      {
        instruction:
          "Pull the bulb straight down. It should come out with the two GU10 prongs visible.",
        tip: "Some fittings have a spring clip — squeeze the two wire clips inward to release the bulb holder first.",
      },
      {
        instruction:
          "Line up the two prongs on your new GU10 LED bulb with the slots in the socket.",
      },
      {
        instruction:
          "Push the bulb in and twist clockwise until it clicks into place.",
      },
      {
        instruction: "Switch the light back on to test.",
        tip: "If it flickers, check the bulb is fully seated. If using a dimmer, make sure the LED bulb is dimmable-compatible.",
      },
    ],
  },
  {
    slug: "change-bayonet-bulb",
    title: "Change a Bayonet Cap (B22) Light Bulb",
    category: "Lighting",
    subcategory: "Ceiling Pendants",
    difficulty: "easy",
    time_estimate: "1 minute",
    tools_required: [],
    parts_required: ["B22 bayonet cap LED bulb"],
    safety_warnings: ["Switch off the light first"],
    tags: [
      "bayonet",
      "b22",
      "pendant",
      "ceiling light",
      "lamp",
      "bulb change",
    ],
    uk_specific: true,
    steps: [
      { instruction: "Switch off the light at the wall switch." },
      {
        instruction:
          "Push the bulb gently upward (into the socket) and twist anti-clockwise.",
      },
      { instruction: "Pull the bulb straight down to remove." },
      {
        instruction:
          "Line up the two pins on the new bulb with the slots, push up and twist clockwise until it clicks.",
      },
      { instruction: "Switch on to test." },
    ],
  },
  {
    slug: "change-edison-screw-bulb",
    title: "Change an Edison Screw (E27/E14) Light Bulb",
    category: "Lighting",
    subcategory: "Lamps & Pendants",
    difficulty: "easy",
    time_estimate: "1 minute",
    tools_required: [],
    parts_required: ["E27 or E14 screw-in LED bulb"],
    safety_warnings: ["Switch off the light first"],
    tags: ["edison", "screw", "e27", "e14", "lamp", "bulb change"],
    uk_specific: false,
    steps: [
      { instruction: "Switch off the light." },
      { instruction: "Twist the old bulb anti-clockwise to unscrew it." },
      { instruction: "Screw the new bulb in clockwise until snug." },
      {
        instruction: "Switch on to test.",
        tip: "E14 is the small screw (candle bulbs), E27 is the standard size.",
      },
    ],
  },
  {
    slug: "replace-light-switch",
    title: "Replace a Light Switch",
    category: "Lighting",
    subcategory: "Switches",
    difficulty: "medium",
    time_estimate: "20-30 minutes",
    tools_required: [
      "Flathead screwdriver",
      "Phillips screwdriver",
      "Voltage tester",
    ],
    parts_required: ["Replacement light switch (1-gang or 2-gang)"],
    safety_warnings: [
      "ISOLATE THE CIRCUIT at the consumer unit (fuse box) first",
      "Test with a voltage tester before touching any wires",
      "If you see aluminium wiring or anything unexpected, call an electrician",
    ],
    tags: [
      "light switch",
      "switch",
      "replace",
      "1-gang",
      "2-gang",
      "dimmer",
    ],
    uk_specific: true,
    steps: [
      {
        instruction:
          "Switch off the circuit at the consumer unit (fuse box). Use a voltage tester to confirm the switch is dead.",
        warning: "Never work on live electrics.",
      },
      {
        instruction:
          "Unscrew the faceplate (usually 2 screws). Gently pull it away from the wall.",
      },
      {
        instruction:
          "Take a photo of the wiring before disconnecting anything — you'll need this for the new switch.",
        tip: "Label wires with tape if there are more than 2.",
      },
      {
        instruction:
          "Loosen the terminal screws and remove the wires from the old switch.",
      },
      {
        instruction:
          "Connect the wires to the new switch in the same positions (refer to your photo).",
        tip: "Common (C) terminal usually gets the red/brown wire. L1 gets the blue/black switched live.",
      },
      {
        instruction:
          "Screw the faceplate back on, restore power at the consumer unit, and test.",
      },
    ],
  },

  // ── PLUMBING ──
  {
    slug: "fix-dripping-tap",
    title: "Fix a Dripping Tap",
    category: "Plumbing",
    subcategory: "Taps",
    difficulty: "medium",
    time_estimate: "30-45 minutes",
    tools_required: [
      "Adjustable spanner",
      "Flathead screwdriver",
      "Replacement tap washer (or ceramic disc cartridge)",
    ],
    parts_required: [
      "Tap washer (1/2 inch most common) or ceramic cartridge",
    ],
    safety_warnings: [
      "Turn off the water supply before starting",
      "Put the plug in the sink to catch small parts",
    ],
    tags: [
      "tap",
      "drip",
      "leak",
      "washer",
      "ceramic disc",
      "kitchen",
      "bathroom",
    ],
    uk_specific: true,
    steps: [
      {
        instruction:
          "Turn off the water supply — either the isolation valve under the sink (turn with a flathead screwdriver) or the stopcock.",
      },
      {
        instruction:
          "Turn the tap on to drain remaining water. Put the plug in the sink.",
      },
      {
        instruction:
          "Remove the tap handle. On traditional taps: prise off the decorative cap (H/C), unscrew the screw underneath, and pull off the handle.",
        tip: "On modern taps, the handle may have a small grub screw on the side or underneath — use an Allen key.",
      },
      {
        instruction:
          "Use an adjustable spanner to unscrew the headgear nut (the large brass nut).",
      },
      {
        instruction:
          "Traditional tap: the washer is on the bottom of the headgear — prise off the old one and push on the new one. Ceramic disc tap: pull out the cartridge and replace the whole thing.",
        tip: "Take the old washer/cartridge to Screwfix or B&Q to match the size.",
      },
      {
        instruction:
          "Reassemble in reverse order. Turn the water back on and check for leaks.",
      },
    ],
  },
  {
    slug: "unblock-sink",
    title: "Unblock a Sink",
    category: "Plumbing",
    subcategory: "Drains",
    difficulty: "easy",
    time_estimate: "15-30 minutes",
    tools_required: ["Plunger", "Bucket", "Old towels"],
    parts_required: [],
    safety_warnings: [
      "Don't mix different chemical drain unblockers — can create toxic fumes",
    ],
    tags: ["sink", "blocked", "drain", "plunger", "u-bend", "trap"],
    uk_specific: false,
    steps: [
      {
        instruction:
          "Try a plunger first. Block the overflow hole with a wet cloth, fill the sink with a few inches of water, then plunge vigorously 15-20 times.",
      },
      {
        instruction:
          "If plunging doesn't work, try boiling water + washing up liquid. Pour a kettle of boiling water slowly down the drain.",
        tip: "Don't use boiling water if you have plastic (PVC) pipes — use hot but not boiling.",
      },
      {
        instruction:
          "Still blocked? Clean the U-bend (trap). Place a bucket underneath, unscrew the two slip nuts on either side of the U-shaped pipe.",
        warning: "Water will pour out — have the bucket ready.",
      },
      {
        instruction:
          "Clear any gunk from the trap, rinse it out, and reassemble. Hand-tighten the nuts.",
      },
      {
        instruction:
          "Run the tap to test. If still blocked, the blockage is further down — try a drain snake or call a plumber.",
      },
    ],
  },
  {
    slug: "fix-running-toilet",
    title: "Fix a Running Toilet (Cistern)",
    category: "Plumbing",
    subcategory: "Toilets",
    difficulty: "medium",
    time_estimate: "30-60 minutes",
    tools_required: ["Adjustable spanner", "Replacement fill valve or flapper"],
    parts_required: [
      "Replacement flush valve seal/siphon diaphragm or fill valve",
    ],
    safety_warnings: ["Turn off the isolation valve behind the toilet first"],
    tags: [
      "toilet",
      "running",
      "cistern",
      "flush",
      "fill valve",
      "flapper",
      "siphon",
    ],
    uk_specific: true,
    steps: [
      {
        instruction:
          "Take the cistern lid off. Most UK toilets have a siphon mechanism (not a flapper like US toilets).",
      },
      {
        instruction:
          "Turn off the isolation valve behind/below the toilet (turn the slot with a screwdriver to 90°).",
      },
      {
        instruction:
          "Flush the toilet to empty the cistern. Sponge out any remaining water.",
      },
      {
        instruction:
          "If water keeps filling: replace the fill valve (the tall mechanism with the float). Unscrew the supply connector at the bottom of the cistern, remove the old valve, fit the new one.",
      },
      {
        instruction:
          "If the flush doesn't stop: replace the siphon diaphragm. Disconnect the flush lever link, undo the large nut underneath the cistern, lift out the siphon, and replace the rubber diaphragm at the bottom.",
        tip: "The diaphragm is a £2 part — much cheaper than replacing the whole siphon.",
      },
      {
        instruction:
          "Reassemble, turn the water back on, and flush to test. Adjust the float if the water level is too high.",
      },
    ],
  },

  // ── WALLS & DOORS ──
  {
    slug: "fill-hole-in-wall",
    title: "Fill a Hole in a Wall",
    category: "Walls & Surfaces",
    subcategory: "Patching",
    difficulty: "easy",
    time_estimate: "15 minutes + drying time",
    tools_required: ["Filling knife / putty knife", "Sandpaper (120 grit)"],
    parts_required: ["Ready-mixed filler (Polyfilla or similar)"],
    safety_warnings: ["Wear a dust mask when sanding"],
    tags: [
      "hole",
      "wall",
      "filler",
      "polyfilla",
      "patch",
      "nail hole",
      "screw hole",
      "plaster",
    ],
    uk_specific: false,
    steps: [
      {
        instruction:
          "Remove any loose plaster or debris from the hole. If there's a rawlplug, pull it out with pliers.",
      },
      {
        instruction:
          "For small holes (nail/screw): apply filler directly with your finger or a filling knife. Push it in firmly and scrape flat.",
      },
      {
        instruction:
          "For larger holes (25mm+): apply filler in layers, letting each layer dry before adding the next. Overfill slightly.",
        tip: "For holes bigger than a fist, you'll need to use mesh tape or a plaster patch first.",
      },
      {
        instruction:
          "Let the filler dry completely (check the tub — usually 1-2 hours for Polyfilla).",
      },
      {
        instruction:
          "Sand smooth with 120 grit sandpaper. Wipe dust off with a damp cloth.",
      },
      {
        instruction: "Paint over once fully dry.",
        tip: "Apply a mist coat first (watered-down emulsion) so the filler doesn't show through.",
      },
    ],
  },
  {
    slug: "fix-sticking-door",
    title: "Fix a Door That Sticks or Won't Close",
    category: "Doors & Windows",
    subcategory: "Doors",
    difficulty: "easy",
    time_estimate: "15-30 minutes",
    tools_required: ["Screwdriver", "Plane or sandpaper", "Pencil"],
    parts_required: ["Longer screws (if hinges are loose)"],
    safety_warnings: [],
    tags: ["door", "sticking", "won't close", "hinge", "scraping"],
    uk_specific: false,
    steps: [
      {
        instruction:
          "Check the hinges first — tighten all hinge screws. This fixes the problem 50% of the time.",
        tip: "If screws won't tighten (stripped holes), use longer 3-inch screws that reach into the stud.",
      },
      {
        instruction:
          "Close the door slowly and mark where it sticks with a pencil.",
      },
      {
        instruction:
          "If it sticks at the top or side: use a hand plane or coarse sandpaper to shave down the high spot. Work gradually.",
        tip: "You can slide sandpaper between the door and frame to find the exact tight spot.",
      },
      {
        instruction:
          "If the latch doesn't align with the strike plate: move the strike plate up/down, or file the hole slightly larger.",
      },
      {
        instruction: "Prime and paint any exposed wood to prevent swelling.",
      },
    ],
  },

  // ── HEATING ──
  {
    slug: "bleed-radiator",
    title: "Bleed a Radiator",
    category: "Heating",
    subcategory: "Radiators",
    difficulty: "easy",
    time_estimate: "5 minutes",
    tools_required: ["Radiator bleed key", "Old towel or cloth"],
    parts_required: [],
    safety_warnings: [
      "Water may be hot — use a cloth",
      "Only open the bleed valve slightly — don't unscrew it fully",
    ],
    tags: [
      "radiator",
      "bleed",
      "cold",
      "air",
      "heating",
      "central heating",
      "cold at top",
    ],
    uk_specific: true,
    steps: [
      {
        instruction:
          "Turn on your heating and wait for the radiators to warm up. Identify which radiators have cold spots (usually cold at the top, warm at the bottom = trapped air).",
      },
      {
        instruction:
          "Turn OFF the heating and wait 10 minutes for the pressure to settle.",
      },
      {
        instruction:
          "Locate the bleed valve — a small square nut at the top corner of the radiator.",
      },
      {
        instruction:
          "Hold a cloth underneath. Insert the bleed key and turn anti-clockwise very slowly — about a quarter turn.",
      },
      {
        instruction:
          "You'll hear hissing as air escapes. As soon as water starts to dribble out (steadily, no sputtering), close the valve by turning clockwise.",
        warning: "Don't open it too far — water will spray out.",
      },
      {
        instruction:
          "Check your boiler pressure gauge. If it's dropped below 1 bar, top up the pressure using the filling loop.",
        tip: "Normal pressure is 1-1.5 bar when cold.",
      },
    ],
  },
  {
    slug: "repressurise-boiler",
    title: "Repressurise a Combi Boiler",
    category: "Heating",
    subcategory: "Boilers",
    difficulty: "easy",
    time_estimate: "5 minutes",
    tools_required: [],
    parts_required: [],
    safety_warnings: [
      "Don't overfill — stop at 1.5 bar",
      "If pressure drops repeatedly, you have a leak — call an engineer",
    ],
    tags: [
      "boiler",
      "pressure",
      "combi",
      "filling loop",
      "low pressure",
      "heating",
    ],
    uk_specific: true,
    steps: [
      {
        instruction:
          "Switch off the boiler and let it cool down for 30 minutes.",
      },
      {
        instruction:
          "Locate the filling loop — usually a silver braided hose underneath the boiler with one or two valves/taps.",
        tip: "Some newer boilers have a built-in filling key (check your boiler manual).",
      },
      {
        instruction:
          "Open the valve(s) slowly. You'll hear water entering the system. Watch the pressure gauge on the boiler.",
      },
      {
        instruction:
          "When the gauge reaches 1.5 bar, close the valve(s). Don't exceed 2 bar.",
      },
      {
        instruction:
          "Switch the boiler back on. The pressure may drop slightly as the system heats up — that's normal.",
      },
    ],
  },
];

// Insert all guides
const insertGuide = db.prepare(`
  INSERT OR REPLACE INTO guides (slug, title, category, subcategory, difficulty, time_estimate, tools_required, parts_required, safety_warnings, tags, uk_specific)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertStep = db.prepare(`
  INSERT INTO guide_steps (guide_id, step_order, instruction, tip, warning)
  VALUES (?, ?, ?, ?, ?)
`);

const insertAll = db.transaction(() => {
  // Clear existing
  db.run("DELETE FROM guide_steps");
  db.run("DELETE FROM guides");

  for (const guide of guides) {
    insertGuide.run(
      guide.slug,
      guide.title,
      guide.category,
      guide.subcategory,
      guide.difficulty,
      guide.time_estimate,
      JSON.stringify(guide.tools_required),
      JSON.stringify(guide.parts_required),
      JSON.stringify(guide.safety_warnings),
      JSON.stringify(guide.tags),
      guide.uk_specific ? 1 : 0
    );

    const row = db
      .query("SELECT id FROM guides WHERE slug = ?")
      .get(guide.slug) as any;

    guide.steps.forEach((step, i) => {
      insertStep.run(
        row.id,
        i + 1,
        step.instruction,
        step.tip ?? null,
        step.warning ?? null
      );
    });
  }
});

insertAll();

console.log(`Seeded ${guides.length} guides`);

// Verify
const categories = db
  .query("SELECT category, COUNT(*) as count FROM guides GROUP BY category")
  .all();
console.log("Categories:", categories);

const totalSteps = db.query("SELECT COUNT(*) as count FROM guide_steps").get();
console.log("Total steps:", totalSteps);
