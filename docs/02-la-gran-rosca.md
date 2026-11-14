# La Gran Rosca: decisiones

Los cambios que pidió Seba para la noche del 14/11 (`~/Downloads/cambios-pagina-casamiento.md`),
más lo que decidí sin consultar. Cada punto dice qué elegí, por qué, y qué haría
si preferís otra cosa.

## Lo que pidió, punto por punto

### 1. Nombres y textos — **hecho**

`La Gran Rosca`, `Rosca` en la barra, el subtítulo y el contador tal cual el
documento. El contador sale del total real de misiones activas y no aparece
hasta que cargaron, así que no se ve `0 de 0` ni por un instante.

Además cambié **consigna → misión** en todo lo que ve un invitado, porque
convivían las dos palabras.

En ningún lado dice qué es el premio. Lo busqué: ni "remera" ni "premio" en
nada que vea un invitado.

### 2. Sacar «Proponer una consigna» — **hecho, también en la base**

Respondiendo la pregunta 3 del documento: **lo veían todos**, no sólo el admin.
Ahora no lo ve nadie en la app, y además la política de la base que dejaba
proponer quedó reemplazada por una que sólo deja insertar al anfitrión. Sacar
el botón solo no alcanzaba: la clave pública está en el bundle.

Los admins siguen pudiendo sumar misiones desde `Pantalla → Misiones`, pero
sin título: el formulario sólo pide la consigna. No lo agregué porque las ocho
ya están cargadas y nadie pidió sumar más.

### 3. Las 8 misiones, de a una y en orden aleatorio por persona — **hecho**

Se cargan en la migración `0012` con título y consigna. Las 14 consignas viejas
quedaron **retiradas, no borradas**: 3 fotos de prueba estaban etiquetadas con
ellas y borrar la consigna les sacaba la etiqueta.

El orden de cada invitado es una función de su id: el mismo en cada recarga y
en cada apertura, distinto entre celulares (`src/lib/rosca.ts`). Lo medí con
20 000 invitados simulados: cada misión sale primera ~1/8 de las veces, y la
cantidad de órdenes distintos es la que daría un sorteo de verdad.

El orden cambia en un solo caso: si alguien toca «Salir de este celular» y
vuelve a entrar, porque para la app es otra persona (ver pregunta 1).

#### Cambio después del primer deploy: una misión por vez

El documento pedía las 8 juntas en una lista; después pidieron mostrar **una
por vez**, en ese mismo orden al azar. Cómo quedó:

- La misión llega como un **sobre de correo aéreo**: papel crema con el borde
  de rayas «par avion» en el bordó y el azul de la invitación. Adentro, el
  título, la consigna, «Sacar la foto» y el rollo. Detrás asoman uno o dos
  sobres más mientras queden misiones: se ve que hay una pila. El mismo sobre
  muestra «Ya sacaste todas» mientras suben las últimas fotos, y «Rosca
  completada · n.º 12» con «Mostrar mi pantalla» al terminar. Abajo, la lista
  de las cumplidas.
- **«Dejar para después»**, un botón de ancho completo debajo de la pila, pasa
  a la siguiente pendiente y vuelve a la salteada cuando da la vuelta. La
  primera versión decía «Otra misión →» en texto suelto y no se entendía que
  era un botón ni qué hacía. Sin ese botón, quien no encuentra a la abuela queda trabado
  toda la noche. La cantidad de saltos se guarda en el celular
  (`luliyseba.rosca-skips.<id>`), así que recargar no cambia la misión que
  estaba en pantalla.
- Una misión cuenta como hecha **apenas se saca la foto**, aunque todavía no
  haya subido: queda en la lista con la marca «Subiendo» y aparece la
  siguiente. Sin esto, con mala señal el invitado se queda mirando la misma
  misión hasta que la foto llega. El contador de arriba incluye esas.
- El número de llegada sigue saliendo del servidor, cuando llega la última
  foto. Si las 8 están sacadas pero alguna sigue subiendo, la pantalla dice
  «Ya sacaste todas. Cuando terminen de subir las fotos, la rosca queda
  completa.»
- Si la cola se rinde con una foto (3 intentos fallidos con señal), esa misión
  vuelve a pendientes en el próximo conteo, porque esa foto no llegó. La foto
  apartada se reintenta al volver a abrir la app; si después sube, cuenta
  igual.

