import Platform from '../src/entities/Platform.js';
import Monster  from '../src/entities/Monster.js';
import Tree     from '../src/entities/Tree.js';
import Cloud    from '../src/entities/Cloud.js';
import Portal   from '../src/entities/Portal.js';
import { seededRandom } from '../src/utils/Math.js';

export const GROUND_Y = 500;
export const MAP_WIDTH = 3600;   // Fixed map width

export default class World {
    constructor(mapIndex = 0) {
        this.mapIndex = mapIndex;
        this.platforms = [];
        this.monsters = [];
        this.trees = [];
        this.clouds = [];
        this.portals = [];
        this.seed = 42 + mapIndex * 100;

        this.generateFixedMap();
    }

    generateFixedMap() {
        this.platforms = [];
        this.monsters = [];
        this.trees = [];

        // Clouds
        for (let i = 0; i < 18; i++) {
            this.clouds.push(new Cloud(
                (seededRandom(i * 3, this.seed) - 0.5) * 4000,
                40 + seededRandom(i * 3 + 1, this.seed) * 260
            ));
        }

        // Portal at the end
        this.portals.push(new Portal(MAP_WIDTH - 200, GROUND_Y - 80, (this.mapIndex + 1) % 3));

        const isTown = this.mapIndex === 1;

        // Floating platforms
        for (let i = 0; i < 12; i++) {
            const x = 200 + i * 280 + (seededRandom(i, this.seed) * 80 - 40);
            const y = 180 + (i % 4) * 90;
            const w = 100 + Math.floor(seededRandom(i + 10, this.seed) * 140);
            const theme = ['grass', 'stone', 'wood'][Math.floor(seededRandom(i + 20, this.seed) * 3)];
            this.platforms.push(new Platform(x, y, w, 20, theme));

            if (!isTown && seededRandom(i + 30, this.seed) < 0.45) {
                const mx = x + w / 2 - 15;
                const my = y - 32;
                const type = _pickType(seededRandom(i + 40, this.seed));
                const m = new Monster(mx, my, type);
                m.patrolCenter = mx;
                this.monsters.push(m);
            }
        }

        // Ground platforms
        for (let i = 0; i < 8; i++) {
            const x = 100 + i * 420;
            this.platforms.push(new Platform(x, GROUND_Y - 20, 180, 20, 'grass'));
        }

        // Trees (bigger)
        for (let i = 0; i < 14; i++) {
            const x = 150 + seededRandom(i, this.seed + 5) * (MAP_WIDTH - 300);
            const size = 1.4 + seededRandom(i + 10, this.seed) * 0.8;
            this.trees.push(new Tree(x, GROUND_Y, size));
        }

        // Ground monsters (no monsters in town)
        if (!isTown) {
            for (let i = 0; i < 10; i++) {
                const x = 300 + seededRandom(i * 2, this.seed) * (MAP_WIDTH - 600);
                const type = seededRandom(i * 3, this.seed) < 0.5 ? 'slime' : 'goblin';
                const m = new Monster(x, GROUND_Y - 32, type);
                m.patrolCenter = x;
                this.monsters.push(m);
            }
        }
    }

    updateClouds(dt) {
        for (const c of this.clouds) c.update(dt);
    }

    drawBackground(ctx, camX, camY, screenW, screenH) {
        for (const cloud of this.clouds) {
            cloud.draw(ctx, camX, camY);
        }
    }

    drawPortals(ctx) {
        for (const portal of this.portals) {
            portal.draw(ctx);
        }
    }

    getVisiblePlatforms(camX, camY, screenW, screenH, margin = 100) {
        const l = camX - margin, r = camX + screenW + margin;
        return this.platforms.filter(p =>
            p.x + p.width >= l && p.x <= r &&
            p.y + p.height >= camY - margin && p.y <= camY + screenH + margin
        );
    }

    getVisibleTrees(camX, screenW, margin = 100) {
        return this.trees.filter(t =>
            t.x + (t.width || 60) >= camX - margin && t.x <= camX + screenW + margin
        );
    }
}

function _pickType(r) {
    if (r < 0.4) return 'slime';
    if (r < 0.75) return 'goblin';
    return 'bat';
}