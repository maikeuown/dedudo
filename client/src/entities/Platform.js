export default class Platform {
    constructor(x, y, width, height, theme = 'grass') {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.theme = theme;
        
        // Colors based on theme
        this.colors = {
            grass: { main: '#4CAF50', top: '#66BB6A' },
            stone: { main: '#757575', top: '#9E9E9E' },
            wood: { main: '#8D6E63', top: '#A1887F' }
        };
    }
    
    draw(ctx) {
        const colors = this.colors[this.theme];
        
        // Main body
        ctx.fillStyle = colors.main;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        
        // Top edge highlight
        ctx.fillStyle = colors.top;
        ctx.fillRect(this.x, this.y, this.width, 4);
        
        // Texture
        ctx.fillStyle = 'rgba(0,0,0,0.1)';
        for (let i = 0; i < this.width; i += 20) {
            ctx.fillRect(this.x + i, this.y + 5, 2, this.height - 10);
        }
        
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fillRect(this.x, this.y + this.height, this.width, 4);
    }
}