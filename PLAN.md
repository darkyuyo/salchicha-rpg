# Salchicha RPG: extensión de VS Code

Construye una extensión de VS Code llamada **Salchicha RPG**. Un perro salchicha en pixel art vive en un panel lateral, elige una clase, sube de nivel mientras programo y pelea contra los errores de mi código. El tono mezcla humor perruno, MMORPG de fantasía y rol de mesa con dados.

## Cómo trabajar

- Implementa las fases en orden. No pases a la siguiente hasta cumplir los criterios de la actual.
- Al cerrar cada fase, compila, corre los tests y haz un commit local.
- Si falta un detalle menor, elige la opción más simple y anótala en `DECISIONES.md`.
- No publiques en el Marketplace ni subas nada a un remoto.
- Textos de la interfaz en español. Código e identificadores en inglés.
- Nombres, arte y enemigos originales. No uses nombres, logos, sprites ni textos de World of Warcraft o Dungeons & Dragons.

## Stack

- TypeScript estricto
- Extension host empaquetado con esbuild
- Webview con Vue 3 y Vite; la escena se dibuja en `<canvas>`
- Vitest para el motor y `@vscode/test-cli` para la integración
- `@vscode/vsce` para generar el `.vsix`

## Arquitectura

```text
src/
  engine/       Reglas puras del juego. Prohibido importar "vscode".
  extension/    Activación, comandos, guardado y listeners
  shared/       Tipos de mensajes entre extensión y webview
webview/        App Vue, canvas y animaciones
assets/         Atlas de sprites generados
scripts/        Generador de sprites
test/
```

- El motor recibe eventos (`FILE_SAVED`, `ENEMY_SPAWNED`, `ENEMY_DEFEATED`, `TESTS_PASSED`, `COMMIT_CREATED`, `TICK`) y devuelve el nuevo estado más una lista de efectos para animar.
- El azar y el reloj se inyectan, para que los tests sean deterministas.
- El extension host es la única fuente de verdad. El webview solo muestra el estado y envía acciones, y debe recuperarse si VS Code lo destruye al ocultarlo.
- El panel es un `WebviewViewProvider` en la Activity Bar, con CSP estricta, nonce y `localResourceRoots` acotado.

## Clases

El jugador elige nombre y clase al comenzar. Cada clase guarda su propio nivel, talentos y equipo; se puede cambiar de clase desde el panel sin perder progreso.

| Clase | Stat principal | Pasiva | Habilidad, nivel 3 | Definitiva, nivel 10 | Subclases, nivel 5 |
|---|---|---|---|---|---|
| Guerrero | Fuerza | +20 % de daño a jefes | Torbellino Salchicha: golpea a todos | Ladrido de Guerra: +50 % de daño por 60 s | Berserker Paticorto / Guardián del Sillón |
| Mago | Inteligencia | +15 % de XP al guardar | Bola de Fuego: gran daño a un objetivo | Lluvia de Croquetas: daño en área | Piromante / Cronomante |
| Brujo | Carisma | Aplica daño con el tiempo a jefes | Invoca un diablillo chihuahua por 60 s | Pacto del Hueso Oscuro: gasta vida por mucho daño | Maldiciones / Invocador |
| Pícaro | Destreza | Crítico con 19 o 20 | Mordida por la Espalda: crítico asegurado | Desaparecer: evita daño por 60 s | Asesino / Ladrón de Calcetines |
| Clérigo | Sabiduría | Se cura si pasan los tests | Lamido Sagrado: recupera vida | Milagro Perruno: revive y cura por completo | Luz / Protección |

- Stats: Fuerza, Destreza, Constitución, Inteligencia, Sabiduría y Carisma.
- El stat principal parte en 16, Constitución en 14 y el resto en 10.
- El stat principal sube 1 punto cada 4 niveles.
- Modificador: `floor((stat - 10) / 2)`.
- Vida máxima: `20 + nivel * (5 + modificador de Constitución)`.
- Las habilidades se usan con botones o comandos. Enfriamiento: 60 s la normal y 10 min la definitiva.

