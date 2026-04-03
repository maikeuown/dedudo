export default class Tree {
    constructor(x, groundY, size = 1.0) {
        this.x = x;
        this.size = size;
        this.width = (42 + Math.random() * 18) * size;
        this.fullHeight = (88 + Math.random() * 28) * size;

        // Anchor bottom to ground
        this.y = groundY - this.fullHeight;

        this.hp = 3 + Math.floor(size * 2.2);
        this.maxHp = this.hp;
        this.isChopped = false;
        this.chopTimer = 0;

        // Tree variety
        this.hasFruit = Math.random() < 0.35;           // 35% chance of fruit tree
        this.leafColor = this.hasFruit 
            ? ['#2e7d32', '#1e6b2a', '#43a047'][Math.floor(Math.random()*3)]
            : ['#1e7d2e', '#2a8f3a', '#3ba84a'][Math.floor(Math.random()*3)];
    }

    update(dt) {
        if (this.chopTimer > 0) this.chopTimer -= dt;
    }

    takeChopDamage(amount) {
        if (this.isChopped) return false;
        this.hp -= amount;
        this.chopTimer = 0.18;
        if (this.hp <= 0) {
            this.isChopped = true;
            return true;
        }
        return false;
    }

    draw(ctx) {
        if (this.isChopped) return;

        ctx.save();
        const shake = this.chopTimer > 0 ? Math.sin(Date.now() * 0.05) * 3.5 : 0;

        // Trunk
        ctx.fillStyle = '#8B5A2B';
        ctx.fillRect(
            this.x + this.width * 0.42 + shake, 
            this.y + this.fullHeight * 0.56, 
            this.width * 0.16, 
            this.fullHeight * 0.44
        );

        // Leaves
        ctx.fillStyle = this.leafColor;
        ctx.beginPath();
        ctx.arc(this.x + this.width / 2 + shake, this.y + this.fullHeight * 0.42, this.width * 0.51, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = this.hasFruit ? '#e67e22' : this.leafColor;
        ctx.beginPath();
        ctx.arc(this.x + this.width / 2 + shake, this.y + this.fullHeight * 0.26, this.width * 0.44, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = this.leafColor;
        ctx.beginPath();
        ctx.arc(this.x + this.width / 2 + shake, this.y + this.fullHeight * 0.13, this.width * 0.37, 0, Math.PI * 2);
        ctx.fill();

        // Fruit (only on fruit trees)
        if (this.hasFruit) {
            ctx.fillStyle = '#e74c3c';
            ctx.beginPath();
            ctx.arc(this.x + this.width * 0.35, this.y + this.fullHeight * 0.32, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(this.x + this.width * 0.68, this.y + this.fullHeight * 0.38, 5, 0, Math.PI * 2);
            ctx.fill();
        }

        // HP bar when damaged
        if (this.hp < this.maxHp) {
            const barW = this.width * 0.85;
            ctx.fillStyle = 'rgba(0,0,0,0.65)';
            ctx.fillRect(this.x + this.width * 0.075, this.y - 22, barW, 7);
            ctx.fillStyle = '#4caf50';
            ctx.fillRect(this.x + this.width * 0.075, this.y - 22, barW * (this.hp / this.maxHp), 7);
        }

        ctx.restore();
    }
}