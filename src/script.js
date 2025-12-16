import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import { Box3, Vector3, BoxHelper, ShaderMaterial, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial } from 'three'

// Canvas та Scene
const canvas = document.querySelector('canvas.webgl')
const scene = new THREE.Scene()

// Camera та Controls
const sizes = { width: window.innerWidth, height: window.innerHeight }
const camera = new THREE.PerspectiveCamera(75, sizes.width / sizes.height, 0.1, 10000)
camera.position.set(0, 50, 100)
scene.add(camera)
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true

// Renderer
const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.setSize(sizes.width, sizes.height)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

// Resize
window.addEventListener('resize', () => {
  sizes.width = window.innerWidth
  sizes.height = window.innerHeight
  camera.aspect = sizes.width / sizes.height
  camera.updateProjectionMatrix()
  renderer.setSize(sizes.width, sizes.height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
})



const ambientLight = new THREE.AmbientLight(0xffffff, 0.3) 
scene.add(ambientLight)

const directionalLight = new THREE.DirectionalLight(0xffffff, 1)
directionalLight.position.set(30, 50, 30);
directionalLight.castShadow = true;
scene.add(directionalLight)


// HDR карта
new RGBELoader().load('./sky/qwantani_moon_noon_puresky_4k.hdr', (texture) => {
    texture.mapping = THREE.EquirectangularReflectionMapping
    scene.environment = texture
    scene.background = texture
})

 // TextureLoader
const textureLoader = new THREE.TextureLoader();

const floorColorTexture = textureLoader.load('./Snow010A_1K-JPG/Snow010A_1K-JPG_Color.jpg');
const floorRoughnessTexture = textureLoader.load('./Snow010A_1K-JPG/Snow010A_1K-JPG_Roughness.jpg');
const floorNormalTexture = textureLoader.load('./Snow010A_1K-JPG/Snow010A_1K-JPG_NormalGL.jpg');
const floorDisplacementTexture = textureLoader.load('./Snow010A_1K-JPG/Snow010A_1K-JPG_Displacement.jpg');
const floorAOTexture = textureLoader.load('./Snow010A_1K-JPG/Snow010A_1K-JPG_AmbientOcclusion.jpg');

// Налаштування текстур
[floorColorTexture, floorRoughnessTexture, floorNormalTexture, floorDisplacementTexture, floorAOTexture].forEach(tex => {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 20);
});
floorColorTexture.colorSpace = THREE.SRGBColorSpace;

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200, 128, 128),
  new THREE.MeshStandardMaterial({
      map: floorColorTexture,
      aoMap: floorAOTexture,
      roughnessMap: floorRoughnessTexture,
      normalMap: floorNormalTexture,
      displacementMap: floorDisplacementTexture,
      displacementScale: 1,
      roughness: 0.6,
      metalness: 0.0,
      color: 0xaaaaaa
  })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = 0;
floor.geometry.setAttribute('uv2', floor.geometry.attributes.uv);

floor.receiveShadow = true;
scene.add(floor);



// Шейдер
const shaderMat = new ShaderMaterial({
  vertexShader: `
    uniform float time;
    varying vec2 vUv;
    void main(){
      vUv = uv;
      vec3 pos = position;
      pos.y += sin(uv.x*10.0 + time*2.0)*0.1;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos,1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    void main(){
      gl_FragColor = vec4(vUv.x*0.2, 0.8, vUv.y*0.2, 1.0);
    }
  `,
  uniforms: { time: { value: 0 } }
})

// Snowflakes Particles System
const particlesCount = 1000; 

const positions = new Float32Array(particlesCount * 3);
for (let i = 0; i < particlesCount * 3; i += 3) {
    positions[i] = (Math.random() - 0.5) * 200;  
    positions[i + 1] = Math.random() * 50 + 20; 
    positions[i + 2] = (Math.random() - 0.5) * 200; 
}

const particlesGeo = new THREE.BufferGeometry();
particlesGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

const snowTexture = new THREE.TextureLoader().load('./snowflake/48f719b649ba62702efe38ce2b7acc3c.png');

const particlesMat = new THREE.PointsMaterial({
    map: snowTexture,
    size: 1.5,          
    transparent: true,
    alphaTest: 0.1,
    depthWrite: true,
    blending: THREE.NormalBlending
});

const particles = new THREE.Points(particlesGeo, particlesMat);
scene.add(particles);

function animateParticles() {
    const positions = particlesGeo.attributes.position.array;

    for (let i = 0; i < positions.length; i += 3) {
        positions[i + 1] += Math.sin(clock.getElapsedTime() + i) * 0.01;

        positions[i] += Math.sin(clock.getElapsedTime() * 0.5 + i) * 0.02;
        positions[i + 2] += Math.cos(clock.getElapsedTime() * 0.5 + i) * 0.02;
    }

    particlesGeo.attributes.position.needsUpdate = true;
}


const gltfLoader = new GLTFLoader();
gltfLoader.load('/models/arc_de_triomphe_paris_with_texture/scene.gltf', (gltf) => {
    const model = gltf.scene;
    model.traverse((child) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });

    const box = new Box3().setFromObject(model);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    model.position.sub(center);
    const maxDim = Math.max(size.x, size.y, size.z);
    const scaleFactor = Math.max(40 / maxDim, 0.005);
    model.scale.setScalar(scaleFactor);
    model.position.y += (size.y * scaleFactor) / 2;
    scene.add(model);

    camera.position.set(0, size.y * scaleFactor * 2, maxDim * scaleFactor * 2);
    controls.target.set(0, (size.y * scaleFactor) / 2, 0);
    controls.update();
});

// Animation
const clock = new THREE.Clock();
function animate() {
    const elapsedTime = clock.getElapsedTime();
    shaderMat.uniforms.time.value = elapsedTime;

    animateParticles();       
    particles.rotation.y = elapsedTime * 0.05; 

    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
}
animate();