## Progresión

- Nivel máximo: 20. XP para el siguiente nivel: `round(100 * nivel ^ 1.5)`.
- Tope de 1.500 XP al día, configurable.
- Un talento a elegir entre dos en cada nivel par.
- El cuerpo se alarga 1 px cada 2 niveles.

| Acción | XP base | Límite |
|---|---|---|
| Guardar un archivo con cambios | 5 | Una vez por minuto |
| Resolver un warning | 10 | Reglas antitrampa |
| Resolver un error | 25 | Reglas antitrampa |
| Tests aprobados | 40 | Una vez cada 10 min |
| Commit nuevo | 50 | Una vez cada 5 min |
| Derrotar un jefe | 200 | Una vez por hora |

## Combate

- Warning = slime. Error = goblin. Con 10 errores o más aparece un jefe.
- Resolver un problema siempre derrota a su enemigo. Una tirada de d20 más el modificador principal define la calidad:
  - **1 natural:** el perro tropieza con sus orejas, pierde 2 de vida y recibe 50 % de XP.
  - **Total menor que 12:** XP normal.
  - **Total de 12 o más:** 125 % de XP.
  - **20 natural:** crítico, 200 % de XP y botín asegurado.
- La vida del jefe es `20 * errores iniciales`. Cada error resuelto le quita 20, más el daño de clase y habilidades. Si los errores llegan a cero, cae siempre.
- Mientras programo activamente, los enemigos hacen un ataque leve por minuto. No hay daño si estoy inactivo por más de 2 minutos.
- Con vida cero, el perro duerme 5 minutos y gana la mitad de XP. Nunca pierde nivel, XP ni objetos.
- Muestra el d20 rodando, los números de daño y un registro breve con humor.

## Detección de eventos

- **Errores:** `languages.onDidChangeDiagnostics` con debounce de 1,5 s. Identifica cada problema por un hash de URI, fuente, código y mensaje, contando duplicados. No uses la línea, porque se mueve al editar.
- **Aparición:** el enemigo nace solo si el problema dura 5 s, para ignorar errores a medio escribir.
- **Victoria:** solo cuenta si el documento sigue abierto y fue editado desde la aparición. Si el archivo se cerró o se borró, el enemigo huye sin dar XP.
- **Antitrampa:** el mismo hash no vuelve a dar XP por 10 minutos.
- **Tests:** tareas del grupo Test con código de salida 0. Además, usa la integración de shell de la terminal cuando exista para detectar comandos configurables como `npm test` o `pytest`.
- **Commits:** API de la extensión integrada de Git. Cuenta solo si el nuevo HEAD tiene como padre al HEAD anterior y es reciente, para excluir checkout y pull. Si Git no está disponible, el resto debe funcionar igual.

## Botín

- Rarezas: común, poco común, raro, épico y legendario. Probabilidades: 60, 25, 10, 4 y 1 %.
- Botín: 10 % al derrotar un enemigo; asegurado en críticos y jefes, y en jefes al menos raro.
- Ranuras: cabeza, cuerpo, arma y collar. El equipo se ve sobre el perro.
- Crea al menos 25 objetos con descripción graciosa. Ejemplos: Casco de Colador, Hueso de los Mil Merges, Capa del Viernes sin Deploy.

## Pixel art

- Lienzo de 64×32 px por cuadro, escalado con números enteros y sin suavizado.
- Define los sprites como matrices con paleta indexada y genera los PNG con un script reproducible. Nada de imágenes descargadas.
- Perro por capas: trasero, segmento central repetible, delantero, armadura, cabeza y arma. El segmento repetible permite alargarlo.
- Debe leerse claramente como salchicha: cuerpo largo, patas cortas, orejas caídas y hocico alargado. Colores a elegir: café, negro con fuego y crema.
- Cada clase debe distinguirse por su silueta, no solo por el color.

