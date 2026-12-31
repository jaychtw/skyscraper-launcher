# Skyscraper Launcher · 摩天大樓發射器

Tap a tower and watch it leave town. A circular harbor city starts with 28 buildings. Five are recognizable landmarks with their own launch sequences. The other 23 roll out tiny wings, strap-on boosters or an ambitious roof rotor. Each departure leaves a small surprise on the pavement.

點一下大樓，送它上太空！港灣小島上共有 28 棟建築，包含 5 座各有發射方式的地標。清空天際線之後，還能到軌道上看看它們飄到哪裡去了。

## New Year’s Eve · 跨年夜

The game opens at midnight on first play. Use **Daytime** under the language and sound controls to return to the original island. **New Year’s Eve** brings back the lights. This switch is available all year. The game remembers your choice when local storage is available.

Each island keeps its own layout and launches until you close or reload the page. A flight in progress finishes in orbit when you switch away. Rebuilding affects only the current island.

| Landmark | Watch for |
| --- | --- |
| Sydney Opera House | The sails unfold above the harbor. |
| Taipei 101 | Fireworks travel up the eight tiers before ignition. |
| Burj Khalifa | A trail of colored lights races up the spire, then the basement emerges. |
| Big Ben | Four clock faces tick to midnight as the bell sounds. |
| One Times Square | The ball drops on a three-count and the building goes up. |

Visit **Orbit View** once all five landmarks have arrived to see the fireworks around Earth. With reduced motion enabled, the sky stays quiet between launches and the finale uses fewer, smaller bursts.

初次遊玩會進入跨年夜。按右上角的「白天」即可回到原本的小島，按「跨年夜」再度點亮城市。兩座島的配置和發射進度分開計算，直到關閉或重新整理頁面。切換時，飛行中的建築會直接進入軌道。「重建城市」只會重建目前的小島。

送雪梨歌劇院、台北 101、哈里發塔、大笨鐘和時報廣場一號大樓升空後，切換到「軌道視角」，就能看到環繞地球的跨年煙火。

## Play

Open **index.html** locally in a modern WebGL browser. The same file can be served unchanged at any static path. All code, artwork, fonts and sounds work offline with no account, downloads at runtime or network requests.

| Action | Mouse or touch | Keyboard with the island focused |
| --- | --- | --- |
| Launch | Click or tap a building | Select with ← or → and press Enter or Space |
| Rotate | Drag horizontally | A / D |
| Tilt | Drag vertically | W / S or ↑ / ↓ |
| Zoom | Wheel or pinch | + / − |
| Select a control | Click or tap | Tab then Enter |

Turntable motion pauses during a drag. **Orbit View** works at any point. Buildings still in flight join the satellite collection when their launch ends. **Rebuild City** returns to the island, reshuffles all five landmarks, regenerates the buildings and clears the previous flights. Launches are session-only. Language, sound level, mute and dismissed tutorial hints use local storage when available.

按住拖曳可旋轉或調整視角，用滾輪或雙指縮放。切換「軌道視角」可以看到已飛到太空的建築。「重建城市」會清空軌道並重新配置島上的建築。點一下喇叭即可切換靜音，還能調整音量。

## Build and check

Use Node.js 20 or newer. The packer has no package installation step. From the repository root, run `node build.cjs` and `node tests/smoke.cjs`. The build replaces the generated index.html from the ordered modules and local vendor files. Use local named imports and named function or class exports, following the existing source conventions.

The smoke test checks the daytime and New Year’s Eve rosters, switching islands during a launch, the orbital celebration, and the single exposed foundation under each ordinary building. It also exercises the packed scripts, actual Three.js geometry, picking, touch and mouse event handlers, camera controls, language change, all 28 launches, orbit transfer, keyboard input and rebuilding during a launch. It substitutes the DOM, graphics output and clock. It cannot establish device frame rate or audible quality.

For a visual check, select **Daytime**, launch Pisa and then Taipei 101 just before Eiffel. Watch the spiral, discarded tiers and four separate flares. Try the Gherkin for bubbles and Burj Khalifa for the three-second basement. After switching to orbit, return to the island, launch several adjacent buildings and rebuild before the last one clears. Check the language switch again on a lot containing a rental sign.

## Source guide

- `src/main.js` handles gestures, accessibility, state, camera changes and rendering.
- `src/city.js` manages the roster, launch choreography and orbit transfer.
- `src/midnight.js` models the three new landmarks. `src/festival.js` controls the lighting, fireworks, and orbital finale.
- `src/heroes.js`, `src/blocks.js` and `src/merge.js` generate the models, maps and props.
- `src/island.js`, `src/sea.js` and `src/space.js` generate the harbor, water, clouds, planet and orbital paths.
- `src/effects.js` and `src/sound.js` provide pooled effects and synthesized Web Audio.
- `src/shell.html` and `src/hud.js` provide the responsive English and Traditional Chinese interface.

Generic buildings seat the wall shell and all corner posts inside the foundation. Only the bottom quad of the slab occupies the ground plane, so the orbit view never has to choose between coplanar surfaces.

The initial layout is composed for the supplied island reference. Rebuild preserves the street grid, bridges and harbor, and changes the buildings and surprises. There are no timers, prizes or loss conditions.

## Credits

Based on the supplied Skyscraper Launcher GDD and island mockup. All environments, 3D meshes, decorative textures, interface artwork and effects are generated by the game. The mockup itself is not embedded. Bundled Three.js r160 is covered by [MIT](vendor/THREE-LICENSE.txt). Fredoka is covered by the [SIL Open Font License](vendor/OFL.txt). Traditional Chinese uses system fonts. Both license notices are embedded in the offline file.

Project baseline [jaychtw/development-standards at 9de7194](https://github.com/jaychtw/development-standards/tree/9de719466e968fb107dbbf317c667bd5e7a3f210) with AICP 3.2.0 and UGDS 2.3.0.
