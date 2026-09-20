# Decisiones de las fases 2 y 3

Las tomé sin consultar, como pediste. Cada una dice qué elegí, por qué, y qué
haría si preferís lo contrario. Nada de esto es difícil de dar vuelta.

## Tus tres sugerencias

### Likes que hacen volver la foto a la pantalla — **hecho**

Cada corazón le compra a la foto `1.5` entradas extra en el sorteo del carrusel
(`event.config.ts → screen.likeWeight`). Una foto con diez corazones sale
dieciséis veces más seguido que una sin ninguno.

Dos cosas que no son obvias:

- **Las fotos recién subidas siguen teniendo prioridad absoluta.** Una foto de
  hace treinta segundos va antes que la más querida de la noche. La gente mira
  la pantalla esperando la suya; eso gana.
- **Hay una guardia contra la repetición** (`screen.repeatGuard = 12`): por muy
  querida que sea, una foto no vuelve hasta que pasaron doce diapositivas. Sin
  esto, tres fotos con muchos corazones se comerían la pantalla entera.

El contador vive en `photos.like_count`, mantenido por un trigger. Mi primera
versión los contaba leyendo la tabla `likes` entera en cada celular, lo cual
anda con dos fotos y es insostenible con cinco mil: ahora el número viaja en la
misma fila que ya le llega al mosaico y al proyector por Realtime.

### Búsqueda del tesoro — **hecho, con las dos fuentes**

Arranca con 14 consignas cargadas. Los invitados pueden **proponer** más, y las
propuestas le llegan a ustedes como sugerencias: la base de datos no deja que un
invitado publique una consigna, sólo proponerla. Desde `Pantalla` en el admin
las activan o las retiran, y las activas rotan solas en la pantalla del salón.

Una consigna queda **cumplida para vos** cuando vos sacaste una foto etiquetada
con ella, no cuando la cumplió cualquiera. Si no, la primera persona que saca la
foto apaga el juego para las otras ciento cuarenta y nueve.

### Editor de fotos — **no lo hice**

Es la única de las tres que descarté, así que acá está el razonamiento completo.

Lo que gana un editor es marginal: el celular ya trae uno, y la foto que le
llega a la pantalla está reducida a 2048 px, así que un filtro aplicado ahí se
proyecta peor que la original, no mejor. Lo que pierde es lo que más cuidamos:
hoy entre apretar el obturador y ver la foto en la pantalla no hay ninguna
pantalla intermedia, y un editor mete una justo en el momento en que estamos
tratando de sacar fricción.

En su lugar hice **pies de foto**, que era la parte del editor que sí suma algo
que el celular no puede dar: contexto. El autor puede escribirlo y cambiarlo
después, desde el visor, y sale en la galería y en la pantalla del salón.

Si igual lo querés, lo que yo agregaría no es filtros sino **rotar**, que es el
único arreglo que la gente pide de verdad. Un par de horas.

### De yapa: bajar tu propia foto

No estaba pedido y creo que vale más que cualquier editor. Si alguien sube algo
de lo que se arrepiente, hoy tiene que encontrarlos a ustedes en la fiesta. Un
invitado puede bajar una foto suya de un toque; va a la papelera y ustedes la
pueden recuperar. Lo que **no** puede es volver a publicar una que ustedes
ocultaron.

## Fase 2 — lo que faltaba del plan

### Los momentos los declara el anfitrión, no el reloj

Pensé en derivar "Ceremonia", "Brindis" y "Fiesta" de la hora. Ninguna boda
respeta el cronograma, y una foto del brindis archivada en "Ceremonia" es peor
que no tener momentos. Ahora hay botones en `Pantalla` y cada foto que se suba
queda marcada con el momento que esté prendido. Cero trabajo para los invitados.

La lista vive en `event.config.ts → moments`: Llegada, Ceremonia, Brindis,
Fiesta, Madrugada. Cambiarla es una línea.

### El libro de firmas graba el audio y delega el video

El audio se graba en la app, manteniendo apretado, como un audio de WhatsApp.
El video **abre la cámara del celular** en vez de grabar en el navegador: el
grabador de iOS resuelve orientación, permisos y compresión mucho mejor que
nosotros, y un video que sale de costado no tiene arreglo.

Todo pasa por la misma cola en IndexedDB que las fotos, así que una firma grabada
sin señal espera y sube sola cuando vuelve el wifi.

**En la pantalla del salón sólo salen las firmas escritas.** Un cartel que diga
"fulano dejó un audio" sobre un proyector sin parlantes no le sirve a nadie. Los
audios y los videos quedan en la app y en la descarga final.

