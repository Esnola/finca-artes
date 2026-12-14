import math

S = 90  # px por metro
W, H = 1750, 1160
INK = "#1d2430"
DIM = "#2f5d8a"
out = []


def a(s):
    out.append(s)


def P(o, x, y):
    return o[0] + x * S, o[1] + y * S


def rect(o, x1, y1, x2, y2, fill=INK, stroke="none", sw=0, extra=""):
    px, py = P(o, x1, y1)
    a(f'<rect x="{px:.1f}" y="{py:.1f}" width="{(x2-x1)*S:.1f}" height="{(y2-y1)*S:.1f}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>')


def line(o, x1, y1, x2, y2, stroke=INK, sw=1.2, extra=""):
    p1, p2 = P(o, x1, y1), P(o, x2, y2)
    a(f'<line x1="{p1[0]:.1f}" y1="{p1[1]:.1f}" x2="{p2[0]:.1f}" y2="{p2[1]:.1f}" stroke="{stroke}" stroke-width="{sw}" {extra}/>')


def text(o, x, y, s, size=13, weight=400, anchor="middle", fill=INK, rot=0, ls=0, family="Helvetica Neue, Arial, sans-serif"):
    px, py = P(o, x, y)
    tr = f' transform="rotate({rot} {px:.1f} {py:.1f})"' if rot else ""
    a(f'<text x="{px:.1f}" y="{py:.1f}" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}" fill="{fill}" letter-spacing="{ls}" font-family="{family}"{tr}>{s}</text>')


def tpx(x, y, *args, **kw):
    text((0, 0), x / S, y / S, *args, **kw)


def window(o, x1, y1, x2, y2):
    """Ventana en planta sobre un muro: hueco blanco, caras del muro y vidrio central."""
    rect(o, x1, y1, x2, y2, fill="#ffffff", stroke=INK, sw=1.2)
    if (x2 - x1) > (y2 - y1):
        ym = (y1 + y2) / 2
        line(o, x1, ym, x2, ym, sw=1.0)
        line(o, x1, ym - 0.03, x2, ym - 0.03, sw=0.5)
        line(o, x1, ym + 0.03, x2, ym + 0.03, sw=0.5)
    else:
        xm = (x1 + x2) / 2
        line(o, xm, y1, xm, y2, sw=1.0)
        line(o, xm - 0.03, y1, xm - 0.03, y2, sw=0.5)
        line(o, xm + 0.03, y1, xm + 0.03, y2, sw=0.5)


def bed(o, x, y, w=0.9, l=2.0):
    """Cama individual con la cabecera al norte."""
    rect(o, x, y, x + w, y + l, fill="#ffffff", stroke=INK, sw=1.4, extra='rx="3"')
    rect(o, x + 0.07, y + 0.07, x + w - 0.07, y + 0.37, fill="#f1efe9", stroke=INK, sw=1.0, extra='rx="4"')
    line(o, x, y + 0.85, x + w, y + 0.85, sw=0.9)
    line(o, x + 0.0, y + 0.92, x + w, y + 0.92, sw=0.4, stroke="#8a8f98")


def door(o, hinge, closed_dir, open_dir, r):
    """Hoja + arco de giro. Direcciones como vectores unitarios (y hacia abajo)."""
    hx, hy = hinge
    cx, cy = hx + closed_dir[0] * r, hy + closed_dir[1] * r
    ox, oy = hx + open_dir[0] * r, hy + open_dir[1] * r
    cross = closed_dir[0] * open_dir[1] - closed_dir[1] * open_dir[0]
    sweep = 1 if cross > 0 else 0
    p_c, p_o, p_h = P(o, cx, cy), P(o, ox, oy), P(o, hx, hy)
    a(f'<path d="M {p_c[0]:.1f} {p_c[1]:.1f} A {r*S:.1f} {r*S:.1f} 0 0 {sweep} {p_o[0]:.1f} {p_o[1]:.1f}" fill="none" stroke="{INK}" stroke-width="0.9" stroke-dasharray="4 3"/>')
    a(f'<line x1="{p_h[0]:.1f}" y1="{p_h[1]:.1f}" x2="{p_o[0]:.1f}" y2="{p_o[1]:.1f}" stroke="{INK}" stroke-width="2.4"/>')


def tick(px, py):
    d = 5
    a(f'<line x1="{px-d:.1f}" y1="{py+d:.1f}" x2="{px+d:.1f}" y2="{py-d:.1f}" stroke="{DIM}" stroke-width="1.6"/>')


