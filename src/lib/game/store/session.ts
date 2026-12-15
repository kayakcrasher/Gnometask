import {PUBLIC_PORT} from "../ports";
import {recordNoticeVisits} from "../town-progress";
import { freshOpening, openingPeaceful } from "../opening";
import { playerHomeDoor } from "../city";
import {emptyOcean,setOceanSeed} from "../ocean-world";
import {emptyNaval} from "../naval";
import {THIMBLE_HOME,starterThimbleHome} from "../thimblehaven";
import { CASINO_VENUES } from "../data/sunstep";
import { GREETS, PLACE_LINES, randOf } from "../quotes";
import { applyDailyRollover, defaultSave, loadSave, writeSave } from "../save";
import type { DragonHorn, DragonLook, GamePopup, InteriorId, MetricId, PanelId, PlaceId } from "../types";
import { leaveBound, markLeaveBound, scheduleWrite, seedQuests, snap } from "./persist";
import type { GameState, StoreGet, StoreSet } from "./types";

export function sessionSlice(set: StoreSet, get: StoreGet): Pick<
  GameState,
  | "hydrate"
  | "persist"
  | "setName"
  | "continueGame"
  | "beginGame"
  | "goHome"
  | "setDragonLook"
  | "newLifeDragon"
  | "selectPlace"
  | "setHover"
  | "setMetric"
  | "setPanel"
  | "openPopup"
  | "closePopup"
  | "enterCasino" | "enterInterior"
  | "leaveInterior"
  | "setGnomePos"
  | "setFollowWalk"
  | "speak"