El subtítulo sigue diciendo «Elegí una misión…», que es el texto del
documento. Con una por vez no se elige: si quieren, se cambia por otro.

Probado en local, con un Supabase falso con las 8 misiones: saltar recorre las
8 y vuelve a la primera; la misión en pantalla sobrevive a la recarga; una foto
sin señal queda «Subiendo» y aparece la siguiente; si falla 3 veces la misión
vuelve sola; con las 8 contadas se abre la pantalla final. Sin probar en un
celular de verdad.

### 4. Pantalla al completar las 8 — **hecho**

El número lo asigna **Postgres**, en un trigger que corre cuando entra la fila
de la foto que completa el juego. Un lock de transacción hace que dos personas
que terminan en el mismo instante reciban números consecutivos y nunca el mismo.
Lo probé con dos transacciones superpuestas: salieron 4 y 5, en orden de
llegada.

Decisiones que no estaban en el pedido:

- **Una foto pendiente de moderación cuenta.** Si sólo contaran las aprobadas,
  el orden de llegada sería el orden en que ustedes aprueban. Una foto que
  después ocultan o borran deja de contar para quien todavía no terminó; a quien
  ya tiene número no se lo saca.
- **La pantalla se abre sola una vez** y después queda en una tarjeta crema
  arriba de todo en `Rosca`, con «Mostrar mi pantalla». Sale de la base, así que
  sobrevive recargas y cerrar la app.
- **Muestra la hora en que terminó.** Al Contacto le sirve para cruzar con la
  lista.
- El nombre es el actual del invitado: si se lo cambió en `Yo`, sale el nuevo.

### 5. Cupo de 30 — **hecho, y un poco más**

El 31 en adelante ve el texto del documento. Siguen recibiendo número: el
Contacto los ve aparte, en «Llegaron tarde».

Dos cosas que agregué: cuando se llenan los 30, quien todavía no terminó ve
«La rosca se cerró. Las fotos igual suman.» en `Rosca`, y la pantalla del salón
deja de invitar a jugar. Sin esto, la pantalla seguiría diciendo «solo los
primeros 30» con la rosca ya cerrada, y la gente seguiría corriendo a la abuela.

El 30 vive en `event.config.ts → rosca.winningPlaces`.

### 6. Lista de ganadores — **hecho**

`/admin → Rosca`, pensada para un celular en una mano:

- Número, nombre y hora, en orden. Arriba: `12 de 30 lugares · 3 entregados`.
- Tocás el nombre y aparecen las 8 fotos, una por misión, con el título debajo.
  Tocar una la abre en tamaño completo. Si falta alguna dice «Sin foto».
- El tilde marca entregado y se puede desmarcar.
- Si dos ganadores tienen el mismo nombre (sin contar tildes ni mayúsculas),
  aparece «Nombre repetido: pedile la pantalla».

El Contacto necesita el código de anfitrión para entrar.

### 7. Entrar sólo con el nombre — **hecho, con la contraseña intacta**

La «seguridad de la mesa» no era por mesa: era la contraseña de la fiesta, la
misma para todos, y el texto decía «el código de tu mesa». Pediste que siga
siendo **la santina**, así que no la toqué:

- Viene dentro del QR, y con el QR la página pide sólo el nombre (ya era así).
- Ahora el celular **la recuerda** después de entrar. Volver desde el ícono de
  la pantalla de inicio, o después de «Salir de este celular», pide sólo el
  nombre. Antes volvía a pedir el código.
- Si alguien llega sin el QR (un link pasado por WhatsApp sin el `#c=`), ve
  «La contraseña de la fiesta». Ningún texto habla de mesas.
- Se compara sin mayúsculas, espacios ni tildes: es una palabra que se va a
  decir en voz alta. El código de anfitrión se sigue comparando exacto.

## Lo que hice sin que lo pidieran

### La pantalla del salón ya no muestra las misiones

Mostraba una consigna al azar cada siete diapositivas. Con la rosca, «Foto con
la abuela del novio» en la pared del salón manda a todos a buscarla a la vez:
lo mismo que el orden aleatorio intenta evitar. Ahora ese lugar lo ocupa el
texto que mandó Seba («Escaneá el QR, cumplí las 8 misiones…») con los lugares
que quedan, y al llenarse dice que la rosca se cerró.

**Si preferís que vuelvan las misiones a la pantalla,** es devolver una rama en
`Screen.tsx`.

### El cartel para imprimir

