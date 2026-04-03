import { GROUND_Y } from './World.js';

export default class Camera {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
        this.smoothness = 0.15;
    }

    follow(targetX, targetY, screenW, screenH) {
        const destX = targetX - screenW / 2;

        // Keep ground near bottom of screen
        const desiredGroundScreenY = screenH - 180;   // 180px from bottom looks good
        const destY = GROUND_Y - desiredGroundScreenY;

        this.x += (destX - this.x) * this.smoothness;
        this.y += (destY - this.y) * this.smoothness;

        this.y = Math.max(this.y, -100);
    }
}