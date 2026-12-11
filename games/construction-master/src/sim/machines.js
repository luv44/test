// Machine registry: every drivable/operable machine type registers a factory here. World, tests and tools look types up by name.
import { Excavator } from './excavator.js';
import { DumpTruck } from './dumptruck.js';
import { WheelLoader } from './loader.js';
import { Bulldozer } from './bulldozer.js';
import { Roller } from './roller.js';
import { TowerCrane } from './crane.js';

export const MACHINES = {
    excavator: (p) => new Excavator(p), dumptruck: (p) => new DumpTruck(p), loader: (p) => new WheelLoader(p),
    bulldozer: (p) => new Bulldozer(p), roller: (p) => new Roller(p), crane: (p) => new TowerCrane(p)
};