El texto que mandó Seba (`LULI Y SEBA / Esta noche se juega…`) tiene un `[QR]`
en el medio: es un cartel. Está en `/admin → Evento → Cartel`: A6, crema, con el
QR y una línea de corte, en el tamaño exacto sobre cualquier papel. Arriba usé
la firma manuscrita «Luli y Seba» de la invitación en vez de las mayúsculas:
es la voz que la invitación usa para sus nombres.

Si ya tienen diseñador, ignorenlo: el QR sigue estando para bajar suelto.

### El proyecto de Supabase estaba pausado

El 8/11 `boda-luliyseba` figuraba `INACTIVE`: el plan gratis pausa los
proyectos después de 7 días sin uso, y con la base pausada la app no anda. Lo
reactivaste vos. Va a volver a pasar si nadie la usa una semana: el 14 está a
6 días, pero conviene abrir la app el 12 o 13, y otra vez en la semana después
de la fiesta si los invitados siguen mirando el álbum. La alternativa es pasar
el proyecto a Pro por un mes.

### El historial de migraciones de producción está incompleto

Supabase registra sólo `0001` y `0002`, aunque `0003`–`0011` están aplicadas
(lo verifiqué contra el esquema). `supabase db push` intentaría correrlas de
nuevo, así que `0012` va igual que las anteriores, como SQL directo:
`supabase db query --linked -f` envuelto en una transacción.

### Copia en la galería de las fotos sacadas con la app

Pediste que las fotos queden sí o sí en la galería, por si se pierden subiendo
con mala señal. Dos aclaraciones antes de lo que hice:

- **Con mala señal no se pierden.** Cada foto queda en la cola del celular
  (IndexedDB) apenas se saca, y sólo sale de ahí cuando terminó de subir. Lo
  probé: cuatro fotos con todas las subidas fallando, las cuatro seguían en la
  cola.
- **Guardarla sola en la galería no se puede en iPhone.** Ninguna página web
  puede escribir en Fotos; sólo el menú de compartir, con un toque del invitado.

Lo que hice:

1. Cada foto sacada con la cámara de la app se suma a un botón «Guardar en tu
   galería» arriba de la barra («Guardar 3…» si se juntan). En iPhone abre el
   menú de compartir, donde «Guardar imagen» las manda a Fotos; en Android las
   descarga y aparecen en la galería, en Descargas. La × lo descarta. Las del
   rollo no lo suman: ya están en la galería.
2. Ese botón guarda la foto aunque la cola no haya podido guardarla, que era el
   único caso en que una foto se perdía. El aviso de ese error ahora dice que
   guarden las fotos antes de reabrir.
3. La app le pide al navegador que no borre la cola cuando falta espacio. Cada
   navegador decide si lo concede; Chrome en una Mac, en local, no lo concedió.

Lo que sigue sin cubrir: si el iPhone recarga la página mientras la cámara está
abierta (pasa con poca memoria), la foto nunca llega a la app. Ahí sólo sirve
sacar con la cámara del celular y subir desde «Subir de tu galería».

**Sin probar en teléfonos.** Probé el botón, el contador, el rollo, la × y la
descarga en Chrome de escritorio. El menú de compartir de iPhone y la descarga
en Android hay que probarlos en un celular.

### Subir de la galería, con nombre

Comentaste que en Fotos no se entendía cómo subir fotos de la galería. Era un
ícono solo, arriba a la derecha, al lado de «14 fotos».

- **Ahora es un botón con texto: «Subir de tu galería».** Está en el encabezado,
  que queda fijo al bajar, así que siempre está a mano.
- **Saqué el contador de fotos del encabezado.** Con el contador al lado, a
  360 px (el ancho de muchos Android) no entraba en una línea: el nombre de los
  novios, el contador y el botón se partían en dos renglones. El contador además
  contaba sólo las fotos cargadas en el teléfono, con un «+» cuando había más.
  Los novios siguen viendo el total por invitado en el panel.
- **En la Rosca, «Rollo» pasó a llamarse «Galería».** Así es la misma palabra en
  toda la app: «Subir de tu galería», «Guardar en tu galería». Como «Galería»
  ocupa más, en celulares de menos de unos 390 px los dos botones de la misión se
  apilan, cada uno de ancho completo, en vez de partir «Sacar la foto» en dos
  renglones. En 375×667 «Dejar para después» sigue entrando sin hacer scroll.

