export default class Portal {
    constructor(x, y, targetMapIndex) {
        this.x = x;
        this.y = y;
        this.width = 40;
        this.height = 80;
        this.targetMapIndex = targetMapIndex;
        this.pulse = 0;
    }

    update(dt) {
        this.pulse = Math.sin(Date.now() * 0.005) * 8;
    }

    draw(ctx) {
        ctx.save();
        const sx = this.x;
        const sy = this.y + this.pulse;

        // Glow
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#00ffff';
        ctx.fillStyle = 'rgba(0, 255, 255, 0.6)';
        ctx.fillRect(sx - 8, sy - 10, this.width + 16, this.height + 20);

        // Portal body
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(sx, sy, this.width, this.height);

        // Inner swirl
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + 8, sy + 15, this.width - 16, this.height - 30);

        ctx.restore();
    }
}