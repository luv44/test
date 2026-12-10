// Reference "player" for every contract: solves a level's objectives with the machine bots, controls only.
import { haulMission } from './bots.mjs';
import { levelZone, compactZone, pushRocksOut, placeBlocks, digPit, loaderHaulMission, driveGen, over } from './bots2.mjs';
import { STEP } from '../../src/sim/world.js';

/** Move a finished machine out of the way (south of the work zone) so later machines do not collide with it. */
function parkAway(w, m, zone) { if (!over(w)) driveGen(w, m, zone.x0 - 6, zone.z0 - 9, { radius: 1.5 }); }

export function solveLevel(w, level) {
    const has = (t) => level.vehicles.some((v) => v.type === t);
    for (const o of w.mission.objectives) {
        if (over(w)) break;
        if (o.type === 'haul') { if (has('loader')) loaderHaulMission(w, { route: [[6, 19], [-14, 19], [-15, 9], [-8, 6, 1.0]] }); else haulMission(w); }
        else if (o.type === 'digTo') digPit(w, w.byId.get('excavator'), o.zone, o.depth);
        else if (o.type === 'levelGround') { levelZone(w, w.byId.get('bulldozer'), o.zone, o.target, { passes: 8 }); parkAway(w, w.byId.get('bulldozer'), o.zone); }
        else if (o.type === 'compact') compactZone(w, w.byId.get('roller'), o.zone, { passes: 4 });
        else if (o.type === 'clearRocks') { pushRocksOut(w, w.byId.get('bulldozer'), o.zone); parkAway(w, w.byId.get('bulldozer'), o.zone); }
        else if (o.type === 'placeBlocks') placeBlocks(w, w.byId.get('crane'), o);
        else throw new Error('no bot for objective ' + o.type);
        for (let i = 0; i < 12 && w.mission.state === 'running'; i++) w.step();     // let the mission evaluate the final state
    }
    return w.mission.state;
}
