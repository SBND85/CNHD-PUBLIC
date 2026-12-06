# Physical AI Era

An interactive web documentary about shipbuilding scale, automation, and the move into more complex ships. The mobile story, the desktop story, and a text-only page share one static data file. Open the folder with any local web server. The layout uses the Korean fonts already installed on the system.

중국 조선업의 규모와 자동화, 고부가 선박 진입을 살펴보는 웹 다큐멘터리입니다.

## Run locally

```bash
python3 -m http.server 4178
```

- Mobile story: http://127.0.0.1:4178/index.html
- Desktop story: http://127.0.0.1:4178/desktop.html
- Text version: http://127.0.0.1:4178/accessible.html

Viewports 860px and wider open the desktop story. Add `?view=mobile` to stay on the mobile story.

## Files

- `index.html` — mobile entry
- `desktop.html` — desktop entry
- `accessible.html` — full text without JavaScript
- `data.js` — story copy, figures, and sources
- `app.js` — scenes, video, and navigation
- `styles.css` — layout
- `assets/brand/` — header mark
- `assets/story-images-*.js` — pictures used on the pages

## License

MIT. See [LICENSE](LICENSE).