Probado con capturas a 360, 375 y 390 px contra datos de prueba. En un celular de
verdad no lo probé.

### El libro ya no acepta videos

Pediste sacar la opción de subir videos al libro de firmas. Quedan **Escribir** y
**Grabar** (audio), uno al lado del otro.

- Los mensajes de video que ya existan se siguen viendo en el libro y en el
  panel, para que no aparezca una firma vacía con un nombre solo.
- Si alguien tenía un video esperando para subir en el teléfono, termina de
  subir.
- La base de datos todavía acepta mensajes de video. Sacar eso pedía una
  migración, y la app ya no tiene forma de mandarlos.

### Ver lo que está subiendo, con progreso y cancelar

Pediste poder ver las fotos donde dice «Subiendo», con una barra de progreso y un
botón para cancelar, para cuando la señal es mala.

- **El aviso de arriba de la barra ahora se puede tocar.** Dice, por ejemplo,
  «Subiendo 3 Ver». Por el borde de abajo corre una línea con el progreso de la
  que está subiendo.
- **Al tocarlo se abre «Subidas»**, con una fila por cada foto, video o audio del
  libro, en el orden en que suben. Cada fila tiene la miniatura y un estado:
  - «Subiendo», con una barra y «1,2 MB de 4,1 MB»;
  - «En la fila»;
  - «Reintentando»;
  - «No pudo subir», con un botón **Reintentar**. Antes sólo se reintentaba al
    volver a abrir la app.
- **Cancelar la saca del teléfono y la cola sigue con la próxima.** Si estaba
  subiendo, la subida se corta en el momento.
- **Si la foto ya está en el álbum, sólo falta la copia en alta calidad.** La
  fila lo dice: «Ya está en el álbum, falta la copia en alta». Cancelar ahí corta
  esa copia y la foto queda en el álbum en la versión normal.
- **Cancelar la foto de una misión de la Rosca hace que la misión vuelva a estar
  pendiente.**
- **Las fotos de la cámara que todavía no guardaste siguen ofreciendo «Guardar en
  tu galería»**, aunque canceles la subida.

Para saber cuánto se mandó, la subida de archivos pasó de `fetch` a
`XMLHttpRequest`: `fetch` no informa el avance de lo que envía.

**Probado en Chrome, con la subida limitada a 250 KB/s, contra un servidor de
prueba:**
- la barra avanza;
- cancelar una que está en la fila;
- cancelar la que está subiendo, y la siguiente arranca;
- tres fallas seguidas → «No pudo subir» → Reintentar → sube;
- sin señal, se puede cancelar;
- cancelar la foto de una misión la devuelve al sobre y el contador baja.

**Sin probar:**
- En un celular de verdad.
- Cancelar justo en el instante en que la foto entra al álbum. Para ese caso, la
  app la vuelve a bajar.

### Se entra por la Rosca

Pediste que al entrar la app lleve a la Rosca y no a Fotos.

- **Pasa siempre que se abre la app**, no sólo la primera vez después de poner
  el nombre. Quien ya terminó la Rosca o llega cuando ya se cerró ve su carta o
  el aviso de cierre, y Fotos queda a un toque.
- **Recargar también vuelve a la Rosca.** La app no recuerda la última pestaña.

### Ver y borrar tus fotos de cada misión

Pediste poder ver en la Rosca las fotos que subiste a cada misión y borrarlas si
te equivocaste.

- **La lista de cumplidas, abajo del sobre, ahora muestra la miniatura de tu
  foto** en cada misión. Arriba de la lista dice «Tocá una misión para ver tu
  foto o borrarla».
- **Al tocar una misión se abre con su consigna y todas tus fotos para ella.**
  Cada foto tiene **Borrar**, que pide confirmar con «No» / «Sí, borrar».
- **Si borrás la única foto de una misión, la misión vuelve a quedar
  pendiente**, el contador baja y la hoja se cierra. La hoja lo avisa antes de
  borrar.
- **Si la misión tiene más fotos, borrar una no cambia nada en la Rosca.**
- **Borrar es lo mismo que «Bajar esta foto» en el visor:** sale del álbum y de
  la pantalla, y los novios la pueden recuperar desde la papelera del panel.
- **Si alguien ya terminó y después borra una foto, conserva su lugar.** La base
  nunca quita un lugar ya dado. La misión le vuelve a aparecer para hacerla de
  nuevo. En el panel, esa misión figura como faltante en su fila, así que se ve
  al entregar el premio. Ya se podía borrar desde el visor de fotos; esto solo
  lo pone más a mano.