### La pantalla ahora intercala

Cada 7 diapositivas (`screen.interstitialEvery`) entra una tarjeta en vez de una
foto, rotando entre tres: una firma del libro, una consigna, y el podio de quién
subió más. Si alguna no tiene contenido — todavía no firmó nadie, hay un solo
fotógrafo — se saltea sola y sigue con la siguiente.

### La app pasó a tener pestañas

Cinco features no entran en una barra de tres botones. Abajo quedaron
**Fotos · Tesoro · (obturador) · Libro · Yo**, con el obturador en el medio y más
grande que todo lo demás. "Rollo" se fue al encabezado de Fotos, que es donde se
busca, y "Mías" dejó de ser un círculo sin explicación y es la pestaña **Yo**.

El admin pasó a cinco pestañas: Fotos · Libro · Invitados · Pantalla · Evento.
Las consignas y el momento viven en **Pantalla**, porque las tres cosas son "qué
está haciendo la fiesta ahora mismo".

## Fase 3 — caras

### `@vladmandic/face-api` en vez de FaceX

La investigación recomendaba FaceX. **No está publicado en npm** — sólo en
GitHub. Instalar desde un commit de GitHub algo de lo que depende la noche de la
boda no me pareció sano.

Quedó `@vladmandic/face-api` (MIT, 1.7.15, en npm), que la investigación ya tenía
como segunda opción. Los vectores son de **128 dimensiones** en vez de 512, lo
que además hace más barata la búsqueda en Postgres.

Los modelos están servidos desde nuestro propio dominio (`public/models/`), no
desde un CDN: son 6,7 MB y el wifi del salón no es lugar para depender de un
tercero.

**Los invitados no pagan nada de esto.** El motor entra en un bundle aparte que
sólo carga la pantalla del salón, y está excluido a propósito del caché del
service worker. Un invitado sigue descargando 597 KB.

### El barrido corre en el proyector, y sólo si entra con el código de anfitrión

Es la única máquina de la fiesta que está enchufada, quieta y sin batería que
cuidar. Procesa de a dos fotos entre diapositiva y diapositiva.

La función que guarda las caras **exige el claim de anfitrión**. Si abren
`/screen` con el código de invitado, el carrusel anda igual pero no agrupa caras.

### Los vectores no salen de Postgres

La columna `embedding` está **revocada** para los invitados: pueden leer el
recuadro de la cara y a qué grupo pertenece, nunca el vector. Es el único dato
del esquema que es biométrico por sí solo.

Y **arranca apagado**. Ustedes lo prenden desde `Evento`. Un dato biométrico no
se recolecta por defecto.

### El umbral está más cerrado que el de fábrica

`face-api` recomienda 0.6 de distancia; usé **0.55**. En un salón oscuro, un
falso positivo mete las fotos de otra persona en "tus fotos" — un error de
privacidad. Un falso negativo sólo parte a alguien en dos grupos y hay que tocar
dos veces. Prefiero equivocarme para ese lado.

### "No me agrupen" borra de verdad

Cuando alguien se sale, borramos su grupo y sus caras, y guardamos el centroide
en una lista de bloqueo para que el barrido no lo reconstruya la próxima vez que
lo detecte en la foto de otro. Sin esa lista, "salirse" duraría hasta el
siguiente barrido.

Lo que **no** hace: su cara puede seguir apareciendo en fotos de otros, como en
cualquier álbum. El aviso en la app lo dice así. Y hay un límite más grande, que
descubrí probándolo y está contado en la tercera vuelta: sólo puede bloquear una
cara que alguien ya haya marcado como propia.

En `Evento` hay además **Borrar todas las caras**, para cuando cierren el álbum.
Las fotos quedan; los vectores no.

## Segunda vuelta: que aguante una fiesta de verdad

Todo lo de arriba andaba con dos fotos en la base. Con cinco mil, no.

### El mosaico se pagina

Traía las 500 más nuevas y ahí se terminaba. Ahora pide de a 60 y sigue pidiendo
mientras scrolleás. Además **el filtro por momento pregunta a la base**: las
fotos de la ceremonia están miles de fotos atrás, fuera de cualquier página que
el celular tenga cargada.

### Los números del admin se cuentan en Postgres

La consola sumaba las fotos que tenía cargadas, así que habría dicho "500 fotos"
y un espacio usado congelado toda la noche. Ahora hay funciones que cuentan del
lado del servidor: totales, desglose por estado, fotos por invitado, progreso de
cada consigna y el podio. Cada pestaña de la consola además pide sólo su propia
estantería en vez de filtrar lo que tenga a mano.

