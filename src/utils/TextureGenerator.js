import * as THREE from 'three';

/**
 * TextureGenerator — Procedural canvas textures for realistic surfaces
 * (asphalt road, forest floor, dirt trail, wood planks, bark, rust/metal).
 */
export class TextureGenerator {
    static createAsphalt() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#1f2024';
        ctx.fillRect(0, 0, 256, 256);

        for (let i = 0; i < 6000; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const v = 22 + Math.floor(Math.random() * 26);
            ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
            ctx.fillRect(x, y, 2, 2);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(2, 40);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    static createForestGround() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#182411';
        ctx.fillRect(0, 0, 256, 256);

        for (let i = 0; i < 5000; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const g = 24 + Math.floor(Math.random() * 28);
            const r = 14 + Math.floor(Math.random() * 18);
            ctx.fillStyle = `rgb(${r},${g},10)`;
            ctx.fillRect(x, y, 3, 3);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(45, 45);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    static createDirtTrail() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#2d2115';
        ctx.fillRect(0, 0, 256, 256);

        for (let i = 0; i < 4500; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const r = 34 + Math.floor(Math.random() * 28);
            const g = 24 + Math.floor(Math.random() * 20);
            const b = 14 + Math.floor(Math.random() * 14);
            ctx.fillStyle = `rgb(${r},${g},${b})`;
            ctx.fillRect(x, y, 2, 2);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, 6);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    static createWoodPlanks(baseHex = '#3c2a1c') {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, 256, 256);

        // Horizontal plank lines & grain
        for (let y = 0; y < 256; y += 32) {
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(0, y, 256, 2);
            ctx.fillStyle = 'rgba(255,255,255,0.04)';
            ctx.fillRect(0, y + 2, 256, 1);
            for (let g = 0; g < 18; g++) {
                ctx.fillStyle = 'rgba(0,0,0,0.12)';
                ctx.fillRect(Math.random() * 200, y + 4 + Math.random() * 24, 30 + Math.random() * 80, 1);
            }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(2, 2);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    static createBark() {
        const c = document.createElement('canvas');
        c.width = 128; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#332215';
        ctx.fillRect(0, 0, 128, 256);

        for (let i = 0; i < 220; i++) {
            const x = Math.random() * 128;
            const y = Math.random() * 256;
            ctx.fillStyle = Math.random() < 0.5 ? '#24170e' : '#422d1c';
            ctx.fillRect(x, y, 3, 18 + Math.random() * 25);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    static createSkyDomeTexture() {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 256;
        const ctx = c.getContext('2d');

        // Deep midnight blue-to-horizon gradient
        const grad = ctx.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0.0, '#040712');
        grad.addColorStop(0.55, '#0a1224');
        grad.addColorStop(0.85, '#111c2e');
        grad.addColorStop(1.0, '#0b101a');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 256);

        // Soft night clouds
        for (let i = 0; i < 45; i++) {
            const cx = Math.random() * 512;
            const cy = 40 + Math.random() * 130;
            const rx = 35 + Math.random() * 75;
            const ry = 8 + Math.random() * 18;
            const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
            cg.addColorStop(0, 'rgba(38, 52, 78, 0.22)');
            cg.addColorStop(1, 'rgba(10, 15, 25, 0)');
            ctx.fillStyle = cg;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    static createWetAsphaltRoughness() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#c8c8c8'; // mostly rough asphalt
        ctx.fillRect(0, 0, 256, 256);

        // Smooth dark wet puddles (low roughness = shiny reflections!)
        for (let i = 0; i < 18; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const r = 14 + Math.random() * 34;
            const g = ctx.createRadialGradient(x, y, 2, x, y, r);
            g.addColorStop(0, 'rgba(25,25,25,0.9)');
            g.addColorStop(1, 'rgba(200,200,200,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.ellipse(x, y, r, r * 1.4, Math.random() * Math.PI, 0, Math.PI * 2);
            ctx.fill();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(2, 40);
        return tex;
    }

    static createBumpNoise(repeatX = 2, repeatY = 2) {
        const c = document.createElement('canvas');
        c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        const img = ctx.createImageData(128, 128);
        for (let i = 0; i < img.data.length; i += 4) {
            const v = Math.floor(Math.random() * 255);
            img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
            img.data[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        return tex;
    }
}
