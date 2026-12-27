# Salchicha RPG

Un perro salchicha en pixel art vive en tu barra lateral, sube de nivel mientras programas y pelea contra los errores de tu código.

![Frank, un pícaro, tira el d20 contra un goblin](docs/ataque.png)

## Cómo se juega

1. Abre el ícono del perro en la barra de actividad y crea tu salchicha: nombre, pelaje y clase.
2. Programa. Cada warning es un slime y cada error es un goblin.
3. Corrige el problema editando el archivo. El perro tira un d20 y ataca.

Con 10 errores aparece un jefe. Siempre cae si los corriges todos.

| Jefe | Personaje | Misiones | Tienda |
|---|---|---|---|
| ![Dragón Legacy](docs/jefe.png) | ![Equipo y stats](docs/personaje.png) | ![Misiones y logros](docs/misiones.png) | ![Provisiones y objetos en oferta](docs/tienda.png) |

### Qué da XP

| Acción | XP | Límite |
|---|---|---|
| Guardar un archivo con cambios | 5 | Una vez por minuto |
| Resolver un warning | 10 | El mismo problema, cada 10 minutos |
| Resolver un error | 25 | El mismo problema, cada 10 minutos |
| Tests aprobados | 40 | Cada 10 minutos |
| Commit nuevo | 50 | Cada 5 minutos |
| Misión diaria | 50 | Tres por día |
| Derrotar a un jefe | 200 | Una vez por hora |

El tope es de 1.500 XP al día. Cerrar o borrar un archivo con errores no da nada: el enemigo huye.

### Programar con Claude u otra herramienta

Lo que otra herramienta corrige o modifica en un archivo que tienes abierto en una pestaña da la mitad de XP. Los commits dan la XP completa. Los cambios que hace Git al mover archivos (checkout, pull, reset, stash) no cuentan. Se ajusta con `salchichaRpg.assistedXp`.

### Clases

| Clase | Pasiva | Habilidad (nivel 3) | Definitiva (nivel 10) |
|---|---|---|---|
| Guerrero | +20 % de daño a jefes | Torbellino Salchicha | Ladrido de Guerra |
| Mago | +15 % de XP al guardar | Bola de Fuego | Lluvia de Croquetas |
| Brujo | Daño con el tiempo a jefes | Diablillo Chihuahua | Pacto del Hueso Oscuro |
| Pícaro | Crítico con 19 o 20 | Mordida por la Espalda | Desaparecer |
| Clérigo | Se cura si pasan los tests | Lamido Sagrado | Milagro Perruno |

La clase se elige al crear el perro y no se puede cambiar. Para probar otra, adopta otro perro.

### Croquetas y tienda

Los objetos repetidos (5 a 150, según su rareza), los jefes (50) y la racha de días dan croquetas. En la pestaña **Tienda** se cambian por provisiones, objetos en oferta o la Pelota del Olvido, que permite elegir de nuevo los talentos del perro.

### Racha

Cada día que programas suma a la racha y da de 5 a 25 croquetas. Descansar hasta dos días seguidos no la rompe, así que el fin de semana es libre.

### Jubilación

En el nivel 20 puedes jubilar a tu salchicha desde **Personaje**. Vuelve al nivel 1 con la misma clase, sin talentos ni subclase, y gana 5 % de XP para siempre, hasta 25 % con cinco jubilaciones. La primera también da el pelaje dorado. Los objetos se conservan.

### Varios perros

El botón **Perros** permite adoptar hasta seis y elegir con cuál jugar. También permite eliminar a cualquiera, incluso al que está jugando. Cada uno tiene su clase, nivel y objetos. El tope diario, las misiones, los logros, las croquetas y la racha son compartidos.

## Comandos

Todos están en la paleta de comandos, bajo **Salchicha RPG**: abrir panel, usar habilidad, usar definitiva, cambiar de perro, modo concentración, exportar partida, importar partida y reiniciar partida.

## Ajustes

| Ajuste | Por defecto | Para qué sirve |
|---|---|---|
| `salchichaRpg.dailyXpCap` | 1500 | Tope de XP por día |
| `salchichaRpg.assistedXp` | mitad | XP por los cambios de Claude u otra herramienta: nada, mitad o completa |
| `salchichaRpg.notifications` | sí | Avisos de nivel y de jefes |
| `salchichaRpg.sounds` | no | Sonidos. Se activan tras el primer clic en el panel |
| `salchichaRpg.animations` | sí | Animar la escena. También se respeta el movimiento reducido del sistema |
| `salchichaRpg.focusMode` | no | Sin avisos, sonidos, animaciones ni ataques. La XP se sigue ganando |
| `salchichaRpg.testCommands` | `npm test`, `pytest`… | Comandos de terminal que cuentan como tests |

### Si los tests de la terminal no dan XP

VS Code solo informa del resultado de un comando si la terminal tiene integración de shell. En Windows, PowerShell la bloquea con su política por defecto. Alternativas: usar Git Bash o PowerShell 7 como terminal, o ejecutar los tests como tarea de VS Code del grupo `test`, que siempre funciona. También puedes permitir los scripts locales en PowerShell:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## Privacidad

No usa internet ni telemetría. La partida se guarda en tu equipo y no contiene código, rutas ni mensajes de error: cada problema se reduce a un hash con una sal aleatoria.

## Desarrollo

Requiere Node 22.18 o superior.

```sh
npm install
npm run build             # sprites, tipos, extensión y panel
npm test                  # reglas del juego
npm run test:ui           # panel en Edge o Chrome, tres temas a 250 px
npm run test:integration  # dentro de VS Code (lo descarga la primera vez)
npm run test:vscode       # una partida completa manejando VS Code
npm run package           # genera el .vsix
code --install-extension salchicha-rpg-1.4.0.vsix
```

El plan original está en [PLAN.md](PLAN.md) y las decisiones tomadas, en [DECISIONES.md](DECISIONES.md).

## Licencia

MIT
