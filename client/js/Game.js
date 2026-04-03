import Player from './Player.js';
import Camera from './Camera.js';
import World, { GROUND_Y, MAP_WIDTH } from './World.js';

export default class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');

        this.currentMapIndex = 0;
        this.worlds = [new World(0), new World(1), new World(2)];
        this.world = this.worlds[0];

        this.player = new Player(200, GROUND_Y - 80);
        this.camera = new Camera(0, 0);

        this.level = 1;
        this.exp = 0;
        this.expToNext = 100;
        this.totalKills = 0;
        this.money = 0;
        this.wood = 0;

        this.floatingTexts = [];
        this.particles = [];

        this.isGameOver = false;
        this.showInventory = false;
        this.isLoading = false;
        this.inventoryTab = 'resources';

        this.lastTime = 0;

        this._keys = { ArrowLeft: false, ArrowRight: false, ArrowUp: false, KeyQ: false };
        this._jumpBuffer = false;
        this._attackBuffer = false;

        this._ui = {
            hp: document.getElementById('hp'),
            maxHp: document.getElementById('maxHp'),
            level: document.getElementById('level'),
            exp: document.getElementById('exp'),
            expToNext: document.getElementById('expToNext'),
            money: document.getElementById('money'),
            wood: document.getElementById('wood'),
            kills: document.getElementById('kills'),
        };

        window.gameInstance = this;

        this._resize();
        window.addEventListener('resize', () => this._resize());

        window.addEventListener('keydown', e => {
            if (e.repeat) return;
            e.preventDefault();

            if (e.code === 'ArrowLeft')  this._keys.ArrowLeft = true;
            if (e.code === 'ArrowRight') this._keys.ArrowRight = true;
            if (e.code === 'ArrowUp')    this._keys.ArrowUp = true;
            if (e.code === 'KeyQ')       this.player.switchWeapon();

            if (e.code === 'Space') this._jumpBuffer = true;
            if (e.code === 'KeyZ' || e.code === 'KeyX') this._attackBuffer = true;

            if (e.code === 'KeyI') this.showInventory = !this.showInventory;

            if (this.showInventory) {
                if (e.code === 'KeyE') this.inventoryTab = 'equip';
                if (e.code === 'KeyU') this.inventoryTab = 'use';
                if (e.code === 'KeyR') this.inventoryTab = 'resources';
            }

            if (this.isGameOver && e.code === 'KeyR') this._restart();
        });

        window.addEventListener('keyup', e => {
            if (e.code === 'ArrowLeft') this._keys.ArrowLeft = false;
            if (e.code === 'ArrowRight') this._keys.ArrowRight = false;
            if (e.code === 'ArrowUp') this._keys.ArrowUp = false;
        });
    }

    _resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    _restart() {
        this.currentMapIndex = 0;
        this.worlds = [new World(0), new World(1), new World(2)];
        this.world = this.worlds[0];
        this.player = new Player(200, GROUND_Y - 80);
        this.camera = new Camera(0, 0);
        this.level = 1; this.exp = 0; this.expToNext = 100;
        this.totalKills = 0; this.money = 0; this.wood = 0;
        this.floatingTexts = []; this.particles = [];
        this.isGameOver = false; this.showInventory = false; this.isLoading = false;
    }

    start() {
        this.lastTime = performance.now();
        requestAnimationFrame(t => this._loop(t));
    }

    _loop(now) {
        const dt = Math.min(0.05, (now - this.lastTime) / 1000);
        this.lastTime = now;

        if (!this.isGameOver && !this.showInventory && !this.isLoading) {
            this._update(dt);
        }
        this._draw();

        requestAnimationFrame(t => this._loop(t));
    }

    _update(dt) {
        this.player.leftPressed = this._keys.ArrowLeft;
        this.player.rightPressed = this._keys.ArrowRight;

        if (this._jumpBuffer)   { this.player.jumpRequested = true; this._jumpBuffer = false; }
        if (this._attackBuffer) { this.player.attackRequested = true; this._attackBuffer = false; }

        this.world.updateClouds(dt);

        const visPlatforms = this.world.getVisiblePlatforms(this.camera.x, this.camera.y, this.canvas.width, this.canvas.height);
        const platforms = [...visPlatforms, { x: -99999, y: GROUND_Y, width: 199999, height: 200 }];

        this.player.update(platforms, this.world.monsters, this.world.trees, dt);

        // Map boundaries
        if (this.player.x < 50) { this.player.x = 50; this.player.vx = 0; }
        if (this.player.x > MAP_WIDTH - this.player.width - 50) {
            this.player.x = MAP_WIDTH - this.player.width - 50;
            this.player.vx = 0;
        }

        if (this.player.isDead && !this.isGameOver) this.isGameOver = true;

        // Update monsters
        for (let i = this.world.monsters.length - 1; i >= 0; i--) {
            const m = this.world.monsters[i];
            m.update(dt, this.player);
            if (m.isDead && m.deathTimer > 0.5 && !m._lootCollected) {
                m._lootCollected = true;
                this._collectLoot(m);
                this.world.monsters.splice(i, 1);
            }
        }

        // Portal
        for (const portal of this.world.portals) {
            const dx = (this.player.x + this.player.width/2) - (portal.x + portal.width/2);
            const dy = (this.player.y + this.player.height) - (portal.y + portal.height);
            if (Math.hypot(dx, dy) < 70 && this._keys.ArrowUp) {
                this._transitionToMap((this.currentMapIndex + 1) % 3);
                break;
            }
        }

        this.camera.follow(
            this.player.x + this.player.width / 2,
            this.player.y + this.player.height / 2,
            this.canvas.width,
            this.canvas.height
        );

        // Floating texts & particles
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.y += ft.vy * dt;
            ft.vy *= 0.94;
            ft.life -= dt;
            if (ft.life <= 0) this.floatingTexts.splice(i, 1);
        }

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 280 * dt;
            p.life -= dt;
            if (p.life <= 0) this.particles.splice(i, 1);
        }

        this._updateUI();
    }

    _transitionToMap(nextIndex) {
        this.isLoading = true;
        setTimeout(() => {
            this.currentMapIndex = nextIndex;
            this.world = this.worlds[nextIndex];
            this.player.x = 150;
            this.player.y = GROUND_Y - 80;
            this.camera.x = 0;
            this.camera.y = 0;
            this.isLoading = false;
        }, 1400);
    }

    _collectLoot(monster) {
        for (const drop of monster.drops) {
            if (drop.type === 'exp') {
                this.gainExp(drop.amount);
                this._addFloat(drop.x, drop.y - 10, `+${drop.amount} EXP`, '#66bb6a');
            } else if (drop.type === 'money') {
                this.money += drop.amount;
                this._addFloat(drop.x, drop.y - 20, `+${drop.amount}g`, '#ffd700');
            }
        }
        this.totalKills++;
    }

    gainExp(amount) {
        this.exp += amount;
        while (this.exp >= this.expToNext) {
            this.exp -= this.expToNext;
            this.level++;
            this.expToNext = Math.floor(this.expToNext * 1.5);
            this.player.maxHp += 10;
            this.player.heal(this.player.maxHp);
        }
    }

    _addFloat(x, y, text, color = 'white', size = 14) {
        this.floatingTexts.push({ x, y, text, color, size, life: 1.2, vy: -55 });
    }

    _updateUI() {
        const u = this._ui;
        const p = this.player;
        if (u.hp) u.hp.textContent = Math.max(0, Math.floor(p.hp));
        if (u.maxHp) u.maxHp.textContent = p.maxHp;
        if (u.level) u.level.textContent = this.level;
        if (u.exp) u.exp.textContent = this.exp;
        if (u.expToNext) u.expToNext.textContent = this.expToNext;
        if (u.money) u.money.textContent = this.money;
        if (u.wood) u.wood.textContent = this.wood;
        if (u.kills) u.kills.textContent = this.totalKills;
    }

    _draw() {
        const ctx = this.ctx;
        const W = this.canvas.width;
        const H = this.canvas.height;

        // Background
        ctx.fillStyle = '#0a1428';
        ctx.fillRect(0, 0, W, H);

        // Distant mountains
        ctx.fillStyle = '#1e2a4a';
        ctx.beginPath();
        ctx.moveTo(0, H * 0.68);
        ctx.lineTo(W * 0.3, H * 0.4);
        ctx.lineTo(W * 0.6, H * 0.55);
        ctx.lineTo(W * 0.85, H * 0.42);
        ctx.lineTo(W, H * 0.65);
        ctx.lineTo(W, H);
        ctx.lineTo(0, H);
        ctx.fill();

        ctx.save();
        ctx.translate(-Math.round(this.camera.x), -Math.round(this.camera.y));

        this.world.drawBackground(ctx, this.camera.x, this.camera.y, W, H);

        // Ground
        ctx.fillStyle = '#2e1503';
        ctx.fillRect(-99999, GROUND_Y, 199999, 400);
        ctx.fillStyle = '#3d6b2a';
        ctx.fillRect(-99999, GROUND_Y - 8, 199999, 12);

        // Trees, platforms, entities
        for (const t of this.world.getVisibleTrees(this.camera.x, W)) t.draw(ctx);
        for (const p of this.world.getVisiblePlatforms(this.camera.x, this.camera.y, W, H)) p.draw(ctx);

        const entities = [...this.world.monsters, this.player];
        entities.sort((a, b) => (a.y + a.height) - (b.y + b.height));
        for (const e of entities) e.draw(ctx);

        this.world.drawPortals(ctx);

        // Particles
        for (const p of this.particles) {
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Floating texts
        ctx.textAlign = 'center';
        for (const ft of this.floatingTexts) {
            ctx.globalAlpha = Math.max(0, ft.life);
            ctx.font = `bold ${ft.size}px monospace`;
            ctx.strokeStyle = 'rgba(0,0,0,0.85)';
            ctx.lineWidth = 3;
            ctx.strokeText(ft.text, ft.x, ft.y);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y);
        }
        ctx.globalAlpha = 1;

        ctx.restore();

        if (this.isGameOver) this._drawGameOver(ctx, W, H);
        if (this.showInventory) this._drawInventory(ctx, W, H);
        if (this.isLoading) this._drawLoading(ctx, W, H);
    }

    _drawLoading(ctx, W, H) {
        ctx.fillStyle = 'rgba(0,0,0,0.92)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#00ffff';
        ctx.font = 'bold 48px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ENTERING NEW AREA...', W/2, H/2);
    }

    _drawGameOver(ctx, W, H) {
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#ef5350';
        ctx.font = 'bold 62px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('YOU DIED', W/2, H/2 - 40);
        ctx.font = '22px monospace';
        ctx.fillStyle = '#fff';
        ctx.fillText('Press R to Restart', W/2, H/2 + 60);
    }

    _drawInventory(ctx, W, H) {
        ctx.fillStyle = 'rgba(8, 8, 28, 0.97)';
        ctx.fillRect(0, 0, W, H);

        const pw = 760, ph = 520;
        const px = (W - pw) / 2;
        const py = (H - ph) / 2;

        ctx.fillStyle = '#111133';
        ctx.strokeStyle = '#00ddff';
        ctx.lineWidth = 5;
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeRect(px, py, pw, ph);

        ctx.fillStyle = '#00ddff';
        ctx.font = 'bold 32px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('INVENTORY', W/2, py + 55);

        // Tabs
        ctx.font = 'bold 19px monospace';
        ctx.fillStyle = this.inventoryTab === 'equip' ? '#ffffff' : '#88aaff';
        ctx.fillText('EQUIP', px + 140, py + 110);
        ctx.fillStyle = this.inventoryTab === 'use' ? '#ffffff' : '#88aaff';
        ctx.fillText('USE', px + 340, py + 110);
        ctx.fillStyle = this.inventoryTab === 'resources' ? '#ffffff' : '#88aaff';
        ctx.fillText('RESOURCES', px + 540, py + 110);

        // Content
        ctx.fillStyle = '#1a1a3a';
        ctx.fillRect(px + 50, py + 140, pw - 100, ph - 210);

        ctx.fillStyle = '#ffffff';
        ctx.font = '20px monospace';
        if (this.inventoryTab === 'resources') {
            ctx.fillText(`🪵 Wood: ${this.wood}`, px + 120, py + 200);
            ctx.fillText(`💰 Gold: ${this.money}g`, px + 120, py + 250);
        } else if (this.inventoryTab === 'equip') {
            ctx.fillText("Current Weapon: " + this.player.currentWeapon.toUpperCase(), px + 120, py + 200);
            ctx.fillText("(Press Q to switch)", px + 120, py + 240);
        } else {
            ctx.fillText("No usable items yet", px + 120, py + 200);
        }

        ctx.font = '16px monospace';
        ctx.fillStyle = '#aaa';
        ctx.fillText('Press I to close', W/2, py + ph - 35);
    }
}