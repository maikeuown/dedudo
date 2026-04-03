export default class Tree {
    constructor(x, groundY, size = 1.0) {
        this.x = x;
        this.size = size;
        this.width = (42 + Math.random() * 18) * size;
        this.fullHeight = (88 + Math.random() * 28) * size;

        // Anchor bottom to ground - ensure tree sits correctly on GROUND_Y
        this.y = groundY - this.fullHeight;

        this.hp = 3 + Math.floor(size * 2.2);
        this.maxHp = this.hp;
        this.isChopped = false;
        this.chopTimer = 0;

        // Tree variety - more types
        const treeType = Math.random();
        this.hasFruit = treeType < 0.25;           // 25% fruit trees
        this.isPine = treeType >= 0.25 && treeType < 0.45;  // 20% pine trees
        this.isWillow = treeType >= 0.85;          // 15% willow trees
        
        // Leaf colors based on type
        if (this.isPine) {
            this.leafColor = ['#1b5e20', '#2e7d32', '#388e3c'][Math.floor(Math.random()*3)];
        } else if (this.isWillow) {
            this.leafColor = ['#689f38', '#7cb342', '#8bc34a'][Math.floor(Math.random()*3)];
        } else if (this.hasFruit) {
            this.leafColor = ['#2e7d32', '#1e6b2a', '#43a047'][Math.floor(Math.random()*3)];
        } else {
            this.leafColor = ['#1e7d2e', '#2a8f3a', '#3ba84a', '#4caf50'][Math.floor(Math.random()*4)];
        }
        
        // Slight trunk variation
        this.trunkColor = ['#5d4037', '#6d4c41', '#795548', '#8d6e63'][Math.floor(Math.random()*4)];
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

        if (this.isPine) {
            this._drawPineTree(ctx, shake);
        } else if (this.isWillow) {
            this._drawWillowTree(ctx, shake);
        } else {
            this._drawNormalTree(ctx, shake);
        }

        ctx.restore();
    }

    _drawNormalTree(ctx, shake) {
        // Trunk
        ctx.fillStyle = this.trunkColor || '#8B5A2B';
        ctx.fillRect(
            this.x + this.width * 0.42 + shake, 
            this.y + this.fullHeight * 0.56, 
            this.width * 0.16, 
            this.fullHeight * 0.44
        );

        // Leaves - layered circles
        ctx.fillStyle = this.leafColor;
        ctx.beginPath();
        ctx.arc(this.x + this.width / 2 + shake, this.y + this.fullHeight * 0.42, this.width * 0.51, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(this.x + this.width / 2 + shake, this.y + this.fullHeight * 0.26, this.width * 0.44, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(this.x + this.width / 2 + shake, this.y + this.fullHeight * 0.13, this.width * 0.37, 0, Math.PI * 2);
        ctx.fill();

        // Fruit (only on fruit trees) - fixed positions, not random each frame
        if (this.hasFruit) {
            ctx.fillStyle = '#e74c3c';
            const fruitPositions = [
                { x: 0.35, y: 0.30 }, { x: 0.65, y: 0.28 },
                { x: 0.45, y: 0.45 }, { x: 0.55, y: 0.38 }
            ];
            for (const pos of fruitPositions) {
                const fx = this.x + this.width * pos.x;
                const fy = this.y + this.fullHeight * pos.y;
                ctx.beginPath();
                ctx.arc(fx, fy, 5, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    _drawPineTree(ctx, shake) {
        const trunkX = this.x + this.width * 0.44 + shake;
        const trunkY = this.y + this.fullHeight * 0.65;
        const trunkW = this.width * 0.12;
        const trunkH = this.fullHeight * 0.35;
        
        // Trunk
        ctx.fillStyle = this.trunkColor || '#5d4037';
        ctx.fillRect(trunkX, trunkY, trunkW, trunkH);

        // Pine foliage - triangular layers (anchored to trunk top)
        ctx.fillStyle = this.leafColor;
        
        const centerX = trunkX + trunkW / 2;
        const topY = trunkY; // Start foliage at top of trunk
        
        // Bottom layer (widest, lowest)
        ctx.beginPath();
        ctx.moveTo(centerX, topY - this.fullHeight * 0.15);
        ctx.lineTo(centerX - this.width * 0.35, topY + this.fullHeight * 0.25);
        ctx.lineTo(centerX + this.width * 0.35, topY + this.fullHeight * 0.25);
        ctx.closePath();
        ctx.fill();

        // Middle layer
        ctx.beginPath();
        ctx.moveTo(centerX, topY - this.fullHeight * 0.35);
        ctx.lineTo(centerX - this.width * 0.28, topY + this.fullHeight * 0.08);
        ctx.lineTo(centerX + this.width * 0.28, topY + this.fullHeight * 0.08);
        ctx.closePath();
        ctx.fill();

        // Top layer (smallest, highest)
        ctx.beginPath();
        ctx.moveTo(centerX, topY - this.fullHeight * 0.50);
        ctx.lineTo(centerX - this.width * 0.22, topY - this.fullHeight * 0.10);
        ctx.lineTo(centerX + this.width * 0.22, topY - this.fullHeight * 0.10);
        ctx.closePath();
        ctx.fill();
    }

    _drawWillowTree(ctx, shake) {
        // Trunk - slightly curved look
        ctx.fillStyle = this.trunkColor || '#6d4c41';
        ctx.fillRect(
            this.x + this.width * 0.4 + shake, 
            this.y + this.fullHeight * 0.5, 
            this.width * 0.2, 
            this.fullHeight * 0.5
        );

        // Willow canopy - drooping shape
        ctx.fillStyle = this.leafColor;
        ctx.beginPath();
        ctx.ellipse(
            this.x + this.width / 2 + shake, 
            this.y + this.fullHeight * 0.35, 
            this.width * 0.55, 
            this.fullHeight * 0.35, 
            0, 0, Math.PI * 2
        );
        ctx.fill();

        // Drooping branches
        ctx.strokeStyle = this.leafColor;
        ctx.lineWidth = 3;
        for (let i = 0; i < 5; i++) {
            const bx = this.x + this.width * (0.25 + i * 0.125) + shake;
            ctx.beginPath();
            ctx.moveTo(bx, this.y + this.fullHeight * 0.45);
            ctx.quadraticCurveTo(
                bx + (i - 2) * 3, 
                this.y + this.fullHeight * 0.6,
                bx + (i - 2) * 5, 
                this.y + this.fullHeight * 0.75
            );
            ctx.stroke();
        }
    }

    draw(ctx) {
        if (this.isChopped) return;

        ctx.save();
        const shake = this.chopTimer > 0 ? Math.sin(Date.now() * 0.05) * 3.5 : 0;

        if (this.isPine) {
            this._drawPineTree(ctx, shake);
        } else if (this.isWillow) {
            this._drawWillowTree(ctx, shake);
        } else {
            this._drawNormalTree(ctx, shake);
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