# spbt-site

Сайт **bytaiyo** (колишній SPBT), `https://spbt.pp.ua`. Одна сторінка на чистому
WebGL2, без бібліотек. GitHub Pages віддає корінь гілки `main`.

**`index.html` та `assets/*.<хеш>.*` тут не редагують**: це результат збірки з
окремого проєкту bytaiyo (`node build.mjs --site`, тека `dist/`).

## Оновити сайт

```bash
node tools/release.mjs <шлях до dist>   # кладе збірку в корінь і знімає assets/img/og.png
node --test tools/check.test.mjs
node tools/serve.mjs                    # http://localhost:4173
```

`node tools/og.mjs [крок:частка]` перезнімає лише картинку для соцмереж
(типово `hit:0.9`). Обом потрібні Chrome і `playwright-core`.

## Що тут лежить

- `index.html`, `assets/`: сторінка, шрифти, фото
- `en/`, `sites/`, `en/sites/`: старі адреси, ведуть на `/`
- `404.html`, `robots.txt`, `sitemap.xml`, `llms.txt`
- `CNAME`, `.nojekyll`, ключ IndexNow (`a0676…txt`)

Тексти, ціни та назви проєктів у `llms.txt` пишуться руками; тест звіряє їх зі
сторінкою.