> {
  const canEnter = (navigation=false) => {
    const s=get();
    return !s.atHome && !s.combat && !s.abroad && (!s.afloat || navigation) && !s.fishing &&
      !s.naval.battle && !s.naval.rescue && !s.naval.boarding && !s.transport.ride;
  };
  return {
    hydrate: () => {
      const before = loadSave();
      const loaded = applyDailyRollover(before);
      const taxed = loaded.daysPlayed > before.daysPlayed;
      const current = get();
      const named = current.named || loaded.named || Boolean(loaded.gnomeName);
      const gnomeName = current.named ? current.gnomeName : loaded.gnomeName;
      const lifeDragon = { ...(current.named ? current.lifeDragon : loaded.lifeDragon), name: "Ember" };
      const seeded = named ? seedQuests(loaded) : { quests: loaded.quests, chicken: loaded.chicken, landing: loaded.landing };
      set({
        ...loaded,
        gnomeName,
        named,
        atHome: true,
        abroad: loaded.raidVisit?.isleId as GameState["abroad"] ?? null,
        lifeDragon,
        quests: seeded.quests,
        chicken: seeded.chicken,
        landing: seeded.landing,
        hydrated: true,
        combat: current.named ? current.combat : null,
        clearedPack: current.clearedPack,
        raids:
          current.named && current.raids.length
            ? current.raids
            : loaded.economy.threats,
        popup: current.named ? current.popup : null,
        interior: current.named ? current.interior : null,
        speech: named
          ? loaded.absencePending
            ? `Welcome back, ${gnomeName || "gnome"}. A fat blue dragon is sitting on the dock. It waited.`
            : lifeDragon.state === "raiding"
              ? `${lifeDragon.name} is over the village. The roofs smell like cinnamon and trouble.`
              : gnomeName
                ? taxed
                  ? `Welcome back, ${gnomeName}. The capitol took the road tax.`
                  : `Welcome back, ${gnomeName}. Click the land — I'll walk.`
                : randOf(GREETS)
          : randOf(GREETS),
      });
      if (named && loaded.quests.length === 0) scheduleWrite(get);
      if (!leaveBound) {
        markLeaveBound();
        const onHide = () => get().persist();
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "hidden") onHide();
        });
        window.addEventListener("pagehide", onHide);
      }
    },

    persist: () => writeSave(snap(get())),

    setName: (name) => {
      const trimmed = name.trim().slice(0, 24) || "Pip";
      const s = get();
      const seeded = seedQuests(s);
      set({
        gnomeName: trimmed,
        named: true,
        quests: seeded.quests,
        chicken: seeded.chicken,
        landing: seeded.landing,
        interior: null,
        panel: "place",
        selectedPlace: "cottage",
        speech: `Welcome, ${trimmed}. Ol Pappy St. Francis is waving by the cottage. Talk-to him.`,
        popup: {
          kind: "npc",
          hotspotId: "pappy",
          title: "Ol Pappy St. Francis",
          blurb: "You made the dock. Come talk. The hollow starts here.",
          place: "dock",
          npcId: "pappy",
        },
      });
      writeSave(snap(get()));
    },

    continueGame: () => {
      const s = get();
      if (!s.named || !s.gnomeName) return;
      set({
        atHome: false,
        interior:s.opening.prologue&&s.opening.prologue!=='invitation'?'pappy-home':null,
        abroad: s.raidVisit?.isleId as GameState["abroad"] ?? null,
        lifeDragon: { ...s.lifeDragon, name: "Ember" },
        speech: s.opening.prologue?`Pappy is keeping your place by the fire in Port Victoria.`:openingPeaceful(s) ? `Welcome home, ${s.gnomeName}. Take your time finding your feet in Thimblehaven.` : `Welcome back, ${s.gnomeName}. Thimblehaven is waiting.`,
      });
    },

    beginGame: (name) => {
      const trimmed = name.trim().slice(0, 24) || "Pip";
      const fresh = defaultSave();
      const ocean=emptyOcean(Math.floor(Math.random()*4294967295)||1013);setOceanSeed(ocean.seed);
      const opening = freshOpening();
      const seeded = seedQuests({ quests: [], chicken: null, landing: null, opening });
      set({
        ...fresh,
        opening,
        ocean,naval:emptyNaval(),
        bank:{...fresh.bank,pending:true},
        city:{...fresh.city,buildings:[starterThimbleHome()]},
        gnomeX:PUBLIC_PORT.x,gnomeY:PUBLIC_PORT.y,
        gnomeName: trimmed,
        named: true,
        atHome: false,
        hydrated: true,
        quests: seeded.quests,
        chicken: seeded.chicken,
        landing: seeded.landing,
        lifeDragon: { ...fresh.lifeDragon, name: "Ember" },
        combat: null,
        portCourse:null,
        popup: null,
        coach: 1,
        afloat: null,
        cannons: false,
        interior: null,
        panel: "place",
        abroad: null,
        raids: [],
        speech: `Welcome to Port Victoria, ${trimmed}. Pappy has a spare bed and the kettle is already on.`,
      });
      writeSave(snap(get()));
    },

    goHome: () => {
      get().persist();
      set({ atHome: true, popup: null, interior: null, panel: "place", abroad: null });
    },

    setDragonLook: (patch: Partial<{ name: string; look: DragonLook; horn: DragonHorn }>) => {
      const s = get();
      const name = "Ember";
      const next = { ...s.lifeDragon, ...patch, name };
      const lookChanged = patch.look !== undefined || patch.horn !== undefined;
      set({
        lifeDragon: next,
        speech: lookChanged ? `${name} on the ridge. That's the thing we're facing.` : s.speech,
      });
      scheduleWrite(get);
    },

    newLifeDragon: () => {
      const s = get();
      set({
        lifeDragon: { ...s.lifeDragon, name: "Ember", state: "lurking", hp: 150 },
        speech: "Ember is a new problem now. The ridge is awake.",
      });
      scheduleWrite(get);
    },

    selectPlace: (place: PlaceId | null) => {
      const lines = place ? PLACE_LINES[place] : null;
      set({
        selectedPlace: place,
        speech: lines ? randOf(lines) : get().speech,
      });
    },

    setHover: (place: PlaceId | null) => set({ hoverPlace: place }),
    setMetric: (metric: MetricId) => set({ metric }),
    setPanel: (panel: PanelId) => set({ panel, popup: null }),
    openPopup: (popup: GamePopup) => set({ popup, panel: "place", interior: null }),
    closePopup: () => set({ popup: null }),
    enterCasino: (id) => {
      if (!CASINO_VENUES.some(v => v.id === id) || !canEnter()) return;
      set({ interior: "casino", casinoVenue: id, casinoResult: null, popup: null, panel: "place" });
    },
    enterInterior: (id: InteriorId) => {
      const s=get();
      if(id==="pappy-home"||id==="ship-cabin"||id==="neighbor"||!canEnter(id === "chart"))return;
      const door=playerHomeDoor(s);
      const homeVisit=id==="cottage"&&!s.afloat&&Math.hypot(s.gnomeX-door.x,s.gnomeY-door.y)<90;
      set({ interior: id, popup: null, panel: "place", ...(homeVisit ? {opening:{...s.opening,homeVisited:true},coach:5} : {}), ...(id === "casino" ? { casinoVenue: null, casinoResult: null } : {}) });
      if(homeVisit)scheduleWrite(get);
    },
    leaveInterior: () => set({ interior: null,visitingNeighbour:null }),
    setGnomePos: (x: number, y: number, quiet?: boolean) => {
      const s=get();
      set({ gnomeX: x, gnomeY: y, townProgress:(!s.atHome&&!s.interior&&!s.abroad&&!s.combat)?recordNoticeVisits(s,x,y):s.townProgress });
      // Mid-walk updates skip the save; the walk saves once it arrives or stops.
      if(!quiet)scheduleWrite(get);
    },
    setFollowWalk: (on: boolean) => set({ followWalk: on }),
    speak: (text: string, bounce?: boolean) =>
      set((s) => ({ speech: text, bounceKey: bounce ? s.bounceKey + 1 : s.bounceKey })),
  };
}
