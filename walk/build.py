import subprocess
subprocess.run(["npx","esbuild","main.js","--bundle","--minify","--format=iife","--outfile=bundle.js","--log-level=warning"],check=True)
js=open("bundle.js").read().replace("</script","<\\/script")
t=open("template.html").read()
for n in ("recorrido3d.html","index.html"): open(n,"w").write(t.replace("/*BUNDLE*/",js))
