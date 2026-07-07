// ============================================
// SMASH ARENA - Game Engine + Online + Mobile
// ============================================
(() => {
    'use strict';

    // ---- Constants ----
    const CANVAS = document.getElementById('gameCanvas');
    const CTX = CANVAS.getContext('2d');
    const GRAVITY = 0.55;
    const FRICTION = 0.85;
    const AIR_FRICTION = 0.97;
    const MAX_STOCKS = 3;
    const GAME_TIME = 180;
    const BLAST_ZONE_MARGIN = 200;
    const RESPAWN_INVINCIBILITY = 120;
    const HITSTUN_MULTIPLIER = 0.6;
    const GAME_WIDTH = 1280;
    const GAME_HEIGHT = 720;

    // ---- Mobile Detection ----
    const isMobile = /Android|iPhone|iPad|iPod|webOS/i.test(navigator.userAgent) ||
        (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);

    // ---- Game State ----
    let gameState = 'title';
    let gameMode = 'local'; // 'local' or 'online'
    let gameTimer = GAME_TIME;
    let timerInterval = null;
    let frameCount = 0;
    let particles = [];
    let shakeAmount = 0;
    let announceTimer = 0;
    let countdownTimer = 0;

    // ---- Network State ----
    let ws = null;
    let onlinePlayerId = -1;
    let roomCode = '';
    let remoteInputs = {};

    // ---- Character Definitions ----
    const CHARACTERS = [
        {
            id: 'fighter', name: 'ファイター', emoji: '⚔️', color: '#ff4466', colorLight: '#ff8899',
            speed: 5.5, jumpForce: 13, weight: 1.0, attackPower: 1.0, attackRange: 55,
            stats: { power: 7, speed: 7, defense: 6, range: 6 }, desc: 'バランス型 - 剣術コンボ', bodyW: 36, bodyH: 50,
            customAttacks: {
                jab: { damage: 9, startup: 2, endlag: 6, name: '斬撃' },
                strong: { damage: 18, knockback: 8, startup: 7, name: '大斬り' },
                aerial: { damage: 13, angle: 45, name: '空中斬り' },
                sideSpecial: { damage: 15, knockback: 7, startup: 5, active: 5, name: '突進斬り' },
                downSpecial: { damage: 12, knockback: 5, angle: 80, startup: 8, endlag: 14, name: 'カウンター' }
            }
        },
        {
            id: 'tank', name: 'ガーディアン', emoji: '🛡️', color: '#44aaff', colorLight: '#88ccff',
            speed: 3.8, jumpForce: 11, weight: 1.5, attackPower: 1.3, attackRange: 50,
            stats: { power: 9, speed: 3, defense: 9, range: 5 }, desc: 'パワー型 - 重撃', bodyW: 44, bodyH: 54,
            customAttacks: {
                jab: { damage: 12, knockback: 4, startup: 5, endlag: 12, name: '鉄拳' },
                strong: { damage: 24, knockback: 10, startup: 12, endlag: 24, name: '破壊打' },
                aerial: { damage: 15, knockback: 6, startup: 7, name: '落下鉄槌' },
                downAir: { damage: 20, knockback: 9, startup: 8, name: 'メテオクラッシュ' },
                sideSpecial: { damage: 18, knockback: 8, startup: 10, active: 4, endlag: 25, name: 'チャージタックル' },
                downSpecial: { damage: 25, knockback: 10, startup: 16, active: 6, endlag: 28, name: '地震パウンド' }
            }
        },
        {
            id: 'ninja', name: 'シノビ', emoji: '🌀', color: '#aa44ff', colorLight: '#cc88ff',
            speed: 7.5, jumpForce: 14.5, weight: 0.7, attackPower: 0.75, attackRange: 45,
            stats: { power: 4, speed: 10, defense: 3, range: 5 }, desc: 'スピード型 - 連撃', bodyW: 30, bodyH: 46,
            customAttacks: {
                jab: { damage: 5, knockback: 2, startup: 1, active: 3, endlag: 3, name: '瞬撃' },
                strong: { damage: 10, knockback: 5, startup: 4, endlag: 10, name: '忍斬り' },
                aerial: { damage: 8, knockback: 4, startup: 2, active: 4, endlag: 6, name: '空中手裏剣' },
                upAir: { damage: 7, startup: 2, endlag: 5, name: '天昇蹴り' },
                dashAttack: { damage: 9, startup: 2, active: 5, endlag: 8, name: '疾風突き' },
                sideSpecial: { damage: 11, knockback: 5, startup: 3, active: 4, endlag: 12, name: '影分身斬り' },
                downSpecial: { damage: 6, knockback: 3, startup: 1, active: 3, endlag: 8, name: '煙幕' }
            }
        },
        {
            id: 'mage', name: 'メイジ', emoji: '✨', color: '#ffaa00', colorLight: '#ffcc66',
            speed: 4.8, jumpForce: 12, weight: 0.85, attackPower: 1.1, attackRange: 75,
            stats: { power: 8, speed: 5, defense: 4, range: 9 }, desc: 'リーチ型 - 魔法攻撃', bodyW: 34, bodyH: 48,
            customAttacks: {
                jab: { damage: 7, knockback: 3, startup: 4, active: 5, endlag: 10, name: 'マジックボルト' },
                strong: { damage: 20, knockback: 8, startup: 10, active: 6, endlag: 22, name: 'サンダー' },
                aerial: { damage: 14, knockback: 5, startup: 5, name: 'エアロ' },
                upAir: { damage: 12, knockback: 6, angle: 90, startup: 5, name: 'フレイム' },
                sideSpecial: { damage: 16, knockback: 7, startup: 8, active: 8, endlag: 18, name: 'ファイアボール' },
                downSpecial: { damage: 22, knockback: 9, startup: 15, active: 5, endlag: 26, name: 'メテオストーム' }
            }
        },
        {
            id: 'brawler', name: 'ブロウラー', emoji: '👊', color: '#ff6600', colorLight: '#ff9944',
            speed: 5.0, jumpForce: 12.5, weight: 1.1, attackPower: 1.4, attackRange: 40,
            stats: { power: 10, speed: 6, defense: 7, range: 3 }, desc: '近接パワー型 - 格闘', bodyW: 40, bodyH: 52,
            customAttacks: {
                jab: { damage: 10, knockback: 3, startup: 2, active: 3, endlag: 5, name: 'ストレート' },
                strong: { damage: 22, knockback: 9, startup: 6, active: 4, endlag: 16, name: 'アッパーカット' },
                aerial: { damage: 14, knockback: 6, angle: 40, startup: 3, name: 'ドロップキック' },
                downAir: { damage: 18, knockback: 8, startup: 5, name: 'スパイクパンチ' },
                upAir: { damage: 12, knockback: 6, angle: 90, startup: 3, name: 'ライジングフック' },
                dashAttack: { damage: 14, knockback: 6, startup: 3, active: 5, endlag: 12, name: 'ラッシュパンチ' },
                sideSpecial: { damage: 16, knockback: 7, startup: 5, active: 5, endlag: 18, name: '爆裂拳' },
                downSpecial: { damage: 20, knockback: 9, startup: 10, active: 5, endlag: 20, name: '地割れパンチ' }
            }
        },
        {
            id: 'archer', name: 'アーチャー', emoji: '🏹', color: '#00cc88', colorLight: '#66eebb',
            speed: 5.8, jumpForce: 13, weight: 0.8, attackPower: 0.9, attackRange: 90,
            stats: { power: 6, speed: 8, defense: 3, range: 10 }, desc: '遠距離型 - 射撃', bodyW: 32, bodyH: 48,
            customAttacks: {
                jab: { damage: 6, knockback: 2, startup: 3, active: 3, endlag: 6, name: '速射' },
                strong: { damage: 14, knockback: 6, startup: 6, active: 6, endlag: 14, name: '貫通矢' },
                aerial: { damage: 10, knockback: 4, startup: 4, name: '空中射撃' },
                upAir: { damage: 9, knockback: 5, angle: 85, startup: 3, name: '天弓' },
                dashAttack: { damage: 8, knockback: 4, startup: 3, active: 7, endlag: 10, name: 'スライドショット' },
                sideSpecial: { damage: 15, knockback: 6, startup: 5, active: 8, endlag: 16, name: 'チャージアロー' },
                downSpecial: { damage: 10, knockback: 4, startup: 6, active: 4, endlag: 14, name: 'トラップ設置' }
            }
        },
        {
            id: 'samurai', name: 'サムライ', emoji: '🗡️', color: '#cc3333', colorLight: '#ee6666',
            speed: 5.2, jumpForce: 12.5, weight: 1.05, attackPower: 1.2, attackRange: 60,
            stats: { power: 8, speed: 6, defense: 7, range: 7 }, desc: '居合型 - 一撃必殺', bodyW: 38, bodyH: 50,
            customAttacks: {
                jab: { damage: 11, knockback: 3, startup: 4, endlag: 8, name: '居合斬り' },
                strong: { damage: 25, knockback: 10, startup: 14, endlag: 22, name: '奥義・桜花' },
                aerial: { damage: 14, knockback: 5, startup: 4, name: '空中居合' },
                sideSpecial: { damage: 18, knockback: 8, startup: 6, active: 4, endlag: 18, name: '疾風刃' },
                downSpecial: { damage: 15, knockback: 7, startup: 3, active: 8, endlag: 20, name: '見切り返し' }
            }
        },
        {
            id: 'healer', name: 'プリースト', emoji: '💚', color: '#33cc66', colorLight: '#77ee99',
            speed: 4.5, jumpForce: 12, weight: 0.85, attackPower: 0.8, attackRange: 65,
            stats: { power: 4, speed: 5, defense: 8, range: 7 }, desc: '回復型 - 持久戦', bodyW: 34, bodyH: 48,
            customAttacks: {
                jab: { damage: 5, knockback: 2, startup: 3, active: 5, endlag: 6, name: 'ホーリーライト' },
                strong: { damage: 14, knockback: 6, startup: 10, active: 6, endlag: 18, name: 'ジャッジメント' },
                aerial: { damage: 8, knockback: 4, startup: 4, name: 'エンジェルリング' },
                sideSpecial: { damage: 10, knockback: 5, startup: 6, active: 6, endlag: 14, name: 'ホーリーボルト' },
                downSpecial: { damage: 0, knockback: 0, startup: 10, active: 10, endlag: 20, name: 'ヒーリング' }
            }
        },
        {
            id: 'dragon', name: 'ドラグーン', emoji: '🐉', color: '#ff3300', colorLight: '#ff7744',
            speed: 4.2, jumpForce: 14, weight: 1.3, attackPower: 1.35, attackRange: 70,
            stats: { power: 9, speed: 4, defense: 8, range: 8 }, desc: '竜騎士 - 炎の力', bodyW: 42, bodyH: 54,
            customAttacks: {
                jab: { damage: 10, knockback: 3, startup: 4, active: 4, endlag: 9, name: 'フレイムクロー' },
                strong: { damage: 22, knockback: 9, startup: 10, active: 5, endlag: 20, name: 'ドラゴンブレス' },
                aerial: { damage: 16, knockback: 6, startup: 5, name: 'ウイングスラッシュ' },
                downAir: { damage: 20, knockback: 9, startup: 7, name: 'ドラゴンダイブ' },
                sideSpecial: { damage: 18, knockback: 8, startup: 7, active: 6, endlag: 18, name: 'フレイムチャージ' },
                downSpecial: { damage: 16, knockback: 7, startup: 12, active: 8, endlag: 22, name: '火炎放射' }
            }
        },
        {
            id: 'ghost', name: 'ファントム', emoji: '👻', color: '#8855cc', colorLight: '#aa88ee',
            speed: 6.5, jumpForce: 13.5, weight: 0.65, attackPower: 0.95, attackRange: 55,
            stats: { power: 6, speed: 9, defense: 2, range: 7 }, desc: '幽霊 - トリッキー', bodyW: 32, bodyH: 46,
            customAttacks: {
                jab: { damage: 6, knockback: 2, startup: 2, active: 4, endlag: 5, name: 'ゴーストタッチ' },
                strong: { damage: 16, knockback: 7, startup: 7, active: 5, endlag: 14, name: 'ソウルドレイン' },
                aerial: { damage: 10, knockback: 4, startup: 3, name: 'シャドウクロー' },
                upAir: { damage: 9, knockback: 5, angle: 85, startup: 2, name: 'ファントムリフト' },
                sideSpecial: { damage: 13, knockback: 6, startup: 4, active: 5, endlag: 14, name: 'ダークボルト' },
                downSpecial: { damage: 8, knockback: 4, startup: 2, active: 6, endlag: 10, name: 'シャドウステップ' }
            }
        }
    ];

    // ---- Attacks (base values) ----
    const ATTACKS = {
        jab: { damage: 8, knockback: 3, angle: 30, startup: 3, active: 4, endlag: 8, name: '弱攻撃' },
        strong: { damage: 16, knockback: 7, angle: 40, startup: 8, active: 5, endlag: 18, name: '強攻撃' },
        aerial: { damage: 12, knockback: 5, angle: 50, startup: 5, active: 5, endlag: 12, name: '空中攻撃' },
        upSpecial: { damage: 6, knockback: 4, angle: 80, startup: 4, active: 8, endlag: 20, name: '上必殺技', recovery: true },
        dashAttack: { damage: 11, knockback: 5, angle: 35, startup: 4, active: 6, endlag: 14, name: 'ダッシュ攻撃' },
        downAir: { damage: 14, knockback: 6, angle: 270, startup: 6, active: 4, endlag: 16, name: 'メテオスマッシュ' },
        upAir: { damage: 10, knockback: 5, angle: 85, startup: 4, active: 5, endlag: 10, name: '上空中攻撃' },
        sideSpecial: { damage: 13, knockback: 6, angle: 25, startup: 6, active: 6, endlag: 20, name: '横必殺技' },
        downSpecial: { damage: 18, knockback: 8, angle: 60, startup: 12, active: 4, endlag: 22, name: '下必殺技' }
    };

    // Get attack data merged with character-specific overrides
    function getAttack(charDef, attackType) {
        const base = ATTACKS[attackType];
        if (!base) return null;
        const custom = charDef.customAttacks && charDef.customAttacks[attackType];
        if (!custom) return base;
        return { ...base, ...custom };
    }

    // ---- Stage ----
    const STAGE = {
        mainPlatform: { x: 0, y: 0, w: 0, h: 0 },
        platforms: [],
        init(cw, ch) {
            const groundY = ch * 0.68;
            const mainW = cw * 0.55;
            this.mainPlatform = { x: (cw - mainW) / 2, y: groundY, w: mainW, h: 30 };
            const platW = cw * 0.14;
            this.platforms = [
                { x: cw * 0.22 - platW / 2, y: groundY - 110, w: platW, h: 14 },
                { x: cw * 0.5 - platW / 2, y: groundY - 190, w: platW, h: 14 },
                { x: cw * 0.78 - platW / 2, y: groundY - 110, w: platW, h: 14 }
            ];
        },
        getAllPlatforms() { return [this.mainPlatform, ...this.platforms]; }
    };

    // ---- Input System ----
    const keys = {};
    const prevKeys = {};
    const touchState = { left: false, right: false, up: false, down: false, attack: false, special: false, shield: false, jump: false };
    const prevTouch = {};

    document.addEventListener('keydown', e => { keys[e.code] = true; e.preventDefault(); });
    document.addEventListener('keyup', e => { keys[e.code] = false; e.preventDefault(); });

    function justPressed(code) { return keys[code] && !prevKeys[code]; }
    function touchJustPressed(btn) { return touchState[btn] && !prevTouch[btn]; }

    // ---- Touch Controls Setup ----
    function setupTouchControls() {
        const tc = document.getElementById('touchControls');
        if (!tc) return;

        // D-pad
        const dpadBtns = document.querySelectorAll('.dpad-btn[data-dir]');
        dpadBtns.forEach(btn => {
            const dir = btn.dataset.dir;
            const onStart = (e) => { e.preventDefault(); touchState[dir] = true; btn.classList.add('pressed'); };
            const onEnd = (e) => { e.preventDefault(); touchState[dir] = false; btn.classList.remove('pressed'); };
            btn.addEventListener('touchstart', onStart, { passive: false });
            btn.addEventListener('touchend', onEnd, { passive: false });
            btn.addEventListener('touchcancel', onEnd, { passive: false });
        });

        // Action buttons
        const btnMap = { touchJump: 'jump', touchAttack: 'attack', touchSpecial: 'special', touchShield: 'shield' };
        Object.entries(btnMap).forEach(([id, action]) => {
            const btn = document.getElementById(id);
            if (!btn) return;
            const onStart = (e) => { e.preventDefault(); touchState[action] = true; btn.classList.add('pressed'); };
            const onEnd = (e) => { e.preventDefault(); touchState[action] = false; btn.classList.remove('pressed'); };
            btn.addEventListener('touchstart', onStart, { passive: false });
            btn.addEventListener('touchend', onEnd, { passive: false });
            btn.addEventListener('touchcancel', onEnd, { passive: false });
        });
    }

    function getPlayerInputs(controls, playerIdx) {
        // For online: if this is the remote player, use remote inputs
        if (gameMode === 'online' && playerIdx !== onlinePlayerId) {
            return remoteInputs;
        }

        const inp = { left: false, right: false, up: false, down: false, attack: false, special: false, shield: false };

        if (isMobile && (gameMode === 'online' || playerIdx === 0)) {
            inp.left = touchState.left;
            inp.right = touchState.right;
            inp.up = touchState.up || touchState.jump;
            inp.down = touchState.down;
            inp.attack = touchState.attack;
            inp.special = touchState.special;
            inp.shield = touchState.shield;
        } else {
            inp.left = !!keys[controls.left];
            inp.right = !!keys[controls.right];
            inp.up = !!keys[controls.up];
            inp.down = !!keys[controls.down];
            inp.attack = !!keys[controls.attack];
            inp.special = !!keys[controls.special];
            inp.shield = !!keys[controls.shield];
        }
        return inp;
    }

    function getPlayerJustPressed(controls, playerIdx) {
        if (gameMode === 'online' && playerIdx !== onlinePlayerId) {
            return { attack: remoteInputs._jAttack || false, special: remoteInputs._jSpecial || false, up: remoteInputs._jUp || false };
        }
        if (isMobile && (gameMode === 'online' || playerIdx === 0)) {
            return { attack: touchJustPressed('attack'), special: touchJustPressed('special'), up: touchJustPressed('up') || touchJustPressed('jump') };
        }
        return { attack: justPressed(controls.attack), special: justPressed(controls.special), up: justPressed(controls.up) };
    }

    // ---- Player Class ----
    class Player {
        constructor(id, charDef, startX, startY, controls) {
            this.id = id;
            this.char = charDef;
            this.controls = controls;
            this.spawnX = startX;
            this.spawnY = startY;
            this.reset();
        }

        reset() {
            this.x = this.spawnX; this.y = this.spawnY;
            this.vx = 0; this.vy = 0;
            this.damage = 0; this.stocks = MAX_STOCKS;
            this.facing = this.id === 0 ? 1 : -1;
            this.grounded = false; this.jumpsLeft = 2;
            this.invincible = 0; this.hitstun = 0;
            this.attackState = null; this.attackTimer = 0;
            this.attackFrame = 0; this._lastHitFrame = -1;
            this.shieldActive = false; this.shieldHealth = 100;
            this.fallThrough = 0; this.dead = false;
        }

        respawn() {
            this.x = GAME_WIDTH / 2; this.y = 100;
            this.vx = 0; this.vy = 0; this.damage = 0;
            this.invincible = RESPAWN_INVINCIBILITY;
            this.hitstun = 0; this.attackState = null; this.attackTimer = 0;
            this.grounded = false; this.jumpsLeft = 2;
            this.shieldActive = false; this.shieldHealth = 100; this.fallThrough = 0;
        }

        get width() { return this.char.bodyW; }
        get height() { return this.char.bodyH; }

        update(otherPlayer) {
            if (this.dead) return;
            if (this.invincible > 0) this.invincible--;
            if (this.fallThrough > 0) this.fallThrough--;

            if (this.hitstun > 0) {
                this.hitstun--;
                if (this.attackState) { this.attackState = null; this.attackTimer = 0; }
                this.vy += GRAVITY;
                this.x += this.vx; this.y += this.vy;
                this.vx *= AIR_FRICTION;
                this.checkPlatformCollision();
                this.checkBlastZone();
                return;
            }

            if (!this.shieldActive && this.shieldHealth < 100)
                this.shieldHealth = Math.min(100, this.shieldHealth + 0.15);

            // Attack processing
            if (this.attackState) {
                const atk = getAttack(this.char, this.attackState);
                if (!atk) { this.attackState = null; this.attackTimer = 0; }
                else {
                    this.attackTimer++;
                    if (this.attackState === 'upSpecial' && this.attackTimer >= atk.startup && this.attackTimer < atk.startup + atk.active)
                        this.vy = -this.char.jumpForce * 1.2;
                    if (this.attackTimer >= atk.startup + atk.active + atk.endlag)
                        { this.attackState = null; this.attackTimer = 0; }
                    if (this.attackState && this.attackTimer >= atk.startup && this.attackTimer < atk.startup + atk.active)
                        this.checkHit(otherPlayer, atk);
                }
            }

            // Movement + Input
            const currentAtk = this.attackState ? getAttack(this.char, this.attackState) : null;
            if (!this.attackState || !currentAtk || this.attackTimer > currentAtk.startup + currentAtk.active) {
                const inp = getPlayerInputs(this.controls, this.id);
                const jp = getPlayerJustPressed(this.controls, this.id);
                let moveX = 0;
                if (inp.left) moveX = -1;
                if (inp.right) moveX = 1;
                if (moveX !== 0) { this.facing = moveX; this.vx += moveX * this.char.speed * 0.4; }

                if (jp.up && this.jumpsLeft > 0) {
                    this.vy = -this.char.jumpForce;
                    this.jumpsLeft--;
                    this.grounded = false;
                    if (this.jumpsLeft === 0) {
                        for (let i = 0; i < 6; i++)
                            spawnParticle(this.x + this.width / 2, this.y + this.height, this.char.color, 3, (Math.random() - 0.5) * 4, Math.random() * 2, 15);
                    }
                }

                if (inp.down && this.grounded) { this.fallThrough = 10; this.grounded = false; this.y += 5; }

                if (!this.attackState) {
                    if (jp.attack) {
                        if (!this.grounded) {
                            if (inp.up) this.startAttack('upAir');
                            else if (inp.down) this.startAttack('downAir');
                            else this.startAttack('aerial');
                        } else if (inp.up) this.startAttack('upSpecial');
                        else if (Math.abs(this.vx) > this.char.speed * 0.5) this.startAttack('dashAttack');
                        else this.startAttack('jab');
                    }
                    if (jp.special) {
                        if (inp.up) this.startAttack('upSpecial');
                        else if (inp.down) this.startAttack('downSpecial');
                        else if (inp.left || inp.right) this.startAttack('sideSpecial');
                        else this.startAttack('strong');
                    }
                }

                this.shieldActive = inp.shield && this.shieldHealth > 0 && this.grounded && !this.attackState;
                if (this.shieldActive) {
                    this.shieldHealth -= 0.3; this.vx *= 0.5;
                    if (this.shieldHealth <= 0) {
                        this.shieldActive = false; this.hitstun = 60;
                        spawnParticle(this.x + this.width / 2, this.y + this.height / 2, '#ffffff', 20, 0, -2, 30);
                    }
                }
            }

            this.vy += GRAVITY;
            this.vx *= this.grounded ? FRICTION : AIR_FRICTION;
            this.x += this.vx; this.y += this.vy;
            const maxSpeed = this.char.speed * 1.5;
            this.vx = Math.max(-maxSpeed, Math.min(maxSpeed, this.vx));
            this.vy = Math.min(18, this.vy);
            this.grounded = false;
            this.checkPlatformCollision();
            this.checkBlastZone();
        }

        startAttack(type) {
            this.attackState = type; this.attackTimer = 0; this.attackFrame = frameCount;
            if (type === 'strong' && this.grounded) this.vx += this.facing * 3;
            else if (type === 'dashAttack') this.vx = this.facing * this.char.speed * 1.3;
            else if (type === 'sideSpecial') {
                this.vx = this.facing * this.char.speed * 1.8;
                for (let i = 0; i < 8; i++)
                    spawnParticle(this.x + this.width / 2, this.y + this.height / 2, this.char.color, 4, -this.facing * (Math.random() * 4 + 2), (Math.random() - 0.5) * 3, 15);
            } else if (type === 'downSpecial') {
                this.vx = 0;
                if (!this.grounded) this.vy = 12;
                for (let i = 0; i < 10; i++) {
                    const a = Math.random() * Math.PI * 2;
                    spawnParticle(this.x + this.width / 2, this.y + this.height / 2, '#ffcc00', 3, Math.cos(a) * 3, Math.sin(a) * 3, 20);
                }
            } else if (type === 'downAir') this.vy = 2;
            else if (type === 'upAir') this.vy = Math.min(this.vy, -2);
        }

        checkHit(other, atk) {
            if (other.dead || other.invincible > 0) return;
            if (this._lastHitFrame === this.attackFrame) return;

            const hitboxX = this.x + (this.facing > 0 ? this.width : -this.char.attackRange);
            let hx = hitboxX, hy = this.y - 5, hw = this.char.attackRange, hh = this.height + 10;

            if (this.attackState === 'upSpecial' || this.attackState === 'upAir') { hx = this.x - 15; hy = this.y - 35; hw = this.width + 30; hh = 40; }
            else if (this.attackState === 'downAir') { hx = this.x - 10; hy = this.y + this.height - 10; hw = this.width + 20; hh = 35; }
            else if (this.attackState === 'downSpecial') { hx = this.x - 25; hy = this.y + this.height - 15; hw = this.width + 50; hh = 30; }
            else if (this.attackState === 'sideSpecial') { const sr = this.char.attackRange * 1.2; hx = this.x + (this.facing > 0 ? 0 : -sr); hw = sr + this.width; }
            else if (this.attackState === 'dashAttack') { hx = this.x + (this.facing > 0 ? 0 : -this.width); hy = this.y; hw = this.width * 2; hh = this.height; }

            if (other.shieldActive) {
                if (rectOverlap(hx, hy, hw, hh, other.x - 5, other.y - 5, other.width + 10, other.height + 10)) {
                    other.shieldHealth -= atk.damage * 2; other.vx += this.facing * 2;
                    this._lastHitFrame = this.attackFrame; shakeAmount = 3;
                    for (let i = 0; i < 4; i++)
                        spawnParticle(other.x + other.width / 2, other.y + other.height / 2, '#88ccff', 4, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, 12);
                }
                return;
            }

            if (rectOverlap(hx, hy, hw, hh, other.x, other.y, other.width, other.height)) {
                this._lastHitFrame = this.attackFrame;
                other.damage += atk.damage * this.char.attackPower;
                const kbMul = 1 + (other.damage / 100) * 1.5;
                const kb = atk.knockback * kbMul / other.char.weight;
                const angle = atk.angle * (Math.PI / 180);

                if (this.attackState === 'downAir') { other.vx = this.facing * kb * 1.5; other.vy = kb * 3.5; }
                else if (this.attackState === 'downSpecial') { const dir = other.x > this.x ? 1 : -1; other.vx = dir * kb * 3; other.vy = -kb * 2; }
                else { other.vx = Math.cos(angle) * kb * this.facing * 3; other.vy = -Math.sin(angle) * kb * 3; }

                other.hitstun = Math.max(1, Math.floor(kb * HITSTUN_MULTIPLIER * 5));
                other.grounded = false; other.attackState = null; other.attackTimer = 0;
                shakeAmount = Math.min(15, kb * 1.5);

                const hitX = (this.x + this.width / 2 + other.x + other.width / 2) / 2;
                const hitY = (this.y + this.height / 2 + other.y + other.height / 2) / 2;
                const pc = Math.floor(kb * 2) + 5;
                for (let i = 0; i < pc; i++) {
                    const a = Math.random() * Math.PI * 2, spd = Math.random() * kb * 1.5 + 2;
                    spawnParticle(hitX, hitY, this.char.color, Math.random() * 5 + 2, Math.cos(a) * spd, Math.sin(a) * spd, Math.random() * 20 + 10);
                }
                spawnParticle(hitX, hitY, '#ffffff', 25, 0, 0, 6);
                updateDamageDisplay();
            }
        }

        checkPlatformCollision() {
            for (const plat of STAGE.getAllPlatforms()) {
                if (this.fallThrough > 0 && plat !== STAGE.mainPlatform) continue;
                const isMain = plat === STAGE.mainPlatform;
                if (this.vy >= 0 && this.y + this.height >= plat.y && this.y + this.height <= plat.y + plat.h + 10 &&
                    this.x + this.width > plat.x + 5 && this.x < plat.x + plat.w - 5) {
                    this.y = plat.y - this.height; this.vy = 0; this.grounded = true; this.jumpsLeft = 2;
                }
                if (isMain) {
                    if (this.x + this.width > plat.x && this.x < plat.x && this.y + this.height > plat.y + 5 && this.y < plat.y + plat.h)
                        { this.x = plat.x - this.width; this.vx = 0; }
                    if (this.x < plat.x + plat.w && this.x + this.width > plat.x + plat.w && this.y + this.height > plat.y + 5 && this.y < plat.y + plat.h)
                        { this.x = plat.x + plat.w; this.vx = 0; }
                    if (this.vy < 0 && this.y <= plat.y + plat.h && this.y >= plat.y && this.x + this.width > plat.x + 5 && this.x < plat.x + plat.w - 5)
                        { this.y = plat.y + plat.h; this.vy = 1; }
                }
            }
        }

        checkBlastZone() {
            if (this.x < -BLAST_ZONE_MARGIN || this.x > GAME_WIDTH + BLAST_ZONE_MARGIN ||
                this.y < -BLAST_ZONE_MARGIN - 100 || this.y > GAME_HEIGHT + BLAST_ZONE_MARGIN)
                this.onKO();
        }

        onKO() {
            this.stocks--;
            for (let i = 0; i < 30; i++) {
                const a = Math.random() * Math.PI * 2, spd = Math.random() * 8 + 3;
                spawnParticle(Math.max(0, Math.min(GAME_WIDTH, this.x + this.width / 2)),
                    Math.max(0, Math.min(GAME_HEIGHT, this.y + this.height / 2)),
                    this.char.color, Math.random() * 6 + 3, Math.cos(a) * spd, Math.sin(a) * spd, Math.random() * 30 + 20);
            }
            shakeAmount = 20;
            updateStocksDisplay();
            if (this.stocks <= 0) { this.dead = true; checkGameEnd(); }
            else { this.respawn(); updateDamageDisplay(); }
        }

        draw(ctx) {
            if (this.dead) return;
            if (this.invincible > 0 && Math.floor(this.invincible / 4) % 2 === 0) return;

            const cx = this.x + this.width / 2, cy = this.y + this.height / 2;
            ctx.save();
            ctx.translate(cx, cy);
            if (this.facing < 0) ctx.scale(-1, 1);

            ctx.fillStyle = 'rgba(0,0,0,0.2)';
            ctx.beginPath(); ctx.ellipse(0, this.height / 2 + 3, this.width / 2, 6, 0, 0, Math.PI * 2); ctx.fill();

            const bodyColor = this.hitstun > 0 ? '#ffffff' : this.char.color;
            ctx.fillStyle = bodyColor; ctx.strokeStyle = this.char.colorLight; ctx.lineWidth = 2;
            roundRect(ctx, -this.width / 2, -this.height / 2 + 10, this.width, this.height - 15, 8); ctx.fill(); ctx.stroke();
            ctx.fillStyle = bodyColor;
            ctx.beginPath(); ctx.arc(0, -this.height / 2 + 5, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(4, -this.height / 2 + 3, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1a1a2e';
            ctx.beginPath(); ctx.arc(5, -this.height / 2 + 3, 2.5, 0, Math.PI * 2); ctx.fill();

            // Attack visualization - character-specific
            const atkVis = this.attackState ? getAttack(this.char, this.attackState) : null;
            if (this.attackState && atkVis &&
                this.attackTimer >= atkVis.startup &&
                this.attackTimer < atkVis.startup + atkVis.active) {
                const range = this.char.attackRange;
                const at = this.attackState;
                const charId = this.char.id;
                const p = (this.attackTimer - atkVis.startup) / atkVis.active;
                ctx.lineWidth = 2;

                if (at === 'upSpecial' || at === 'upAir') {
                    ctx.fillStyle = at === 'upAir' ? 'rgba(100,200,255,0.5)' : 'rgba(255,255,255,0.4)';
                    ctx.strokeStyle = this.char.colorLight;
                    ctx.beginPath(); ctx.arc(0, -this.height / 2 - 18, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                } else if (at === 'downAir') {
                    ctx.fillStyle = this.char.color + '88'; ctx.strokeStyle = this.char.color;
                    ctx.beginPath(); ctx.arc(0, this.height / 2 + 10, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    if (charId === 'dragon') {
                        for (let i = 0; i < 5; i++) { ctx.fillStyle = `rgba(255,${100+i*30},0,${0.6-i*0.1})`; ctx.beginPath(); ctx.arc(Math.random()*10-5, this.height/2+10+i*5, 10-i*1.5, 0, Math.PI*2); ctx.fill(); }
                    } else {
                        ctx.fillStyle = this.char.color + 'aa'; ctx.beginPath();
                        ctx.moveTo(-8, this.height/2+5); ctx.lineTo(8, this.height/2+5); ctx.lineTo(0, this.height/2+28); ctx.closePath(); ctx.fill();
                    }
                } else if (at === 'downSpecial') {
                    const r = 20 + p * 40;
                    if (charId === 'fighter') { // Counter flash
                        ctx.fillStyle = `rgba(255,68,102,${0.5-p*0.4})`; ctx.beginPath(); ctx.arc(0, 0, 30+p*20, 0, Math.PI*2); ctx.fill();
                    } else if (charId === 'tank') { // Earthquake
                        ctx.strokeStyle = 'rgba(68,170,255,0.8)'; ctx.lineWidth = 4;
                        ctx.beginPath(); ctx.arc(0, this.height/2, r, 0, Math.PI); ctx.stroke();
                        for(let i=0;i<3;i++){ctx.fillStyle=`rgba(68,170,255,${0.3-i*0.1})`;ctx.fillRect(-r+i*10,this.height/2-2,r*2-i*20,4);}
                    } else if (charId === 'ninja') { // Smoke bomb
                        for(let i=0;i<8;i++){const a=i/8*Math.PI*2+p*3;ctx.fillStyle=`rgba(170,68,255,${0.3-p*0.2})`;ctx.beginPath();ctx.arc(Math.cos(a)*r*0.6,Math.sin(a)*r*0.4,8+Math.random()*6,0,Math.PI*2);ctx.fill();}
                    } else if (charId === 'mage') { // Meteor storm
                        for(let i=0;i<5;i++){const x=(i-2)*15;ctx.fillStyle=`rgba(255,${170-i*20},0,${0.6-p*0.4})`;ctx.beginPath();ctx.arc(x,-20+p*60,6+Math.random()*4,0,Math.PI*2);ctx.fill();}
                    } else if (charId === 'dragon') { // Fire breath ground
                        ctx.fillStyle=`rgba(255,50,0,${0.5-p*0.3})`;ctx.beginPath();ctx.arc(0,this.height/2,r,0,Math.PI);ctx.fill();
                        for(let i=0;i<6;i++){ctx.fillStyle=`rgba(255,${150+i*15},0,${0.4-p*0.2})`;ctx.beginPath();ctx.arc(Math.random()*r*2-r,this.height/2-Math.random()*15,5+Math.random()*8,0,Math.PI*2);ctx.fill();}
                    } else if (charId === 'ghost') { // Shadow step
                        ctx.fillStyle=`rgba(136,85,204,${0.4-p*0.3})`;ctx.beginPath();ctx.arc(0,0,25+p*20,0,Math.PI*2);ctx.fill();
                        ctx.strokeStyle='rgba(170,136,238,0.5)';ctx.setLineDash([4,4]);ctx.beginPath();ctx.arc(0,0,30+p*25,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
                    } else if (charId === 'healer') { // Heal aura
                        ctx.fillStyle=`rgba(51,204,102,${0.4-p*0.2})`;ctx.beginPath();ctx.arc(0,0,25+p*15,0,Math.PI*2);ctx.fill();
                        for(let i=0;i<4;i++){const a=i/4*Math.PI*2+p*5;ctx.fillStyle='rgba(119,238,153,0.6)';ctx.fillRect(Math.cos(a)*20-2,-30+p*-10+i*8,4,8);}
                    } else if (charId === 'samurai') { // Counter slash
                        ctx.strokeStyle=`rgba(204,51,51,${0.8-p*0.5})`;ctx.lineWidth=3;
                        ctx.beginPath();ctx.moveTo(-30,-20);ctx.lineTo(30,20);ctx.stroke();
                        ctx.beginPath();ctx.moveTo(30,-20);ctx.lineTo(-30,20);ctx.stroke();
                    } else { // Default
                        ctx.strokeStyle='rgba(255,204,0,0.7)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,this.height/2,r,0,Math.PI);ctx.stroke();
                    }
                } else if (at === 'sideSpecial') {
                    if (charId === 'fighter') { // Dash slash
                        ctx.strokeStyle=this.char.color;ctx.lineWidth=3;const sl=range*0.7;
                        ctx.beginPath();ctx.moveTo(5,-15);ctx.lineTo(sl,5);ctx.stroke();
                        ctx.fillStyle=this.char.color+'66';ctx.beginPath();ctx.moveTo(sl-10,-8);ctx.lineTo(sl+5,0);ctx.lineTo(sl-10,8);ctx.fill();
                    } else if (charId === 'ninja') { // Shadow clone
                        ctx.globalAlpha=0.4;ctx.fillStyle=this.char.color;
                        ctx.fillRect(-this.width/2-20,-this.height/2+10,this.width,this.height-15);
                        ctx.fillRect(this.width/2+10,-this.height/2+10,this.width,this.height-15);
                        ctx.globalAlpha=1;
                    } else if (charId === 'mage') { // Fireball
                        const fx=this.width/2+range*0.3*p*2;ctx.fillStyle='rgba(255,170,0,0.7)';ctx.beginPath();ctx.arc(fx,0,12,0,Math.PI*2);ctx.fill();
                        ctx.fillStyle='rgba(255,255,100,0.8)';ctx.beginPath();ctx.arc(fx,0,6,0,Math.PI*2);ctx.fill();
                        for(let i=0;i<3;i++){ctx.fillStyle=`rgba(255,100,0,${0.3-i*0.1})`;ctx.beginPath();ctx.arc(fx-10-i*8,Math.random()*8-4,4,0,Math.PI*2);ctx.fill();}
                    } else if (charId === 'brawler') { // Power punch
                        ctx.fillStyle='rgba(255,102,0,0.6)';ctx.beginPath();ctx.arc(this.width/2+15,0,16+p*8,0,Math.PI*2);ctx.fill();
                        ctx.strokeStyle='#ff6600';ctx.lineWidth=3;ctx.beginPath();ctx.arc(this.width/2+15,0,20+p*10,0,Math.PI*2);ctx.stroke();
                    } else if (charId === 'archer') { // Charge arrow
                        ctx.strokeStyle=this.char.color;ctx.lineWidth=2;
                        ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(range*0.8,0);ctx.stroke();
                        ctx.fillStyle=this.char.color;ctx.beginPath();ctx.moveTo(range*0.8,-4);ctx.lineTo(range*0.8+10,0);ctx.lineTo(range*0.8,4);ctx.fill();
                    } else if (charId === 'dragon') { // Flame charge
                        for(let i=0;i<8;i++){const x=this.width/2+i*8;ctx.fillStyle=`rgba(255,${50+i*20},0,${0.6-i*0.06})`;ctx.beginPath();ctx.arc(x,Math.sin(i+p*10)*6,8-i*0.5,0,Math.PI*2);ctx.fill();}
                    } else if (charId === 'samurai') { // Dash slash
                        ctx.strokeStyle='rgba(204,51,51,0.8)';ctx.lineWidth=3;
                        ctx.beginPath();ctx.moveTo(0,-20);ctx.quadraticCurveTo(range*0.5,-10,range*0.7,0);ctx.stroke();
                        ctx.fillStyle='rgba(255,100,100,0.3)';ctx.beginPath();ctx.moveTo(0,-20);ctx.quadraticCurveTo(range*0.5,-10,range*0.7,0);ctx.quadraticCurveTo(range*0.5,10,0,20);ctx.fill();
                    } else if (charId === 'ghost') { // Dark bolt
                        ctx.fillStyle='rgba(136,85,204,0.5)';ctx.beginPath();ctx.ellipse(this.width/2+15,0,range*0.4,12,0,0,Math.PI*2);ctx.fill();
                        ctx.strokeStyle='rgba(170,136,238,0.7)';ctx.setLineDash([3,3]);ctx.beginPath();ctx.ellipse(this.width/2+15,0,range*0.5,16,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
                    } else if (charId === 'healer') { // Holy bolt
                        ctx.fillStyle='rgba(51,204,102,0.6)';ctx.beginPath();ctx.arc(this.width/2+range*0.3,0,14,0,Math.PI*2);ctx.fill();
                        ctx.fillStyle='rgba(255,255,200,0.8)';ctx.beginPath();ctx.arc(this.width/2+range*0.3,0,6,0,Math.PI*2);ctx.fill();
                    } else {
                        ctx.fillStyle='rgba(255,100,255,0.4)';ctx.strokeStyle=this.char.colorLight;
                        ctx.beginPath();ctx.ellipse(this.width/2+10,0,range*0.5,this.height*0.4,0,0,Math.PI*2);ctx.fill();ctx.stroke();
                    }
                } else if (at === 'dashAttack') {
                    ctx.fillStyle = this.char.color + '66'; ctx.strokeStyle = this.char.colorLight;
                    ctx.beginPath(); ctx.ellipse(this.width / 2, 0, this.width * 0.7, this.height * 0.35, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                } else {
                    // Default jab/strong - use character color
                    ctx.fillStyle = this.char.color + '66'; ctx.strokeStyle = this.char.colorLight;
                    ctx.beginPath(); ctx.arc(this.width / 2 + range * 0.3, 0, range * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    if (charId === 'samurai' || charId === 'fighter') { // Slash effect
                        ctx.strokeStyle=this.char.color+'aa';ctx.lineWidth=2;
                        ctx.beginPath();ctx.moveTo(5,-12);ctx.lineTo(this.width/2+range*0.4,8);ctx.stroke();
                    } else if (charId === 'brawler') { // Punch impact
                        ctx.strokeStyle='#ff6600';ctx.lineWidth=2;
                        for(let i=0;i<4;i++){const a=i/4*Math.PI*2;ctx.beginPath();ctx.moveTo(this.width/2+range*0.3+Math.cos(a)*10,Math.sin(a)*10);ctx.lineTo(this.width/2+range*0.3+Math.cos(a)*18,Math.sin(a)*18);ctx.stroke();}
                    } else if (charId === 'healer') { // Light rings
                        ctx.strokeStyle='rgba(119,238,153,0.5)';ctx.beginPath();ctx.arc(this.width/2+range*0.3,0,range*0.5+p*5,0,Math.PI*2);ctx.stroke();
                    }
                }
            }

            if (this.shieldActive) {
                const sa = 0.2 + (this.shieldHealth / 100) * 0.3, ss = 30 + (this.shieldHealth / 100) * 10;
                ctx.beginPath(); ctx.arc(0, 0, ss, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(100,200,255,${sa})`; ctx.fill();
                ctx.strokeStyle = `rgba(150,220,255,${sa + 0.2})`; ctx.lineWidth = 2; ctx.stroke();
            }

            ctx.restore();

            ctx.fillStyle = this.id === 0 ? '#ff4466' : '#4488ff';
            ctx.font = 'bold 14px Outfit'; ctx.textAlign = 'center';
            ctx.fillText(`P${this.id + 1}`, cx, this.y - 20);
            ctx.beginPath(); ctx.moveTo(cx, this.y - 14); ctx.lineTo(cx - 6, this.y - 8); ctx.lineTo(cx + 6, this.y - 8); ctx.closePath(); ctx.fill();
        }

        serialize() {
            return { x: this.x, y: this.y, vx: this.vx, vy: this.vy, damage: this.damage, stocks: this.stocks, facing: this.facing, grounded: this.grounded, jumpsLeft: this.jumpsLeft, invincible: this.invincible, hitstun: this.hitstun, attackState: this.attackState, attackTimer: this.attackTimer, shieldActive: this.shieldActive, shieldHealth: this.shieldHealth, dead: this.dead };
        }

        deserialize(s) {
            if (!s) return;
            this.x = s.x; this.y = s.y; this.vx = s.vx; this.vy = s.vy;
            this.damage = s.damage; this.stocks = s.stocks; this.facing = s.facing;
            this.grounded = s.grounded; this.jumpsLeft = s.jumpsLeft;
            this.invincible = s.invincible; this.hitstun = s.hitstun;
            this.attackState = s.attackState; this.attackTimer = s.attackTimer;
            this.shieldActive = s.shieldActive; this.shieldHealth = s.shieldHealth;
            this.dead = s.dead;
        }
    }

    // ---- Instances ----
    let player1 = null, player2 = null;
    let selectState = { p1Cursor: 0, p2Cursor: 1, p1Locked: false, p2Locked: false };

    // ---- Utilities ----
    function rectOverlap(x1, y1, w1, h1, x2, y2, w2, h2) { return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2; }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath(); ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
    }

    // ---- Particles ----
    function spawnParticle(x, y, color, size, vx, vy, life) { particles.push({ x, y, color, size, vx, vy, life, maxLife: life }); }

    function updateParticles() {
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.1; p.life--; p.vx *= 0.98;
            if (p.life <= 0) particles.splice(i, 1);
        }
    }

    function drawParticles(ctx) {
        for (const p of particles) {
            const a = p.life / p.maxLife; ctx.globalAlpha = a; ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    // ---- Stage Drawing ----
    function drawStage(ctx) {
        const cw = GAME_WIDTH, ch = GAME_HEIGHT;
        const skyGrad = ctx.createLinearGradient(0, 0, 0, ch);
        skyGrad.addColorStop(0, '#0a0a2e'); skyGrad.addColorStop(0.4, '#1a1a4e');
        skyGrad.addColorStop(0.7, '#2a1a3e'); skyGrad.addColorStop(1, '#0a0a1a');
        ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, cw, ch);

        for (let i = 0; i < 80; i++) {
            const sx = ((i * 7919 + 42) % cw), sy = ((i * 6271 + 42) % (ch * 0.6));
            ctx.fillStyle = `rgba(255,255,255,${0.3 + Math.sin(frameCount * 0.02 + i) * 0.2})`;
            ctx.beginPath(); ctx.arc(sx, sy, (i % 3 === 0) ? 1.5 : 0.8, 0, Math.PI * 2); ctx.fill();
        }

        ctx.globalAlpha = 0.08;
        for (let i = 0; i < 3; i++) {
            const ag = ctx.createLinearGradient(0, ch * 0.2 + i * 50, cw, ch * 0.3 + i * 50);
            ag.addColorStop(0, 'transparent');
            ag.addColorStop(0.3, ['#33ccff', '#66ff99', '#ff33cc'][i]);
            ag.addColorStop(0.7, ['#66ff99', '#ff33cc', '#33ccff'][i]);
            ag.addColorStop(1, 'transparent');
            ctx.fillStyle = ag;
            ctx.fillRect(0, ch * 0.15 + i * 40 + Math.sin(frameCount * 0.005 + i * 2) * 30, cw, 80);
        }
        ctx.globalAlpha = 1;

        const mp = STAGE.mainPlatform;
        ctx.shadowColor = '#4466ff'; ctx.shadowBlur = 20;
        const pg = ctx.createLinearGradient(mp.x, mp.y, mp.x, mp.y + mp.h);
        pg.addColorStop(0, '#334488'); pg.addColorStop(0.3, '#223366'); pg.addColorStop(1, '#112244');
        ctx.fillStyle = pg; roundRect(ctx, mp.x, mp.y, mp.w, mp.h, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(100,150,255,0.5)'; ctx.lineWidth = 2; roundRect(ctx, mp.x, mp.y, mp.w, mp.h, 6); ctx.stroke();
        ctx.fillStyle = '#ff4466'; ctx.fillRect(mp.x, mp.y, 4, mp.h);
        ctx.fillStyle = '#4488ff'; ctx.fillRect(mp.x + mp.w - 4, mp.y, 4, mp.h);
        ctx.shadowBlur = 0;

        for (const plat of STAGE.platforms) {
            ctx.shadowColor = '#6688cc'; ctx.shadowBlur = 10;
            const sg = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h);
            sg.addColorStop(0, '#445588'); sg.addColorStop(1, '#223355');
            ctx.fillStyle = sg; roundRect(ctx, plat.x, plat.y, plat.w, plat.h, 5); ctx.fill();
            ctx.strokeStyle = 'rgba(100,150,255,0.3)'; ctx.lineWidth = 1; roundRect(ctx, plat.x, plat.y, plat.w, plat.h, 5); ctx.stroke();
            ctx.shadowBlur = 0;
        }
    }

    // ---- HUD ----
    function updateDamageDisplay() {
        if (!player1 || !player2) return;
        const d1 = document.getElementById('p1Damage'), d2 = document.getElementById('p2Damage');
        d1.textContent = Math.floor(player1.damage); d2.textContent = Math.floor(player2.damage);
        [d1, d2].forEach((el, i) => {
            const dmg = i === 0 ? player1.damage : player2.damage;
            el.className = 'damage-value ' + (dmg < 50 ? 'damage-low' : dmg < 100 ? 'damage-mid' : dmg < 150 ? 'damage-high' : 'damage-critical');
        });
    }

    function updateStocksDisplay() {
        if (!player1 || !player2) return;
        ['p1Stocks', 'p2Stocks'].forEach((id, idx) => {
            const el = document.getElementById(id);
            const p = idx === 0 ? player1 : player2;
            el.innerHTML = '';
            for (let i = 0; i < MAX_STOCKS; i++) {
                const icon = document.createElement('div');
                icon.className = 'stock-icon' + (i >= p.stocks ? ' lost' : '');
                el.appendChild(icon);
            }
        });
    }

    function showAnnounce(text, duration = 120) {
        announceTimer = duration;
        const el = document.getElementById('announcer');
        el.textContent = text; el.className = 'battle-announcer show';
        el.style.background = 'linear-gradient(135deg, var(--accent-1), var(--accent-3))';
        el.style.webkitBackgroundClip = 'text'; el.style.webkitTextFillColor = 'transparent'; el.style.backgroundClip = 'text';
    }

    function hideAnnounce() { document.getElementById('announcer').className = 'battle-announcer'; }

    // ---- Game Flow ----
    function checkGameEnd() {
        if (player1.dead) endGame(2);
        else if (player2.dead) endGame(1);
    }

    function endGame(winner) {
        gameState = 'result';
        if (timerInterval) clearInterval(timerInterval);
        setTimeout(() => {
            hideAnnounce(); switchScreen('resultScreen');
            document.getElementById('resultTitle').textContent = 'GAME SET!';
            document.getElementById('winnerDisplay').innerHTML =
                `<span style="color:${winner === 1 ? 'var(--p1-color)' : 'var(--p2-color)'}">PLAYER ${winner} WIN!</span>`;
        }, 1500);
        showAnnounce('GAME SET!', 90);
        if (gameMode === 'online') sendWS({ type: 'game_event', event: { name: 'game_end', winner } });
    }

    function startBattle() {
        initCanvas();
        const cw = GAME_WIDTH, ch = GAME_HEIGHT;
        const groundY = STAGE.mainPlatform.y;
        const char1 = CHARACTERS[selectState.p1Cursor], char2 = CHARACTERS[selectState.p2Cursor];

        player1 = new Player(0, char1, cw * 0.35, groundY - char1.bodyH, {
            left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', attack: 'KeyF', special: 'KeyG', shield: 'KeyR'
        });
        player2 = new Player(1, char2, cw * 0.65 - char2.bodyW, groundY - char2.bodyH, {
            left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', attack: 'KeyK', special: 'KeyL', shield: 'Semicolon'
        });

        gameTimer = GAME_TIME; particles = []; frameCount = 0; shakeAmount = 0;
        updateDamageDisplay(); updateStocksDisplay();
        countdownTimer = 180; player1.hitstun = 180; player2.hitstun = 180;
        switchScreen('battleScreen'); gameState = 'battle';

        if (isMobile) document.getElementById('touchControls').style.display = 'flex';
    }

    function startTimer() {
        if (timerInterval) clearInterval(timerInterval);
        timerInterval = setInterval(() => {
            if (gameState !== 'battle' || countdownTimer > 0) return;
            gameTimer--;
            document.getElementById('gameTimer').textContent = gameTimer;
            if (gameTimer <= 0) endGame(player1.damage <= player2.damage ? 1 : 2);
        }, 1000);
    }

    function switchScreen(id) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(id).classList.add('active');
        if (id !== 'battleScreen') document.getElementById('touchControls').style.display = 'none';
    }

    // ---- Character Select ----
    function initCharacterSelect() {
        selectState = { p1Cursor: 0, p2Cursor: 1, p1Locked: false, p2Locked: false };
        const grid = document.getElementById('characterGrid');
        grid.innerHTML = '';

        CHARACTERS.forEach((char, i) => {
            const card = document.createElement('div');
            card.className = 'char-card'; card.id = `charCard${i}`;
            card.innerHTML = `<div class="char-card-icon" style="background:${char.color}22;border:2px solid ${char.color}44"><span>${char.emoji}</span></div><div class="char-card-name">${char.name}</div>`;
            card.addEventListener('click', () => {
                if (gameMode === 'online') {
                    if (onlinePlayerId === 0 && !selectState.p1Locked) { selectState.p1Cursor = i; sendWS({ type: 'select_char', charId: i, locked: false }); }
                    else if (onlinePlayerId === 1 && !selectState.p2Locked) { selectState.p2Cursor = i; sendWS({ type: 'select_char', charId: i, locked: false }); }
                } else {
                    if (!selectState.p1Locked) selectState.p1Cursor = i;
                }
                updateSelectUI();
            });
            grid.appendChild(card);
        });

        // Mobile: tap character to select & lock
        if (isMobile && gameMode !== 'online') {
            document.getElementById('selectInstruction').textContent = 'キャラをタップして選択 → もう一度タップで決定';
        } else if (gameMode === 'online') {
            document.getElementById('selectInstruction').textContent = 'キャラを選択 → タップ/クリックで決定';
        }

        document.getElementById('fightBtn').disabled = true;
        updateSelectUI();
    }

    function updateSelectUI() {
        document.querySelectorAll('.char-card').forEach((card, i) => {
            card.classList.remove('selected-p1', 'selected-p2', 'locked-p1', 'locked-p2');
            if (i === selectState.p1Cursor) card.classList.add(selectState.p1Locked ? 'locked-p1' : 'selected-p1');
            if (i === selectState.p2Cursor) card.classList.add(selectState.p2Locked ? 'locked-p2' : 'selected-p2');
        });
        updateCharPreview('p1', CHARACTERS[selectState.p1Cursor]);
        updateCharPreview('p2', CHARACTERS[selectState.p2Cursor]);
        document.getElementById('fightBtn').disabled = !(selectState.p1Locked && selectState.p2Locked);
    }

    function updateCharPreview(player, char) {
        document.getElementById(`${player}Name`).textContent = char.name;
        document.getElementById(`${player}Name`).style.color = char.color;
        const previewEl = document.getElementById(`${player}Preview`);
        previewEl.innerHTML = '';
        const mc = document.createElement('canvas'); mc.width = 160; mc.height = 180;
        const mctx = mc.getContext('2d'); previewEl.appendChild(mc);

        mctx.save(); mctx.translate(80, 100); mctx.scale(2.2, 2.2);
        mctx.fillStyle = char.color; mctx.strokeStyle = char.colorLight; mctx.lineWidth = 2;
        roundRect(mctx, -char.bodyW / 2, -char.bodyH / 2 + 10, char.bodyW, char.bodyH - 15, 8); mctx.fill(); mctx.stroke();
        mctx.beginPath(); mctx.arc(0, -char.bodyH / 2 + 5, 14, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
        mctx.fillStyle = '#ffffff'; mctx.beginPath(); mctx.arc(4, -char.bodyH / 2 + 3, 4, 0, Math.PI * 2); mctx.fill();
        mctx.fillStyle = '#1a1a2e'; mctx.beginPath(); mctx.arc(5, -char.bodyH / 2 + 3, 2.5, 0, Math.PI * 2); mctx.fill();
        mctx.restore();
        mctx.font = '32px serif'; mctx.textAlign = 'center'; mctx.fillText(char.emoji, 80, 35);

        const statNames = { power: 'パワー', speed: 'スピード', defense: '防御力', range: 'リーチ' };
        const statColors = { power: '#ff4466', speed: '#33ccff', defense: '#66ff99', range: '#ffcc00' };
        document.getElementById(`${player}Stats`).innerHTML = `<div style="color:${char.color};font-weight:700;margin-bottom:6px">${char.desc}</div>` +
            Object.entries(char.stats).map(([k, v]) => `<div class="stat-row"><span>${statNames[k]}</span><div class="stat-bar"><div class="stat-fill" style="width:${v * 10}%;background:${statColors[k]}"></div></div></div>`).join('');
    }

    function handleSelectInput() {
        if (gameMode === 'online') return; // Online select is handled via clicks

        // P1 keyboard
        if (!selectState.p1Locked) {
            if (justPressed('KeyA')) selectState.p1Cursor = (selectState.p1Cursor - 1 + CHARACTERS.length) % CHARACTERS.length;
            if (justPressed('KeyD')) selectState.p1Cursor = (selectState.p1Cursor + 1) % CHARACTERS.length;
            if (justPressed('KeyW')) selectState.p1Cursor = (selectState.p1Cursor - 3 + CHARACTERS.length) % CHARACTERS.length;
            if (justPressed('KeyS')) selectState.p1Cursor = (selectState.p1Cursor + 3) % CHARACTERS.length;
            if (justPressed('KeyF')) selectState.p1Locked = true;
        } else if (justPressed('KeyG')) selectState.p1Locked = false;

        // P2 keyboard
        if (!selectState.p2Locked) {
            if (justPressed('ArrowLeft')) selectState.p2Cursor = (selectState.p2Cursor - 1 + CHARACTERS.length) % CHARACTERS.length;
            if (justPressed('ArrowRight')) selectState.p2Cursor = (selectState.p2Cursor + 1) % CHARACTERS.length;
            if (justPressed('ArrowUp')) selectState.p2Cursor = (selectState.p2Cursor - 3 + CHARACTERS.length) % CHARACTERS.length;
            if (justPressed('ArrowDown')) selectState.p2Cursor = (selectState.p2Cursor + 3) % CHARACTERS.length;
            if (justPressed('KeyK')) selectState.p2Locked = true;
        } else if (justPressed('KeyL')) selectState.p2Locked = false;

        updateSelectUI();
    }

    // ---- Networking ----
    function connectWS(onReady) {
        if (ws && ws.readyState === 1) { if (onReady) onReady(); return; }
        const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
        ws = new WebSocket(`${protocol}//${location.host}`);

        ws.onopen = () => { console.log('WebSocket connected'); if (onReady) onReady(); };
        ws.onclose = () => {
            console.log('WebSocket disconnected');
            ws = null;
            if (gameState === 'lobby') {
                document.getElementById('lobbyStatusText').textContent = '接続が切れました。再接続してください。';
            }
        };
        ws.onerror = (e) => console.error('WebSocket error:', e);

        ws.onmessage = (e) => {
            let data;
            try { data = JSON.parse(e.data); } catch { return; }

            switch (data.type) {
                case 'room_created':
                    roomCode = data.code;
                    onlinePlayerId = data.playerId;
                    document.getElementById('lobbyStatus').style.display = 'block';
                    document.getElementById('roomCodeDisplay').style.display = 'block';
                    document.getElementById('roomCodeValue').textContent = data.code;
                    document.getElementById('lobbyStatusText').textContent = 'ルーム作成完了!';
                    document.getElementById('lobbyWaitText').style.display = 'block';
                    document.getElementById('createRoomCard').style.display = 'none';
                    document.getElementById('joinRoomCard').style.display = 'none';
                    break;

                case 'room_joined':
                    roomCode = data.code;
                    onlinePlayerId = data.playerId;
                    document.getElementById('lobbyStatusText').textContent = 'ルームに参加しました!';
                    document.getElementById('lobbyStatus').style.display = 'block';
                    document.getElementById('createRoomCard').style.display = 'none';
                    document.getElementById('joinRoomCard').style.display = 'none';
                    // Go to char select
                    setTimeout(() => { gameState = 'select'; switchScreen('selectScreen'); initCharacterSelect(); }, 1000);
                    break;

                case 'player_joined':
                    document.getElementById('lobbyWaitText').textContent = '対戦相手が見つかりました!';
                    setTimeout(() => { gameState = 'select'; switchScreen('selectScreen'); initCharacterSelect(); }, 1000);
                    break;

                case 'char_update':
                    if (data.playerId === 0) { selectState.p1Cursor = data.charId; selectState.p1Locked = data.locked; }
                    else { selectState.p2Cursor = data.charId; selectState.p2Locked = data.locked; }
                    updateSelectUI();
                    break;

                case 'both_ready':
                    document.getElementById('fightBtn').disabled = false;
                    if (onlinePlayerId === 0) {
                        // Host starts battle
                        setTimeout(() => { sendWS({ type: 'start_battle' }); startBattle(); }, 500);
                    }
                    break;

                case 'battle_start':
                    startBattle();
                    break;

                case 'remote_input':
                    remoteInputs = data.inputs || {};
                    break;

                case 'state_update':
                    // Guest receives authoritative state from host
                    if (onlinePlayerId !== 0 && data.state && player1 && player2) {
                        const p1s = data.state.p1, p2s = data.state.p2;
                        // Smooth interpolation for positions (no teleporting)
                        player1.x += (p1s.x - player1.x) * 0.5;
                        player1.y += (p1s.y - player1.y) * 0.5;
                        player2.x += (p2s.x - player2.x) * 0.5;
                        player2.y += (p2s.y - player2.y) * 0.5;
                        // Hard sync velocities and all critical state
                        player1.vx = p1s.vx; player1.vy = p1s.vy;
                        player2.vx = p2s.vx; player2.vy = p2s.vy;
                        player1.damage = p1s.damage; player1.stocks = p1s.stocks;
                        player1.dead = p1s.dead; player1.facing = p1s.facing;
                        player1.hitstun = p1s.hitstun; player1.invincible = p1s.invincible;
                        player1.grounded = p1s.grounded; player1.attackState = p1s.attackState;
                        player1.attackTimer = p1s.attackTimer;
                        player2.damage = p2s.damage; player2.stocks = p2s.stocks;
                        player2.dead = p2s.dead; player2.facing = p2s.facing;
                        player2.hitstun = p2s.hitstun; player2.invincible = p2s.invincible;
                        player2.grounded = p2s.grounded; player2.attackState = p2s.attackState;
                        player2.attackTimer = p2s.attackTimer;
                        shakeAmount = data.state.shake || 0;
                        updateDamageDisplay();
                        updateStocksDisplay();
                    }
                    break;

                case 'room_list':
                    displayRoomList(data.rooms || []);
                    break;

                case 'player_left':
                    showAnnounce('相手が退出', 120);
                    setTimeout(() => {
                        gameState = 'title'; switchScreen('titleScreen');
                        if (timerInterval) clearInterval(timerInterval);
                    }, 2000);
                    break;

                case 'error':
                    document.getElementById('lobbyStatusText').textContent = data.message;
                    document.getElementById('lobbyStatus').style.display = 'block';
                    break;
            }
        };
    }

    function sendWS(data) {
        if (ws && ws.readyState === 1) ws.send(JSON.stringify(data));
    }

    // Send local inputs + host sends state every 3 frames
    function sendOnlineInputs() {
        if (gameMode !== 'online' || !ws) return;

        const myPlayer = onlinePlayerId === 0 ? player1 : player2;
        const ctrl = myPlayer.controls;
        const inp = getPlayerInputs(ctrl, onlinePlayerId);
        const jp = getPlayerJustPressed(ctrl, onlinePlayerId);

        inp._jAttack = jp.attack;
        inp._jSpecial = jp.special;
        inp._jUp = jp.up;

        sendWS({ type: 'game_input', inputs: inp });

        // Host sends authoritative state every 3 frames
        if (onlinePlayerId === 0 && frameCount % 3 === 0 && player1 && player2) {
            sendWS({
                type: 'game_state',
                state: { p1: player1.serialize(), p2: player2.serialize(), shake: shakeAmount }
            });
        }
    }

    // ---- Room List ----
    function displayRoomList(roomsList) {
        const container = document.getElementById('roomList');
        if (!container) return;
        if (roomsList.length === 0) {
            container.innerHTML = '<p class="room-list-empty">ルームがありません。作成してください！</p>';
            return;
        }
        container.innerHTML = roomsList.map(r => 
            `<div class="room-item" data-code="${r.code}">
                <span class="room-item-host">🎮 ${r.hostName}</span>
                <span class="room-item-code">${r.code}</span>
                <span class="room-item-players">${r.playerCount}/2</span>
                <button class="btn btn-primary room-join-btn">参加</button>
            </div>`
        ).join('');
        container.querySelectorAll('.room-join-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const code = e.target.closest('.room-item').dataset.code;
                sendWS({ type: 'join_room', code, name: 'Player' });
            });
        });
    }

    function requestRoomList() {
        sendWS({ type: 'list_rooms' });
    }


    // ---- Fixed Resolution ----
    // Canvas pixel buffer is ALWAYS 1280x720 - CSS stretches to fill screen
    // This eliminates ALL mobile viewport/coordinate bugs
    function initCanvas() {
        CANVAS.width = GAME_WIDTH;
        CANVAS.height = GAME_HEIGHT;
        STAGE.init(GAME_WIDTH, GAME_HEIGHT);
    }

    // ---- Main Loop ----
    function gameLoop() {
        requestAnimationFrame(gameLoop);
        try {
            frameCount++;
            if (shakeAmount > 0) { shakeAmount *= 0.85; if (shakeAmount < 0.5) shakeAmount = 0; }

            if (gameState === 'select') handleSelectInput();

            if (gameState === 'battle') {
                if (countdownTimer > 0) {
                    countdownTimer--;
                    if (countdownTimer === 150) showAnnounce('3', 50);
                    else if (countdownTimer === 90) showAnnounce('2', 50);
                    else if (countdownTimer === 30) showAnnounce('1', 25);
                    else if (countdownTimer === 0) { showAnnounce('GO!', 40); player1.hitstun = 0; player2.hitstun = 0; startTimer(); }
                }
                if (announceTimer > 0) { announceTimer--; if (announceTimer <= 0) hideAnnounce(); }

                // Online: host runs physics, guest receives state
                const isHost = gameMode !== 'online' || onlinePlayerId === 0;
                if (isHost && player1 && player2) {
                    player1.update(player2);
                    player2.update(player1);
                }
                if (gameMode === 'online') sendOnlineInputs();

                updateParticles();

                CTX.save();
                if (shakeAmount > 0) CTX.translate((Math.random() - 0.5) * shakeAmount * 2, (Math.random() - 0.5) * shakeAmount * 2);
                drawStage(CTX);
                if (player1) player1.draw(CTX);
                if (player2) player2.draw(CTX);
                drawParticles(CTX);
                CTX.restore();
            } else {
                CTX.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
            }

            Object.assign(prevKeys, keys);
            Object.assign(prevTouch, touchState);
        } catch (err) { console.error('Game loop error:', err); }
    }

    // ---- Init ----
    function init() {
        initCanvas();
        setupTouchControls();

        // Try to lock orientation to landscape on mobile
        if (isMobile && screen.orientation && screen.orientation.lock) {
            screen.orientation.lock('landscape').catch(() => {});
        }

        // Prevent pull-to-refresh and bounce scroll on mobile
        document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
        document.addEventListener('gesturestart', (e) => e.preventDefault());

        // Title buttons
        document.getElementById('localBtn').addEventListener('click', () => {
            gameMode = 'local';
            gameState = 'select'; switchScreen('selectScreen'); initCharacterSelect();
        });

        document.getElementById('onlineBtn').addEventListener('click', () => {
            gameMode = 'online';
            gameState = 'lobby'; switchScreen('lobbyScreen');
            // Reset lobby UI
            document.getElementById('lobbyStatus').style.display = 'none';
            document.getElementById('roomCodeDisplay').style.display = 'none';
            document.getElementById('lobbyWaitText').style.display = 'none';
            document.getElementById('createRoomCard').style.display = '';
            document.getElementById('joinRoomCard').style.display = '';
            connectWS(() => requestRoomList());
        });

        document.getElementById('createRoomBtn').addEventListener('click', () => {
            sendWS({ type: 'create_room', name: 'Player' });
        });

        const refreshBtn = document.getElementById('refreshRoomsBtn');
        if (refreshBtn) refreshBtn.addEventListener('click', () => requestRoomList());

        document.getElementById('lobbyBackBtn').addEventListener('click', () => {
            if (ws) { ws.close(); ws = null; }
            gameState = 'title'; switchScreen('titleScreen');
        });

        // Character select: click to lock in online mode or mobile
        document.getElementById('characterGrid').addEventListener('click', (e) => {
            const card = e.target.closest('.char-card');
            if (!card) return;
            const idx = parseInt(card.id.replace('charCard', ''));

            if (gameMode === 'online') {
                if (onlinePlayerId === 0) {
                    if (selectState.p1Cursor === idx && !selectState.p1Locked) {
                        selectState.p1Locked = true;
                        sendWS({ type: 'select_char', charId: idx, locked: true });
                    } else if (!selectState.p1Locked) {
                        selectState.p1Cursor = idx;
                        sendWS({ type: 'select_char', charId: idx, locked: false });
                    }
                } else {
                    if (selectState.p2Cursor === idx && !selectState.p2Locked) {
                        selectState.p2Locked = true;
                        sendWS({ type: 'select_char', charId: idx, locked: true });
                    } else if (!selectState.p2Locked) {
                        selectState.p2Cursor = idx;
                        sendWS({ type: 'select_char', charId: idx, locked: false });
                    }
                }
            } else if (isMobile) {
                // Mobile local: P1 tap to select, tap again to lock
                if (!selectState.p1Locked) {
                    if (selectState.p1Cursor === idx) selectState.p1Locked = true;
                    else selectState.p1Cursor = idx;
                } else if (!selectState.p2Locked) {
                    if (selectState.p2Cursor === idx) selectState.p2Locked = true;
                    else selectState.p2Cursor = idx;
                }
            }
            updateSelectUI();
        });

        document.getElementById('fightBtn').addEventListener('click', () => {
            if (selectState.p1Locked && selectState.p2Locked) {
                if (gameMode === 'online' && onlinePlayerId === 0) sendWS({ type: 'start_battle' });
                startBattle();
            }
        });

        document.getElementById('rematchBtn').addEventListener('click', () => startBattle());
        document.getElementById('selectBtn').addEventListener('click', () => {
            gameState = 'select'; switchScreen('selectScreen'); initCharacterSelect();
        });

        // Note: room joining is now handled via room list buttons

        gameLoop();
    }

    init();
})();
