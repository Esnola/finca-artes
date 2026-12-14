cd "$(dirname "$0")"
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
FL="--headless=new --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader"
"$CH" $FL --virtual-time-budget=3000 --dump-dom "file://$PWD/recorrido3d.html#skip=1&test=1" 2>/dev/null | python3 -c "
import sys,re,html
d=sys.stdin.read(); m=re.search(r'<pre id=\"testout\">(.*?)</pre>',d,re.S); print(html.unescape(m.group(1)) if m else 'NO OUTPUT')"
shot(){ "$CH" $FL --hide-scrollbars --window-size=1400,850 --virtual-time-budget=4000 --screenshot=$1 "file://$PWD/recorrido3d.html#$2" >/dev/null 2>&1; }
shot t_aerial.png "skip=1&aerial=1"
shot t_street.png "skip=1"
shot t_garden.png "skip=1&x=5.5&z=21&yaw=0.15"
shot t_shed.png "skip=1&x=-0.7&z=13.35&yaw=1.5708&pitch=-0.2"
