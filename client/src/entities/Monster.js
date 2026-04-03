export default class Monster {
    constructor(x, y, type = 'slime') {
        this.x = x;
        this.y = y;
        this.type = type;
        this.width = 30;
        this.height = 30;
        this.isDead = false;
        this.deathTimer = 0;

        // Stats based on type
        const stats = {
            slime: { 
                hp: 30, 
                exp: 25, 
                money: 5, 
                color: '#4CAF50', 
                speed: 50,
                damage: 10,
                touchDamage: 5
            },
            bat: { 
                hp: 20, 
                exp: 40, 
                money: 8, 
                color: '#9C27B0', 
                speed: 100,
                damage: 15,
                touchDamage: 8
            },
            goblin: { 
                hp: 50, 
                exp: 60, 
                money: 12, 
                color: '#FF9800', 
                speed: 80,
                damage: 20,
                touchDamage: 12
            }
        };

        const stat = stats[type];
        this.maxHp = stat.hp;
        this.hp = stat.hp;
        this.expValue = stat.exp;
        this.moneyValue = stat.money;
        this.color = stat.color;
        this.speed = stat.speed;
        this.damage = stat.damage;
        this.touchDamage = stat.touchDamage;

        // Movement
        this.vx = (Math.random() - 0.5) * this.speed;
        this.vy = 0;
        this.moveTimer = 0;
        this.patrolCenter = x;
        this.patrolRange = 150;

        // Animation
        this.bobOffset = 0;
        this.hurtTimer = 0;
        this.flashRed = false;

        // Loot drops
        this.drops = [];
    }

    update(deltaTime, player) {
        if (this.isDead) {
            this.deathTimer += deltaTime;
            return;
        }

        // Hurt flash
        if (this.hurtTimer > 0) {
            this.hurtTimer -= deltaTime;
            this.flashRed = Math.floor(Date.now() / 50) % 2 === 0;
        } else {
            this.flashRed = false;
        }

        // AI behavior
        const distToPlayer = Math.hypot(player.x - this.x, player.y - this.y);

        if (this.type === 'bat') {
            // Bat flies toward player when close
            if (distToPlayer < 300) {
                const angle = Math.atan2(player.y - this.y, player.x - this.x);
                this.vx = Math.cos(angle) * this.speed;
                this.vy = Math.sin(angle) * this.speed * 0.5;
            } else {
                this.vx = (Math.random() - 0.5) * this.speed;
                this.vy = Math.sin(Date.now() * 0.002) * 20;
            }
            this.x += this.vx * deltaTime;
            this.y += this.vy * deltaTime;
        } else {
            // Ground enemies patrol
            this.moveTimer += deltaTime;
            if (this.moveTimer > 2) {
                this.vx = (Math.random() - 0.5) * this.speed;
                this.moveTimer = 0;
            }

            // Chase player if close
            if (distToPlayer < 200 && Math.abs(player.y - this.y) < 50) {
                if (player.x > this.x) {
                    this.vx = this.speed;
                } else {
                    this.vx = -this.speed;
                }
            }

            this.x += this.vx * deltaTime;

            // Stay in patrol range (soft constraint)
            if (Math.abs(this.x - this.patrolCenter) > this.patrolRange) {
                this.vx *= -1;
            }
        }

        // Bobbing animation
        this.bobOffset = Math.sin(Date.now() * 0.005) * 3;

        // Touch damage to player
        if (distToPlayer < 40 && !player.isInvulnerable && !this.isDead) {
            player.takeDamage(this.touchDamage);
        }
    }

    takeDamage(amount, attacker) {
        if (this.isDead) return;

        this.hp -= amount;
        this.hurtTimer = 0.2;

        // Knockback
        const angle = Math.atan2(this.y - attacker.y, this.x - attacker.x);
        this.vx = Math.cos(angle) * 150;
        if (this.type !== 'bat') {
            this.vy = -100;
        }

        // Damage number popup
        this.showDamageNumber(amount);

        if (this.hp <= 0) {
            this.die();
        }
    }

    showDamageNumber(amount) {
        // This will be handled by the game to show floating text
        this.lastDamage = amount;
        this.damageDisplayTime = 1.0;
    }

    die() {
        this.isDead = true;
        this.deathTimer = 0;

        // Generate drops
        this.drops = [];

        // Money drop (guaranteed)
        this.drops.push({
            type: 'money',
            amount: this.moneyValue,
            x: this.x,
            y: this.y
        });

        // EXP drop (guaranteed)
        this.drops.push({
            type: 'exp',
            amount: this.expValue,
            x: this.x,
            y: this.y
        });

        // Chance for bonus money
        if (Math.random() < 0.3) {
            this.drops.push({
                type: 'money',
                amount: Math.floor(this.moneyValue * 0.5),
                x: this.x + (Math.random() - 0.5) * 30,
                y: this.y + (Math.random() - 0.5) * 20
            });
        }
    }

    draw(ctx) {
        if (this.isDead) {
            this.drawDeath(ctx);
            return;
        }

        ctx.save();

        if (this.flashRed) {
            ctx.fillStyle = '#ff5252';
        }

        // Shadow
        ctx.shadowBlur = 5;
        ctx.shadowColor = 'rgba(0,0,0,0.3)';

        // Draw based on type
        if (this.type === 'slime') {
            this.drawSlime(ctx);
        } else if (this.type === 'bat') {
            this.drawBat(ctx);
        } else {
            this.drawGoblin(ctx);
        }

        // HP bar
        this.drawHpBar(ctx);

        // Damage number
        if (this.damageDisplayTime > 0) {
            this.drawDamageNumber(ctx);
            this.damageDisplayTime -= 0.016;
        }

        ctx.restore();
    }

    drawSlime(ctx) {
        const bob = this.bobOffset;

        // Body (squishy)
        ctx.fillStyle = this.flashRed ? '#ff5252' : this.color;
        ctx.beginPath();
        ctx.ellipse(15, 20 + bob, 15, 12 - Math.abs(bob) * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();

        // Shine
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.ellipse(10, 15 + bob, 5, 3, -0.3, 0, Math.PI * 2);
        ctx.fill();

        // Eyes
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(10, 18 + bob, 5, 0, Math.PI * 2);
        ctx.arc(20, 18 + bob, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'black';
        ctx.beginPath();
        ctx.arc(10, 18 + bob, 2, 0, Math.PI * 2);
        ctx.arc(20, 18 + bob, 2, 0, Math.PI * 2);
        ctx.fill();

        // Mouth
        ctx.fillStyle = '#2e7d32';
        ctx.beginPath();
        ctx.arc(15, 24 + bob, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    drawBat(ctx) {
        const wingFlap = Math.sin(Date.now() * 0.015) * 10;

        // Wings
        ctx.fillStyle = this.flashRed ? '#ff5252' : this.color;
        ctx.beginPath();
        ctx.moveTo(15, 15);
        ctx.lineTo(0, 5 + wingFlap);
        ctx.lineTo(8, 12);
        ctx.lineTo(15, 15);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(15, 15);
        ctx.lineTo(30, 5 + wingFlap);
        ctx.lineTo(22, 12);
        ctx.lineTo(15, 15);
        ctx.fill();

        // Body
        ctx.fillStyle = this.flashRed ? '#ff5252' : '#7b1fa2';
        ctx.beginPath();
        ctx.ellipse(15, 18, 6, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Eyes
        ctx.fillStyle = 'red';
        ctx.beginPath();
        ctx.arc(12, 15, 2, 0, Math.PI * 2);
        ctx.arc(18, 15, 2, 0, Math.PI * 2);
        ctx.fill();

        // Fangs
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.moveTo(13, 22);
        ctx.lineTo(12, 26);
        ctx.lineTo(14, 22);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(17, 22);
        ctx.lineTo(18, 26);
        ctx.lineTo(16, 22);
        ctx.fill();
    }

    drawGoblin(ctx) {
        // Body
        ctx.fillStyle = this.flashRed ? '#ff5252' : this.color;
        ctx.fillRect(5, 10, 20, 20);

        // Armor
        ctx.fillStyle = '#e65100';
        ctx.fillRect(5, 10, 20, 6);

        // Ears
        ctx.fillStyle = this.flashRed ? '#ff5252' : '#ef6c00';
        ctx.fillRect(0, 8, 5, 8);
        ctx.fillRect(25, 8, 5, 8);

        // Eyes (angry)
        ctx.fillStyle = 'yellow';
        ctx.beginPath();
        ctx.moveTo(8, 16);
        ctx.lineTo(13, 18);
        ctx.lineTo(8, 20);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(22, 16);
        ctx.lineTo(17, 18);
        ctx.lineTo(22, 20);
        ctx.fill();

        ctx.fillStyle = 'black';
        ctx.fillRect(9, 17, 3, 3);
        ctx.fillRect(18, 17, 3, 3);

        // Club weapon
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(22, 15, 12, 4);
        ctx.beginPath();
        ctx.arc(34, 17, 5, 0, Math.PI * 2);
        ctx.fill();
    }

    drawHpBar(ctx) {
        const barW = 30;
        const barH = 4;
        const x = this.x + (this.width - barW) / 2;
        const y = this.y - 8;

        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(x, y, barW, barH);

        const hpPercent = Math.max(0, this.hp / this.maxHp);
        ctx.fillStyle = hpPercent > 0.5 ? '#4caf50' : '#f44336';
        ctx.fillRect(x, y, barW * hpPercent, barH);
    }

    drawDamageNumber(ctx) {
        ctx.font = 'bold 14px monospace';
        ctx.fillStyle = 'white';
        ctx.strokeStyle = 'black';
        ctx.lineWidth = 2;
        ctx.textAlign = 'center';
        const y = this.y - 20 - (1 - this.damageDisplayTime) * 20;
        ctx.strokeText(this.lastDamage, this.x + 15, y);
        ctx.fillText(this.lastDamage, this.x + 15, y);
    }

    drawDeath(ctx) {
        // Fade out and shrink
        const fade = 1 - (this.deathTimer / 0.5);
        if (fade <= 0) return;

        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(this.x + 15, this.y + 15);
        ctx.scale(1 + this.deathTimer * 2, 1 + this.deathTimer * 2);

        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}