### Tres features más

- **Cambiarte el nombre**, desde «Yo». La política de la base ya lo permitía y no
  había forma de hacerlo; alguien que se escribe mal el nombre lo arrastraba a
  todas sus fotos y al libro.
- **Bajar el QR** y copiar el link, desde `Evento`. Tienen que imprimir carteles
  de mesa antes del casamiento y el QR sólo existía dentro de la pantalla del
  salón.
- **«La más querida»**, una cuarta tarjeta en el proyector: la foto con más
  corazones de la noche, con su número.

## Lo que encontró probar las caras de verdad

Subí cuatro fotos de grupo, en un salón con poca luz, y dejé correr el barrido.
Cinco cosas estaban rotas y ninguna daba error visible.

1. **El proyector le arruinaba el caché al barrido.** La pantalla muestra las
   fotos con un `<img>` común; el barrido después pide la misma URL con permiso
   de CORS, y el navegador le devuelve la copia cacheada sin ese permiso y la
   rechaza. Tres de cuatro fotos quedaban marcadas como procesadas con cero
   caras. Habría desactivado el reconocimiento entero sin que nadie se enterara.
   El barrido ahora pide su propia copia.
2. **Dos hooks mirando la misma tabla chocaban en el mismo canal de Realtime** y
   tiraban la app abajo: abrir «Yo» dejaba la pantalla en blanco.
3. **Un invitado sin fila en `guests`** quedaba con sesión y sin poder hacer
   nada: ni subir, ni reclamar una cara. Ahora la app la reasegura al arrancar,
   sin pisar un nombre que hayan cambiado.
4. **Dos pantallas abiertas barrían las dos** y guardaban cada cara por
   duplicado. Una foto ya procesada ahora no es trabajo de nadie.
5. **Dos personas distintas de la misma foto cayeron en el mismo grupo.** A 0,55
   dos desconocidas en un salón oscuro pueden quedar más cerca que la misma
   persona en dos fotos. Diga lo que diga la distancia, **dos caras en un mismo
   cuadro son dos personas**: un grupo que ya tiene una cara de esta foto queda
   fuera de la búsqueda para el resto.

También subí el `inputSize` del detector de 416 a 608. Con 416, una foto de
cuatro personas devolvía tres caras; con 608 devuelve las cuatro. Esa decisión
resultó estar mal y la corregí en la tercera vuelta, más abajo.

Después de los arreglos: 12 caras en 4 fotos, 9 grupos, y **ningún grupo con dos
caras de la misma foto**. Los recortes de las miniaturas salen centrados.

## Tercera vuelta: lo que rompió subir un selfie

Con el reconocimiento prendido y cuatro fotos propias, el barrido las marcó
todas procesadas y encontró **cero caras**. Una de ellas es un primer plano
frontal que ocupa media pantalla.

### Un solo `inputSize` no sirve para una fiesta

El detector encuentra caras dentro de una banda de tamaños alrededor de su
entrada. Medido sobre ese selfie:

| `inputSize` | caras | score |
|---|---|---|
| 224 | 1 | 0.92 |
| 320 | 1 | **0.98** |
| 416 | 1 | 0.68 |
| 512 | **0** | — |
| 608 | **0** | — |

Cuando subí 416 → 608 para que entrara la foto de cuatro personas, dejé ciego al
detector para los primeros planos. Una boda tiene las dos cosas: el grupo en la
mesa y el selfie pegado a la cámara.

Ahora lee cada foto **a 320 y a 608**, y junta los resultados: dos recuadros que
se pisan más del 40% son la misma cara y gana el de mejor score. Sale el doble
de trabajo por foto, que es justo lo que al proyector le sobra.

### Una lectura fallida no es una foto sin caras

Si la imagen no cargaba, el barrido guardaba una lista vacía — y guardar una
lista vacía **marca la foto como procesada**. Indistinguible de una foto de la
torta, y no se volvía a mirar nunca. Es el mismo final que el bug de caché de la
segunda vuelta, con otra causa.

Ahora una falla suma un intento y la foto vuelve en la próxima pasada. A los
tres intentos se da por vencida, así que un archivo roto tampoco tapona la cola.

### Salirse de las caras no tenía vuelta