def hdim(o, x1, x2, y, label, ext_y=None, size=11):
    p1, p2 = P(o, x1, y), P(o, x2, y)
    a(f'<line x1="{p1[0]:.1f}" y1="{p1[1]:.1f}" x2="{p2[0]:.1f}" y2="{p2[1]:.1f}" stroke="{DIM}" stroke-width="0.9"/>')
    tick(*p1)
    tick(*p2)
    if ext_y is not None:
        for x in (x1, x2):
            e = P(o, x, ext_y)
            q = P(o, x, y)
            sgn = -1 if y < ext_y else 1
            a(f'<line x1="{e[0]:.1f}" y1="{e[1]:.1f}" x2="{q[0]:.1f}" y2="{q[1]+sgn*6:.1f}" stroke="{DIM}" stroke-width="0.5" opacity="0.7"/>')
    if label:
        a(f'<text x="{(p1[0]+p2[0])/2:.1f}" y="{p1[1]-6:.1f}" font-size="{size}" text-anchor="middle" fill="{DIM}" font-family="Menlo, monospace">{label}</text>')


def vdim(o, y1, y2, x, label, ext_x=None, size=11, side=-1):
    p1, p2 = P(o, x, y1), P(o, x, y2)
    a(f'<line x1="{p1[0]:.1f}" y1="{p1[1]:.1f}" x2="{p2[0]:.1f}" y2="{p2[1]:.1f}" stroke="{DIM}" stroke-width="0.9"/>')
    tick(*p1)
    tick(*p2)
    if ext_x is not None:
        for y in (y1, y2):
            e = P(o, ext_x, y)
            q = P(o, x, y)
            sgn = -1 if x < ext_x else 1
            a(f'<line x1="{e[0]:.1f}" y1="{e[1]:.1f}" x2="{q[0]+sgn*6:.1f}" y2="{q[1]:.1f}" stroke="{DIM}" stroke-width="0.5" opacity="0.7"/>')
    if label:
        cx, cy = (p1[0] + p2[0]) / 2 + side * 6, (p1[1] + p2[1]) / 2
        a(f'<text x="{cx:.1f}" y="{cy:.1f}" font-size="{size}" text-anchor="middle" fill="{DIM}" font-family="Menlo, monospace" transform="rotate(-90 {cx:.1f} {cy:.1f})">{label}</text>')


def fmt(v):
    return f"{v:.2f}".replace(".", ",")


