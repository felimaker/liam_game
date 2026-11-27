# 🎮 MATH OBBY 3D: 20 Reinos Matemáticos

![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black?logo=three.js)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6%2B%20Modules-f7df1e?logo=javascript&logoColor=black)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-CDN-38bdf8?logo=tailwindcss)
![Educación](https://img.shields.io/badge/Primaria-1%C2%B0%20a%203%C2%B0%20Grado-22c55e)

Videojuego educativo web en **3D** inspirado en los **Obbys y salas de escape de Roblox** y el estilo visual de **Minecraft**. Diseñado para que niños y niñas de **1°, 2° y 3° de Primaria** practiquen **sumas, restas, multiplicaciones e incógnitas** mientras superan obstáculos, derrotan monstruos, desbloquean herramientas y personalizan a su propio héroe.

---

## 📸 Capturas de Pantalla

### Menú Principal y Selector Dual (Minecraft / Roblox)
![Menú Principal de Math Obby 3D](screenshots/menu.png)

### Mapa de los 20 Reinos Matemáticos
![Mapa de 20 Mundos](screenshots/world-map.png)

### Taller de Héroe 3D (Personalización y Atributos)
![Taller de Héroe 3D](screenshots/character-studio.png)

---

## 🧠 Beneficios Educativos de Practicar Sumas, Restas y Multiplicaciones Jugando

1. **Aprendizaje Activo y Motivación Intrínseca:** Cada operación matemática tiene un propósito inmediato dentro del mundo 3D: abrir una puerta cerrada, conseguir una espada o pistola láser, o recuperar corazones de vida.
2. **Agilidad Mental Progresiva en Sumas y Restas:**
   - **1° Primaria (Mundos 1–6):** Dominio de sumas y restas básicas (`1` al `30`), fortaleciendo el cálculo mental sin usar los dedos y garantizando siempre resultados positivos.
   - **2° Primaria (Mundos 7–13):** Sumas y restas de dos cifras (`10` al `80`) combinadas con las primeras tablas de multiplicar (`×2, ×3, ×4, ×5, ×10`).
   - **3° Primaria (Mundos 14–20):** Operaciones hasta `200`, tablas completas del `2` al `10` e **incógnitas (`12 + [ ? ] = 25`)** que desarrollan el pensamiento algebraico temprano.
3. **Refuerzo Positivo y Tolerancia al Error:** El sistema de **5+ corazones** y checkpoints por sección permite equivocarse, aprender de inmediato y volver a intentarlo sin frustración.
4. **Coordinación Visomotora y Pensamiento Espacial:** Saltar entre plataformas 3D, orientarse en primera o tercera persona y administrar herramientas refuerza la atención y la lógica espacial.

---

## ✨ Características Principales

- **20 Mundos Temáticos Únicos:** Desde el *Reino de los Bloques Verdes* y el *Volcán de Lava Ardiente* hasta la *Estación Espacial Órbita-9* y la *Cumbre del Campeón Supremo*.
- **10 Secciones Cerradas y 21 Retos por Mundo:** Muros altos anti-salto y puertas selladas que solo se abren resolviendo operaciones matemáticas o usando la herramienta correcta.
- **Dos Vistas Seleccionables (`[V]`):**
  - ⛏️ **Versión Minecraft (1ra Persona):** Con ambos bracitos cúbicos visibles y la herramienta equipada en mano.
  - 🧱 **Versión Roblox (3ra Persona):** Cámara orbital viendo a tu personaje completo con su sombrero, capa/jetpack y animaciones.
- **Taller de Héroe 3D en Tiempo Real:** Personaliza estilo de cuerpo (*Minecraft* o *Roblox*), colores, sombreros (`👑 🪖 🥷 🏴‍☠️`), accesorios de espalda (`🦸 🚀 🪽`) y atributos RPG (`❤️ Vitalidad`, `⚡ Velocidad`, `🦘 Salto`, `⚔️ Fuerza`).
- **5 Herramientas Desbloqueables y Monstruos Móviles:**
  - `🗡️ Espada Láser`, `🔫 Pistola Energía`, `🔱 Lanzador de Lanzas` para derrotar monstruos patrullando.
  - `⛏️ Pico Diamante` y `🔑 Llave Maestra` requeridos específicamente para romper barreras de cristal y abrir cofres sellados.
- **Audio Procedural 100% Nativo:** Efectos de sonido sintetizados en tiempo real con la **Web Audio API** (sin archivos externos).
- **Base de Datos Local Lite:** Persistencia automática con **IndexedDB** (y respaldo en `localStorage`) para guardar mundos desbloqueados, estrellas, mejores tiempos y personaje.

---

## 🎮 Controles

| Tecla / Acción | Función |
| :--- | :--- |
| `W, A, S, D` o `Flechas` | Moverse |
| `Espacio` | Saltar |
| `Mouse` | Mirar / Apuntar |
| `E` | Interactuar con paneles, cofres y barreras |
| `Clic Izquierdo` o `F` | Atacar / Disparar herramienta equipada |
| `1` – `5` | Cambiar herramienta en la Hotbar |
| `V` | Cambiar entre Vista Minecraft (1ra) y Vista Roblox (3ra) |
| `R` | Volver al último Checkpoint |
| `ESC` | Pausar juego / Liberar cursor |

---

## 🚀 Cómo Ejecutarlo Localmente

Al usar ES6 Modules (`type="module"`), abre el proyecto mediante cualquier servidor HTTP local:

```bash
# Opción 1: Python 3
python -m http.server 8000

# Opción 2: Node.js
npx serve .
```

Luego abre en tu navegador: `http://localhost:8000`

---

## 📁 Arquitectura del Proyecto

```text
LiamGame/
├── index.html       # Interfaz (HUD, Mapa de 20 Mundos, Taller 3D, Teclado Numérico)
├── game.js          # Motor 3D, físicas AABB, combate, cámaras y bucle principal
├── levels.js        # Generador de 10 secciones cerradas y texturas procedurales con studs
├── character.js     # Personaje 3D (Minecraft/Roblox), bracitos 1ra persona, armas y monstruos
├── mathEngine.js    # Generador dinámico de sumas, restas, multiplicaciones e incógnitas
├── themes20.js      # Catálogo de los 20 reinos temáticos (1° a 3° Primaria)
├── audio.js         # Sintetizador procedural de audio con Web Audio API
├── storageDB.js     # Base de datos local ligera (IndexedDB + localStorage)
└── screenshots/     # Capturas de pantalla del juego
```
