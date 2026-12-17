# Servidor de pruebas: como Netlify, /aprender sirve aprender.html.
#
# Y como Netlify TAMBIÉN en las direcciones bonitas (tanda 327). Antes no
# las hacía, así que /coleccion/tr daba 404 aquí y en producción daba una
# página SIN CSS —el navegador pedía /coleccion/css/style.css— y la
# diferencia no se veía por ninguna parte: las pruebas usaban
# /coleccion.html?set=tr, donde las rutas relativas sí resuelven.
import http.server, os, functools, re
RAIZ = '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/test-forum'

# Lo mismo que dice netlify.toml. Si se añade una ahí, se añade aquí.
REESCRITURAS = [
    (re.compile(r'^/carta/[^/]+$'), '/carta.html'),
    # La 568: la barra se queda en /reto, sin la consulta (802).
    # Desde la 989 /reto lleva a /retos (en Netlify, un 301).
    (re.compile(r'^/reto/?$'), '/retos.html'),
    (re.compile(r'^/coleccion/[^/]+$'), '/coleccion.html'),
    (re.compile(r'^/usuario/[^/]+$'), '/usuario.html'),
    (re.compile(r'^/evento/[^/]+$'), '/usuario.html'),
    (re.compile(r'^/tiendas/[^/]+$'), '/usuario.html'),
    (re.compile(r'^/s/[^/]+/[^/]+$'), '/usuario.html'),
    (re.compile(r'^/feria$'), '/evento.html'),
    (re.compile(r'^/tema/[^/]+$'), '/tema.html'),
    (re.compile(r'^/eventos/[^/]+$'), '/eventos.html'),
    (re.compile(r'^/foro/[^/]+$'), '/foro.html'),
    (re.compile(r'^/noticias/[^/]+$'), '/guia.html'),
    (re.compile(r'^/guia/[^/]+$'), '/guia.html'),
    (re.compile(r'^/ilustrador/[^/]+$'), '/ilustrador.html'),
    # La ficha de un torneo del meta (1422) y la de un mazo (364).
    (re.compile(r'^/meta/torneo/[^/]+$'), '/meta-torneo.html'),
    (re.compile(r'^/meta/[^/]+$'), '/mazo-meta.html'),
    # Cursos (1595): la vista de cursos de /aprender, con su entrada en el menú.
    (re.compile(r'^/cursos/?$'), '/aprender.html'),
    # Tu 2026 (1517) y su enlace público (1518).
    (re.compile(r'^/tu-2026(/[^/]+)?$'), '/tu-anio.html'),
]

# Y las REDIRECCIONES (302) de netlify.toml (tanda 591): los enlaces cortos.
REDIRECCIONES = [
    (re.compile(r'^/rep/([^/?#]+)$'), '/repeticiones?r={}'),
    (re.compile(r'^/lab/([^/?#]+)$'), '/laboratorio?pos={}'),
]

class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        limpio = self.path.split('?')[0].split('#')[0]
        for patron, destino in REDIRECCIONES:
            m = patron.match(limpio)
            if m:
                self.send_response(302)
                self.send_header('Location', destino.format(m.group(1)))
                self.end_headers()
                return
        return super().do_GET()
    def translate_path(self, path):
        limpio = path.split('?')[0].split('#')[0]
        for patron, destino in REESCRITURAS:
            if patron.match(limpio):
                path = destino
                break
        p = super().translate_path(path)
        if not os.path.exists(p) and not p.endswith('/') and os.path.exists(p + '.html'):
            return p + '.html'
        return p
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', 8892), functools.partial(H, directory=RAIZ)).serve_forever()