# ---------------------------------------------------------------- SVG
a(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
a('<defs>'
  '<pattern id="porch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
  '<line x1="0" y1="0" x2="0" y2="10" stroke="#c9c6bd" stroke-width="1"/></pattern>'
  '<pattern id="floor" width="45" height="45" patternUnits="userSpaceOnUse">'
  '<rect width="45" height="45" fill="#f8f6f1"/><path d="M45 0H0V45" fill="none" stroke="#ece8df" stroke-width="0.8"/></pattern>'
  '</defs>')
a(f'<rect width="{W}" height="{H}" fill="#ffffff"/>')
a(f'<rect x="20" y="20" width="{W-40}" height="{H-40}" fill="none" stroke="{INK}" stroke-width="2"/>')
a(f'<rect x="28" y="28" width="{W-56}" height="{H-56}" fill="none" stroke="{INK}" stroke-width="0.6"/>')

tpx(70, 85, "PLANO DE DISTRIBUCIÓN", size=26, weight=700, anchor="start", ls=2)
tpx(70, 110, "Planta · conjunto de módulos independientes", size=14, anchor="start", fill="#5b6472")

# ================================================================ EDIFICIO PRINCIPAL
M = (560, 250)
# suelo
rect(M, 0.2, 0.2, 5.6, 4.9, fill="url(#floor)")
# porche
rect(M, 2.6, 5.1, 5.8, 6.6, fill="url(#porch)", stroke="#8a8f98", sw=1.2, extra='stroke-dasharray="9 6"')
rect(M, 2.6, 6.4, 2.8, 6.6, fill=INK)
rect(M, 5.6, 6.4, 5.8, 6.6, fill=INK)
text(M, 4.2, 5.85, "PORCHE", size=13, weight=600, ls=2)
text(M, 4.2, 6.08, "4,80 m² · cubierto", size=11, fill="#5b6472")

# muros
for w in [
    (0, 0, 5.8, 0.2), (0, 0, 0.2, 5.1), (5.6, 0, 5.8, 5.1),
    (0, 4.9, 2.9, 5.1), (3.9, 4.9, 5.8, 5.1),
    (2.5, 0.2, 2.6, 1.3), (2.5, 2.1, 2.6, 3.0), (2.5, 3.8, 2.6, 4.9),
    (0.2, 2.5, 2.5, 2.6),
]:
    rect(M, *w)

# puertas
door(M, (2.5, 1.3), (0, 1), (-1, 0), 0.8)
door(M, (2.5, 3.0), (0, 1), (-1, 0), 0.8)
door(M, (3.9, 4.9), (-1, 0), (0, -1), 1.0)
window(M, 1.4, 0.0, 2.3, 0.2)      # dormitorio 1 (norte)
window(M, 1.4, 4.9, 2.3, 5.1)      # dormitorio 2 (sur)
window(M, 4.55, 0.0, 5.45, 0.2)    # cocina, sobre el fregadero
window(M, 5.6, 2.0, 5.8, 3.2)      # comedor (este)
bed(M, 0.3, 0.3)
bed(M, 0.3, 2.7)
text(M, 3.4, 5.35, "ENTRADA", size=10, fill="#5b6472", ls=1)

# cocina
rect(M, 2.6, 0.2, 5.6, 0.8, fill="#ffffff", stroke=INK, sw=1.3)
rect(M, 3.0, 0.27, 3.7, 0.73, fill="#ffffff", stroke=INK, sw=1.1)
for cx in (3.18, 3.52):
    px, py = P(M, cx, 0.5)
    a(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{0.12*S:.1f}" fill="none" stroke="{INK}" stroke-width="1.1"/>')
    a(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{0.05*S:.1f}" fill="none" stroke="{INK}" stroke-width="0.8"/>')
rect(M, 4.55, 0.27, 5.45, 0.73, fill="#ffffff", stroke=INK, sw=1.1, extra='rx="6"')
px, py = P(M, 5.0, 0.5)
a(f'<ellipse cx="{px:.1f}" cy="{py:.1f}" rx="{0.34*S:.1f}" ry="{0.15*S:.1f}" fill="none" stroke="{INK}" stroke-width="1"/>')
a(f'<circle cx="{px+0.0:.1f}" cy="{P(M,5.0,0.31)[1]:.1f}" r="3" fill="{INK}"/>')
text(M, 4.1, 1.08, "COCINA", size=11, weight=600, ls=2, fill="#5b6472")

# mesa y sillas
rect(M, 3.65, 1.9, 4.55, 3.7, fill="#ffffff", stroke=INK, sw=1.5)
text(M, 4.1, 2.85, "MESA", size=11, ls=3, fill="#7b8390", rot=-90)
chairs = [(3.9, 1.42), (3.2, 2.1), (3.2, 3.0), (4.6, 2.1), (4.6, 3.0)]
for cx, cy in chairs:
    rect(M, cx, cy, cx + 0.4, cy + 0.4, fill="#ffffff", stroke=INK, sw=1.2, extra='rx="3"')

# etiquetas
text(M, 1.85, 0.8, "DORMITORIO 1", size=12, weight=700, ls=0.5)
text(M, 1.85, 1.03, "5,29 m²", size=12, fill="#5b6472")
text(M, 1.85, 4.15, "DORMITORIO 2", size=12, weight=700, ls=0.5)
text(M, 1.85, 4.38, "5,29 m²", size=12, fill="#5b6472")
text(M, 4.78, 4.15, "COMEDOR", size=13, weight=700, ls=1)
text(M, 4.78, 4.38, "14,10 m²", size=12, fill="#5b6472")
text(M, 4.78, 4.58, "(incl. cocina)", size=10, fill="#8a8f98")

# cotas edificio principal
hdim(M, 0, 5.8, -0.85, "5,80", ext_y=0)
hdim(M, 0, 0.2, -0.45, "", ext_y=0)
hdim(M, 0.2, 2.5, -0.45, "2,30", ext_y=0)
hdim(M, 2.5, 2.6, -0.45, "", ext_y=0)
hdim(M, 2.6, 5.6, -0.45, "3,00", ext_y=0)
hdim(M, 5.6, 5.8, -0.45, "", ext_y=0)
vdim(M, 0, 5.1, -0.85, "5,10", ext_x=0)
for (y1, y2, l) in [(0, 0.2, ""), (0.2, 2.5, "2,30"), (2.5, 2.6, ""), (2.6, 4.9, "2,30"), (4.9, 5.1, "")]:
    vdim(M, y1, y2, -0.45, l, ext_x=0)
vdim(M, 5.1, 6.6, 6.2, "1,50", ext_x=5.8)
hdim(M, 2.6, 5.8, 7.05, "3,20", ext_y=6.6)

# ================================================================ BAÑO
B = (110, 250)
rect(B, 0.2, 0.2, 2.2, 2.2, fill="url(#floor)")
for w in [(0, 0, 2.4, 0.2), (0, 0, 0.2, 2.4), (2.2, 0, 2.4, 2.4), (0, 2.2, 0.7, 2.4), (1.5, 2.2, 2.4, 2.4)]:
    rect(B, *w)
window(B, 1.45, 0.0, 2.05, 0.2)
door(B, (1.5, 2.4), (-1, 0), (0, 1), 0.8)
# ducha
rect(B, 1.3, 0.2, 2.2, 1.1, fill="#ffffff", stroke=INK, sw=1.3)
line(B, 1.3, 0.2, 2.2, 1.1, sw=0.6, stroke="#8a8f98")
line(B, 2.2, 0.2, 1.3, 1.1, sw=0.6, stroke="#8a8f98")
px, py = P(B, 1.75, 0.65)
a(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="4" fill="{INK}"/>')
text(B, 1.75, 1.28, "DUCHA", size=9, fill="#5b6472", ls=1)
# inodoro
rect(B, 0.5, 0.2, 0.9, 0.42, fill="#ffffff", stroke=INK, sw=1.3)
px, py = P(B, 0.7, 0.66)
a(f'<ellipse cx="{px:.1f}" cy="{py:.1f}" rx="{0.19*S:.1f}" ry="{0.24*S:.1f}" fill="#ffffff" stroke="{INK}" stroke-width="1.3"/>')
# lavabo
rect(B, 0.2, 1.1, 0.6, 1.6, fill="#ffffff", stroke=INK, sw=1.3)
px, py = P(B, 0.4, 1.35)
a(f'<ellipse cx="{px:.1f}" cy="{py:.1f}" rx="{0.13*S:.1f}" ry="{0.18*S:.1f}" fill="none" stroke="{INK}" stroke-width="1"/>')
text(B, 1.2, 1.72, "BAÑO", size=13, weight=700, ls=1)
text(B, 1.2, 1.95, "4,00 m²", size=12, fill="#5b6472")
hdim(B, 0, 2.4, -0.45, "2,40", ext_y=0)
vdim(B, 0, 2.4, -0.45, "2,40", ext_x=0)

# ================================================================ SALA EXTERIOR
G = (1262, 250)
rect(G, 0.2, 0.2, 3.2, 7.2, fill="url(#floor)")
for w in [(0, 0, 3.4, 0.2), (0, 0, 0.2, 7.4), (3.2, 0, 3.4, 7.4), (0, 7.2, 0.6, 7.4), (2.2, 7.2, 3.4, 7.4)]:
    rect(G, *w)
for wy in ((1.0, 2.2), (4.6, 5.8)):
    window(G, 0.0, wy[0], 0.2, wy[1])
    window(G, 3.2, wy[0], 3.4, wy[1])
window(G, 0.9, 0.0, 2.5, 0.2)
door(G, (0.6, 7.2), (1, 0), (0, -1), 0.8)
door(G, (2.2, 7.2), (-1, 0), (0, -1), 0.8)
text(G, 1.7, 2.6, "GREAT ROOM", size=15, weight=700, ls=2)
text(G, 1.7, 2.9, "Comedor exterior", size=12, fill="#5b6472")
text(G, 1.7, 3.12, "de reuniones", size=12, fill="#5b6472")
text(G, 1.7, 3.55, "21,00 m²", size=13, weight=600)
hdim(G, 0, 3.4, -0.85, "3,40", ext_y=0)
hdim(G, 0, 0.2, -0.45, "", ext_y=0)
hdim(G, 0.2, 3.2, -0.45, "3,00", ext_y=0)
hdim(G, 3.2, 3.4, -0.45, "", ext_y=0)
vdim(G, 0, 7.4, 3.4 + 0.85, "7,40", ext_x=3.4, side=1)
for (y1, y2, l) in [(0, 0.2, ""), (0.2, 7.2, "7,00"), (7.2, 7.4, "")]:
    vdim(G, y1, y2, 3.4 + 0.45, l, ext_x=3.4, side=1)

# ================================================================ CUADRO DE SUPERFICIES
T = (70, 600)
rows = [("Dormitorio 1", 2.3 * 2.3), ("Dormitorio 2", 2.3 * 2.3), ("Comedor + cocina", 3.0 * 4.7),
        ("Baño", 2.0 * 2.0), ("Great room", 3.0 * 7.0)]
total = sum(r[1] for r in rows)
a(f'<rect x="{T[0]}" y="{T[1]}" width="330" height="{40+len(rows)*30+70}" fill="none" stroke="{INK}" stroke-width="1.2"/>')
a(f'<rect x="{T[0]}" y="{T[1]}" width="330" height="34" fill="{INK}"/>')
tpx(T[0] + 14, T[1] + 22, "CUADRO DE SUPERFICIES ÚTILES", size=12, weight=700, anchor="start", fill="#fff", ls=1)
for i, (n, v) in enumerate(rows):
    y = T[1] + 34 + (i + 1) * 30
    a(f'<line x1="{T[0]}" y1="{y-30}" x2="{T[0]+330}" y2="{y-30}" stroke="#d6d3cb" stroke-width="0.8"/>')
    tpx(T[0] + 14, y - 10, n, size=13, anchor="start")
    tpx(T[0] + 316, y - 10, fmt(v) + " m²", size=13, anchor="end", family="Menlo, monospace")
y = T[1] + 34 + len(rows) * 30
a(f'<line x1="{T[0]}" y1="{y}" x2="{T[0]+330}" y2="{y}" stroke="{INK}" stroke-width="1.4"/>')
tpx(T[0] + 14, y + 24, "TOTAL ÚTIL", size=13, weight=700, anchor="start")
tpx(T[0] + 316, y + 24, fmt(total) + " m²", size=13, weight=700, anchor="end", family="Menlo, monospace")
tpx(T[0] + 14, y + 48, "Porche (no computa)", size=12, anchor="start", fill="#5b6472")
tpx(T[0] + 316, y + 48, "4,80 m²", size=12, anchor="end", fill="#5b6472", family="Menlo, monospace")

# ================================================================ LEYENDA / ESCALA
L = (70, 895)
tpx(L[0], L[1], "ESCALA GRÁFICA", size=11, weight=700, anchor="start", ls=1)
for i in range(4):
    a(f'<rect x="{L[0]+i*S:.1f}" y="{L[1]+10}" width="{S}" height="9" fill="{INK if i%2==0 else "#fff"}" stroke="{INK}" stroke-width="1"/>')
for i in range(5):
    tpx(L[0] + i * S, L[1] + 36, str(i), size=10, family="Menlo, monospace")
tpx(L[0] + 4 * S + 18, L[1] + 36, "m", size=10, anchor="start")

# ================================================================ CAJETÍN
a(f'<rect x="28" y="1000" width="{W-56}" height="{H-1028}" fill="none" stroke="{INK}" stroke-width="1"/>')
cols = [28, 640, 1050, 1400, W - 28]
for x in cols[1:-1]:
    a(f'<line x1="{x}" y1="1000" x2="{x}" y2="{H-28}" stroke="{INK}" stroke-width="1"/>')
def cell(x, label, val, big=False):
    tpx(x + 18, 1030, label, size=10, anchor="start", fill="#8a8f98", ls=1)
    tpx(x + 18, 1065 if not big else 1070, val, size=22 if big else 15, weight=700 if big else 500, anchor="start")
cell(cols[0], "DOCUMENTO", "Plano de distribución — planta", big=True)
cell(cols[1], "ORIGEN", "Boceto a mano alzada, cotas deducidas")
tpx(cols[1] + 18, 1092, "de las superficies indicadas en el boceto", size=12, anchor="start", fill="#5b6472")
cell(cols[2], "UNIDADES", "Metros")
tpx(cols[2] + 18, 1092, "Muros ext. 0,20 · int. 0,10", size=12, anchor="start", fill="#5b6472")
cell(cols[3], "FECHA", "14/12/2026")
tpx(cols[3] + 18, 1092, "Rev. 02 · ventanas y camas", size=12, anchor="start", fill="#5b6472")

a('</svg>')
open(__file__.rsplit("/", 1)[0] + "/plano.svg" if "/" in __file__ else "plano.svg", "w").write("\n".join(out))
print("total util", total)
