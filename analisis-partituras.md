# Análisis del archivo de partituras

Fecha: 4 de noviembre de 2026

## Resumen

- **178 obras** en `partituras.json` (antes 179).
- **36 con audio** (antes 33).
- **29 sin autor** documentado.
- **19 sin clasificar** temáticamente.
- **1 duplicado real eliminado.**
- **7 grupos de títulos repetidos conservados** por tratarse de partituras distintas.
- **34 fichas** incluidas en `completar.html` para que las complete una persona con conocimiento de turf.

## Duplicado eliminado

Se eliminó **«Palospavos (2)»** (`imagenes/palospavos-2.jpg`), que era exactamente la misma partitura que **«Palospavos» de S. H. Matos Rodríguez** (`imagenes/palospavos.jpg`): misma portada, misma dedicatoria a Saturnino J. Unzué y misma colección Antonio D. Ponte. Solo difería el recorte del escaneo. Se borraron también la imagen y la miniatura duplicadas.

## Títulos repetidos que NO son duplicados

Se verificaron visualmente las portadas. En todos estos casos cambia la partitura (autor, edición o ilustración), aunque el título sea el mismo:

| Título | Obra A | Obra B |
|---|---|---|
| Sin Castigar | Francisco E. Peirano | Alfredo Seghini |
| La Atropellada | Rafael Tuegols | Pedro de Toro |
| Homero | Roberto Firpo (ed. verde, un jinete) | Roberto Firpo (ed. amarilla, tres jinetes) |
| Melgarejo | José L. Visca | N. Mónaco (ed. Luis Filardi) |
| Botafogo | Pedro M. Peirano (ed. verde) | Pedro M. Peirano (ed. amarilla y negra) |
| Indiecita | Roberto Firpo (ed. marrón, Odeón) | Roberto Firpo (ed. verde) |
| Palospavos | S. H. Matos Rodríguez | Miguel La Salvia (ed. Trebino) |

## Correcciones de autoría y atribución

Corregidas a partir de la portada o de la propia ficha del archivo:

- **Sin Castigar** (portada verde): Francisco E. Peirano (antes figuraba Alfredo Seghini).
- **La Atropellada** (portada con Pedro de Toro): Pedro de Toro (antes Rafael Tuegols).
- **Melgarejo** (portada amarilla): José L. Visca (antes N. Mónaco).
- **El Recodo**: Alejandro Junnissi (antes Carlos Posadas).
- **La Recta Final**: Antonio Romano y Javier Mossa (antes Augusto A. Gentile).
- **La Polla**: Francisco Canaro (antes A. Romano / J. Mossa).
- **Palospavos**: se reescribieron las dos fichas para distinguir la edición de Matos Rodríguez de la de Miguel La Salvia.

## Autores completados desde las fichas existentes

Se completaron 11 autores que ya estaban documentados en la descripción pero faltaban en el campo `autor`:

Derecho Viejo (Eduardo Arolas), El Alazán (Alpidio Fernández), Castigando (Ricardo Gaudenzio), El Clásico (Carlos Hernani Macchi), Desahuciado (Rafael Giovinazzi y Salvador Grupillo), Dinamita (Eduardo Arolas), Espiga de Oro (Juan Félix Maglio), Cabaret (Anselmo Aieta), Desertor (Enrique Esviza), Viejo Pillo (Pablo Laise), Leguisamo Solo! (Modesto Papavero).

## Audio

Se buscaron grabaciones para las obras sin audio con indicios documentales. Se incorporaron tres:

- **La Rodada** — Orquesta Típica Canaro (Atlanta 3042, 1916).
- **Guanaco** — Carlos Posadas, versión instrumental.
- **El Recodo** — Orquesta de Carlos Di Sarli, 3 de diciembre de 1941.

Siguen sin audio, entre otras:

- **Telescópico**: la portada anuncia Discos BE con Víctor D'Amario, pero la grabación no está disponible en línea.
- **Lunático**: la portada anuncia al dúo Gardel-Razzano, pero la investigación especializada no confirma esa grabación.
- **Sin Castigar**, **A la Vuelta**, **Araca!**, **La Argentinita**, **Mancarrón**, **Volvio Leguisamo**, **Pingo de Oro**, **Penny Post**, **Perseus** y **Pelusita**: sin registro localizado en las búsquedas realizadas.

## Para completar por un experto

`completar.html` contiene 34 fichas: las 29 obras sin autor más cinco casos de atribución o vinculación dudosa (A la Vuelta, Jockey Club, La Recta Final, La Polla y Telescópico). Cada ficha incluye portada, ficha actual y campos en blanco para autor, año, homenajeado, título correcto, categorías, descripción, datos de portada, audio y fuentes.

El HTML se imprime o se guarda como PDF desde el botón **Imprimir / Guardar PDF**. También guarda un borrador en el navegador y permite descargar las respuestas en JSON.
