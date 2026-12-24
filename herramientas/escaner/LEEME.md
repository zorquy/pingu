# El escáner de la app, por dentro

La app reconoce la carta por su dibujo: `esquinas.tflite` dice dónde está y `huella.tflite` la convierte en 128 números, que se
comparan con los de cada carta del catálogo (`indice.bin`; su ficha, en la misma fila de `cartas.tsv`). El texto solo desempata.

**Cartas nuevas** (sin volver a entrenar; con `pip install tensorflow opencv-python-headless aiohttp numpy`):

```
python catalogo.py                                              # baja las que falten y prepara las fotos
python exporta.py ../../../pingu/app-movil/modules/lector/ios/recursos/huellas huella.keras
```

y otro APK. La app también sabe cambiar el índice sin APK (`ponerHuellas`), pero falta de dónde bajarlo.

**Medir** (siempre antes de cambiar cómo decide `app-movil/src/base/escaner-decidir.js`):

```
python tuberia.py CARPETA dibujo 600 d.json     # solo el dibujo, con fotos difíciles
python tuberia.py CARPETA texto 200 t.json      # con texto; hace falta high/ (y high_jp/) con fotos grandes
node decide.mjs CARPETA t.json                  # lo que haría la app: acierta, duda, idioma
```

Lo que no puede subir es «segura y no era»: una carta mal metida sin avisar es peor que preguntar.

**Entrenar** (horas): `sim.py` y `sim2.py` inventan fotos (mesa, funda, reflejos, dedos, álbum) a partir del catálogo;
`esquinas.py` y `bn.py` hacen el de las esquinas, y `entrena3.py` el de la huella, juntando en cada lote las que más se parecen.

**En el emulador**: `gancho-emulador.py` mete en una copia de la app un paso que lee las fotos de su carpeta y cuenta qué dice.
Las fotos de verdad que se usaron para medir son de gente del foro: no están aquí.