| Animación | Cuadros |
|---|---|
| Reposo, con movimiento de cola | 4 |
| Caminar | 6 |
| Atacar | 6 |
| Lanzar habilidad | 6 |
| Recibir daño | 2 |
| Dormir | 4 |
| Subir de nivel | 8 |

- Dibuja también slime, goblin, tres jefes, el diablillo chihuahua y fondos de bosque, mazmorra y taberna.
- Jefes: Hidra de Dependencias, Dragón Legacy y Liche del Null.
- Genera una hoja de vista previa, mírala y corrige lo que no se entienda antes de darla por lista.

## Interfaz

- **Creación:** nombre, color de pelaje y clase, con vista animada.
- **Principal:** escena, vida, XP, nivel, habilidades y registro.
- **Personaje:** stats, equipo, inventario y talentos.
- **Misiones:** tres diarias y logros.
- Barra de estado con clase, nivel y vida.
- Usa las variables de tema de VS Code. Debe funcionar en temas claro, oscuro y de alto contraste, y en paneles de 250 px de ancho.
- Navegación por teclado y respeto por `prefers-reduced-motion`.

**Comandos:** abrir panel, usar habilidad, usar definitiva, cambiar de clase, modo concentración, exportar partida, importar partida y reiniciar con confirmación.

**Ajustes:** tope diario de XP, notificaciones, sonidos (apagados por defecto), comandos de test, animaciones y modo concentración.

## Guardado, privacidad y rendimiento

- Guarda la partida en un JSON versionado dentro de `context.globalStorageUri`, con escritura atómica, respaldo y migraciones.
- Con varias ventanas abiertas, solo una otorga progreso a la vez, usando un bloqueo con vencimiento. Las demás muestran el estado.
- Sin telemetría ni acceso a internet. No guardes código, rutas ni mensajes de error en texto plano.
- Activa la extensión con `onStartupFinished`. No bloquees el editor.
- Pausa el canvas cuando el panel no esté visible y limita la animación a 12 cuadros por segundo.
- Agrupa los eventos para soportar proyectos con miles de diagnósticos.

## Fases y criterios

### Fase 1: jugable

Panel, creación de personaje, Guerrero, Mago y Brujo, sprites base, XP, niveles, d20, slimes, goblins y guardado.

- [ ] Creo un personaje, corrijo un error, veo el ataque y recibo XP.
- [ ] El progreso sigue ahí después de reiniciar VS Code.
- [ ] Cerrar un archivo con errores no da XP.
- [ ] Se genera un `.vsix` instalable.

### Fase 2: RPG completo

Pícaro, Clérigo, habilidades, definitivas, subclases, talentos, botín, equipo visible, tests y commits.

- [ ] Las cinco clases se sienten y se ven distintas.
- [ ] Cambiar de clase conserva el progreso de cada una.
- [ ] Un pull o un checkout no cuenta como commit.

### Fase 3: raids

Jefes, misiones diarias, logros y fondos.

- [ ] Con 10 errores aparece un jefe y siempre es posible vencerlo.
- [ ] Las misiones se renuevan según la fecha local.

### Fase 4: pulido

Sonidos generados por código, accesibilidad, exportar e importar, README con capturas, ícono, changelog y licencia.

- [ ] La extensión funciona en los tres tipos de tema y a 250 px.
- [ ] Una partida importada inválida se rechaza sin dañar la actual.

## Tests mínimos

Curva de XP, tope diario, tiradas 1 y 20, pasivas, enfriamientos, muerte, probabilidades de botín, antitrampa, duplicados de diagnósticos, migraciones y partida corrupta.

## Entrega

Al terminar, dame el `.vsix`, los comandos para compilar e instalar, el resultado de los tests y una lista honesta de lo que quedó pendiente o sin probar.

Empieza revisando la carpeta, muéstrame un resumen breve de cómo abordarás la fase 1 y ponte a construir.
