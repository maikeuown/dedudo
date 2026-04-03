import { GROUND_Y } from './World.js';

export default class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width  = 32;
        this.height = 48;

        this.vx = 0; this.vy = 0;
        this.speed = 300;
        this.jumpPower = -560;
        this.gravity = 1800;

        this.leftPressed = false;
        this.rightPressed = false;
        this.jumpRequested = false;
        this.attackRequested = false;
        this.isOnGround = false;

        this.maxHp = 100;
        this.hp = 100;
        this.isDead = false;

        this.isInvulnerable = false;
        this.invulnerableTime = 0;
        this.invulnerableDuration = 1.2;

        this.currentWeapon = 'sword'; // sword or axe
        this.isAttacking = false;
        this.attackTimer = 0;
        this.attackDuration = 0.28;
        this.attackCooldown = 0;

        this.attackRange = 65;
        this.attackDamage = 25;
        this.facingRight = true;

        this.walkCycle = 0;
        this.color = '#ff6b6b';
        
        // Equipment slots
        this.equipment = {
            helmet: null  // Can hold helmet items
        };
        
        // Inventory for items (separate from resources)
        this.inventory = [];  // Array of item objects
    }

    update(platforms, monsters, trees, deltaTime) {
        if (this.isDead) return;

        if (this.isInvulnerable) {
            this.invulnerableTime -= deltaTime;
            if (this.invulnerableTime <= 0) this.isInvulnerable = false;
        }

        if (this.attackCooldown > 0) this.attackCooldown -= deltaTime;
        if (this.isAttacking) {
            this.attackTimer -= deltaTime;
            if (this.attackTimer <= 0) this.isAttacking = false;
        }

        if (this.attackRequested && this.attackCooldown <= 0 && !this.isAttacking) {
            this.isAttacking = true;
            this.attackTimer = this.attackDuration;
            this.attackCooldown = 0.45;

            if (this.currentWeapon === 'sword') {
                this._performSwordAttack(monsters);
            } else {
                this._performAxeChop(trees);
            }
        }
        this.attackRequested = false;

        // Movement
        let targetVx = 0;
        if (this.leftPressed)  { targetVx = -this.speed; this.facingRight = false; }
        if (this.rightPressed) { targetVx =  this.speed; this.facingRight = true; }
        this.vx += (targetVx - this.vx) * Math.min(1, 12 * deltaTime);
        this.x += this.vx * deltaTime;

        if (Math.abs(this.vx) > 10) this.walkCycle += deltaTime * 10;
        else this.walkCycle = 0;

        this.vy += this.gravity * deltaTime;
        this.y += this.vy * deltaTime;

        this.isOnGround = false;
        for (const p of platforms) {
            const overlapX = this.x + this.width > p.x && this.x < p.x + p.width;
            const overlapY = this.y + this.height > p.y && this.y < p.y + p.height;
            if (overlapX && overlapY && this.vy >= 0) {
                const prevBottom = this.y + this.height - this.vy * deltaTime;
                if (prevBottom <= p.y + 8) {
                    this.y = p.y - this.height;
                    this.vy = 0;
                    this.isOnGround = true;
                }
            }
        }

        if (this.jumpRequested) {
            if (this.isOnGround) {
                this.vy = this.jumpPower;
                this.isOnGround = false;
            }
            this.jumpRequested = false;
        }

        if (this.y > GROUND_Y + 400) {
            this.takeDamage(20);
            this.x = Math.max(50, this.x);
            this.y = GROUND_Y - this.height - 10;
            this.vy = 0;
        }
    }

    _performSwordAttack(monsters) {
        const ax = this.facingRight ? this.x + this.width : this.x - this.attackRange;
        const ay = this.y;
        const aw = this.attackRange;
        const ah = this.height;
        for (const m of monsters) {
            if (m.isDead) continue;
            if (ax < m.x + m.width && ax + aw > m.x && ay < m.y + m.height && ay + ah > m.y) {
                m.takeDamage(this.attackDamage, this);
            }
        }
    }

    _performAxeChop(trees) {
        const reach = 70;
        const ax = this.facingRight ? this.x + this.width : this.x - reach;
        const ay = this.y;
        
        for (const tree of trees) {
            if (tree.isChopped) continue;
            
            // Check if tree is within range
            const treeCenterX = tree.x + tree.width / 2;
            const treeCenterY = tree.y + tree.height / 2;
            const playerCenterY = this.y + this.height / 2;
            
            const dx = Math.abs(treeCenterX - ax);
            const dy = Math.abs(treeCenterY - playerCenterY);
            
            if (dx < reach + tree.width / 2 && dy < 80) {
                const chopped = tree.takeChopDamage(1);
                if (chopped && window.gameInstance) {
                    const woodGained = 3 + Math.floor(tree.size);
                    window.gameInstance.wood = (window.gameInstance.wood || 0) + woodGained;
                    window.gameInstance._addFloat(tree.x + tree.width/2, tree.y - 40, `+${woodGained} 🪵`, '#8bc34a', 18);
                    
                    // Add wood particles
                    for (let i = 0; i < 5; i++) {
                        window.gameInstance.particles.push({
                            x: tree.x + tree.width/2,
                            y: tree.y + tree.height/2,
                            vx: (Math.random() - 0.5) * 200,
                            vy: (Math.random() - 0.5) * 200 - 100,
                            vy_gravity: 300,
                            size: 3 + Math.random() * 3,
                            color: '#8B5A2B',
                            life: 0.6
                        });
                    }
                }
                break;
            }
        }
    }

    switchWeapon() {
        this.currentWeapon = this.currentWeapon === 'sword' ? 'axe' : 'sword';
    }

    takeDamage(amount) {
        if (this.isInvulnerable || this.isDead) return;
        this.hp = Math.max(0, this.hp - amount);
        this.isInvulnerable = true;
        this.invulnerableTime = this.invulnerableDuration;
        this.vy = -200;
        this.vx = this.facingRight ? -220 : 220;
        if (this.hp <= 0) this.isDead = true;
    }

    heal(amount) { this.hp = Math.min(this.maxHp, this.hp + amount); }
    
    // Equip an item (returns true if successful)
    equipItem(item, slot) {
        if (!item || !this.equipment.hasOwnProperty(slot)) return false;
        
        // If something is already equipped, move it to inventory
        if (this.equipment[slot]) {
            this.inventory.push(this.equipment[slot]);
        }
        
        // Equip the new item
        this.equipment[slot] = { ...item };  // Copy item data
        
        // Apply stats from equipment
        this._applyEquipmentStats();
        return true;
    }
    
    // Unequip an item from a slot (returns the item or null)
    unequipItem(slot) {
        if (!this.equipment[slot]) return null;
        
        const item = this.equipment[slot];
        this.equipment[slot] = null;
        
        // Remove stats from unequipped item
        this._applyEquipmentStats();
        return item;
    }
    
    // Add item to inventory
    addItem(item) {
        this.inventory.push(item);
    }
    
    // Recalculate all equipment bonuses
    _applyEquipmentStats() {
        // Reset to base stats (base maxHp is 100 + level bonuses)
        let bonusMaxHp = 0;
        let bonusDefense = 0;
        
        // Helmet bonuses
        if (this.equipment.helmet) {
            if (this.equipment.helmet.bonusHp) bonusMaxHp += this.equipment.helmet.bonusHp;
            if (this.equipment.helmet.defense) bonusDefense += this.equipment.helmet.defense;
        }
        
        // Store bonuses for later use (damage reduction, etc.)
        this.equipmentBonuses = {
            maxHp: bonusMaxHp,
            defense: bonusDefense
        };
        
        // Apply HP bonus (heal if needed)
        const oldMaxHp = this.maxHp;
        this.maxHp = 100 + bonusMaxHp;  // Base 100 + equipment
        if (this.maxHp > oldMaxHp) {
            this.hp += (this.maxHp - oldMaxHp);  // Heal by the difference
        } else if (this.hp > this.maxHp) {
            this.hp = this.maxHp;
        }
    }

    takeDamage(amount) {
        if (this.isInvulnerable || this.isDead) return;
        
        // Apply defense reduction
        const defense = this.equipmentBonuses?.defense || 0;
        const reducedAmount = Math.max(1, amount - defense);
        
        this.hp = Math.max(0, this.hp - reducedAmount);
        this.isInvulnerable = true;
        this.invulnerableTime = this.invulnerableDuration;
        this.vy = -200;
        this.vx = this.facingRight ? -220 : 220;
        if (this.hp <= 0) this.isDead = true;
    }

    draw(ctx) {
        if (this.isDead) return;
        ctx.save();
        if (this.isInvulnerable && Math.floor(Date.now() / 90) % 2 === 0) ctx.globalAlpha = 0.35;

        ctx.translate(this.x + this.width / 2, this.y);
        if (!this.facingRight) ctx.scale(-1, 1);
        this._drawCharacter(ctx);
        ctx.restore();

        this._drawHpBar(ctx);
    }

    _drawCharacter(ctx) {
        const w = this.width, h = this.height;
        const leg = Math.sin(this.walkCycle) * 4;
        const isAxe = this.currentWeapon === 'axe';

        // Attack animation
        if (this.isAttacking) {
            const prog = 1 - this.attackTimer / this.attackDuration;
            ctx.save();
            ctx.strokeStyle = isAxe ? 'rgba(180,220,255,0.95)' : 'rgba(255,220,50,0.9)';
            ctx.lineWidth = isAxe ? 8 : 4;
            ctx.shadowBlur = isAxe ? 20 : 10;
            ctx.shadowColor = isAxe ? '#64b5f6' : '#ffd700';
            ctx.beginPath();
            ctx.arc(w/2 - 6, 28, isAxe ? 68 : 48, -Math.PI*0.9, -Math.PI*0.9 + Math.PI*1.7*prog);
            ctx.stroke();
            ctx.restore();
        }

        // Body, legs, head (same as before)
        ctx.fillStyle = this.color;
        ctx.beginPath(); ctx.roundRect(-w/2+4, 16, w-8, h-20, 8); ctx.fill();
        ctx.fillStyle = '#d32f2f';
        ctx.fillRect(-w/2+8, 20, w-16, 4);
        ctx.fillRect(-w/2+8, 28, w-16, 2);

        ctx.fillStyle = '#4e342e';
        ctx.fillRect(-w/2+4, h-14+leg, 10, 14);
        ctx.fillRect(w/2-14, h-14-leg, 10, 14);

        ctx.fillStyle = '#ffccaa';
        ctx.beginPath(); ctx.arc(0, 12, 14, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#4e342e';
        ctx.beginPath(); ctx.arc(0, 8, 14, Math.PI, 0); ctx.fill();
        ctx.fillRect(-14, 7, 28, 6);

        // Eyes
        const blink = Math.sin(Date.now() * 0.0025) > 0.94;
        if (!blink) {
            ctx.fillStyle = 'white';
            ctx.beginPath(); ctx.arc(-5,12,4,0,Math.PI*2); ctx.arc(5,12,4,0,Math.PI*2); ctx.fill();
            ctx.fillStyle = '#1565c0';
            ctx.beginPath(); ctx.arc(-5,12,2,0,Math.PI*2); ctx.arc(5,12,2,0,Math.PI*2); ctx.fill();
            ctx.fillStyle = 'black';
            ctx.beginPath(); ctx.arc(-5,12,1,0,Math.PI*2); ctx.arc(5,12,1,0,Math.PI*2); ctx.fill();
        } else {
            ctx.fillStyle = '#e8b89a';
            ctx.fillRect(-9,11,8,2); ctx.fillRect(1,11,8,2);
        }

        // Weapon
        ctx.save();
        ctx.translate(w/2 - 6, 26);
        if (this.isAttacking) {
            const swing = isAxe ? Math.PI * 1.4 * (1 - this.attackTimer / this.attackDuration) - 0.8 : Math.PI / 2.6;
            ctx.rotate(swing);
        }
        if (isAxe) {
            // Smaller axe head
            ctx.fillStyle = '#e0e0e0'; ctx.fillRect(0, -24, 10, 28);
            ctx.fillStyle = '#555'; ctx.fillRect(7, -24, 6, 10);
            ctx.fillStyle = '#5d4037'; ctx.fillRect(-4, 2, 8, 26);
        } else {
            ctx.fillStyle = '#e0e0e0'; ctx.fillRect(0,-20,6,28);
            ctx.fillStyle = '#90a4ae'; ctx.fillRect(0,-20,2,28);
            ctx.fillStyle = '#5d4037'; ctx.fillRect(-4,6,14,4); ctx.fillRect(1,8,4,8);
        }
        ctx.restore();

        // Cape
        ctx.fillStyle = '#ef5350';
        const wind = Math.sin(Date.now()*0.005)*3;
        ctx.beginPath();
        ctx.moveTo(-w/2+4, 18); ctx.lineTo(-w/2-12+wind,22);
        ctx.lineTo(-w/2-8+wind,30); ctx.lineTo(-w/2+4,26); ctx.fill();
    }

    _drawHpBar(ctx) {
        const bw = 44, bh = 6;
        const x = this.x + this.width/2 - bw/2;
        const y = this.y - 14;
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x,y,bw,bh);
        const pct = this.hp / this.maxHp;
        ctx.fillStyle = pct > 0.6 ? '#66bb6a' : pct > 0.3 ? '#ffa726' : '#ef5350';
        ctx.fillRect(x, y, bw*pct, bh);
        ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(x,y,bw,bh);
    }
}