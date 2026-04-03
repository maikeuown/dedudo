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

        // Items in inventory (separate from equipment)
        this.playerItems = [];  // Collected items like helmets

        this.lastTime = 0;

        this._keys = { ArrowLeft: false, ArrowRight: false, ArrowUp: false, KeyQ: false };
        this._jumpBuffer = false;
        this._attackBuffer = false;

        this._ui = {
            hp: document.getElementById('hp'),
            maxHp: document.getElementById('maxHp'),
            hpFill: document.getElementById('hpFill'),
            level: document.getElementById('level'),
            exp: document.getElementById('exp'),
            expToNext: document.getElementById('expToNext'),
            expFill: document.getElementById('expFill'),
            mana: document.getElementById('mana'),
            maxMana: document.getElementById('maxMana'),
            manaFill: document.getElementById('manaFill'),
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
            if (p.vy_gravity) {
                p.vy += p.vy_gravity * dt;
            } else {
                p.vy += 280 * dt;
            }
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
            } else if (drop.type === 'chest') {
                // Chest drops - transforms into a helmet item when collected
                const helmetItem = this._createHelmetFromChest(drop.itemId);
                if (helmetItem) {
                    this.player.addItem(helmetItem);
                    this.playerItems.push(helmetItem);  // Also add to game's item list for inventory display
                    this._addFloat(drop.x, drop.y - 30, `📦 ${helmetItem.name}!`, '#9c27b0', 18);
                    
                    // Add chest pickup particles
                    for (let i = 0; i < 8; i++) {
                        this.particles.push({
                            x: drop.x + 15,
                            y: drop.y + 15,
                            vx: (Math.random() - 0.5) * 150,
                            vy: -100 - Math.random() * 100,
                            vy_gravity: 400,
                            size: 4 + Math.random() * 3,
                            color: '#ffd700',
                            life: 0.8
                        });
                    }
                }
            }
        }
        this.totalKills++;
    }
    
    _createHelmetFromChest(itemId) {
        // Define helmet items that can drop from chests
        const helmets = {
            'standard_helmet': {
                id: 'standard_helmet',
                name: 'Iron Helmet',
                type: 'helmet',
                icon: '🪖',
                rarity: 'common',
                bonusHp: 20,
                defense: 2,
                description: 'A sturdy iron helmet. +20 HP, +2 Defense'
            },
            'bronze_helmet': {
                id: 'bronze_helmet',
                name: 'Bronze Helmet',
                type: 'helmet',
                icon: '🛡️',
                rarity: 'uncommon',
                bonusHp: 35,
                defense: 4,
                description: 'A well-crafted bronze helmet. +35 HP, +4 Defense'
            },
            'steel_helmet': {
                id: 'steel_helmet',
                name: 'Steel Helmet',
                type: 'helmet',
                icon: '⚔️',
                rarity: 'rare',
                bonusHp: 50,
                defense: 6,
                description: 'A reinforced steel helmet. +50 HP, +6 Defense'
            }
        };
        
        // Return the helmet or a random one if not found
        return helmets[itemId] || helmets['standard_helmet'];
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
        
        // HP text and bar
        if (u.hp) u.hp.textContent = Math.max(0, Math.floor(p.hp));
        if (u.maxHp) u.maxHp.textContent = p.maxHp;
        if (u.hpFill) {
            const hpPercent = (p.hp / p.maxHp) * 100;
            u.hpFill.style.width = `${hpPercent}%`;
        }
        
        // Level
        if (u.level) u.level.textContent = this.level;
        
        // EXP text and bar
        if (u.exp) u.exp.textContent = this.exp;
        if (u.expToNext) u.expToNext.textContent = this.expToNext;
        if (u.expFill) {
            const expPercent = (this.exp / this.expToNext) * 100;
            u.expFill.style.width = `${expPercent}%`;
        }
        
        // Mana (static for now - can be extended later)
        if (u.mana) u.mana.textContent = '80';
        if (u.maxMana) u.maxMana.textContent = '80';
        if (u.manaFill) u.manaFill.style.width = '100%';
        
        // Other stats
        if (u.money) u.money.textContent = this.money;
        if (u.wood) u.wood.textContent = this.wood;
        if (u.kills) u.kills.textContent = this.totalKills;
    }

    _draw() {
        const ctx = this.ctx;
        const W = this.canvas.width;
        const H = this.canvas.height;

        // Sky gradient
        const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
        skyGrad.addColorStop(0, '#0a0a2e');
        skyGrad.addColorStop(0.5, '#1a1a4e');
        skyGrad.addColorStop(1, '#2d2d5a');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, W, H);

        // Parallax background layers
        this._drawParallaxLayer(ctx, W, H, 0.1, '#1a2a4a', [
            { x: 0, y: H * 0.55, w: W * 0.4, h: H * 0.5 },
            { x: W * 0.35, y: H * 0.48, w: W * 0.45, h: H * 0.55 },
            { x: W * 0.7, y: H * 0.52, w: W * 0.4, h: H * 0.5 }
        ]);

        this._drawParallaxLayer(ctx, W, H, 0.2, '#2a3a5a', [
            { x: W * 0.1, y: H * 0.6, w: W * 0.35, h: H * 0.45 },
            { x: W * 0.4, y: H * 0.55, w: W * 0.4, h: H * 0.5 },
            { x: W * 0.75, y: H * 0.58, w: W * 0.35, h: H * 0.48 }
        ]);

        this._drawParallaxLayer(ctx, W, H, 0.3, '#3a4a6a', [
            { x: W * 0.05, y: H * 0.65, w: W * 0.3, h: H * 0.4 },
            { x: W * 0.3, y: H * 0.62, w: W * 0.35, h: H * 0.42 },
            { x: W * 0.6, y: H * 0.68, w: W * 0.3, h: H * 0.38 },
            { x: W * 0.85, y: H * 0.64, w: W * 0.25, h: H * 0.4 }
        ]);

        ctx.save();
        ctx.translate(-Math.round(this.camera.x), -Math.round(this.camera.y));

        this.world.drawBackground(ctx, this.camera.x, this.camera.y, W, H);

        // Ground
        ctx.fillStyle = '#3d2410';
        ctx.fillRect(-99999, GROUND_Y, 199999, 400);
        
        // Grass top layer
        const grassGrad = ctx.createLinearGradient(0, GROUND_Y - 20, 0, GROUND_Y + 10);
        grassGrad.addColorStop(0, '#4a8f3a');
        grassGrad.addColorStop(0.5, '#3d7a2f');
        grassGrad.addColorStop(1, '#2d5a1f');
        ctx.fillStyle = grassGrad;
        ctx.fillRect(-99999, GROUND_Y - 8, 199999, 12);
        
        // Grass details
        ctx.fillStyle = '#5a9f4a';
        for (let i = -99999; i < 199999; i += 40) {
            ctx.beginPath();
            ctx.moveTo(i, GROUND_Y - 8);
            ctx.lineTo(i + 5, GROUND_Y - 16);
            ctx.lineTo(i + 10, GROUND_Y - 8);
            ctx.fill();
        }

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

    _drawParallaxLayer(ctx, W, H, parallaxFactor, color, hills) {
        const camOffset = this.camera.x * parallaxFactor;
        ctx.fillStyle = color;
        for (const hill of hills) {
            const x = hill.x - camOffset;
            // Wrap around for infinite feel
            const wrappedX = ((x % (W + hill.w)) + (W + hill.w)) % (W + hill.w) - hill.w * 0.3;
            
            ctx.beginPath();
            ctx.moveTo(wrappedX, H);
            ctx.lineTo(wrappedX, hill.y);
            ctx.quadraticCurveTo(
                wrappedX + hill.w / 2, 
                hill.y - hill.h * 0.3, 
                wrappedX + hill.w, 
                hill.y
            );
            ctx.lineTo(wrappedX + hill.w, H);
            ctx.closePath();
            ctx.fill();
            
            // Draw second copy for wrapping
            const x2 = wrappedX + W + hill.w * 0.6;
            if (x2 < W + 200) {
                ctx.beginPath();
                ctx.moveTo(x2, H);
                ctx.lineTo(x2, hill.y);
                ctx.quadraticCurveTo(
                    x2 + hill.w / 2, 
                    hill.y - hill.h * 0.3, 
                    x2 + hill.w, 
                    hill.y
                );
                ctx.lineTo(x2 + hill.w, H);
                ctx.closePath();
                ctx.fill();
            }
        }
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

        const pw = 850, ph = 580;
        const px = (W - pw) / 2;
        const py = (H - ph) / 2;

        // Main container with gradient
        const grad = ctx.createLinearGradient(px, py, px, py + ph);
        grad.addColorStop(0, '#1a1a3e');
        grad.addColorStop(1, '#0f0f2a');
        ctx.fillStyle = grad;
        ctx.fillRect(px, py, pw, ph);

        // Border glow
        ctx.strokeStyle = '#00ddff';
        ctx.lineWidth = 4;
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#00ddff';
        ctx.strokeRect(px, py, pw, ph);
        ctx.shadowBlur = 0;

        // Header
        ctx.fillStyle = '#00ddff';
        ctx.font = 'bold 36px monospace';
        ctx.textAlign = 'center';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#00ddff';
        ctx.fillText('📦 INVENTORY', W/2, py + 50);
        ctx.shadowBlur = 0;

        // Tab buttons
        const tabs = [
            { key: 'equip', label: '⚔️ EQUIP', x: px + 80 },
            { key: 'use', label: '🧪 USE', x: px + pw/2 },
            { key: 'resources', label: '💎 RESOURCES', x: px + pw - 140 }
        ];

        for (const tab of tabs) {
            const isActive = this.inventoryTab === tab.key;
            const tw = 180, th = 45;
            const tx = tab.x - tw/2;
            const ty = py + 80;

            // Tab background
            if (isActive) {
                const tabGrad = ctx.createLinearGradient(tx, ty, tx, ty + th);
                tabGrad.addColorStop(0, '#00ddff');
                tabGrad.addColorStop(1, '#0099aa');
                ctx.fillStyle = tabGrad;
                ctx.shadowBlur = 10;
                ctx.shadowColor = '#00ddff';
            } else {
                ctx.fillStyle = 'rgba(0, 50, 80, 0.6)';
                ctx.shadowBlur = 0;
            }
            
            ctx.beginPath();
            ctx.roundRect(tx, ty, tw, th, 8);
            ctx.fill();
            ctx.shadowBlur = 0;

            // Tab text
            ctx.fillStyle = isActive ? '#000' : '#88ccff';
            ctx.font = 'bold 16px monospace';
            ctx.fillText(tab.label, tab.x, ty + 28);
        }

        // Content area
        const contentX = px + 40;
        const contentY = py + 150;
        const contentW = pw - 80;
        const contentH = ph - 230;

        ctx.fillStyle = 'rgba(0, 20, 40, 0.7)';
        ctx.strokeStyle = '#006688';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(contentX, contentY, contentW, contentH, 12);
        ctx.fill();
        ctx.stroke();

        if (this.inventoryTab === 'resources') {
            this._drawResourcesTab(ctx, contentX, contentY, contentW, contentH);
        } else if (this.inventoryTab === 'equip') {
            this._drawEquipTab(ctx, contentX, contentY, contentW, contentH);
        } else if (this.inventoryTab === 'use') {
            this._drawUseTab(ctx, contentX, contentY, contentW, contentH);
        }

        // Close hint
        ctx.font = '14px monospace';
        ctx.fillStyle = '#6688aa';
        ctx.textAlign = 'center';
        ctx.fillText('Press I to close • Press E/U/R to switch tabs', W/2, py + ph - 35);

        // Key hints
        ctx.font = '12px monospace';
        ctx.fillStyle = '#446688';
        ctx.fillText('[E] Equip  [U] Items  [R] Resources', W/2, py + ph - 15);
    }

    _drawResourcesTab(ctx, x, y, w, h) {
        const resources = [
            { icon: '🪵', name: 'Wood', value: this.wood, color: '#8bc34a' },
            { icon: '💰', name: 'Gold', value: `${this.money}g`, color: '#ffd700' },
            { icon: '💎', name: 'Gems', value: '0', color: '#e91e63' },
            { icon: '🔮', name: 'Crystals', value: '0', color: '#9c27b0' }
        ];

        const slotSize = 100;
        const gap = 20;
        const cols = 4;
        const totalW = cols * slotSize + (cols - 1) * gap;
        const startX = x + (w - totalW) / 2;
        const startY = y + 40;

        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';

        resources.forEach((res, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const sx = startX + col * (slotSize + gap);
            const sy = startY + row * (slotSize + gap + 50);

            // Slot background
            const slotGrad = ctx.createLinearGradient(sx, sy, sx, sy + slotSize);
            slotGrad.addColorStop(0, '#1a2a3a');
            slotGrad.addColorStop(1, '#0f1a25');
            ctx.fillStyle = slotGrad;
            ctx.strokeStyle = res.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(sx, sy, slotSize, slotSize, 10);
            ctx.fill();
            ctx.stroke();

            // Icon
            ctx.font = '36px monospace';
            ctx.fillText(res.icon, sx + slotSize/2, sy + slotSize/2 + 12);

            // Name
            ctx.font = '12px monospace';
            ctx.fillStyle = '#88aacc';
            ctx.fillText(res.name, sx + slotSize/2, sy + slotSize + 22);

            // Value
            ctx.font = 'bold 16px monospace';
            ctx.fillStyle = res.color;
            ctx.fillText(res.value, sx + slotSize/2, sy + slotSize + 42);
        });
    }

    _drawEquipTab(ctx, x, y, w, h) {
        const weapons = [
            { 
                id: 'sword', 
                name: 'Iron Sword', 
                icon: '⚔️', 
                damage: 25, 
                speed: 'Fast',
                desc: 'A reliable sword for combat',
                color: '#ffd700'
            },
            { 
                id: 'axe', 
                name: 'Wood Axe', 
                icon: '🪓', 
                damage: 20, 
                speed: 'Medium',
                desc: 'Chops trees efficiently',
                color: '#8bc34a'
            }
        ];

        const currentWeaponId = this.player.currentWeapon;

        weapons.forEach((weapon, i) => {
            const isEquipped = weapon.id === currentWeaponId;
            const slotW = 320;
            const slotH = 120;
            const sx = x + (w - slotW) / 2;
            const sy = y + 30 + i * (slotH + 20);

            // Slot background
            const slotGrad = ctx.createLinearGradient(sx, sy, sx + slotW, sy);
            if (isEquipped) {
                slotGrad.addColorStop(0, '#1a3a2a');
                slotGrad.addColorStop(1, '#0f2a1a');
                ctx.strokeStyle = '#00ff88';
                ctx.shadowBlur = 15;
                ctx.shadowColor = '#00ff88';
            } else {
                slotGrad.addColorStop(0, '#1a2a3a');
                slotGrad.addColorStop(1, '#0f1a25');
                ctx.strokeStyle = '#446688';
                ctx.shadowBlur = 0;
            }

            ctx.fillStyle = slotGrad;
            ctx.lineWidth = isEquipped ? 3 : 2;
            ctx.beginPath();
            ctx.roundRect(sx, sy, slotW, slotH, 12);
            ctx.fill();
            ctx.stroke();
            ctx.shadowBlur = 0;

            // Equipped badge
            if (isEquipped) {
                ctx.fillStyle = '#00ff88';
                ctx.font = 'bold 12px monospace';
                ctx.fillText('EQUIPPED', sx + slotW - 60, sy + 20);
            }

            // Weapon icon
            ctx.font = '48px monospace';
            ctx.fillText(weapon.icon, sx + 60, sy + slotH/2 + 16);

            // Weapon info
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 18px monospace';
            ctx.textAlign = 'left';
            ctx.fillText(weapon.name, sx + 110, sy + 35);

            ctx.fillStyle = weapon.color;
            ctx.font = '14px monospace';
            ctx.fillText(`Damage: ${weapon.damage}`, sx + 110, sy + 60);
            ctx.fillText(`Speed: ${weapon.speed}`, sx + 110, sy + 80);

            ctx.fillStyle = '#88aacc';
            ctx.font = '12px monospace';
            ctx.fillText(weapon.desc, sx + 110, sy + 105);
        });

        // Switch hint
        ctx.textAlign = 'center';
        ctx.fillStyle = '#6688aa';
        ctx.font = '14px monospace';
        ctx.fillText('Press Q in-game to switch weapons', x + w/2, y + h - 30);
        
        // Equipment section for Helmet
        this._drawEquipmentSection(ctx, x, y + 280, w, 140);
    }
    
    _drawEquipmentSection(ctx, x, y, w, h) {
        const slotW = 320;
        const slotH = 100;
        const sx = x + (w - slotW) / 2;
        
        ctx.textAlign = 'left';
        
        // Section title
        ctx.fillStyle = '#00ddff';
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('🛡️ EQUIPMENT SLOTS', x + w/2, y + 25);
        
        // Helmet slot
        const helmetSlotX = sx;
        const helmetSlotY = y + 40;
        const helmet = this.player.equipment.helmet;
        
        // Slot background
        const slotGrad = ctx.createLinearGradient(helmetSlotX, helmetSlotY, helmetSlotX + slotW, helmetSlotY);
        if (helmet) {
            slotGrad.addColorStop(0, '#2a1a3a');
            slotGrad.addColorStop(1, '#1a0f2a');
            ctx.strokeStyle = '#9c27b0';
            ctx.shadowBlur = 12;
            ctx.shadowColor = '#9c27b0';
        } else {
            slotGrad.addColorStop(0, '#1a1a2a');
            slotGrad.addColorStop(1, '#0f0f1a');
            ctx.strokeStyle = '#444466';
            ctx.shadowBlur = 0;
        }
        
        ctx.fillStyle = slotGrad;
        ctx.lineWidth = helmet ? 3 : 2;
        ctx.beginPath();
        ctx.roundRect(helmetSlotX, helmetSlotY, slotW, slotH, 12);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        
        if (helmet) {
            // Equipped badge
            ctx.fillStyle = '#9c27b0';
            ctx.font = 'bold 11px monospace';
            ctx.fillText('EQUIPPED', helmetSlotX + slotW - 70, helmetSlotY + 18);
            
            // Helmet icon
            ctx.font = '42px monospace';
            ctx.fillText(helmet.icon || '🪖', helmetSlotX + 55, helmetSlotY + slotH/2 + 14);
            
            // Helmet info
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 16px monospace';
            ctx.fillText(helmet.name || 'Helmet', helmetSlotX + 100, helmetSlotY + 28);
            
            // Stats
            ctx.fillStyle = '#4caf50';
            ctx.font = '13px monospace';
            if (helmet.bonusHp) {
                ctx.fillText(`+${helmet.bonusHp} HP`, helmetSlotX + 100, helmetSlotY + 52);
            }
            if (helmet.defense) {
                ctx.fillText(`+${helmet.defense} Defense`, helmetSlotX + 100, helmetSlotY + 72);
            }
            
            // Unequip hint
            ctx.fillStyle = '#8888aa';
            ctx.font = '11px monospace';
            ctx.fillText('Click to unequip', helmetSlotX + slotW - 100, helmetSlotY + slotH - 12);
        } else {
            // Empty slot message
            ctx.fillStyle = '#666688';
            ctx.font = '14px monospace';
            ctx.fillText('Empty Helmet Slot', helmetSlotX + 100, helmetSlotY + slotH/2 + 6);
            ctx.fillStyle = '#444466';
            ctx.font = '11px monospace';
            ctx.fillText('Find helmets from monster drops', helmetSlotX + 100, helmetSlotY + slotH/2 + 24);
        }
    }

    _drawUseTab(ctx, x, y, w, h) {
        // Display collected items (helmets, etc.)
        const items = this.playerItems || [];
        
        const slotSize = 70;
        const gap = 15;
        const cols = 4;
        const maxRows = 4;
        const totalW = cols * slotSize + (cols - 1) * gap;
        const startX = x + (w - totalW) / 2;
        const startY = y + 30;

        ctx.textAlign = 'center';

        if (items.length === 0) {
            // No items message
            ctx.fillStyle = '#6688aa';
            ctx.font = '16px monospace';
            ctx.fillText('No items yet!', x + w/2, y + h/2);
            ctx.font = '12px monospace';
            ctx.fillStyle = '#445566';
            ctx.fillText('Defeat monsters to find equipment', x + w/2, y + h/2 + 25);
            return;
        }

        // Draw items in grid
        items.forEach((item, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            if (row >= maxRows) return;  // Limit visible rows
            
            const sx = startX + col * (slotSize + gap);
            const sy = startY + row * (slotSize + gap);

            // Item slot background
            const slotGrad = ctx.createLinearGradient(sx, sy, sx, sy + slotSize);
            slotGrad.addColorStop(0, '#2a1a3a');
            slotGrad.addColorStop(1, '#1a0f2a');
            ctx.fillStyle = slotGrad;
            
            // Border color based on rarity
            let borderColor = '#666688';
            if (item.rarity === 'common') borderColor = '#888888';
            else if (item.rarity === 'uncommon') borderColor = '#4caf50';
            else if (item.rarity === 'rare') borderColor = '#2196f3';
            
            ctx.strokeStyle = borderColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(sx, sy, slotSize, slotSize, 8);
            ctx.fill();
            ctx.stroke();

            // Item icon
            ctx.font = '32px monospace';
            ctx.fillText(item.icon || '📦', sx + slotSize/2, sy + slotSize/2 + 10);

            // Item name (truncated if too long)
            ctx.font = '10px monospace';
            ctx.fillStyle = '#aaccff';
            const displayName = item.name.length > 10 ? item.name.substring(0, 9) + '…' : item.name;
            ctx.fillText(displayName, sx + slotSize/2, sy + slotSize - 8);
        });

        // Equip hint
        ctx.fillStyle = '#6688aa';
        ctx.font = '12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Click an item to equip/unequip', x + w/2, y + h - 25);
    }
}