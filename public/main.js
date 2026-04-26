// --- APEX DRIVE: OPEN WORLD CORE ---
let scene, camera, renderer, composer;
let car, npcCars = [];
let keys = { w: false, a: false, s: false, d: false, space: false };
let speed = 0, angle = 0, gear = 'P';
let isCameraChase = true;
let cityGridSize = 20;
let blockSize = 100;

function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB);
    scene.fog = new THREE.Fog(0x87CEEB, 100, 500);

    camera = new THREE.PerspectiveCamera(60, window.innerWidth/window.innerHeight, 0.1, 1000);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.getElementById('game-container').appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0x404040, 1.5);
    scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(100, 200, 50);
    scene.add(dirLight);

    buildCity();
    createPlayerCar();
    createNPCs();

    document.getElementById('loading-screen').style.display = 'none';
    document.getElementById('hud').style.display = 'block';

    window.addEventListener('keydown', e => {
        if(keys.hasOwnProperty(e.key.toLowerCase())) keys[e.key.toLowerCase()] = true;
        if(e.key.toLowerCase() === 'c') isCameraChase = !isCameraChase;
    });
    window.addEventListener('keyup', e => {
        if(keys.hasOwnProperty(e.key.toLowerCase())) keys[e.key.toLowerCase()] = false;
    });

    animate();
}

function buildCity() {
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x3a5f0b });
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x888888 });

    // Ground
    const groundGeo = new THREE.PlaneGeometry(cityGridSize * blockSize, cityGridSize * blockSize);
    const ground = new THREE.Mesh(groundGeo, grassMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const roadWidth = 15;
    for (let x = -cityGridSize/2; x < cityGridSize/2; x++) {
        for (let z = -cityGridSize/2; z < cityGridSize/2; z++) {
            const px = x * blockSize;
            const pz = z * blockSize;

            // Roads (Grid)
            const hRoad = new THREE.Mesh(new THREE.PlaneGeometry(blockSize, roadWidth), roadMat);
            hRoad.rotation.x = -Math.PI/2;
            hRoad.position.set(px, 0.05, pz);
            scene.add(hRoad);

            const vRoad = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, blockSize), roadMat);
            vRoad.rotation.x = -Math.PI/2;
            vRoad.position.set(px, 0.06, pz);
            scene.add(vRoad);

            // Block buildings
            if(Math.random() > 0.3) {
                const bldgHeight = 20 + Math.random() * 80;
                const bldg = new THREE.Mesh(
                    new THREE.BoxGeometry(blockSize - roadWidth - 10, bldgHeight, blockSize - roadWidth - 10),
                    bldgMat
                );
                bldg.position.set(px + blockSize/2, bldgHeight/2, pz + blockSize/2);
                scene.add(bldg);
            }
        }
    }
}

function createPlayerCar() {
    car = new THREE.Group();
    const geo = new THREE.BoxGeometry(2, 1.5, 4.5);
    const mat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
    const body = new THREE.Mesh(geo, mat);
    body.position.y = 1;
    car.add(body);
    scene.add(car);
}

function createNPCs() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x0000ff });
    const geo = new THREE.BoxGeometry(2, 1.5, 4.5);
    
    for(let i=0; i<30; i++) {
        const npc = new THREE.Group();
        const body = new THREE.Mesh(geo, mat);
        body.position.y = 1;
        npc.add(body);
        npc.position.set(
            (Math.floor(Math.random() * cityGridSize) - cityGridSize/2) * blockSize,
            0,
            (Math.floor(Math.random() * cityGridSize) - cityGridSize/2) * blockSize
        );
        scene.add(npc);
        npcCars.push({ mesh: npc, speed: 10 + Math.random() * 10 });
    }
}

function updateHUD() {
    document.getElementById('speed-val').innerText = Math.abs(Math.floor(speed * 10));
    document.getElementById('gear-val').innerText = speed > 0 ? 'D' : (speed < 0 ? 'R' : 'P');
    
    // Compass
    const heading = ((car.rotation.y * 180 / Math.PI) + 360) % 360;
    const offset = (heading / 360) * 100;
    document.getElementById('compass-strip').style.transform = `translateX(${-offset}%)`;

    // Minimap (simple mock)
    const ctx = document.getElementById('minimap-canvas').getContext('2d');
    ctx.clearRect(0,0,220,220);
    ctx.fillStyle = 'red';
    ctx.beginPath();
    ctx.arc(110, 110, 5, 0, Math.PI*2);
    ctx.fill();
    
    // NPC Count
    let nearCount = 0;
    npcCars.forEach(npc => {
        if(npc.mesh.position.distanceTo(car.position) < 200) nearCount++;
    });
    document.getElementById('npc-count').innerText = nearCount;
}

function updatePhysics() {
    const acc = 0.5;
    const friction = 0.98;
    const maxSpeed = 30;

    if(keys.w) speed += acc;
    if(keys.s) speed -= acc;
    if(keys.space) speed *= 0.9;
    
    speed *= friction;
    if(speed > maxSpeed) speed = maxSpeed;
    if(speed < -maxSpeed/2) speed = -maxSpeed/2;

    if(Math.abs(speed) > 0.1) {
        if(keys.a) car.rotation.y += 0.05 * (speed/maxSpeed);
        if(keys.d) car.rotation.y -= 0.05 * (speed/maxSpeed);
    }

    car.position.x += Math.sin(car.rotation.y) * speed * 0.1;
    car.position.z += Math.cos(car.rotation.y) * speed * 0.1;

    // NPC Logic
    npcCars.forEach(npc => {
        npc.mesh.position.z -= npc.speed * 0.01;
        if(npc.mesh.position.z < -cityGridSize * blockSize / 2) {
            npc.mesh.position.z = cityGridSize * blockSize / 2;
        }
    });
}

function animate() {
    requestAnimationFrame(animate);
    
    updatePhysics();
    updateHUD();

    if(isCameraChase) {
        const chasePos = new THREE.Vector3(
            car.position.x - Math.sin(car.rotation.y) * 10,
            car.position.y + 4,
            car.position.z - Math.cos(car.rotation.y) * 10
        );
        camera.position.lerp(chasePos, 0.1);
        camera.lookAt(car.position);
    } else {
        camera.position.set(car.position.x, car.position.y + 50, car.position.z);
        camera.lookAt(car.position);
    }

    renderer.render(scene, camera);
}

init();