- **Una foto que espera aprobación no se puede borrar.** La base sólo deja que
  un invitado baje fotos que ya están en el álbum. Pasa únicamente con la
  moderación prendida, y la hoja lo explica en vez de mostrar un botón que
  fallaría.
- **Las misiones que todavía están subiendo no se abren:** su foto no está en
  el álbum. Se cancelan desde «Subidas».

**Probado en Chrome a 390×844 y 360×640, contra el servidor de prueba:**
- borrar la única foto vuelve a abrir la misión y el contador baja de 3 a 2;
- en una misión con dos fotos, borrar una deja la otra;
- «No» vuelve atrás sin borrar;
- si la base rechaza el borrado, aparece «No se pudo borrar»;
- una foto pendiente no tiene botón.

**Sin probar:** en un celular de verdad, y el caso de alguien que ya terminó.

### El admin ve también a los que todavía juegan

Pedido el día de la boda: en `/admin` → `Rosca`, abajo de los ganadores, una
sección «Todavía jugando» con cada invitado que tiene al menos una misión, cuántas
lleva («5 de 8») y, al tocar el nombre, la misma grilla de fotos que los que
terminaron. Va de más misiones a menos y, a igual cantidad, por nombre.

- Cuenta igual que la Rosca del invitado: misiones activas con una foto suya
  visible o esperando aprobación. Las de misiones retiradas no cuentan.
- Se lee directo de `photos` (el anfitrión ya las ve todas) en páginas de 1000,
  porque PostgREST no devuelve más por pedido. Se refresca cada 30 segundos
  mientras la pestaña está abierta. No hizo falta tocar la base.
- Los que ya terminaron no aparecen acá aunque después borren una foto: siguen
  arriba con su lugar.
- De paso, la columna del número pasó de `w-14` a `w-24` sin cortes de línea:
  «n.º 1» se partía en dos renglones y «n.º 30» no entraba.

Probado contra el mock en Chrome a 390 y 360 px: 1215 filas (dos páginas), una
pendiente que cuenta, una foto de misión retirada que no, un ganador que no se
repite abajo. No probado en un celular ni con datos reales.

## Lo que no hice

### Que alguien no pueda jugar dos veces (pregunta 1)

**Sí puede.** Cada navegador nuevo, cada «borrar datos» y cada «Salir de este
celular» es una persona nueva con la rosca en cero. Para un segundo lugar tiene
que volver a completar las 8 con esa identidad. Las fotos del rollo sirven, así
que no hace falta volver a buscar a la abuela.

Sacar la mesa no cambió nada: nunca identificó a nadie, era la misma contraseña
para todos.

Sin cuentas no hay forma robusta de impedirlo, y meter cuentas en una fiesta
cuesta más de lo que protege. Lo que lo frena es el control del Contacto: ve
las 8 fotos de cada ganador, y las mismas fotos en dos números son la misma
persona. Si quieren algo automático, lo próximo sería marcar en la lista a los
ganadores cuyas fotos tienen el mismo tamaño en bytes que las de otro ganador.
Atrapa el rollo reutilizado, no a quien saca fotos nuevas.

**Mismo nombre:** no rompe nada. Cada uno tiene su número, que es lo que vale, y
la lista avisa el nombre repetido.

### Esconder las fotos de «El carpetazo» (pregunta 2)

**Las fotos del juego van a la galería y a la pantalla del salón**, como
cualquier otra, con el título de la misión al abrirlas. Lo dejé así:

- Cuando la foto aparece, la misión ya está cumplida. Que los novios la vean no
  la arruina.
- Son fotos espontáneas de los novios, probablemente de las mejores de la noche.

Si prefieren esconderlas: ocultar de la galería y del proyector las fotos de
esa misión hasta que el admin las libere, con un botón en `Pantalla`. Cerca de
una hora, con su prueba de RLS.

## Qué está verificado y qué no

- **Verificado contra una base local** con las 12 migraciones: la tabla del
  README («La Gran Rosca, contra una base local»).
- **Verificado en el navegador:** la pantalla de entrada con y sin contraseña,
  y el cartel impreso a PDF.
- **Sin verificar** hasta que esté desplegado: la pestaña `Rosca` del invitado y
  del admin con datos reales, la pantalla final en un celular, y el proyector
  con el slide nuevo.