No había botón para volver, y tampoco se podía escribir: la lista de bloqueo
guardaba el vector de la cara **y nada más**, así que no había forma de saber
qué fila era tuya. Le agregué el dueño — que es lo que los grupos ya guardaban,
o sea que no expone nada nuevo — y ahora el botón existe en las dos direcciones.

### Lo que «no me agrupen» no puede hacer

La lista de bloqueo funciona por identidad: guarda *tu* vector para ignorarlo
después. Si alguien se excluye **antes** de haberse marcado, no hay vector que
guardar y el barrido lo agrupa igual. Lo comprobé: me excluí, barrí, y quedaron
dos caras mías en un grupo.

No es algo que arregle el código — no se puede bloquear una cara que el sistema
nunca supo que era tuya. Lo que sí hice es dejar de prometerlo: el texto ahora
dice *«Marcá cuál sos primero: si no, no sabemos qué cara dejar de agrupar»*.

Si les incomoda, la salida es dejar las caras apagadas, o usar **Borrar todas
las caras** al cerrar el álbum.

### La pantalla tardaba 15 segundos en enterarse

La lista de invitados no está en Realtime, se repuebla cada 15 segundos. Tocabas
un botón de privacidad y no pasaba nada visible. Ahora el cambio pide la fila de
nuevo en el momento; el sondeo sigue de red.

### La pestaña de fondo congela el barrido

Chrome frena el trabajo de las pestañas que no se ven, y el detector se cuelga
esperando un cuadro que no llega. La pantalla del proyector tiene que quedar
adelante. Está anotado en el README.

Después de los arreglos, sobre las mismas cuatro fotos: dos caras en las dos
fotos que tienen cara, las dos en un mismo grupo porque son la misma persona, y
cero en la foto de la mesa y en la captura de pantalla, que es lo correcto.
Ninguna lectura falló.

## Cuarta vuelta: subir desde el rollo

### El input se quedaba con la foto anterior

Un `<input type=file>` conserva lo que le dieron, y el celular no dispara nada
si elegís **la misma foto** por segunda vez. Quien probaba con la misma foto veía
que la app simplemente no reaccionaba. Ahora el input se vacía apenas entrega los
archivos, así que la misma elección vuelve a valer.

### La cola se trababa de por vida

`pump()` tomaba siempre el item más viejo y, si fallaba, se iba y reprogramaba.
Una foto que nunca iba a subir —un video de 150 MB, un archivo ilegible— dejaba
**todo lo de atrás sin subir para siempre**. Ahora, a los tres intentos, esa foto
queda apartada y la cola sigue con la siguiente. Abrir la app de nuevo les da otra
oportunidad a todas: el wifi que las rechazó hace una hora no es el de ahora.

### Nada de esto se veía

`copy.upload.failed` existía en los textos y **no se mostraba en ningún lado**. Un
archivo que el celular no podía decodificar rechazaba la promesa entera, que nadie
escuchaba, y se llevaba el resto de la selección. La barra de abajo ahora dice qué
pasó: sin señal, cuántas quedaron sin subir, cuáles no se pudieron leer.

Y si la cola misma no responde —IndexedDB trabada, que es raro pero existe— antes
la app esperaba para siempre en silencio. Ahora corta a los 5 segundos y lo dice.

### El rollo también en Tesoro

Cada consigna tiene ahora dos botones: cámara y rollo. **No se puede agregar un
botón dentro de la pantalla de la cámara** — esa pantalla es del sistema
operativo, no nuestra. La otra opción era sacarle el `capture` al input para que
el teléfono ofreciera elegir entre cámara y galería, pero eso mete un paso extra
en la acción más repetida de la noche. Preferí que el obturador siga yendo
derecho a la cámara y poner el rollo al lado de cada consigna.

### Dos proyectores contaban cada cara dos veces

La foto de grupo volvió con 12 caras y 11 personas, siendo 6. El guard de la
migración 0008 leía `faces_processed` y lo escribía en pasos separados, así que
dos barridos simultáneos lo pasaban los dos; la regla de la 0009 después separaba
cada par en dos grupos, porque dos caras iguales de la misma foto no pueden
compartir grupo. Ahora la foto se reclama en la misma sentencia que la revisa.
Probado con dos conexiones en paralelo: una guarda 3 caras, la otra devuelve 0.

## Cosas que quedaron sin probar con manos de verdad

- El gesto de mantener apretado para grabar un audio, en un iPhone.
- Un video del libro de firmas grabado con la cámara nativa de iOS.
- Cuánto tarda el barrido con miles de fotos en vez de cuatro.
- El podio en la pantalla (verifiqué el diseño, no el conteo con gente real).
