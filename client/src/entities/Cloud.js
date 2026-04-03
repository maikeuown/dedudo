export default class Cloud {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.speed = 10 + Math.random() * 8;
    }
    
    update(deltaTime) {
        this.x += this.speed * deltaTime;
        if (this.x > 3000) this.x = -1200;
    }
    
    draw(ctx, camX = 0, camY = 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        
        const sx = this.x - camX;
        const sy = this.y - camY;

        ctx.beginPath();
        ctx.arc(sx,      sy,     30, 0, Math.PI * 2);
        ctx.arc(sx + 30, sy - 10, 25, 0, Math.PI * 2);
        ctx.arc(sx + 60, sy,      30, 0, Math.PI * 2);
        ctx.arc(sx + 30, sy + 10, 28, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
}