# Decisiones

Detalles que el plan no fijaba. Se eligió siempre la opción más simple.

## Fase 1

- **Archivo abierto** significa que tiene una pestaña. VS Code mantiene documentos cerrados en memoria durante un rato, así que no sirven como señal.
- **Editado** significa editado dentro de VS Code. Si el archivo cambia en disco por Git (checkout, pull), el enemigo huye sin dar XP. Desde la 1.2.0, los cambios de otras herramientas dan XP asistida.
- **XP por debajo de 12 en la tirada:** 100 %. El redondeo es al entero más cercano (un error con 1 natural da 13).
- **Dos ventanas:** juega la que tiene el foco. La otra le cede el bloqueo en unos 4 segundos; si una ventana se cuelga, el bloqueo vence a los 10.
- **Los enemigos no se guardan.** Son el reflejo de los diagnósticos actuales y vuelven a nacer al abrir VS Code.
- **Los hashes de problemas** llevan una sal aleatoria propia de cada equipo, para que no se puedan adivinar.
- **Sin enemigos** el perro recupera 1 de vida por minuto. Al despertar de la siesta recupera toda la vida.
- **Bajo el nivel máximo** la XP sobrante pasa al nivel siguiente. En el nivel 20 ya no se gana XP.

## Fase 2

- **Habilidades sin jefe:** los enemigos comunes solo caen al resolver el problema, así que las habilidades de daño los marcan y su derrota da más XP. La marca no se acumula.
- **El inventario es común** a todas las clases; el equipo puesto es de cada una. Un objeto equipado reemplaza el atuendo de la clase en esa ranura.
- **Objeto repetido:** se cambia por 15 XP.
- **Talentos:** las mismas diez parejas para todas las clases. Los talentos y la subclase no se pueden rehacer.
- **Topes:** 50 % de reducción de enfriamiento y 60 % de esquivar.
- **La curación del Clérigo por tests** no tiene límite de tiempo; la XP sí.
- **Commits:** además del padre y la fecha (2 minutos), se exige la misma rama y que no haya merge. Si la rama quedó igual a su remoto se asume que fue un pull. No cuentan los merges ni `--amend`. Un `git merge --ff-only` local de una rama sin remoto con un único commit de hace menos de 2 minutos es indistinguible de un commit y sí cuenta.

## Fase 3

- **Después de un jefe**, los errores deben bajar de 10 antes de que aparezca otro. Así las habilidades no sirven para invocarlos sin fin.
- **"Si los errores llegan a cero, cae siempre":** la única excepción es que el último error desaparezca sin corregirse y se haya resuelto menos de la mitad (por ejemplo, al cerrar los archivos). Entonces el jefe se retira sin pagar.
- **El botín del jefe** sigue el mismo límite de una hora que su XP.
- **El jefe no se guarda.** Al reabrir VS Code vuelve si sigue habiendo 10 errores, con la vida completa.
- **Misiones:** la fecha decide las tres, así todas las ventanas coinciden. Cada una da 50 XP, que cuentan para el tope diario.
- **Fondos:** mazmorra con jefe, taberna durante la siesta y bosque el resto del tiempo.

## Fase 4

- **Modo concentración:** sin avisos, sonidos, animaciones ni ataques de enemigos. Tampoco avanza el daño con el tiempo a los jefes. La XP se sigue ganando.
- **Importar** pide confirmación solo si ya hay un perro. La partida anterior queda como respaldo hasta el siguiente guardado.
- **Sonidos:** el navegador de VS Code los bloquea hasta el primer clic o tecla en el panel.
- **Idioma:** la interfaz está solo en español, como pide el plan.

## Varios perros (1.1.0)

- **De cada perro:** nombre, pelaje, clases, objetos, efectos activos y siesta. **De la partida:** tope diario, límites antitrampa, contadores, misiones, logros y registro.
- **Máximo seis perros.** Solo gana XP el que está jugando. Despedir a uno pide confirmación, y no se puede despedir al que juega.
- La siesta avanza aunque el perro no esté jugando.

## XP asistida (1.2.0)

- **Mitad de XP** para lo que cambia en disco dentro de un archivo abierto. VS Code no dice qué herramienta fue, así que vale para cualquiera, no solo Claude.
- **Decide la última edición:** si el último cambio antes de resolver el problema fue tuyo, la XP es completa.
- **Solo se reduce la XP de la victoria y de guardar.** El daño a jefes, el botín, los contadores y las misiones no cambian. El límite de guardar por minuto es común.
- **Los cambios de Git** se reconocen por el reflog, que también registra `git stash`. `git restore` y `git stash pop` no dejan rastro ahí y sí cuentan.
- **No dan XP por modificar** los archivos de registro (`.log`) ni los que están fuera de la carpeta de trabajo.

## Tienda, racha y jubilación (1.3.0)

- **Los objetos repetidos** ya no dan 15 XP: dan croquetas según su rareza.
- **Las croquetas y la racha son de la casa**, no de cada perro. Las jubilaciones y los efectos comprados son de cada perro.
- **La oferta** son tres objetos que el perro no tiene, ordenados por la fecha. Al comprar uno entra el siguiente.
- **Las compras no se pierden** al cambiar de clase, a diferencia de los efectos de las habilidades.
- **Pelota del Olvido:** solo olvida los talentos de la clase actual. La subclase sigue siendo permanente hasta la jubilación.
- **Un día cuenta** al guardar, resolver un problema, pasar tests o hacer un commit, aunque ya no dé XP.
- **Descanso:** hasta dos días seguidos sin programar. Con tres, la racha vuelve a 1. El premio crece solo hasta el quinto día, para que perderla cueste poco.
- **Si el reloj retrocede**, la racha sigue a la nueva fecha sin pagar ese día.
- **La jubilación es por clase:** solo vuelve al nivel 1 la clase actual. El bono de XP vale para todas las clases del perro y sigue bajo el tope diario.

## Eliminar perros y clase fija (1.4.0)

Reemplaza lo dicho antes sobre cambiar de clase y sobre no poder despedir al perro que juega.

- **Eliminar al que juega** da el turno al primero que descansa. Si era el último, el panel vuelve a la creación. Las croquetas, la racha, las misiones y los logros se quedan en la casa.
- **La clase es fija** desde la creación, también al jubilarse. Las partidas que ya tenían varias clases guardan ese progreso, pero solo se juega con la activa.
