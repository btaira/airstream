"""Add manually checked, top-level entries from each scanned contents page.

Page numbers refer to PDF pages. Shell's printed 3-30 is not in its PDF and
is intentionally omitted. Run after build_manual_assets.py.
"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "site" / "manual"
CONTENTS = {
    "air-conditioner": [("Air conditioner assembly",2),("Wiring diagram",3),("Installation",4),("Operation",4),("Maintenance",4),("Service hints, diagnosis and corrective measures",5),("Trouble shooting",11)],
    "brakes": [("Theory of operation",2),("Brake system",3),("Routine maintenance and inspection",8),("Brake controller",9),("Vacuum supply system (tow vehicle)",12),("Trailer brake actuator",13),("Hydraulic brake lines and fittings",18),("Caliper disc brakes",20),("Bleeding hydraulic brake system",31),("Troubleshooting brake system",32),("Adaptor tee application chart",34)],
    "chassis": [("Chassis assembly",2),("Wheel well replacement and repair",4),("Main door step",5),("Floor splice",6),("Water tank",7),("Waste tank (rear bath)",8),("Waste tank (center bath)",9),("Axle and running gear assembly",10),("Wheel and tire maintenance",17),("Jack assembly",20),("Coupler assembly",22),("Spare tire carrier installation",22),("B.A.L. stabilizer jack assembly",23),("Extrusions - chassis",24)],
    "drainage": [("Drainage systems: U.S. rear bath",2),("Drainage systems: Canada rear bath",3),("Drainage systems: U.S. and Canada center bath",4),("Drainage system fittings - 1½ inch",5),("Drainage system fittings - 2 and 3 inch",7),("Drainage system",8),("Toilet",8),("Trouble shooting",11),("Ball valve assembly",11),("Termination valve",12)],
    "electrical": [("Electrical system",2),("Exterior lighting system",2),("12 volt exterior system",3),("7 way connector socket",4),("Univolt system - power source",5),("Main charge line",6),("Trailer battery power source",7),("Univolt converter",8),("12 volt distribution fuse panel",9),("12 volt electrical system",11),("Rear lamp monitor system",13),("Solid state control system panel",14),("Solid state control system panel (rear view)",16),("Water and holding tank gauge",17),("Tank probes",17),("Probe circuit of solid state control system panel",18),("Combination ceiling light and vent assembly",19),("Round light assembly",20),("Bathroom light assembly",21),("Step light assembly",21),("Halo light",22),("Galley light",22),("Reading light",22),("Access compartment light",22),("Bedroom lamp assembly",23),("Range exhaust hood assembly",23),("Bathroom exhaust fan",24),("Vacuum cleaner",25),("Digital clock trouble shooting",26),("Entertainment center electrical schematic",26),("Radio antenna",27),("Optional component wire location",28),("Super power jack",29),("Auto-Skyliner II motorized TV antenna",31),("Auto-coupler",34),("120 volt distribution system",35),("Convenience outlets, plates and miscellaneous lights",36),("Polarity light",36),("Ground vault circuits interrupter (GFCI)",37),("Locating shorts and opens",38),("Typical 120 volt distribution system",39),("120 volt electrical system (U.S.)",40),("120 volt electrical system (Canada)",43)],
    "furnace": [("NT-30M furnace assembly",2),("Electrical wiring diagram",3),("Furnace removal and replacement",4),("Operating instructions",4),("Maintenance and cleaning",5),("Service hints, diagnosis and corrective measures",6),("Component replacement procedure",8),("Heat duct system: rear bath",10),("Heat duct system: center bath",11),("Heat duct fittings",12)],
    "interior": [("Laminates and tambours",2),("Roof lockers",3),("Galley assembly",6),("China cabinet assembly",9),("Spice rack assembly",10),("Microwave oven cabinet",11),("Front travel lounge and side rollout double bed",12),("Front portion of L-front lounge",14),("Double bed assemblies",15),("Twin bed assemblies",17),("Bunk bed assembly",20),("Credenza assemblies",21),("Vanity side cabinet assembly",25),("Audio mounting assembly",26),("Stereo and tape storage assembly",27),("Stereo and tape player cabinet assembly",28),("Space locker assembly",29),("Wardrobe assemblies",30),("Night stand assemblies",34),("End table assembly",37),("L-front lounge corner table",38),("Forward panel and header assembly",39),("Double rear sliding door header assembly",40),("Bath side panels and door header assembly",41),("Foldette door and header assembly",42),("Bathroom assemblies",43),("Bathtubs and shower pans",45),("Lavatory",45),("Mirror assemblies",45),("Grab handle",45),("Medicine chest",46),("Shower door assembly",47),("Upholstery, drapes and window shades",48),("Floor plans",53),("Extrusions - interior",56)],
    "lpg": [("Basic L.P.G. system",2),("Gas rack",2),("L.P.G. system",3),("L.P.G. system fittings",4)],
    "range-and-oven": [("Range and oven assemblies",2),("Checking, replacing and maintenance",3),("Trouble shooting",4),("Oven pilot location",6),("Microwave oven",6)],
    "refrigerator": [("RM-100 refrigerator: door assembly",2),("Cabinet assembly",3),("Cooling unit",4),("Removal and replacement",5),("Theory of operation",6),("Absorption type cooling unit",7),("Automatic defrosting device",8),("Component checking, repairing and maintenance",9),("Trouble shooting - electric operation",14),("Trouble shooting - gas operation",15)],
    "shell": [("End shells",2),("Ceiling light and roof vent frame removal and replacement",4),("Replacement sheet metal sections",5),("Side and roof panel removal and replacement",6),("Underbelly removal and replacement",6),("Rib splice and horizontal stringer",7),("Rain leaks",7),("Vents",7),("Range exhaust vent removal and replacement",7),("Windows",8),("Opening windows",11),("Fixed window removal and replacement",11),("Wing window removal and replacement",12),("Doors",12),("Univolt compartment assembly",16),("Battery compartment assembly",17),("Olympic rivet installation",18),("Wedge locks",19),("Exterior maintenance",20),("Airstream letter installation",21),("Emblem, serial number and nameplate removal and replacement",21),("Lights and reflector removal and replacement",22),("License plate and light removal and replacement",22),("Trim removal and replacement",23),("Exterior trim and nameplates",23),("Front and rear end liner",24),("End liner removal and replacement",25),("Close out and window shades removal and replacement",27),("Multi-dome removal and installation",28),("Interior skin removal and replacement",29),("Refrigerator vent scoop removal and replacement",29)],
    "water": [("Water distribution systems",2),("Water distribution system fittings",4),("Water hose reel assembly",6),("Galley filter faucet",7),("Galley faucet assembly",7),("Water filter assembly",8),("Galley soap brush assembly",9),("Lavatory faucet assembly",10),("Shower mixing valve assembly",11),("Shower hardware",11),("Water pump assembly",12),("Winterizing procedure",14)],
    "water-heater": [("Water heater assembly - model G6-10B",2),("Checking, removal, replacement and maintenance",3),("Thermostat assembly",4),("Thermostat general description",5),("Installation instructions",5),("To clean thermostat valve",5),("Automatic pilot valve and magnet assembly replacement",5),("To lubricate gas cock and regulator combination",6),("Pressure regulator adjustment",6),("To recalibrate thermostat",6),("Built-in E.C.O. test procedure",6),("Water heater service analysis",7),("Ordering information",7)],
}

# Bounds checked against the original page scans (pixels at the 2x render
# scale): a representative diagram per chapter, including its original label.
FIGURES = {
    "air-conditioner": (2, (50,145,730,1075), "Figure 1: Air conditioner assembly"),
    "brakes": (2, (65,160,965,1075), "Figures 1 and 2: Disc brake system theory of operation"),
    "chassis": (2, (520,135,1450,1070), "Figure 1: Chassis"),
    "drainage": (2, (45,160,965,1085), "Drainage system - U.S. (Excella rear bath)"),
    "electrical": (2, (520,370,1445,1090), "Figure 1: Exterior electrical harness"),
    "furnace": (2, (170,140,605,605), "Figure 4: Cabinet and vent assembly NT-30M"),
    "interior": (3, (45,155,965,850), "Front roof locker assembly"),
    "lpg": (2, (50,160,970,690), "Figure 1: Basic L.P.G. system"),
    "range-and-oven": (2, (55,165,970,1085), "Figure 1: Combination range and oven assembly"),
    "refrigerator": (2, (55,150,975,1075), "Figure 1: Door (RM-100)"),
    "shell": (2, (135,145,585,725), "Figure 1: Front end shell assembly"),
    "water": (2, (45,145,970,1080), "Figure 3: Water distribution system (Excella rear bath)"),
    "water-heater": (2, (65,180,975,1100), "Figure 1: Water heater assembly - model G6-10B"),
}

# Additional diagrams from pages that also describe the related operation or
# procedure. Bounds and captions were checked against each source scan.
PROCEDURE_FIGURES = {
    "brakes": [(9, (525,140,965,605), "Figure 9: Brake controller"),
               (9, (990,140,1435,525), "Figure 10: Bleeding the brake controller line")],
    "chassis": [(4, (520,765,975,1055), "Figure 2: Wheel well repair")],
    "drainage": [(8, (545,400,980,1085), "Figure 19: Model GH toilet")],
    "electrical": [(6, (45,155,1445,785), "Figure 5: Main charge line")],
    "shell": [(3, (510,140,960,1075), "Figure 4: End shell segment replacement")],
    "water": [(5, (985,145,1435,670), "Figure 17: Water fill spout")],
}


def main():
    for slug, items in CONTENTS.items():
        path = ROOT / slug / "index.json"
        data = json.loads(path.read_text(encoding="utf-8"))
        for title, page in items:
            if not 1 <= page <= len(data["pages"]):
                raise ValueError(f"Invalid destination: {slug} {title} {page}")
        data["contents"] = [{"title": title, "page": page} for title, page in items]
        number, bounds, caption = FIGURES[slug]
        page = data["pages"][number - 1]
        image_name = f"{number:03d}-figure-1.webp"
        with Image.open(path.parent / page["image"]) as image:
            image.crop(bounds).save(path.parent / image_name, "WEBP", quality=90, method=4)
        page["figures"] = [{"image": image_name, "caption": caption, "after": 0}]
        for number, bounds, caption in PROCEDURE_FIGURES.get(slug, []):
            page = data["pages"][number - 1]
            # Overwrite the generated set deterministically, including pages
            # with more than one crop, rather than duplicating on rerun.
            if page.get("_figures_updated") is not True:
                page["figures"] = []
                page["_figures_updated"] = True
            image_name = f"{number:03d}-figure-{len(page['figures']) + 1}.webp"
            with Image.open(path.parent / page["image"]) as image:
                image.crop(bounds).save(path.parent / image_name, "WEBP", quality=90, method=4)
            page["figures"].append({"image": image_name, "caption": caption, "after": 0})
        for page in data["pages"]:
            page.pop("_figures_updated", None)
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    figure_count = len(FIGURES) + sum(map(len, PROCEDURE_FIGURES.values()))
    print(f"Added {sum(map(len, CONTENTS.values()))} entries and {figure_count} figures to {len(CONTENTS)} chapters.")


if __name__ == "__main__":
    main()
